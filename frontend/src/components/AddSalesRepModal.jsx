import { useState } from 'react'
import { Loader2, UserPlus, X } from 'lucide-react'
import { apiRequest } from '../lib/config.js'

export default function AddSalesRepModal({ isOpen, onClose, onCreated }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  if (!isOpen) return null

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!name.trim() || !email.trim() || !password) {
      setError('Full name, email ID, and password are required.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const created = await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          role: 'rep',
          availability: 'available',
        }),
      })
      setName('')
      setEmail('')
      setPassword('')
      if (onCreated) onCreated(created)
      onClose()
    } catch (err) {
      setError(err.message || 'Failed to create sales rep.')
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
        aria-label="Add sales rep"
        className="relative z-10 w-full max-w-md rounded-2xl border border-[#1E293B] bg-[#111827] shadow-2xl overflow-hidden animate-slideInUp"
      >
        <div className="flex items-center justify-between border-b border-[#1E293B] px-6 py-4 bg-[#090D16]/60">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg border border-indigo-500/30 bg-indigo-500/15 flex items-center justify-center">
              <UserPlus className="h-4 w-4 text-indigo-300" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Add Sales Rep</h2>
              <p className="text-[11px] text-slate-400">
                Creates a login account ready for immediate call routing.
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
          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Meera Nair"
              className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Email ID *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="meera@callpulse.demo"
              className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Password *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500/60 focus:outline-none"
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
              <span>Create Sales Rep</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
