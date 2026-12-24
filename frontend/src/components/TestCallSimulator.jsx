import { useState } from 'react'
import { ChevronDown, ChevronUp, FlaskConical, Loader2, PhoneCall, PhoneIncoming, Sparkles } from 'lucide-react'
import { apiRequest, getPipelineStyle } from '../lib/config.js'

const PIPELINE_DEMO_NUMBERS = [
  { pipeline: 'Webinar', label: 'Webinar', sampleName: 'Arjun Nair', phone: '+919847011201' },
  { pipeline: 'Seminar', label: 'Seminar', sampleName: 'Adithya Menon', phone: '+919846011908' },
  { pipeline: 'Meta Ads', label: 'Meta Ads', sampleName: 'Rohan Mathew', phone: '+919037011614' },
  { pipeline: 'College Data', label: 'College Data', sampleName: 'Nikhil Varghese', phone: '+919495011220' },
]

export default function TestCallSimulator({ currentRep, leads = [], onSimulated, defaultOpen = false }) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const [customPhone, setCustomPhone] = useState('+91 98479 99881')
  const [busyKey, setBusyKey] = useState(null)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const triggerCall = async (phone, key, label) => {
    setBusyKey(key)
    setError('')
    setFeedback('')
    try {
      const response = await apiRequest('/api/incoming-call', {
        method: 'POST',
        body: JSON.stringify({
          phone_number: phone,
          handled_by: currentRep || 'Ananya Menon',
          direction: 'incoming',
          status: 'ringing',
          duration_sec: 0,
          summary: `Simulated incoming call (${label}) via Test Call Simulator`,
        }),
      })
      const targetNote = response.routed_to
        ? response.is_fallback
          ? ` → fallback routed to ${response.routed_to}`
          : ` → routed to ${response.routed_to}`
        : ' → no available rep (missed)'
      setFeedback(
        response.found
          ? `Triggered ${response.name} (${response.pipeline})${targetNote} in ${response.latency_ms} ms`
          : `Triggered NEW_CALLER (${response.normalized_phone})${targetNote} in ${response.latency_ms} ms`,
      )
      if (onSimulated) onSimulated(response)
    } catch (err) {
      setError(err.message || 'Failed to trigger simulated call.')
    } finally {
      setBusyKey(null)
    }
  }

  const pickPhoneForPipeline = (pipeline, fallbackPhone) => {
    const matched = leads.find((lead) => lead.pipeline === pipeline)
    return matched ? { phone: matched.phone_number, name: matched.name } : { phone: fallbackPhone, name: '' }
  }

  const handleUnknownSubmit = (event) => {
    event.preventDefault()
    if (!customPhone.trim()) return
    triggerCall(customPhone.trim(), 'custom', 'Unknown / Custom Number')
  }

  return (
    <section className="rounded-2xl border border-[#1E293B] bg-[#111827] overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-slate-800/30 transition"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-8 w-8 rounded-lg border border-indigo-500/30 bg-indigo-500/10 flex items-center justify-center shrink-0">
            <FlaskConical className="h-4 w-4 text-indigo-300" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-white">
                Test Call Simulator (Demo Only)
              </h2>
              <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-indigo-300">
                Webhook Simulator
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate">
              Simulate a client calling the sales rep&apos;s phone to test screen-pop &amp; fallback routing.
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 rounded-lg border border-[#1E293B] bg-[#090D16] px-2.5 py-1 text-xs font-medium text-slate-300 shrink-0">
          <span>{isOpen ? 'Hide' : 'Open'}</span>
          {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-[#1E293B] p-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Pipeline Quick-Triggers */}
            <div className="lg:col-span-7">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 mb-2">
                Quick-Trigger Existing Lead by Pipeline
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {PIPELINE_DEMO_NUMBERS.map((item) => {
                  const style = getPipelineStyle(item.pipeline)
                  const target = pickPhoneForPipeline(item.pipeline, item.phone)
                  const isBusy = busyKey === item.pipeline
                  return (
                    <button
                      key={item.pipeline}
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => triggerCall(target.phone, item.pipeline, item.pipeline)}
                      className={`group flex flex-col items-start rounded-xl border border-[#1E293B] bg-[#090D16] p-3 text-left transition disabled:opacity-60 ${style.ring}`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
                        ) : (
                          <PhoneIncoming className="h-3.5 w-3.5 text-slate-500 group-hover:text-white transition" />
                        )}
                      </div>
                      <span className="mt-2 text-xs font-semibold text-white">{item.label}</span>
                      <span className="mt-0.5 text-[10px] text-slate-500 truncate w-full">
                        {target.name || item.sampleName}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Unknown / Custom Number Simulator */}
            <div className="lg:col-span-5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 mb-2">
                Simulate Unknown / Custom Number
              </p>
              <form onSubmit={handleUnknownSubmit} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={customPhone}
                  onChange={(e) => setCustomPhone(e.target.value)}
                  placeholder="+91 98479 99881"
                  className="flex-1 rounded-xl border border-[#1E293B] bg-[#090D16] px-3.5 py-2.5 text-xs font-mono text-white placeholder-slate-500 focus:border-indigo-500/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busyKey !== null}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 transition disabled:opacity-60 shrink-0 shadow-[0_0_20px_rgba(99,102,241,0.22)]"
                >
                  {busyKey === 'custom' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <PhoneCall className="h-3.5 w-3.5" />
                  )}
                  <span>Simulate Call</span>
                </button>
              </form>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Supports 10-digit, <code className="text-slate-400">+91</code>, spaces, or dashes.
              </p>
            </div>
          </div>

          {(feedback || error) && (
            <div
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                error
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                  : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>{error || feedback}</span>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
