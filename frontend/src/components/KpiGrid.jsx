import { Activity, PhoneIncoming, PhoneOutgoing, Users } from 'lucide-react'
import { formatDuration } from '../lib/config.js'

function KpiCard({ title, value, subtitle, icon: Icon, accentClass }) {
  return (
    <div className="rounded-xl bg-[#111827] border border-[#1E293B] p-5 hover:border-slate-700 transition">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{title}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-white tabular-nums">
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

export default function KpiGrid({ stats, scope = 'admin', lastLatencyMs = null }) {
  const isRep = scope === 'rep'

  const cards = [
    {
      title: isRep ? 'My Leads' : 'Total Leads',
      value: stats?.total_leads ?? '—',
      subtitle: isRep ? 'Assigned to you' : 'Indexed by +91 phone',
      icon: Users,
      accentClass: 'bg-indigo-500/10 border-indigo-500/25 text-indigo-300',
    },
    {
      title: isRep ? 'My Incoming' : 'Incoming Calls',
      value: stats?.incoming_calls ?? '—',
      subtitle: isRep
        ? `${stats?.fallback_calls ?? 0} fallback routed`
        : `${stats?.total_call_logs ?? stats?.total_calls ?? 0} total team calls`,
      icon: PhoneIncoming,
      accentClass: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300',
    },
    {
      title: isRep ? 'My Outgoing' : 'Outgoing Calls',
      value: stats?.outgoing_calls ?? '—',
      subtitle: isRep
        ? `Avg talk ${formatDuration(stats?.avg_duration_sec ?? 0)}`
        : `Team avg ${formatDuration(stats?.avg_duration_sec ?? 0)}`,
      icon: PhoneOutgoing,
      accentClass: 'bg-fuchsia-500/10 border-fuchsia-500/25 text-fuchsia-300',
    },
    {
      title: isRep ? 'My Handled Calls' : 'Lookup Latency',
      value: isRep
        ? stats?.total_call_logs ?? stats?.total_calls ?? '—'
        : lastLatencyMs != null
          ? `${lastLatencyMs} ms`
          : '< 50 ms',
      subtitle: isRep
        ? 'Your handled calls'
        : `${stats?.fallback_calls ?? 0} fallback · ${stats?.active_ws_clients ?? 1} WS live`,
      icon: Activity,
      accentClass: 'bg-amber-500/10 border-amber-500/25 text-amber-300',
    },
  ]

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <KpiCard key={card.title} {...card} />
      ))}
    </section>
  )
}
