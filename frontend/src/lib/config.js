const DEFAULT_API_URL = 'http://127.0.0.1:8000'

/**
 * Normalize the backend API base URL from Vite env (no trailing slash).
 */
export const API_BASE_URL = (import.meta.env.VITE_API_URL || DEFAULT_API_URL).replace(/\/+$/, '')

/**
 * Automatically derive the WebSocket endpoint URL (`ws://` or `wss://`)
 * from API_BASE_URL so local dev and HTTPS/Vercel deployments work seamlessly.
 */
export function getWebSocketUrl(path = '/ws/calls') {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  try {
    const parsed = new URL(API_BASE_URL)
    const wsProtocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${wsProtocol}//${parsed.host}${normalizedPath}`
  } catch {
    const fallbackProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${fallbackProtocol}//${window.location.host}${normalizedPath}`
  }
}

export const WS_CALLS_URL = getWebSocketUrl('/ws/calls')

/**
 * Lightweight fetch wrapper targeting the CallPulse FastAPI backend.
 */
export async function apiRequest(endpoint, options = {}) {
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  })

  if (!response.ok) {
    let message = `Request failed (${response.status})`
    try {
      const errorData = await response.json()
      if (errorData?.detail) {
        message = typeof errorData.detail === 'string'
          ? errorData.detail
          : JSON.stringify(errorData.detail)
      }
    } catch {
      // Keep default status message
    }
    throw new Error(message)
  }

  return response.json()
}

export const PIPELINE_STYLES = {
  Webinar: {
    badge: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    dot: 'bg-indigo-400',
    ring: 'hover:border-indigo-500/50 hover:bg-indigo-500/10',
  },
  Seminar: {
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dot: 'bg-emerald-400',
    ring: 'hover:border-emerald-500/50 hover:bg-emerald-500/10',
  },
  'Meta Ads': {
    badge: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
    dot: 'bg-fuchsia-400',
    ring: 'hover:border-fuchsia-500/50 hover:bg-fuchsia-500/10',
  },
  'College Data': {
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dot: 'bg-amber-400',
    ring: 'hover:border-amber-500/50 hover:bg-amber-500/10',
  },
}

export function getPipelineStyle(pipeline) {
  return (
    PIPELINE_STYLES[pipeline] || {
      badge: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
      dot: 'bg-slate-400',
      ring: 'hover:border-slate-500/50 hover:bg-slate-500/10',
    }
  )
}

export function formatDuration(seconds = 0) {
  const sec = Math.max(0, Math.floor(Number(seconds) || 0))
  const m = Math.floor(sec / 60)
  const s = sec % 60
  if (m === 0) return `${s}s`
  return `${m}m ${String(s).padStart(2, '0')}s`
}

export function formatTimestamp(isoString) {
  if (!isoString) return '—'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}
