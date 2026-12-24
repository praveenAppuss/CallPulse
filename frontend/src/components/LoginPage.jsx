import { useState } from 'react'
import { ArrowRight, KeyRound, Loader2, PhoneCall, ShieldCheck, UserRound } from 'lucide-react'
import FlowingWaves from './FlowingWaves.jsx'
import { apiRequest } from '../lib/config.js'

const DEMO_ACCOUNTS = [
  {
    key: 'admin',
    label: 'Continue as Admin',
    sublabel: 'Praveen MP',
    email: 'admin@callpulse.demo',
    password: 'admin123',
    icon: ShieldCheck,
  },
  {
    key: 'ananya',
    label: 'Sales Rep — Ananya',
    sublabel: 'ananya@callpulse.demo',
    email: 'ananya@callpulse.demo',
    password: 'rep123',
    icon: UserRound,
  },
  {
    key: 'sneha',
    label: 'Sales Rep — Sneha',
    sublabel: 'sneha@callpulse.demo',
    email: 'sneha@callpulse.demo',
    password: 'rep123',
    icon: UserRound,
  },
  {
    key: 'karthik',
    label: 'Sales Rep — Karthik',
    sublabel: 'karthik@callpulse.demo',
    email: 'karthik@callpulse.demo',
    password: 'rep123',
    icon: UserRound,
  },
]

/**
 * Dark monochrome 50/50 split-screen LoginPage wired to strict POST /api/auth/login validation.
 */
export default function LoginPage({ onLoginSuccess }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loadingMode, setLoadingMode] = useState(null)
  const [error, setError] = useState('')

  const performLogin = async ({ emailValue, passwordValue, mode }) => {
    setError('')
    setLoadingMode(mode)
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: emailValue,
          password: passwordValue,
        }),
      })
      onLoginSuccess(data)
    } catch (err) {
      setError(err.message || 'Invalid email or password.')
    } finally {
      setLoadingMode(null)
    }
  }

  const handleFormSubmit = (event) => {
    event.preventDefault()
    const cleanEmail = email.trim()
    if (!cleanEmail || !password) {
      setError('Please enter both your email address and password.')
      return
    }
    performLogin({
      emailValue: cleanEmail,
      passwordValue: password,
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
      <section className="relative flex flex-col items-center justify-center bg-[#09090B] px-6 py-10 sm:px-12">
        <div className="lg:hidden mb-8 flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-[#18181B] border border-[#27272A] flex items-center justify-center">
            <PhoneCall className="h-4 w-4 text-white" />
          </div>
          <span className="text-base font-semibold tracking-tight text-white">CallPulse</span>
        </div>

        <div className="w-full max-w-[400px]">
          <div className="text-center mb-7">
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
                placeholder="admin@callpulse.demo"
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
                placeholder="Enter your password"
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
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/[0.08]" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase tracking-[0.14em]">
              <span className="bg-[#09090B] px-3 text-zinc-500">Demo Access</span>
            </div>
          </div>

          {/* One-click Demo Buttons */}
          <div className="grid grid-cols-1 gap-2">
            {DEMO_ACCOUNTS.map((acct) => {
              const Icon = acct.icon
              return (
                <button
                  key={acct.key}
                  type="button"
                  disabled={loadingMode !== null}
                  onClick={() =>
                    performLogin({
                      emailValue: acct.email,
                      passwordValue: acct.password,
                      mode: acct.key,
                    })
                  }
                  className="group w-full flex items-center justify-between rounded-lg bg-[#18181B] border border-[#27272A] px-3.5 py-2 text-xs text-zinc-200 hover:border-zinc-500/80 hover:bg-[#1f1f23] hover:shadow-[0_0_20px_rgba(255,255,255,0.05)] transition disabled:opacity-60"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-3.5 w-3.5 text-zinc-400 group-hover:text-white transition" />
                    <span className="font-medium">{acct.label}</span>
                  </span>
                  {loadingMode === acct.key ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400" />
                  ) : (
                    <span className="text-[11px] text-zinc-500 group-hover:text-zinc-300 font-mono">
                      {acct.sublabel}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Subtle Credentials Hint */}
          <div className="mt-4 rounded-lg border border-white/[0.06] bg-[#121215] px-3.5 py-2.5 text-[11px] text-zinc-500">
            <div className="flex items-center gap-1.5 text-zinc-400 font-medium mb-1">
              <KeyRound className="h-3 w-3" />
              <span>Demo Credentials</span>
            </div>
            <p className="font-mono text-[10px] leading-relaxed">
              Admin: <span className="text-zinc-300">admin@callpulse.demo</span> /{' '}
              <span className="text-zinc-300">admin123</span>
              <br />
              Reps: <span className="text-zinc-300">ananya@</span> ·{' '}
              <span className="text-zinc-300">sneha@</span> ·{' '}
              <span className="text-zinc-300">karthik@callpulse.demo</span> /{' '}
              <span className="text-zinc-300">rep123</span>
            </p>
          </div>

          <p className="mt-6 text-center text-xs text-zinc-600">
            FastAPI • PostgreSQL • WebSockets • React
          </p>
        </div>
      </section>
    </div>
  )
}
