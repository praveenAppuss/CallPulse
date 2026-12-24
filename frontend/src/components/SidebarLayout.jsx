import { useState } from 'react'
import { LogOut, Menu, PhoneCall, Radio, X } from 'lucide-react'

function WsStatusBadge({ status }) {
  const isConnected = status === 'connected'
  const isConnecting = status === 'connecting' || status === 'reconnecting'

  const classes = isConnected
    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
    : isConnecting
      ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
      : 'border-rose-500/30 bg-rose-500/10 text-rose-300'

  const dot = isConnected
    ? 'bg-emerald-400'
    : isConnecting
      ? 'bg-amber-400'
      : 'bg-rose-400'

  const label = isConnected
    ? 'WS: Connected'
    : status === 'reconnecting'
      ? 'WS: Reconnecting'
      : isConnecting
        ? 'WS: Connecting'
        : 'WS: Disconnected'

  return (
    <div className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-[11px] font-medium ${classes}`}>
      <span className="flex items-center gap-2">
        <span className="relative flex h-2 w-2">
          {(isConnected || isConnecting) && (
            <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${dot}`} />
          )}
          <span className={`relative inline-flex h-2 w-2 rounded-full ${dot}`} />
        </span>
        <span>{label}</span>
      </span>
      <Radio className="h-3 w-3 opacity-80" />
    </div>
  )
}

/**
 * Fixed w-64 left sidebar navigation layout (collapsible drawer on mobile)
 * matching CallPulse's dark obsidian/indigo palette.
 */
export default function SidebarLayout({
  user,
  navItems = [],
  activeTab,
  onTabChange,
  wsStatus,
  availabilityControl = null,
  headerActions = null,
  onLogout,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false)

  const currentItem = navItems.find((item) => item.id === activeTab) || navItems[0]

  const handleSelectTab = (tabId) => {
    onTabChange(tabId)
    setMobileOpen(false)
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0F1623] border-r border-[#1E293B]">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-[#1E293B]">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center shadow-[0_0_20px_rgba(99,102,241,0.2)]">
            <PhoneCall className="h-4 w-4 text-indigo-300" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-white">CallPulse</p>
            <p className="text-[10px] uppercase tracking-[0.14em] text-slate-500">
              {user?.role === 'admin' ? 'Admin Console' : 'Sales Rep Desk'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Tabs */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          Navigation
        </p>
        {navItems.map((item) => {
          const Icon = item.icon
          const active = item.id === activeTab
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                active
                  ? 'border-indigo-500/35 bg-indigo-500/15 text-indigo-200 shadow-[0_0_18px_rgba(99,102,241,0.12)]'
                  : 'border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-indigo-300' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === 'number' && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                    active
                      ? 'bg-indigo-500/25 text-indigo-200'
                      : 'bg-[#090D16] text-slate-400 border border-[#1E293B]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {/* Sidebar Footer: Status, Availability, User, Logout */}
      <div className="border-t border-[#1E293B] p-4 space-y-2.5 bg-[#090D16]/40">
        {availabilityControl}
        <WsStatusBadge status={wsStatus} />

        <div className="flex items-center gap-2.5 rounded-xl border border-[#1E293B] bg-[#111827] p-2.5">
          <div className="h-8 w-8 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-xs font-semibold text-indigo-200 shrink-0">
            {(user?.rep_name || user?.name || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">
              {user?.rep_name || user?.name || 'User'}
            </p>
            <p className="text-[10px] uppercase tracking-wider text-slate-400">
              {user?.role === 'admin' ? 'Admin' : 'Sales Rep'}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg border border-[#1E293B] bg-[#090D16] p-1.5 text-slate-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 transition"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-64">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-[2px] animate-fadeIn"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full animate-slideInLeft">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-[#1E293B] bg-[#090D16]/85 backdrop-blur-md px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg border border-[#1E293B] bg-[#111827] p-2 text-slate-300 hover:text-white transition"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-semibold tracking-tight text-white truncate">
                {currentItem?.title || currentItem?.label || 'CallPulse'}
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                {currentItem?.subtitle || 'FastAPI • PostgreSQL • WebSockets • React'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">{headerActions}</div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
          <div key={activeTab} className="animate-fadeIn space-y-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
