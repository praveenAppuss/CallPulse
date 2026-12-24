import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  CheckCircle2,
  FlaskConical,
  LayoutDashboard,
  PhoneCall,
  Plus,
  Users,
} from 'lucide-react'
import AddSalesRepModal from './components/AddSalesRepModal.jsx'
import AdminDashboard from './components/AdminDashboard.jsx'
import CreateLeadModal from './components/CreateLeadModal.jsx'
import IncomingCallPopup from './components/IncomingCallPopup.jsx'
import LeadDetailDrawer from './components/LeadDetailDrawer.jsx'
import LoginPage from './components/LoginPage.jsx'
import RepDashboard from './components/RepDashboard.jsx'
import SidebarLayout from './components/SidebarLayout.jsx'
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
  const [activeTab, setActiveTab] = useState(() => {
    const saved = loadSavedSession()
    return (saved?.role || '').toLowerCase() === 'admin' ? 'overview' : 'dashboard'
  })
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
  const [addRepModalOpen, setAddRepModalOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const [lastLatencyMs, setLastLatencyMs] = useState(null)
  const [availabilityBusy, setAvailabilityBusy] = useState(false)

  const wsRef = useRef(null)
  const reconnectTimerRef = useRef(null)
  const pingIntervalRef = useRef(null)
  const unmountedRef = useRef(false)

  const isAdmin = (session?.role || '').toLowerCase() === 'admin'
  const currentRepName = session?.rep_name || session?.name || 'Sales Rep'

  const resetFilters = useCallback(() => {
    setPipelineFilter('All')
    setSearchQuery('')
  }, [])

  const fetchStats = useCallback(async () => {
    if (!session) return
    try {
      const params = new URLSearchParams()
      if (isAdmin) {
        params.set('role', 'admin')
      } else {
        params.set('role', 'rep')
        params.set('assigned_rep', currentRepName)
      }
      const data = await apiRequest(`/api/stats?${params.toString()}`)
      setStats(data)
    } catch {
      // Retain previous stats when backend temporarily unreachable
    }
  }, [session, isAdmin, currentRepName])

  const fetchReps = useCallback(async () => {
    try {
      const data = await apiRequest('/api/users?role=rep')
      setReps(Array.isArray(data.items) ? data.items : [])
    } catch {
      setReps([])
    }
  }, [])

  const fetchCalls = useCallback(async () => {
    if (!session) return
    try {
      const query = !isAdmin && currentRepName
        ? `/api/calls?rep=${encodeURIComponent(currentRepName)}&limit=50`
        : '/api/calls?limit=60'
      const data = await apiRequest(query)
      setCalls(Array.isArray(data.items) ? data.items : [])
    } catch {
      setCalls([])
    }
  }, [session, isAdmin, currentRepName])

  const fetchLeads = useCallback(async () => {
    if (!session) return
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
  }, [session, pipelineFilter, searchQuery])

  const refreshAll = useCallback(() => {
    fetchStats()
    fetchReps()
    fetchCalls()
    fetchLeads()
  }, [fetchStats, fetchReps, fetchCalls, fetchLeads])

  const handleLoginSuccess = (authPayload) => {
    // Fix filter persistence bug: always start fresh on login / account switch
    resetFilters()
    setActiveCallEvent(null)
    setSelectedLeadId(null)
    setCreateModalOpen(false)
    setActiveTab((authPayload?.role || '').toLowerCase() === 'admin' ? 'overview' : 'dashboard')
    setSession(authPayload)
    try {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(authPayload))
    } catch {
      // Ignore storage errors
    }
  }

  const handleLogout = () => {
    resetFilters()
    setSession(null)
    setStats(null)
    setLeads([])
    setCalls([])
    setActiveCallEvent(null)
    setSelectedLeadId(null)
    setCreateModalOpen(false)
    setAddRepModalOpen(false)
    setToastMessage('')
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
      fetchStats()
    } catch {
      // Keep UI unchanged on failure
    }
  }

  // Filter leads for Sales Rep view (assigned to this rep + fallback calls handled by them)
  const visibleRepLeads = useMemo(() => {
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
    }, 150)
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
          } else if (payload?.event === 'USERS_UPDATED') {
            fetchReps()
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

  const adminNavItems = [
    {
      id: 'overview',
      label: 'Overview',
      title: 'Team Overview',
      subtitle: 'Company-wide KPIs, live rep availability, and recent call activity',
      icon: LayoutDashboard,
    },
    {
      id: 'leads',
      label: 'Leads Directory',
      title: 'Leads Directory',
      subtitle: 'All enquiries across Webinar, Seminar, Meta Ads, and College Data',
      icon: Users,
      badge: stats?.total_leads,
    },
    {
      id: 'activity',
      label: 'Call Activity',
      title: 'Team Call Activity',
      subtitle: 'Filterable log of incoming, outgoing, fallback, and completed calls',
      icon: Activity,
      badge: calls.length,
    },
    {
      id: 'team',
      label: 'Sales Team',
      title: 'Sales Team Roster',
      subtitle: 'Live availability and workload across all sales representatives',
      icon: PhoneCall,
      badge: reps.length,
    },
  ]

  const repNavItems = [
    {
      id: 'dashboard',
      label: 'My Dashboard',
      title: `My Dashboard — ${currentRepName}`,
      subtitle: 'Personal call KPIs, live availability, and recent activity',
      icon: LayoutDashboard,
    },
    {
      id: 'leads',
      label: 'My Leads',
      title: 'My Assigned Leads',
      subtitle: 'Enquiries assigned to you plus fallback-routed callers',
      icon: Users,
      badge: visibleRepLeads.length,
    },
    {
      id: 'calls',
      label: 'Call History',
      title: 'My Call History',
      subtitle: 'Calls you answered, rejected, made, or received via fallback',
      icon: Activity,
      badge: calls.length,
    },
    {
      id: 'simulator',
      label: 'Test Simulator',
      title: 'Test Call Simulator (Demo Only)',
      subtitle: 'Trigger simulated incoming calls to test live screen-pop & fallback',
      icon: FlaskConical,
    },
  ]

  const isAvailable = session.availability !== 'on_leave'
  const repAvailabilityControl = !isAdmin ? (
    <button
      type="button"
      disabled={availabilityBusy}
      onClick={handleToggleAvailability}
      className={`w-full flex items-center justify-between rounded-lg border px-3 py-1.5 text-[11px] font-medium transition disabled:opacity-60 ${
        isAvailable
          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
          : 'border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
      }`}
    >
      <span className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${isAvailable ? 'bg-emerald-400' : 'bg-rose-400'}`} />
        <span>Status: {isAvailable ? 'Available' : 'On Leave'}</span>
      </span>
      <span className="text-[10px] opacity-75">Toggle</span>
    </button>
  ) : null

  const headerActions = isAdmin ? (
    <button
      type="button"
      onClick={() => setCreateModalOpen(true)}
      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition shadow-[0_0_18px_rgba(99,102,241,0.22)]"
    >
      <Plus className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">Create Lead</span>
    </button>
  ) : null

  return (
    <SidebarLayout
      user={session}
      navItems={isAdmin ? adminNavItems : repNavItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      wsStatus={wsStatus}
      availabilityControl={repAvailabilityControl}
      headerActions={headerActions}
      onLogout={handleLogout}
    >
      {isAdmin ? (
        <>
          <AdminDashboard
            activeTab={activeTab}
            stats={stats}
            lastLatencyMs={lastLatencyMs}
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
            onOpenAddRep={() => setAddRepModalOpen(true)}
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

          <AddSalesRepModal
            isOpen={addRepModalOpen}
            onClose={() => setAddRepModalOpen(false)}
            onCreated={(createdRep) => {
              fetchReps()
              setToastMessage(`Added sales rep ${createdRep.name} (${createdRep.email}).`)
              window.setTimeout(() => setToastMessage(''), 3500)
            }}
          />
        </>
      ) : (
        <>
          <RepDashboard
            activeTab={activeTab}
            currentRepName={currentRepName}
            availability={session.availability}
            availabilityBusy={availabilityBusy}
            onToggleAvailability={handleToggleAvailability}
            stats={stats}
            lastLatencyMs={lastLatencyMs}
            leads={visibleRepLeads}
            allLeads={leads}
            calls={calls}
            leadsLoading={leadsLoading}
            pipelineFilter={pipelineFilter}
            searchQuery={searchQuery}
            onPipelineChange={setPipelineFilter}
            onSearchChange={setSearchQuery}
            onRefresh={refreshAll}
            onSelectLead={(id) => setSelectedLeadId(id)}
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
        isAdmin={isAdmin}
        reps={reps}
        onClose={() => setSelectedLeadId(null)}
        onLeadUpdated={() => {
          fetchLeads()
          fetchStats()
          fetchCalls()
        }}
      />

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-[#111827] px-4 py-2.5 text-xs font-medium text-emerald-300 shadow-2xl animate-slideInUp"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </SidebarLayout>
  )
}
