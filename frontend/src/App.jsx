import { useCallback, useEffect, useRef, useState } from 'react'
import DashboardLayout from './components/DashboardLayout.jsx'
import IncomingCallPopup from './components/IncomingCallPopup.jsx'
import LeadDetailDrawer from './components/LeadDetailDrawer.jsx'
import LeadsTable from './components/LeadsTable.jsx'
import LoginPage from './components/LoginPage.jsx'
import TestCallSimulator from './components/TestCallSimulator.jsx'
import { apiRequest, WS_CALLS_URL } from './lib/config.js'

const SESSION_STORAGE_KEY = 'callpulse_demo_session'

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
  const [leadsLoading, setLeadsLoading] = useState(false)
  const [pipelineFilter, setPipelineFilter] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeCallEvent, setActiveCallEvent] = useState(null)
  const [selectedLeadId, setSelectedLeadId] = useState(null)
  const [lastLatencyMs, setLastLatencyMs] = useState(null)

  const wsRef = useRef(null)
  const reconnectTimerRef = useRef(null)
  const pingIntervalRef = useRef(null)
  const unmountedRef = useRef(false)

  const fetchStats = useCallback(async () => {
    try {
      const data = await apiRequest('/api/stats')
      setStats(data)
    } catch {
      // Keep previous stats if backend temporarily unavailable
    }
  }, [])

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
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
  }

  // Initial and filtered data fetching once signed in
  useEffect(() => {
    if (!session) return
    fetchStats()
  }, [session, fetchStats])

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
            setActiveCallEvent(payload)
            if (typeof payload.latency_ms === 'number') {
              setLastLatencyMs(payload.latency_ms)
            }
            fetchStats()
            fetchLeads()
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
  }, [session, fetchStats, fetchLeads])

  if (!session) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />
  }

  return (
    <DashboardLayout
      user={session}
      wsStatus={wsStatus}
      stats={stats}
      lastLatencyMs={lastLatencyMs}
      onLogout={handleLogout}
    >
      <TestCallSimulator
        currentRep={session.rep_name}
        leads={leads}
        onSimulated={(response) => {
          // Immediate fallback update even if WS packet arrives slightly later
          setActiveCallEvent(response)
          if (typeof response.latency_ms === 'number') {
            setLastLatencyMs(response.latency_ms)
          }
          fetchStats()
          fetchLeads()
        }}
      />

      <LeadsTable
        leads={leads}
        loading={leadsLoading}
        pipelineFilter={pipelineFilter}
        searchQuery={searchQuery}
        onPipelineChange={setPipelineFilter}
        onSearchChange={setSearchQuery}
        onRefresh={() => {
          fetchStats()
          fetchLeads()
        }}
        onSelectLead={(id) => setSelectedLeadId(id)}
      />

      <IncomingCallPopup
        callEvent={activeCallEvent}
        currentRep={session.rep_name}
        onDismiss={() => setActiveCallEvent(null)}
        onViewLead={(leadId) => {
          setSelectedLeadId(leadId)
          setActiveCallEvent(null)
        }}
        onLeadCreated={() => {
          fetchStats()
          fetchLeads()
        }}
      />

      <LeadDetailDrawer
        leadId={selectedLeadId}
        onClose={() => setSelectedLeadId(null)}
      />
    </DashboardLayout>
  )
}
