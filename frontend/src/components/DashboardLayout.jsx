import {
  Activity,
  LogOut,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  Radio,
  Users,
} from 'lucide-react'
import { formatDuration } from '../lib/config.js'

function WsStatusPill({ status }) {
  const isConnected = status === 'connected'
  const isConnecting = status === 'connecting' || status === 'reconnecting'

  const pillClasses = isConnected
    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
    : isConnecting
      ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
      : 'border-rose-500/30 bg-rose-500/10 text-rose-300'

  const dotClasses = isConnected
    ? 'bg-emerald-400'
    : isConnecting
      ? 'bg-amber-400'
      : 'bg-rose-400'

  const label = isConnected
    ? 'WS: Connected'
    : status === 'reconnecting'
      ? 'WS: Reconnecting'
      : isConnecting
        ? 'WS: Connecting'
        : 'WS: Disconnected'

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${pillClasses}`}
    >
      <span className="relative flex h-2 w-2">
        {(isConnected || isConnecting) && (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${dotClasses}`}
          />
        )}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${dotClasses}`} />
      </span>
      <Radio className="h-3.5 w-3.5 opacity-80" />
      <span>{label}</span>
    </div>
  )
}

function KpiCard({ title, value, subtitle, icon: Icon, accentClass }) {
  return (
    <div className="rounded-xl bg-[#111827] border border-[#1E293B] p-5 hover:border-slate-700 transition">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{title}</p>
          <p className="mt-2.5 text-2xl font-semibold tracking-tight text-white tabular-nums">
            {value}
          </p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div
          className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 ${accentClass}`}
        >
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  )
}

export default function DashboardLayout({
  user,
  wsStatus,
  stats,
  lastLatencyMs,
  headerControls = null,
  onLogout,
  children,
}) {
  const kpis = [
    {
      title: 'Total Leads',
      value: stats?.total_leads ?? '—',
      subtitle: 'Indexed by normalized +91 phone',
      icon: Users,
      accentClass: 'bg-indigo-500/10 border-indigo-500/25 text-indigo-300',
    },
    {
      title: 'Incoming Calls',
      value: stats?.incoming_calls ?? '—',
      subtitle: `${stats?.total_calls ?? 0} total call logs`,
      icon: PhoneIncoming,
      accentClass: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300',
    },
    {
      title: 'Outgoing Calls',
      value: stats?.outgoing_calls ?? '—',
      subtitle: `Avg duration ${formatDuration(stats?.avg_duration_sec ?? 0)}`,
      icon: PhoneOutgoing,
      accentClass: 'bg-fuchsia-500/10 border-fuchsia-500/25 text-fuchsia-300',
    },
    {
      title: 'Lookup Latency',
      value: lastLatencyMs != null ? `${lastLatencyMs} ms` : '< 50 ms',
      subtitle: `${stats?.active_ws_clients ?? 1} live WS client(s)`,
      icon: Activity,
      accentClass: 'bg-amber-500/10 border-amber-500/25 text-amber-300',
    },
  ]

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#1E293B] bg-[#090D16]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center shadow-[0_0_20px_rgba(99,102,241,0.18)]">
              <PhoneCall className="h-4 w-4 text-indigo-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight text-white">CallPulse</h1>
                <span className="hidden sm:inline-block rounded border border-[#1E293B] bg-[#111827] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Live Intelligence
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                FastAPI • PostgreSQL • WebSockets • React
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {headerControls}
            <WsStatusPill status={wsStatus} />

            <div className="hidden sm:flex items-center gap-2.5 rounded-lg border border-[#1E293B] bg-[#111827] px-3 py-1.5">
              <div className="h-6 w-6 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-[11px] font-semibold text-indigo-200">
                {(user?.rep_name || 'R').charAt(0).toUpperCase()}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-medium text-slate-100">
                  {user?.rep_name || 'Sales Rep'}
                </p>
                <p className="text-[10px] text-slate-400">{user?.role || 'Sales Rep'}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-white transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((kpi) => (
            <KpiCard key={kpi.title} {...kpi} />
          ))}
        </section>

        {children}
      </main>
    </div>
  )
}
