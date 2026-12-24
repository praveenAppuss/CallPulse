import { useState } from 'react'
import { Loader2, UserPlus, X } from 'lucide-react'
import { apiRequest } from '../lib/config.js'

const PIPELINE_OPTIONS = ['Webinar', 'Seminar', 'Meta Ads', 'College Data']
const STATUS_OPTIONS = ['New', 'Interested', 'Follow-up', 'Enrolled', 'Not Interested']

export default function CreateLeadModal({ isOpen, reps = [], onClose, onCreated }) {
  const [form, setForm] = useState({
    name: '',
    phone_number: '',
    location: '',
    father_name: '',
    mother_name: '',
    pipeline: 'Webinar',
    pipeline_notes: '',
    status: 'New',
    assigned_rep: reps[0]?.name || 'Ananya Menon',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  if (!isOpen) return null

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!form.name.trim() || !form.phone_number.trim()) {
      setError('Name and phone number are required.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const created = await apiRequest('/api/leads', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          phone_number: form.phone_number.trim(),
          location: form.location.trim() || null,
          father_name: form.father_name.trim() || null,
          mother_name: form.mother_name.trim() || null,
          pipeline: form.pipeline,
          pipeline_notes: form.pipeline_notes.trim() || null,
          status: form.status,
          assigned_rep: form.assigned_rep || null,
        }),
      })
      setForm({
        name: '',
        phone_number: '',
        location: '',
        father_name: '',
        mother_name: '',
        pipeline: 'Webinar',
        pipeline_notes: '',
        status: 'New',
        assigned_rep: reps[0]?.name || 'Ananya Menon',
      })
      onCreated(created)
      onClose()
    } catch (err) {
      setError(err.message || 'Failed to create lead.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px] animate-fadeIn"
      />

      <div
        role="dialog"
        aria-label="Create new lead"
        className="relative z-10 w-full max-w-xl rounded-2xl border border-[#1E293B] bg-[#111827] shadow-2xl overflow-hidden animate-slideInUp"
      >
        <div className="flex items-center justify-between border-b border-[#1E293B] px-6 py-4 bg-[#090D16]/60">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg border border-indigo-500/30 bg-indigo-500/15 flex items-center justify-center">
              <UserPlus className="h-4 w-4 text-indigo-300" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Create New Lead</h2>
              <p className="text-[11px] text-slate-400">
                Add full enquiry details and assign a sales representative.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="e.g. Amal Krishnan"
                className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Phone Number *
              </label>
              <input
                type="text"
                required
                value={form.phone_number}
                onChange={(e) => updateField('phone_number', e.target.value)}
                placeholder="+91 98470 55667"
                className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs font-mono text-white placeholder-slate-500 focus:border-indigo-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Location
              </label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => updateField('location', e.target.value)}
                placeholder="Kochi, Kerala"
                className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Assigned Rep
              </label>
              <select
                value={form.assigned_rep}
                onChange={(e) => updateField('assigned_rep', e.target.value)}
                className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white focus:border-indigo-500/60 focus:outline-none"
              >
                {reps.length > 0 ? (
                  reps.map((rep) => (
                    <option key={rep.id} value={rep.name}>
                      {rep.name} ({rep.availability.replace('_', ' ')})
                    </option>
                  ))
                ) : (
                  <>
                    <option value="Ananya Menon">Ananya Menon</option>
                    <option value="Sneha Raj">Sneha Raj</option>
                    <option value="Karthik Varma">Karthik Varma</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Father&apos;s Name
              </label>
              <input
                type="text"
                value={form.father_name}
                onChange={(e) => updateField('father_name', e.target.value)}
                placeholder="Father's full name"
                className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Mother&apos;s Name
              </label>
              <input
                type="text"
                value={form.mother_name}
                onChange={(e) => updateField('mother_name', e.target.value)}
                placeholder="Mother's full name"
                className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Source Pipeline
              </label>
              <select
                value={form.pipeline}
                onChange={(e) => updateField('pipeline', e.target.value)}
                className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white focus:border-indigo-500/60 focus:outline-none"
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
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => updateField('status', e.target.value)}
                className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white focus:border-indigo-500/60 focus:outline-none"
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Pipeline Notes
            </label>
            <textarea
              rows={3}
              value={form.pipeline_notes}
              onChange={(e) => updateField('pipeline_notes', e.target.value)}
              placeholder="Webinar feedback, preferred batch timings, scholarship interest..."
              className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500/60 focus:outline-none resize-none"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#1E293B]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#1E293B] bg-[#090D16] px-4 py-2 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-white transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <UserPlus className="h-3.5 w-3.5" />
              )}
              <span>Create Lead</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
