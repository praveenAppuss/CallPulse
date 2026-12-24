import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowRightLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Phone,
  PhoneIncoming,
  PhoneOff,
  PhoneOutgoing,
  UserCheck,
  UserPlus,
  X,
  Zap,
} from 'lucide-react'
import { apiRequest, getPipelineStyle } from '../lib/config.js'

const PIPELINE_OPTIONS = ['Webinar', 'Seminar', 'Meta Ads', 'College Data']
const RING_TIMEOUT_SECONDS = 20

function formatTalkTimer(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export default function IncomingCallPopup({
  callEvent,
  currentRep,
  onDismiss,
  onViewLead,
  onLeadCreated,
  onCallChanged,
}) {
  // Call lifecycle state: 'ringing' | 'active'
  const [callPhase, setCallPhase] = useState('ringing')
  const [ringCountdown, setRingCountdown] = useState(RING_TIMEOUT_SECONDS)
  const [talkSeconds, setTalkSeconds] = useState(0)
  const [actionBusy, setActionBusy] = useState(null) // 'accept' | 'reject' | 'end' | null
  const [actionError, setActionError] = useState('')
  const timeoutFiredRef = useRef(false)

  // Inline "Save as New Lead" state for unknown callers while on active call
  const [showSaveForm, setShowSaveForm] = useState(true)
  const [saveForm, setSaveForm] = useState({
    name: '',
    location: '',
    father_name: '',
    mother_name: '',
    pipeline: 'Meta Ads',
    notes: '',
  })
  const [savingLead, setSavingLead] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [savedLead, setSavedLead] = useState(null)
  const [activeCallId, setActiveCallId] = useState(null)

  const eventKey = callEvent
    ? `${callEvent.call_log_id || callEvent.normalized_phone}-${callEvent.routed_to || ''}-${callEvent.called_at || ''}`
    : ''

  useEffect(() => {
    setCallPhase('ringing')
    setRingCountdown(RING_TIMEOUT_SECONDS)
    setTalkSeconds(0)
    setActionError('')
    setActionBusy(null)
    setSavedLead(null)
    setSaveError('')
    setShowSaveForm(true)
    setSaveForm({
      name: '',
      location: '',
      father_name: '',
      mother_name: '',
      pipeline: 'Meta Ads',
      notes: '',
    })
    setActiveCallId(callEvent?.call_log_id || null)
    timeoutFiredRef.current = false
  }, [eventKey, callEvent?.call_log_id])

  const handleRejectOrTimeout = useCallback(
    async (reason = 'Rejected') => {
      if (!callEvent?.call_log_id) {
        onDismiss()
        return
      }
      setActionBusy('reject')
      setActionError('')
      try {
        const res = await apiRequest(`/api/calls/${callEvent.call_log_id}/reject`, {
          method: 'POST',
          body: JSON.stringify({
            rep_name: currentRep || callEvent.routed_to || 'Sales Rep',
            reason,
          }),
        })
        if (onCallChanged) onCallChanged(res)
        if (res.status === 'missed' || (res.routed_to && res.routed_to !== currentRep)) {
          onDismiss()
        }
      } catch (err) {
        setActionError(err.message || 'Failed to reject call.')
      } finally {
        setActionBusy(null)
      }
    },
    [callEvent, currentRep, onCallChanged, onDismiss],
  )

  // 20-second ring countdown for both existing leads and NEW_CALLER calls
  useEffect(() => {
    if (!callEvent || callPhase !== 'ringing') return undefined

    const timer = window.setInterval(() => {
      setRingCountdown((prev) => {
        if (prev <= 1) {
          if (!timeoutFiredRef.current) {
            timeoutFiredRef.current = true
            handleRejectOrTimeout('Ring timeout (20s)')
          }
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => window.clearInterval(timer)
  }, [callEvent, callPhase, handleRejectOrTimeout])

  // Live MM:SS talk timer while call is active
  useEffect(() => {
    if (!callEvent || callPhase !== 'active') return undefined
    const timer = window.setInterval(() => {
      setTalkSeconds((prev) => prev + 1)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [callEvent, callPhase])

  if (!callEvent) return null

  const isNewCaller = callEvent.status === 'NEW_CALLER' || !callEvent.found
  const pipelineStyle = getPipelineStyle(callEvent.pipeline)
  const countdownPct = Math.max(0, Math.min(100, (ringCountdown / RING_TIMEOUT_SECONDS) * 100))
  const isActive = callPhase === 'active'

  const handleAccept = async () => {
    if (!callEvent.call_log_id) {
      // Unknown caller without a persisted call_log row yet: start timer immediately
      setCallPhase('active')
      setTalkSeconds(0)
      return
    }
    setActionBusy('accept')
    setActionError('')
    try {
      await apiRequest(`/api/calls/${callEvent.call_log_id}/accept`, {
        method: 'POST',
        body: JSON.stringify({
          rep_name: currentRep || callEvent.routed_to || 'Sales Rep',
        }),
      })
      setCallPhase('active')
      setTalkSeconds(0)
      if (onCallChanged) onCallChanged()
    } catch (err) {
      setActionError(err.message || 'Failed to accept call.')
    } finally {
      setActionBusy(null)
    }
  }

  const handleSaveNewLeadMidCall = async (event) => {
    event.preventDefault()
    if (!saveForm.name.trim()) {
      setSaveError('Full name is required.')
      return
    }
    setSavingLead(true)
    setSaveError('')
    try {
      const created = await apiRequest('/api/leads', {
        method: 'POST',
        body: JSON.stringify({
          phone_number: callEvent.normalized_phone || callEvent.phone_number,
          name: saveForm.name.trim(),
          location: saveForm.location.trim() || null,
          father_name: saveForm.father_name.trim() || null,
          mother_name: saveForm.mother_name.trim() || null,
          pipeline: saveForm.pipeline,
          pipeline_notes:
            saveForm.notes.trim() || 'Saved while on active incoming call.',
          assigned_rep: currentRep || 'Ananya Menon',
          status: 'New',
        }),
      })

      // Log this active call against the newly created lead so End Call updates duration_sec
      const createdCall = await apiRequest('/api/calls', {
        method: 'POST',
        body: JSON.stringify({
          lead_id: created.id,
          direction: 'incoming',
          handled_by: currentRep || 'Ananya Menon',
          duration_sec: talkSeconds,
          status: 'answered',
          summary: `Active incoming call captured for new lead ${created.name}`,
        }),
      })

      setSavedLead(created)
      setActiveCallId(createdCall.id)
      setShowSaveForm(false)
      if (onLeadCreated) onLeadCreated(created)
      if (onCallChanged) onCallChanged()
    } catch (err) {
      setSaveError(err.message || 'Failed to save new lead.')
    } finally {
      setSavingLead(false)
    }
  }

  const handleEndCall = async () => {
    const targetCallId = activeCallId || callEvent.call_log_id
    if (!targetCallId) {
      onDismiss()
      return
    }
    setActionBusy('end')
    setActionError('')
    try {
      await apiRequest(`/api/calls/${targetCallId}/end`, {
        method: 'POST',
        body: JSON.stringify({
          duration_sec: talkSeconds,
          handled_by: currentRep || callEvent.routed_to || 'Sales Rep',
        }),
      })
      if (onCallChanged) onCallChanged()
      onDismiss()
    } catch (err) {
      setActionError(err.message || 'Failed to save call duration.')
    } finally {
      setActionBusy(null)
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
          isActive
            ? 'border-emerald-500/60 shadow-emerald-950/50'
            : isNewCaller
              ? 'border-amber-500/50 shadow-amber-950/40'
              : 'border-indigo-500/50 shadow-indigo-950/50'
        }`}
      >
        {/* Top Glowing Status Strip */}
        <div
          className={`flex items-center justify-between px-4 py-2.5 border-b ${
            isActive
              ? 'bg-emerald-500/15 border-emerald-500/30'
              : isNewCaller
                ? 'bg-amber-500/10 border-amber-500/20'
                : 'bg-indigo-500/10 border-indigo-500/20'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                  isActive ? 'bg-emerald-400' : isNewCaller ? 'bg-amber-400' : 'bg-indigo-400'
                }`}
              />
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  isActive ? 'bg-emerald-400' : isNewCaller ? 'bg-amber-400' : 'bg-indigo-400'
                }`}
              />
            </span>
            <span
              className={`text-xs font-semibold uppercase tracking-wider ${
                isActive ? 'text-emerald-300' : isNewCaller ? 'text-amber-300' : 'text-indigo-200'
              }`}
            >
              {isActive
                ? isNewCaller
                  ? 'Active Call • New Caller'
                  : 'Active Call • Connected'
                : isNewCaller
                  ? 'Incoming Call • New Caller'
                  : 'Incoming Call • Ringing'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isActive ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-mono font-semibold text-emerald-200 tabular-nums">
                {formatTalkTimer(talkSeconds)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-black/30 border border-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-300 tabular-nums">
                <Zap className="h-2.5 w-2.5 text-amber-400" />
                {callEvent.latency_ms ?? callEvent.lookup_ms ?? 0} ms
              </span>
            )}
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

        {/* 20-second Ring Countdown Bar */}
        {!isActive && (
          <div className="h-1 w-full bg-[#090D16]">
            <div
              className={`h-full transition-all duration-1000 linear ${
                ringCountdown <= 5 ? 'bg-rose-500' : isNewCaller ? 'bg-amber-500' : 'bg-indigo-500'
              }`}
              style={{ width: `${countdownPct}%` }}
            />
          </div>
        )}

        {/* Popup Body */}
        <div className="p-5 space-y-4">
          {callEvent.is_fallback && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300">
              <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" />
              <span>
                Fallback from {callEvent.original_rep || 'assigned rep'}
                {callEvent.routed_to ? ` → routed to ${callEvent.routed_to}` : ''}
              </span>
            </div>
          )}

          {isNewCaller ? (
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                <UserPlus className="h-5 w-5 text-amber-300" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-white">Unknown Caller</h3>
                  <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                    NEW CALLER
                  </span>
                </div>
                <p className="text-sm font-mono text-amber-300 tabular-nums mt-0.5">
                  {callEvent.normalized_phone || callEvent.phone_number}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isActive
                    ? 'Connected — you can save caller details while talking.'
                    : `No matching lead record found. Ring expires in ${ringCountdown}s.`}
                </p>
              </div>
            </div>
          ) : (
            <>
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
                    <span>{isActive ? 'Timer' : 'Ring'}</span>
                  </div>
                  <p className="mt-1 text-lg font-semibold text-white tabular-nums">
                    {isActive ? formatTalkTimer(talkSeconds) : `${ringCountdown}s`}
                  </p>
                </div>
              </div>
            </>
          )}

          {actionError && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-2.5 py-1.5">
              {actionError}
            </p>
          )}

          {/* Call Controls: Ringing (Accept / Reject) vs Active (Timer / End Call) */}
          {isActive ? (
            <div className="space-y-2.5">
              {/* Save as New Lead (mid-call) for unknown callers */}
              {isNewCaller && (
                <div className="rounded-xl border border-amber-500/30 bg-[#090D16] overflow-hidden">
                  {savedLead ? (
                    <div className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                      <span className="flex items-center gap-2 text-emerald-300 font-medium">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        Saved as {savedLead.name} ({savedLead.pipeline})
                      </span>
                      <button
                        type="button"
                        onClick={() => onViewLead(savedLead.id)}
                        className="text-indigo-400 hover:text-indigo-300 font-medium"
                      >
                        View
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowSaveForm((prev) => !prev)}
                        className="w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium text-amber-300 hover:bg-amber-500/10 transition"
                      >
                        <span className="flex items-center gap-1.5">
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>Save as New Lead (timer keeps running)</span>
                        </span>
                        {showSaveForm ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>

                      {showSaveForm && (
                        <form
                          onSubmit={handleSaveNewLeadMidCall}
                          className="border-t border-amber-500/20 p-3 space-y-2 max-h-60 overflow-y-auto"
                        >
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] text-slate-400 mb-0.5">
                                Full Name *
                              </label>
                              <input
                                type="text"
                                required
                                value={saveForm.name}
                                onChange={(e) =>
                                  setSaveForm((prev) => ({ ...prev, name: e.target.value }))
                                }
                                placeholder="Caller name"
                                className="w-full rounded-md border border-[#1E293B] bg-[#111827] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-500/60 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-400 mb-0.5">
                                Location
                              </label>
                              <input
                                type="text"
                                value={saveForm.location}
                                onChange={(e) =>
                                  setSaveForm((prev) => ({ ...prev, location: e.target.value }))
                                }
                                placeholder="City / Country"
                                className="w-full rounded-md border border-[#1E293B] bg-[#111827] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-500/60 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-400 mb-0.5">
                                Father&apos;s Name
                              </label>
                              <input
                                type="text"
                                value={saveForm.father_name}
                                onChange={(e) =>
                                  setSaveForm((prev) => ({ ...prev, father_name: e.target.value }))
                                }
                                placeholder="Father's name"
                                className="w-full rounded-md border border-[#1E293B] bg-[#111827] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-500/60 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-400 mb-0.5">
                                Mother&apos;s Name
                              </label>
                              <input
                                type="text"
                                value={saveForm.mother_name}
                                onChange={(e) =>
                                  setSaveForm((prev) => ({ ...prev, mother_name: e.target.value }))
                                }
                                placeholder="Mother's name"
                                className="w-full rounded-md border border-[#1E293B] bg-[#111827] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-500/60 focus:outline-none"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[10px] text-slate-400 mb-0.5">
                              Pipeline
                            </label>
                            <select
                              value={saveForm.pipeline}
                              onChange={(e) =>
                                setSaveForm((prev) => ({ ...prev, pipeline: e.target.value }))
                              }
                              className="w-full rounded-md border border-[#1E293B] bg-[#111827] px-2.5 py-1.5 text-xs text-white focus:border-amber-500/60 focus:outline-none"
                            >
                              {PIPELINE_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] text-slate-400 mb-0.5">
                              Notes
                            </label>
                            <input
                              type="text"
                              value={saveForm.notes}
                              onChange={(e) =>
                                setSaveForm((prev) => ({ ...prev, notes: e.target.value }))
                              }
                              placeholder="Enquiry notes..."
                              className="w-full rounded-md border border-[#1E293B] bg-[#111827] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-500/60 focus:outline-none"
                            />
                          </div>

                          {saveError && (
                            <p className="text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded px-2 py-1">
                              {saveError}
                            </p>
                          )}

                          <button
                            type="submit"
                            disabled={savingLead}
                            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition disabled:opacity-60"
                          >
                            {savingLead ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <UserPlus className="h-3.5 w-3.5" />
                            )}
                            <span>Save Lead</span>
                          </button>
                        </form>
                      )}
                    </>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5">
                <span className="text-xs font-medium text-emerald-300">Live Talk Duration</span>
                <span className="font-mono text-base font-bold text-white tabular-nums">
                  {formatTalkTimer(talkSeconds)}
                </span>
              </div>
              <button
                type="button"
                disabled={actionBusy !== null}
                onClick={handleEndCall}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-500 transition disabled:opacity-60"
              >
                {actionBusy === 'end' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <PhoneOff className="h-4 w-4" />
                )}
                <span>End Call &amp; Save Duration</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={actionBusy !== null}
                onClick={handleAccept}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 transition disabled:opacity-60 shadow-[0_0_20px_rgba(16,185,129,0.22)]"
              >
                {actionBusy === 'accept' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Phone className="h-4 w-4" />
                )}
                <span>Accept</span>
              </button>

              <button
                type="button"
                disabled={actionBusy !== null}
                onClick={() => handleRejectOrTimeout('Rejected')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-500 transition disabled:opacity-60"
              >
                {actionBusy === 'reject' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <PhoneOff className="h-4 w-4" />
                )}
                <span>Reject</span>
              </button>
            </div>
          )}

          {!isNewCaller && (
            <div className="flex items-center justify-between text-xs border-t border-[#1E293B] pt-3">
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <UserCheck className="h-3.5 w-3.5 text-indigo-400" />
                Last rep:{' '}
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
          )}
        </div>
      </div>
    </div>
  )
}
