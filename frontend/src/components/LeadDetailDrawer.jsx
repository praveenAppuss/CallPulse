import { useEffect, useState } from 'react'
import {
  Clock,
  Loader2,
  MapPin,
  PhoneIncoming,
  PhoneOutgoing,
  User,
  Users,
  X,
} from 'lucide-react'
import {
  apiRequest,
  formatDuration,
  formatTimestamp,
  getPipelineStyle,
} from '../lib/config.js'

export default function LeadDetailDrawer({ leadId, onClose }) {
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!leadId) {
      setDetail(null)
      return undefined
    }

    let cancelled = false
    setLoading(true)
    setError('')

    apiRequest(`/api/leads/${leadId}`)
      .then((data) => {
        if (!cancelled) setDetail(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load lead timeline.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [leadId])

  if (!leadId) return null

  const pipelineStyle = getPipelineStyle(detail?.pipeline)

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px] animate-fadeIn"
      />

      {/* Drawer */}
      <aside
        role="dialog"
        aria-label="Lead details and call timeline"
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[#1E293B] bg-[#090D16] shadow-2xl animate-slideInRight"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#1E293B] bg-[#111827] px-6 py-5">
          <div>
            {detail ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-white">{detail.name}</h2>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${pipelineStyle.badge}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${pipelineStyle.dot}`} />
                    {detail.pipeline}
                  </span>
                </div>
                <p className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
                  {detail.phone_number}
                </p>
              </>
            ) : (
              <h2 className="text-base font-semibold text-white">Lead Timeline</h2>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg border border-[#1E293B] bg-[#090D16] p-1.5 text-slate-400 hover:border-slate-600 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-2">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
              <span className="text-xs">Loading call timeline...</span>
            </div>
          ) : error ? (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
              {error}
            </div>
          ) : detail ? (
            <>
              {/* Profile Metadata Card */}
              <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-4 space-y-3">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      Location
                    </p>
                    <p className="mt-1 text-slate-200">{detail.location || '—'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <User className="h-3 w-3" />
                      Assigned Rep
                    </p>
                    <p className="mt-1 text-slate-200">{detail.assigned_rep || 'Unassigned'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      Father&apos;s Name
                    </p>
                    <p className="mt-1 text-slate-200">{detail.father_name || '—'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      Mother&apos;s Name
                    </p>
                    <p className="mt-1 text-slate-200">{detail.mother_name || '—'}</p>
                  </div>
                </div>

                {detail.pipeline_notes && (
                  <div className="border-t border-[#1E293B] pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      Pipeline Notes
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {detail.pipeline_notes}
                    </p>
                  </div>
                )}
              </div>

              {/* Call Totals */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-3">
                  <p className="text-[10px] uppercase tracking-wider text-emerald-400">Incoming</p>
                  <p className="mt-1 text-xl font-semibold text-white tabular-nums">
                    {detail.incoming_count}
                  </p>
                </div>
                <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-3">
                  <p className="text-[10px] uppercase tracking-wider text-indigo-400">Outgoing</p>
                  <p className="mt-1 text-xl font-semibold text-white tabular-nums">
                    {detail.outgoing_count}
                  </p>
                </div>
                <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-3">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">Total</p>
                  <p className="mt-1 text-xl font-semibold text-white tabular-nums">
                    {detail.total_calls}
                  </p>
                </div>
              </div>

              {/* Chronological Call Timeline */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                  Call Timeline
                </h3>

                {detail.call_logs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#1E293B] bg-[#111827]/50 p-6 text-center text-xs text-slate-500">
                    No calls logged yet for this lead.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {detail.call_logs.map((call) => {
                      const isIncoming = call.direction === 'incoming'
                      return (
                        <div
                          key={call.id}
                          className="rounded-xl border border-[#1E293B] bg-[#111827] p-3.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border ${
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
                              <div>
                                <p className="text-xs font-semibold capitalize text-white">
                                  {call.direction} call
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  Handled by{' '}
                                  <span className="text-slate-200">{call.handled_by}</span>
                                </p>
                              </div>
                            </div>

                            <span className="rounded border border-[#1E293B] bg-[#090D16] px-2 py-0.5 text-[10px] font-medium capitalize text-slate-300">
                              {call.status}
                            </span>
                          </div>

                          {call.summary && (
                            <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">
                              {call.summary}
                            </p>
                          )}

                          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 border-t border-[#1E293B]/60 pt-2">
                            <span>{formatTimestamp(call.called_at)}</span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-3 w-3" />
                              {formatDuration(call.duration_sec)}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </aside>
    </div>
  )
}
