import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowRightLeft,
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
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [pipeline, setPipeline] = useState('Meta Ads')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  // Call lifecycle state: 'ringing' | 'active'
  const [callPhase, setCallPhase] = useState('ringing')
  const [ringCountdown, setRingCountdown] = useState(RING_TIMEOUT_SECONDS)
  const [talkSeconds, setTalkSeconds] = useState(0)
  const [actionBusy, setActionBusy] = useState(null) // 'accept' | 'reject' | 'end' | null
  const [actionError, setActionError] = useState('')
  const timeoutFiredRef = useRef(false)

  const eventKey = callEvent
    ? `${callEvent.call_log_id || callEvent.normalized_phone}-${callEvent.routed_to || ''}-${callEvent.called_at || ''}`
    : ''

  // Reset phase & countdown whenever a new incoming call event arrives
  useEffect(() => {
    setCallPhase('ringing')
    setRingCountdown(RING_TIMEOUT_SECONDS)
    setTalkSeconds(0)
    setActionError('')
    setActionBusy(null)
    timeoutFiredRef.current = false
  }, [eventKey])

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
        if (res.status === 'missed') {
          onDismiss()
        } else if (res.routed_to && res.routed_to !== currentRep) {
          // Handed off to another rep via fallback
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

  // 20-second ring countdown timer (auto-triggers fallback on timeout)
  useEffect(() => {
    if (!callEvent || callPhase !== 'ringing') return undefined
    const isNewCaller = callEvent.status === 'NEW_CALLER' || !callEvent.found
    if (isNewCaller) return undefined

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

  const handleAccept = async () => {
    if (!callEvent.call_log_id) {
      setCallPhase('active')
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

  const handleEndCall = async () => {
    if (!callEvent.call_log_id) {
      onDismiss()
      return
    }
    setActionBusy('end')
    setActionError('')
    try {
      await apiRequest(`/api/calls/${callEvent.call_log_id}/end`, {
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
          assigned_rep: currentRep || 'Ananya Menon',
          status: 'New',
        }),
      })

      await apiRequest('/api/calls', {
        method: 'POST',
        body: JSON.stringify({
          lead_id: created.id,
          direction: 'incoming',
          handled_by: currentRep || 'Ananya Menon',
          duration_sec: 0,
          status: 'answered',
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

  const isActive = callPhase === 'active'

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
            : isActive
              ? 'border-emerald-500/60 shadow-emerald-950/50'
              : 'border-indigo-500/50 shadow-indigo-950/50'
        }`}
      >
        {/* Top Glowing Status Strip */}
        <div
          className={`flex items-center justify-between px-4 py-2.5 border-b ${
            isNewCaller
              ? 'bg-amber-500/10 border-amber-500/20'
              : isActive
                ? 'bg-emerald-500/15 border-emerald-500/30'
                : 'bg-indigo-500/10 border-indigo-500/20'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                  isNewCaller ? 'bg-amber-400' : isActive ? 'bg-emerald-400' : 'bg-indigo-400'
                }`}
              />
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  isNewCaller ? 'bg-amber-400' : isActive ? 'bg-emerald-400' : 'bg-indigo-400'
                }`}
              />
            </span>
            <span
              className={`text-xs font-semibold uppercase tracking-wider ${
                isNewCaller ? 'text-amber-300' : isActive ? 'text-emerald-300' : 'text-indigo-200'
              }`}
            >
              {isNewCaller
                ? 'Incoming Call • New Caller'
                : isActive
                  ? 'Active Call • Connected'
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
        {!isNewCaller && !isActive && (
          <div className="h-1 w-full bg-[#090D16]">
            <div
              className={`h-full transition-all duration-1000 linear ${
                ringCountdown <= 5 ? 'bg-rose-500' : 'bg-indigo-500'
              }`}
              style={{ width: `${countdownPct}%` }}
            />
          </div>
        )}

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
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UserPlus className="h-3.5 w-3.5" />
                )}
                <span>Save Lead & Log Call</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            {/* Fallback Badge */}
            {callEvent.is_fallback && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300">
                <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Fallback from {callEvent.original_rep || 'assigned rep'}
                  {callEvent.routed_to ? ` → routed to ${callEvent.routed_to}` : ''}
                </span>
              </div>
            )}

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
                  <span>{isActive ? 'Timer' : 'Ring'}</span>
                </div>
                <p className="mt-1 text-lg font-semibold text-white tabular-nums">
                  {isActive ? formatTalkTimer(talkSeconds) : `${ringCountdown}s`}
                </p>
              </div>
            </div>

            {actionError && (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-2.5 py-1.5">
                {actionError}
              </p>
            )}

            {/* Action Buttons: Ringing (Accept / Reject) vs Active (End Call) */}
            {isActive ? (
              <div className="space-y-2.5">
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
          </div>
        )}
      </div>
    </div>
  )
}
