import { useMemo, useState } from 'react'
import {
  Activity,
  ArrowRightLeft,
  Clock,
  PhoneIncoming,
  PhoneOutgoing,
} from 'lucide-react'
import { formatDuration, formatTimestamp, getPipelineStyle } from '../lib/config.js'

const OUTCOME_BADGES = {
  ringing: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  answered: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  completed: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300',
  rejected: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  missed: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
}

const FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'incoming', label: 'Incoming' },
  { id: 'outgoing', label: 'Outgoing' },
  { id: 'fallback', label: 'Fallback' },
  { id: 'answered', label: 'Answered' },
  { id: 'missed', label: 'Missed' },
]

export default function CallActivityFeed({
  calls = [],
  title = 'Call Activity Feed',
  subtitle = 'Live updates as calls are answered, routed, or ended.',
  showFilters = false,
  maxItems = null,
  onSelectLead,
}) {
  const [filter, setFilter] = useState('all')

  const filteredCalls = useMemo(() => {
    const base = calls.filter((call) => {
      if (filter === 'all') return true
      if (filter === 'incoming') return call.direction === 'incoming'
      if (filter === 'outgoing') return call.direction === 'outgoing'
      if (filter === 'fallback') return Boolean(call.is_fallback)
      const outcome = (call.outcome || call.status || '').toLowerCase()
      if (filter === 'answered') return outcome === 'answered' || outcome === 'completed'
      if (filter === 'missed') return outcome === 'missed' || outcome === 'rejected'
      return true
    })
    return maxItems ? base.slice(0, maxItems) : base
  }, [calls, filter, maxItems])

  return (
    <section className="rounded-2xl border border-[#1E293B] bg-[#111827] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg border border-indigo-500/25 bg-indigo-500/10 flex items-center justify-center shrink-0">
            <Activity className="h-4 w-4 text-indigo-300" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">{title}</h2>
            <p className="text-xs text-slate-400">{subtitle}</p>
          </div>
        </div>
        <span className="rounded-full border border-[#1E293B] bg-[#090D16] px-2.5 py-0.5 text-[11px] font-medium text-slate-400 tabular-nums">
          {filteredCalls.length} shown
        </span>
      </div>

      {showFilters && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#1E293B] bg-[#090D16]/40 px-5 py-3">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  active
                    ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-200'
                    : 'border-[#1E293B] bg-[#111827] text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      )}

      <div className="divide-y divide-[#1E293B]/70 max-h-[520px] overflow-y-auto">
        {filteredCalls.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-slate-500">
            No call activity matches the current filter.
          </div>
        ) : (
          filteredCalls.map((call) => {
            const isIncoming = call.direction === 'incoming'
            const outcomeKey = (call.outcome || call.status || 'completed').toLowerCase()
            const badgeClass =
              OUTCOME_BADGES[outcomeKey] || 'border-slate-600 bg-slate-800 text-slate-300'
            const pipelineStyle = getPipelineStyle(call.lead_pipeline)

            return (
              <div
                key={call.id}
                onClick={() => onSelectLead && call.lead_id && onSelectLead(call.lead_id)}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-800/30 cursor-pointer transition"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-lg border shrink-0 ${
                      isIncoming
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300'
                    }`}
                  >
                    {isIncoming ? (
                      <PhoneIncoming className="h-3.5 w-3.5" />
                    ) : (
                      <PhoneOutgoing className="h-3.5 w-3.5" />
                    )}
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-white truncate">
                        {call.lead_name || `Lead #${call.lead_id}`}
                      </span>
                      {call.lead_pipeline && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${pipelineStyle.badge}`}
                        >
                          {call.lead_pipeline}
                        </span>
                      )}
                      {call.is_fallback && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                          <ArrowRightLeft className="h-2.5 w-2.5" />
                          Fallback{call.original_rep ? ` from ${call.original_rep}` : ''}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400 truncate">
                      {call.summary || `${call.direction} call`}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Handled by <span className="text-slate-300">{call.handled_by}</span>
                      {' · '}
                      {formatTimestamp(call.called_at)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0 pl-11 sm:pl-0">
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 tabular-nums">
                    <Clock className="h-3 w-3" />
                    {formatDuration(call.duration_sec)}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${badgeClass}`}
                  >
                    {call.outcome || call.status}
                  </span>
                </div>
              </div>
            )
          })
        )}
      </div>
    </section>
  )
}
