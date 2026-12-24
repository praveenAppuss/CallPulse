import { useState } from 'react'
import {
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  PhoneIncoming,
  PhoneOutgoing,
  UserCheck,
  UserPlus,
  X,
  Zap,
} from 'lucide-react'
import { apiRequest, getPipelineStyle } from '../lib/config.js'

const PIPELINE_OPTIONS = ['Webinar', 'Seminar', 'Meta Ads', 'College Data']

export default function IncomingCallPopup({
  callEvent,
  currentRep,
  onDismiss,
  onViewLead,
  onLeadCreated,
}) {
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [pipeline, setPipeline] = useState('Meta Ads')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  if (!callEvent) return null

  const isNewCaller = callEvent.status === 'NEW_CALLER' || !callEvent.found
  const pipelineStyle = getPipelineStyle(callEvent.pipeline)

  const handleQuickSave = async (event) => {
    event.preventDefault()
    if (!name.trim()) {
      setSaveError('Caller name is required.')
      return
    }
    setSaving(true)
    setSaveError('')
    try {
      const created = await apiRequest('/api/leads', {
        method: 'POST',
        body: JSON.stringify({
          phone_number: callEvent.normalized_phone || callEvent.phone_number,
          name: name.trim(),
          location: location.trim() || null,
          pipeline,
          pipeline_notes: notes.trim() || 'Quick-saved from live incoming call pop-up.',
          assigned_rep: currentRep || 'Sales Rep',
          status: 'New',
        }),
      })

      // Log this incoming call against the newly created lead
      await apiRequest('/api/calls', {
        method: 'POST',
        body: JSON.stringify({
          lead_id: created.id,
          direction: 'incoming',
          handled_by: currentRep || 'Sales Rep',
          duration_sec: 0,
          status: 'ringing',
          summary: 'First incoming call captured via CallPulse pop-up.',
        }),
      })

      onLeadCreated(created)
      onDismiss()
    } catch (err) {
      setSaveError(err.message || 'Failed to save lead.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-live="assertive"
      aria-label="Incoming call alert"
      className="fixed bottom-5 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-md animate-slideInUp"
    >
      <div
        className={`overflow-hidden rounded-2xl border bg-[#111827] shadow-2xl ${
          isNewCaller
            ? 'border-amber-500/50 shadow-amber-950/40'
            : 'border-indigo-500/50 shadow-indigo-950/50'
        }`}
      >
        {/* Top Glowing Status Strip */}
        <div
          className={`flex items-center justify-between px-4 py-2.5 border-b ${
            isNewCaller
              ? 'bg-amber-500/10 border-amber-500/20'
              : 'bg-emerald-500/10 border-emerald-500/20'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                  isNewCaller ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
              />
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  isNewCaller ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
              />
            </span>
            <span
              className={`text-xs font-semibold uppercase tracking-wider ${
                isNewCaller ? 'text-amber-300' : 'text-emerald-300'
              }`}
            >
              {isNewCaller ? 'Incoming Call • New Caller' : 'Incoming Call • Matched Lead'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/30 border border-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-300 tabular-nums">
              <Zap className="h-2.5 w-2.5 text-amber-400" />
              {callEvent.latency_ms ?? callEvent.lookup_ms ?? 0} ms
            </span>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss call alert"
              className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Popup Body */}
        {isNewCaller ? (
          <div className="p-5">
            <div className="flex items-start gap-3 mb-4">
              <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                <UserPlus className="h-5 w-5 text-amber-300" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">Unknown Number</h3>
                <p className="text-sm font-mono text-amber-300 tabular-nums">
                  {callEvent.normalized_phone || callEvent.phone_number}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  No existing lead record found. Quick-save to create a lead instantly.
                </p>
              </div>
            </div>

            <form onSubmit={handleQuickSave} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Caller name"
                    className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-500/60 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Kochi, Kerala"
                    className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-500/60 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Source Pipeline
                </label>
                <select
                  value={pipeline}
                  onChange={(e) => setPipeline(e.target.value)}
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white focus:border-amber-500/60 focus:outline-none"
                >
                  {PIPELINE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Quick Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Course interest, callback time..."
                  className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-500/60 focus:outline-none"
                />
              </div>

              {saveError && (
                <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-2.5 py-1.5">
                  {saveError}
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
                <span>Save Lead & Log Call</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold tracking-tight text-white">
                  {callEvent.name}
                </h3>
                <p className="text-xs font-mono text-slate-300 mt-0.5 tabular-nums">
                  {callEvent.normalized_phone || callEvent.phone_number}
                </p>
                {callEvent.location && (
                  <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-400">
                    <MapPin className="h-3 w-3 text-slate-500" />
                    {callEvent.location}
                  </p>
                )}
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium shrink-0 ${pipelineStyle.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${pipelineStyle.dot}`} />
                {callEvent.pipeline}
              </span>
            </div>

            {callEvent.pipeline_notes && (
              <div className="rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Pipeline Notes
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {callEvent.pipeline_notes}
                </p>
              </div>
            )}

            {/* Incoming / Outgoing Counters */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2">
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-emerald-400">
                  <PhoneIncoming className="h-3 w-3" />
                  <span>Incoming</span>
                </div>
                <p className="mt-1 text-lg font-semibold text-white tabular-nums">
                  {callEvent.incoming_count ?? 0}
                </p>
              </div>

              <div className="rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2">
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-indigo-400">
                  <PhoneOutgoing className="h-3 w-3" />
                  <span>Outgoing</span>
                </div>
                <p className="mt-1 text-lg font-semibold text-white tabular-nums">
                  {callEvent.outgoing_count ?? 0}
                </p>
              </div>

              <div className="rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2">
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-400">
                  <Clock className="h-3 w-3" />
                  <span>Lookup</span>
                </div>
                <p className="mt-1 text-lg font-semibold text-white tabular-nums">
                  {callEvent.lookup_ms ?? 0}
                  <span className="text-[10px] font-normal text-slate-400 ml-0.5">ms</span>
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs border-t border-[#1E293B] pt-3">
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <UserCheck className="h-3.5 w-3.5 text-indigo-400" />
                Last handled by:{' '}
                <strong className="font-medium text-slate-200">
                  {callEvent.last_handler || callEvent.handled_by || 'Unassigned'}
                </strong>
              </span>

              {callEvent.lead_id && (
                <button
                  type="button"
                  onClick={() => onViewLead(callEvent.lead_id)}
                  className="inline-flex items-center gap-1 font-medium text-indigo-400 hover:text-indigo-300 transition"
                >
                  <span>Full Timeline</span>
                  <ExternalLink className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
