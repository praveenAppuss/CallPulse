import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import AdminDashboard from './components/AdminDashboard.jsx'
import CallActivityFeed from './components/CallActivityFeed.jsx'
import CreateLeadModal from './components/CreateLeadModal.jsx'
import DashboardLayout from './components/DashboardLayout.jsx'
import IncomingCallPopup from './components/IncomingCallPopup.jsx'
import LeadDetailDrawer from './components/LeadDetailDrawer.jsx'
import LeadsTable from './components/LeadsTable.jsx'
import LoginPage from './components/LoginPage.jsx'
import TestCallSimulator from './components/TestCallSimulator.jsx'
import { apiRequest, WS_CALLS_URL } from './lib/config.js'

const SESSION_STORAGE_KEY = 'callpulse_auth_session'

function loadSavedSession() {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export default function App() {
  const [session, setSession] = useState(loadSavedSession)
  const [wsStatus, setWsStatus] = useState('disconnected')
  const [stats, setStats] = useState(null)
  const [leads, setLeads] = useState([])
  const [reps, setReps] = useState([])
  const [calls, setCalls] = useState([])
  const [leadsLoading, setLeadsLoading] = useState(false)
  const [pipelineFilter, setPipelineFilter] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeCallEvent, setActiveCallEvent] = useState(null)
  const [selectedLeadId, setSelectedLeadId] = useState(null)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [lastLatencyMs, setLastLatencyMs] = useState(null)
  const [availabilityBusy, setAvailabilityBusy] = useState(false)

  const wsRef = useRef(null)
  const reconnectTimerRef = useRef(null)
  const pingIntervalRef = useRef(null)
  const unmountedRef = useRef(false)

  const isAdmin = (session?.role || '').toLowerCase() === 'admin'
  const currentRepName = session?.rep_name || session?.name || 'Sales Rep'

  const fetchStats = useCallback(async () => {
    try {
      const data = await apiRequest('/api/stats')
      setStats(data)
    } catch {
      // Retain previous stats when backend temporarily unreachable
    }
  }, [])

  const fetchReps = useCallback(async () => {
    try {
      const data = await apiRequest('/api/users?role=rep')
      setReps(Array.isArray(data.items) ? data.items : [])
    } catch {
      setReps([])
    }
  }, [])

  const fetchCalls = useCallback(async () => {
    try {
      const query = !isAdmin && currentRepName
        ? `/api/calls?rep=${encodeURIComponent(currentRepName)}&limit=30`
        : '/api/calls?limit=40'
      const data = await apiRequest(query)
      setCalls(Array.isArray(data.items) ? data.items : [])
    } catch {
      setCalls([])
    }
  }, [isAdmin, currentRepName])

  const fetchLeads = useCallback(async () => {
    setLeadsLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('limit', '100')
      if (pipelineFilter && pipelineFilter !== 'All') {
        params.set('pipeline', pipelineFilter)
      }
      if (searchQuery.trim()) {
        params.set('search', searchQuery.trim())
      }
      const data = await apiRequest(`/api/leads?${params.toString()}`)
      setLeads(Array.isArray(data.items) ? data.items : [])
    } catch {
      setLeads([])
    } finally {
      setLeadsLoading(false)
    }
  }, [pipelineFilter, searchQuery])

  const refreshAll = useCallback(() => {
    fetchStats()
    fetchReps()
    fetchCalls()
    fetchLeads()
  }, [fetchStats, fetchReps, fetchCalls, fetchLeads])

  const handleLoginSuccess = (authPayload) => {
    setSession(authPayload)
    try {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(authPayload))
    } catch {
      // Ignore storage errors
    }
  }

  const handleLogout = () => {
    setSession(null)
    setActiveCallEvent(null)
    setSelectedLeadId(null)
    setCreateModalOpen(false)
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
  }

  const handleToggleAvailability = async () => {
    if (!session?.user_id || availabilityBusy) return
    const nextAvailability = session.availability === 'available' ? 'on_leave' : 'available'
    setAvailabilityBusy(true)
    try {
      const updated = await apiRequest(`/api/users/${session.user_id}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ availability: nextAvailability }),
      })
      const nextSession = { ...session, availability: updated.availability }
      setSession(nextSession)
      try {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession))
      } catch {
        // Ignore storage errors
      }
      fetchReps()
    } catch {
      // Ignore silently in demo header toggle
    } finally {
      setAvailabilityBusy(false)
    }
  }

  const handleReassignRep = async (leadId, newRepName) => {
    try {
      await apiRequest(`/api/leads/${leadId}`, {
        method: 'PATCH',
        body: JSON.stringify({ assigned_rep: newRepName || null }),
      })
      fetchLeads()
    } catch {
      // Keep UI unchanged on failure
    }
  }

  // Filter leads for Sales Rep view (assigned to this rep + fallback calls handled by them)
  const visibleLeads = useMemo(() => {
    if (isAdmin) return leads
    const fallbackLeadIds = new Set(
      calls.filter((c) => c.is_fallback).map((c) => c.lead_id),
    )
    return leads.filter(
      (lead) =>
        (lead.assigned_rep || '').toLowerCase() === currentRepName.toLowerCase() ||
        fallbackLeadIds.has(lead.id),
    )
  }, [isAdmin, leads, calls, currentRepName])

  // Initial fetches once signed in
  useEffect(() => {
    if (!session) return
    fetchStats()
    fetchReps()
    fetchCalls()
  }, [session, fetchStats, fetchReps, fetchCalls])

  useEffect(() => {
    if (!session) return undefined
    const timer = window.setTimeout(() => {
      fetchLeads()
    }, 180)
    return () => window.clearTimeout(timer)
  }, [session, fetchLeads])

  // Live WebSocket connection with ping/pong keepalive and auto-reconnect
  useEffect(() => {
    if (!session) {
      setWsStatus('disconnected')
      return undefined
    }

    unmountedRef.current = false
    let retryAttempt = 0

    const clearTimers = () => {
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current)
        reconnectTimerRef.current = null
      }
      if (pingIntervalRef.current) {
        window.clearInterval(pingIntervalRef.current)
        pingIntervalRef.current = null
      }
    }

    const connect = () => {
      if (unmountedRef.current) return
      setWsStatus(retryAttempt === 0 ? 'connecting' : 'reconnecting')

      const socket = new WebSocket(WS_CALLS_URL)
      wsRef.current = socket

      socket.onopen = () => {
        retryAttempt = 0
        setWsStatus('connected')
        pingIntervalRef.current = window.setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send('ping')
          }
        }, 25000)
      }

      socket.onmessage = (event) => {
        if (event.data === 'pong') return
        try {
          const payload = JSON.parse(event.data)
          if (payload?.event === 'INCOMING_CALL') {
            if (typeof payload.latency_ms === 'number') {
              setLastLatencyMs(payload.latency_ms)
            }
            // Route live pop-up to the targeted rep (or if unassigned/new caller)
            if (
              !isAdmin &&
              (!payload.routed_to ||
                payload.routed_to.toLowerCase() === currentRepName.toLowerCase())
            ) {
              setActiveCallEvent(payload)
            }
            fetchStats()
            fetchLeads()
            fetchCalls()
          } else if (payload?.event === 'CALL_UPDATED') {
            fetchCalls()
            fetchStats()
            fetchLeads()
          } else if (payload?.event === 'USER_AVAILABILITY_UPDATED') {
            fetchReps()
            if (payload.user?.id === session.user_id) {
              setSession((prev) =>
                prev ? { ...prev, availability: payload.user.availability } : prev,
              )
            }
          } else if (payload?.event === 'LEAD_UPDATED') {
            fetchLeads()
            fetchStats()
          } else if (payload?.event === 'CONNECTED' && typeof payload.active_clients === 'number') {
            setStats((prev) => (prev ? { ...prev, active_ws_clients: payload.active_clients } : prev))
          }
        } catch {
          // Ignore non-JSON control messages
        }
      }

      socket.onerror = () => {
        socket.close()
      }

      socket.onclose = () => {
        if (pingIntervalRef.current) {
          window.clearInterval(pingIntervalRef.current)
          pingIntervalRef.current = null
        }
        if (unmountedRef.current) return
        retryAttempt += 1
        setWsStatus('reconnecting')
        const delayMs = Math.min(1000 * Math.pow(1.6, retryAttempt), 10000)
        reconnectTimerRef.current = window.setTimeout(connect, delayMs)
      }
    }

    connect()

    return () => {
      unmountedRef.current = true
      clearTimers()
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
    }
  }, [session, isAdmin, currentRepName, fetchStats, fetchLeads, fetchCalls, fetchReps])

  if (!session) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />
  }

  const isAvailable = session.availability !== 'on_leave'
  const repAvailabilityToggle = !isAdmin ? (
    <button
      type="button"
      disabled={availabilityBusy}
      onClick={handleToggleAvailability}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition disabled:opacity-60 ${
        isAvailable
          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
          : 'border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${isAvailable ? 'bg-emerald-400' : 'bg-rose-400'}`}
      />
      <span>{isAvailable ? 'Available' : 'On Leave'}</span>
    </button>
  ) : null

  return (
    <DashboardLayout
      user={session}
      wsStatus={wsStatus}
      stats={stats}
      lastLatencyMs={lastLatencyMs}
      headerControls={repAvailabilityToggle}
      onLogout={handleLogout}
    >
      {isAdmin ? (
        <>
          <AdminDashboard
            reps={reps}
            leads={leads}
            calls={calls}
            leadsLoading={leadsLoading}
            pipelineFilter={pipelineFilter}
            searchQuery={searchQuery}
            onPipelineChange={setPipelineFilter}
            onSearchChange={setSearchQuery}
            onRefresh={refreshAll}
            onSelectLead={(id) => setSelectedLeadId(id)}
            onOpenCreateLead={() => setCreateModalOpen(true)}
            onReassignRep={handleReassignRep}
          />

          <CreateLeadModal
            isOpen={createModalOpen}
            reps={reps}
            onClose={() => setCreateModalOpen(false)}
            onCreated={() => {
              fetchLeads()
              fetchStats()
            }}
          />
        </>
      ) : (
        <>
          <TestCallSimulator
            currentRep={currentRepName}
            leads={leads}
            defaultOpen={false}
            onSimulated={(response) => {
              if (typeof response.latency_ms === 'number') {
                setLastLatencyMs(response.latency_ms)
              }
              if (
                !response.routed_to ||
                response.routed_to.toLowerCase() === currentRepName.toLowerCase()
              ) {
                setActiveCallEvent(response)
              }
              refreshAll()
            }}
          />

          <LeadsTable
            leads={visibleLeads}
            loading={leadsLoading}
            pipelineFilter={pipelineFilter}
            searchQuery={searchQuery}
            onPipelineChange={setPipelineFilter}
            onSearchChange={setSearchQuery}
            onRefresh={refreshAll}
            onSelectLead={(id) => setSelectedLeadId(id)}
            title={`My Assigned Leads (${currentRepName})`}
            subtitle="Includes your assigned enquiries plus any fallback calls routed to you."
          />

          <CallActivityFeed
            calls={calls}
            title="My Call Activity Feed"
            subtitle="Live log of calls answered, rejected, routed, or completed by you."
            onSelectLead={(id) => setSelectedLeadId(id)}
          />

          <IncomingCallPopup
            callEvent={activeCallEvent}
            currentRep={currentRepName}
            onDismiss={() => setActiveCallEvent(null)}
            onViewLead={(leadId) => {
              setSelectedLeadId(leadId)
              setActiveCallEvent(null)
            }}
            onLeadCreated={() => {
              refreshAll()
            }}
            onCallChanged={() => {
              fetchCalls()
              fetchStats()
              fetchLeads()
            }}
          />
        </>
      )}

      <LeadDetailDrawer
        leadId={selectedLeadId}
        onClose={() => setSelectedLeadId(null)}
      />
    </DashboardLayout>
  )
}
