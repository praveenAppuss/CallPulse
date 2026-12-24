import { useState } from 'react'
import { ArrowRight, Loader2, PhoneCall, ShieldCheck, UserRound } from 'lucide-react'
import FlowingWaves from './FlowingWaves.jsx'
import { apiRequest } from '../lib/config.js'

/**
 * Dark monochrome 50/50 split-screen LoginPage matching the Linear/Vercel aesthetic.
 */
export default function LoginPage({ onLoginSuccess }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loadingMode, setLoadingMode] = useState(null) // 'form' | 'rep' | 'admin' | null
  const [error, setError] = useState('')

  const performDemoLogin = async ({ name, emailValue, role, mode }) => {
    setError('')
    setLoadingMode(mode)
    try {
      const data = await apiRequest('/api/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email: emailValue,
          role,
        }),
      })
      onLoginSuccess(data)
    } catch (err) {
      setError(err.message || 'Unable to sign in. Ensure the CallPulse API is running.')
    } finally {
      setLoadingMode(null)
    }
  }

  const handleFormSubmit = (event) => {
    event.preventDefault()
    const cleanEmail = email.trim()
    if (!cleanEmail) {
      setError('Please enter your work email to continue.')
      return
    }
    performDemoLogin({
      emailValue: cleanEmail,
      role: 'Sales Rep',
      mode: 'form',
    })
  }

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-[#09090B] text-zinc-100">
      {/* Left Panel: Matte Charcoal with Flowing Silver Contour Waves */}
      <section
        className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#111111] p-12 xl:p-16"
        style={{ borderRight: '1px solid rgba(255, 255, 255, 0.08)' }}
      >
        <FlowingWaves />

        {/* Brand Mark */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-zinc-900/90 border border-white/10 flex items-center justify-center shadow-lg">
            <PhoneCall className="h-4 w-4 text-white" />
          </div>
          <div>
            <span className="text-base font-semibold tracking-tight text-white">CallPulse</span>
            <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
              Sales Call Intelligence
            </p>
          </div>
        </div>

        {/* Bottom-left Editorial Quote */}
        <div className="relative z-10 max-w-lg pb-2">
          <blockquote className="text-[28px] xl:text-[32px] font-medium leading-[1.24] tracking-[-0.025em] text-white">
            “Know every caller before you say hello. Turn incoming calls into instant context.”
          </blockquote>
          <p className="mt-4 text-sm text-zinc-400 leading-relaxed">
            Real-time lead intelligence for high-velocity sales teams.
          </p>
        </div>
      </section>

      {/* Right Panel: Obsidian Sign-In Card */}
      <section className="relative flex flex-col items-center justify-center bg-[#09090B] px-6 py-12 sm:px-12">
        {/* Mobile Brand Header */}
        <div className="lg:hidden mb-10 flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-[#18181B] border border-[#27272A] flex items-center justify-center">
            <PhoneCall className="h-4 w-4 text-white" />
          </div>
          <span className="text-base font-semibold tracking-tight text-white">CallPulse</span>
        </div>

        <div className="w-full max-w-[380px]">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-semibold tracking-[-0.03em] text-white">Welcome Back</h1>
            <p className="mt-2 text-sm text-zinc-400">
              Sign in to continue to your dashboard.
            </p>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-zinc-400 mb-1.5"
              >
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="ananya.menon@callpulse.demo"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg bg-[#18181B] border border-[#27272A] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400/30 transition"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-zinc-400 mb-1.5"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg bg-[#18181B] border border-[#27272A] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400/30 transition"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loadingMode !== null}
              className="w-full mt-1 inline-flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-zinc-950 hover:bg-zinc-200 transition disabled:opacity-60 disabled:cursor-not-allowed shadow-[0_0_24px_rgba(255,255,255,0.08)]"
            >
              {loadingMode === 'form' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-7">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/[0.08]" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase tracking-[0.14em]">
              <span className="bg-[#09090B] px-3 text-zinc-500">Demo Access</span>
            </div>
          </div>

          {/* One-click Demo Buttons */}
          <div className="grid grid-cols-1 gap-2.5">
            <button
              type="button"
              disabled={loadingMode !== null}
              onClick={() =>
                performDemoLogin({
                  name: 'Ananya Menon',
                  emailValue: 'ananya.menon@callpulse.demo',
                  role: 'Sales Rep',
                  mode: 'rep',
                })
              }
              className="group w-full flex items-center justify-between rounded-lg bg-[#18181B] border border-[#27272A] px-4 py-2.5 text-sm text-zinc-200 hover:border-zinc-500/80 hover:bg-[#1f1f23] hover:shadow-[0_0_20px_rgba(255,255,255,0.05)] transition disabled:opacity-60"
            >
              <span className="flex items-center gap-2.5">
                <UserRound className="h-4 w-4 text-zinc-400 group-hover:text-white transition" />
                <span>Continue as Sales Rep</span>
              </span>
              {loadingMode === 'rep' ? (
                <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
              ) : (
                <span className="text-[11px] font-medium text-zinc-500 group-hover:text-zinc-300">
                  Ananya Menon
                </span>
              )}
            </button>

            <button
              type="button"
              disabled={loadingMode !== null}
              onClick={() =>
                performDemoLogin({
                  name: 'Praveen MP',
                  emailValue: 'admin@callpulse.demo',
                  role: 'Admin',
                  mode: 'admin',
                })
              }
              className="group w-full flex items-center justify-between rounded-lg bg-[#18181B] border border-[#27272A] px-4 py-2.5 text-sm text-zinc-200 hover:border-zinc-500/80 hover:bg-[#1f1f23] hover:shadow-[0_0_20px_rgba(255,255,255,0.05)] transition disabled:opacity-60"
            >
              <span className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-zinc-400 group-hover:text-white transition" />
                <span>Continue as Admin</span>
              </span>
              {loadingMode === 'admin' ? (
                <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
              ) : (
                <span className="text-[11px] font-medium text-zinc-500 group-hover:text-zinc-300">
                  Full Access
                </span>
              )}
            </button>
          </div>

          <p className="mt-8 text-center text-xs text-zinc-600">
            FastAPI • PostgreSQL • WebSockets • React
          </p>
        </div>
      </section>
    </div>
  )
}
