import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Pencil,
  PhoneIncoming,
  PhoneOutgoing,
  Save,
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

const PIPELINE_OPTIONS = ['Webinar', 'Seminar', 'Meta Ads', 'College Data']
const STATUS_OPTIONS = ['New', 'Interested', 'Follow-up', 'Enrolled', 'Not Interested']

export default function LeadDetailDrawer({
  leadId,
  isAdmin = false,
  reps = [],
  onClose,
  onLeadUpdated,
}) {
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [toastMessage, setToastMessage] = useState('')

  const [editForm, setEditForm] = useState({
    name: '',
    phone_number: '',
    location: '',
    father_name: '',
    mother_name: '',
    pipeline: 'Webinar',
    pipeline_notes: '',
    status: 'New',
    assigned_rep: '',
  })

  const populateForm = (data) => {
    setEditForm({
      name: data.name || '',
      phone_number: data.phone_number || '',
      location: data.location || '',
      father_name: data.father_name || '',
      mother_name: data.mother_name || '',
      pipeline: data.pipeline || 'Webinar',
      pipeline_notes: data.pipeline_notes || '',
      status: data.status || 'New',
      assigned_rep: data.assigned_rep || '',
    })
  }

  useEffect(() => {
    if (!leadId) {
      setDetail(null)
      setIsEditing(false)
      setToastMessage('')
      return undefined
    }

    let cancelled = false
    setLoading(true)
    setError('')
    setIsEditing(false)
    setSaveError('')
    setToastMessage('')

    apiRequest(`/api/leads/${leadId}`)
      .then((data) => {
        if (!cancelled) {
          setDetail(data)
          populateForm(data)
        }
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

  const handleSaveEdit = async (event) => {
    event.preventDefault()
    if (!editForm.name.trim()) {
      setSaveError('Lead name is required.')
      return
    }
    setSaving(true)
    setSaveError('')
    try {
      const payload = {
        name: editForm.name.trim(),
        phone_number: editForm.phone_number.trim(),
        location: editForm.location.trim() || null,
        father_name: editForm.father_name.trim() || null,
        mother_name: editForm.mother_name.trim() || null,
        pipeline: editForm.pipeline,
        pipeline_notes: editForm.pipeline_notes.trim() || null,
        status: editForm.status,
      }
      if (isAdmin) {
        payload.assigned_rep = editForm.assigned_rep || null
      }

      const updated = await apiRequest(`/api/leads/${leadId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      })

      const merged = { ...detail, ...updated }
      setDetail(merged)
      populateForm(merged)
      setIsEditing(false)
      setToastMessage('Lead updated and synced live.')
      if (onLeadUpdated) onLeadUpdated(updated)
      window.setTimeout(() => setToastMessage(''), 3200)
    } catch (err) {
      setSaveError(err.message || 'Failed to update lead.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px] animate-fadeIn"
      />

      <aside
        role="dialog"
        aria-label="Lead details and call timeline"
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[#1E293B] bg-[#090D16] shadow-2xl animate-slideInRight"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#1E293B] bg-[#111827] px-6 py-5">
          <div className="min-w-0">
            {detail ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-white truncate">{detail.name}</h2>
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

          <div className="flex items-center gap-2 shrink-0">
            {detail && (
              <button
                type="button"
                onClick={() => {
                  setIsEditing((prev) => !prev)
                  setSaveError('')
                  if (detail) populateForm(detail)
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  isEditing
                    ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-200'
                    : 'border-[#1E293B] bg-[#090D16] text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{isEditing ? 'Cancel' : 'Edit Lead'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="rounded-lg border border-[#1E293B] bg-[#090D16] p-1.5 text-slate-400 hover:border-slate-600 hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Success Toast */}
        {toastMessage && (
          <div className="mx-6 mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300 animate-fadeIn">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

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
              {isEditing ? (
                <form
                  onSubmit={handleSaveEdit}
                  className="rounded-xl border border-indigo-500/35 bg-[#111827] p-4 space-y-3"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                    Edit Lead Details
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-medium text-slate-400 mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={editForm.name}
                        onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                        className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-1.5 text-xs text-white focus:border-indigo-500/60 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-slate-400 mb-1">
                        Phone Number
                      </label>
                      <input
                        type="text"
                        value={editForm.phone_number}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, phone_number: e.target.value }))
                        }
                        className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-1.5 text-xs font-mono text-white focus:border-indigo-500/60 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-slate-400 mb-1">
                        Location
                      </label>
                      <input
                        type="text"
                        value={editForm.location}
                        onChange={(e) => setEditForm((p) => ({ ...p, location: e.target.value }))}
                        className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-1.5 text-xs text-white focus:border-indigo-500/60 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-slate-400 mb-1">
                        Status
                      </label>
                      <select
                        value={editForm.status}
                        onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value }))}
                        className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-1.5 text-xs text-white focus:border-indigo-500/60 focus:outline-none"
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-slate-400 mb-1">
                        Father&apos;s Name
                      </label>
                      <input
                        type="text"
                        value={editForm.father_name}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, father_name: e.target.value }))
                        }
                        className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-1.5 text-xs text-white focus:border-indigo-500/60 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-slate-400 mb-1">
                        Mother&apos;s Name
                      </label>
                      <input
                        type="text"
                        value={editForm.mother_name}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, mother_name: e.target.value }))
                        }
                        className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-1.5 text-xs text-white focus:border-indigo-500/60 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-slate-400 mb-1">
                        Pipeline
                      </label>
                      <select
                        value={editForm.pipeline}
                        onChange={(e) => setEditForm((p) => ({ ...p, pipeline: e.target.value }))}
                        className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-1.5 text-xs text-white focus:border-indigo-500/60 focus:outline-none"
                      >
                        {PIPELINE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    {isAdmin && (
                      <div>
                        <label className="block text-[10px] font-medium text-slate-400 mb-1">
                          Assigned Rep (Admin Only)
                        </label>
                        <select
                          value={editForm.assigned_rep}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, assigned_rep: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-1.5 text-xs text-white focus:border-indigo-500/60 focus:outline-none"
                        >
                          <option value="">Unassigned</option>
                          {reps.map((rep) => (
                            <option key={rep.id} value={rep.name}>
                              {rep.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[10px] font-medium text-slate-400 mb-1">
                      Pipeline Notes
                    </label>
                    <textarea
                      rows={3}
                      value={editForm.pipeline_notes}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, pipeline_notes: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-1.5 text-xs text-white focus:border-indigo-500/60 focus:outline-none resize-none"
                    />
                  </div>

                  {saveError && (
                    <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-2.5 py-1.5">
                      {saveError}
                    </p>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-1.5 text-xs text-slate-300 hover:text-white transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition disabled:opacity-60"
                    >
                      {saving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      <span>Save Changes</span>
                    </button>
                  </div>
                </form>
              ) : (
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
              )}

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
