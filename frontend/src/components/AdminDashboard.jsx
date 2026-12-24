import { ShieldCheck, UserPlus, Users } from 'lucide-react'
import CallActivityFeed from './CallActivityFeed.jsx'
import KpiGrid from './KpiGrid.jsx'
import LeadsTable from './LeadsTable.jsx'

const AVAILABILITY_STYLES = {
  available: {
    pill: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    dot: 'bg-emerald-400',
    label: 'Available',
  },
  busy: {
    pill: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    dot: 'bg-amber-400',
    label: 'Busy',
  },
  on_leave: {
    pill: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
    dot: 'bg-rose-400',
    label: 'On Leave',
  },
}

/**
 * Admin sidebar tab views: Overview, Leads Directory, Call Activity, Sales Team.
 * Strictly excludes the Test Call Simulator panel.
 */
export default function AdminDashboard({
  activeTab,
  stats,
  lastLatencyMs,
  reps = [],
  leads = [],
  calls = [],
  leadsLoading,
  pipelineFilter,
  searchQuery,
  onPipelineChange,
  onSearchChange,
  onRefresh,
  onSelectLead,
  onOpenAddRep,
  onReassignRep,
}) {
  if (activeTab === 'leads') {
    return (
      <LeadsTable
        leads={leads}
        loading={leadsLoading}
        pipelineFilter={pipelineFilter}
        searchQuery={searchQuery}
        onPipelineChange={onPipelineChange}
        onSearchChange={onSearchChange}
        onRefresh={onRefresh}
        onSelectLead={onSelectLead}
        repOptions={reps}
        onReassignRep={onReassignRep}
        title="Team Leads Directory"
        subtitle="Filter by pipeline, search across all enquiries, and reassign sales reps inline."
      />
    )
  }

  if (activeTab === 'activity') {
    return (
      <CallActivityFeed
        calls={calls}
        showFilters
        title="Team Call Activity Log"
        subtitle="Filter by incoming, outgoing, fallback routing, answered, or missed calls."
        onSelectLead={onSelectLead}
      />
    )
  }

  if (activeTab === 'team') {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-[#1E293B] bg-[#111827] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg border border-indigo-500/30 bg-indigo-500/10 flex items-center justify-center">
              <Users className="h-4 w-4 text-indigo-300" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Sales Team Roster</h2>
              <p className="text-xs text-slate-400">
                Real-time rep availability governs smart fallback call routing.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full border border-[#1E293B] bg-[#090D16] px-3 py-1 text-xs text-slate-300 tabular-nums">
              {reps.filter((r) => r.availability === 'available').length} / {reps.length} Available
            </span>
            <button
              type="button"
              onClick={onOpenAddRep}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E293B] bg-[#090D16] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-indigo-500/50 hover:bg-indigo-500/10 hover:text-indigo-200 transition shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Add Sales Rep</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {reps.map((rep) => {
            const avail = AVAILABILITY_STYLES[rep.availability] || AVAILABILITY_STYLES.available
            const assignedCount = leads.filter(
              (lead) => (lead.assigned_rep || '').toLowerCase() === rep.name.toLowerCase(),
            ).length
            const callsHandled = calls.filter(
              (call) =>
                (call.handled_by || '').toLowerCase() === rep.name.toLowerCase() ||
                (call.routed_to || '').toLowerCase() === rep.name.toLowerCase(),
            ).length
            const fallbackHandled = calls.filter(
              (call) =>
                call.is_fallback &&
                (call.routed_to || '').toLowerCase() === rep.name.toLowerCase(),
            ).length

            return (
              <div
                key={rep.id}
                className="rounded-2xl border border-[#1E293B] bg-[#111827] p-5 space-y-4 hover:border-slate-700 transition"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-sm font-semibold text-indigo-200 shrink-0">
                      {rep.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{rep.name}</p>
                      <p className="text-xs text-slate-500 truncate">{rep.email}</p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold shrink-0 ${avail.pill}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${avail.dot}`} />
                    {avail.label}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#1E293B]">
                  <div className="rounded-lg bg-[#090D16] border border-[#1E293B] p-2.5 text-center">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Leads</p>
                    <p className="mt-0.5 text-base font-semibold text-white tabular-nums">
                      {assignedCount}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#090D16] border border-[#1E293B] p-2.5 text-center">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Calls</p>
                    <p className="mt-0.5 text-base font-semibold text-white tabular-nums">
                      {callsHandled}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#090D16] border border-[#1E293B] p-2.5 text-center">
                    <p className="text-[10px] uppercase tracking-wider text-amber-400">Fallback</p>
                    <p className="mt-0.5 text-base font-semibold text-white tabular-nums">
                      {fallbackHandled}
                    </p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  // Default: Overview tab
  return (
    <div className="space-y-6">
      <KpiGrid stats={stats} scope="admin" lastLatencyMs={lastLatencyMs} />

      <section className="rounded-2xl border border-[#1E293B] bg-[#111827] p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-400" />
              <h2 className="text-sm font-semibold text-white">Sales Team Status</h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Live availability snapshot used for automatic incoming call fallback routing.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddRep}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1E293B] bg-[#090D16] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-indigo-500/50 hover:bg-indigo-500/10 hover:text-indigo-200 transition shrink-0"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Add Sales Rep</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {reps.map((rep) => {
            const avail = AVAILABILITY_STYLES[rep.availability] || AVAILABILITY_STYLES.available
            const assignedCount = leads.filter(
              (lead) => (lead.assigned_rep || '').toLowerCase() === rep.name.toLowerCase(),
            ).length
            return (
              <div
                key={rep.id}
                className="flex items-center justify-between rounded-xl border border-[#1E293B] bg-[#090D16] px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{rep.name}</p>
                  <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                    {assignedCount} assigned lead(s)
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold shrink-0 ${avail.pill}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${avail.dot}`} />
                  {avail.label}
                </span>
              </div>
            )
          })}
        </div>
      </section>

      <CallActivityFeed
        calls={calls}
        maxItems={8}
        title="Recent Team Call Activity"
        subtitle="Latest 8 calls across all sales reps. Switch to Call Activity for full filtering."
        onSelectLead={onSelectLead}
      />
    </div>
  )
}
