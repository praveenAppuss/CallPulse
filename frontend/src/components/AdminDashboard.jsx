import { Plus, ShieldCheck } from 'lucide-react'
import CallActivityFeed from './CallActivityFeed.jsx'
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
 * Admin Dashboard: Team KPIs, Sales Reps Status Strip, + Create Lead button,
 * Lead Directory with inline rep reassignment, and Team Call Activity Feed.
 * Intentionally excludes the Test Call Simulator panel.
 */
export default function AdminDashboard({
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
  onOpenCreateLead,
  onReassignRep,
}) {
  return (
    <div className="space-y-6">
      {/* Sales Reps Status Strip + Create Lead Action */}
      <section className="rounded-2xl border border-[#1E293B] bg-[#111827] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-400" />
              <h2 className="text-sm font-semibold text-white">Sales Team Status</h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Live rep availability controls automatic incoming call fallback routing.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenCreateLead}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 transition shadow-[0_0_20px_rgba(99,102,241,0.22)] shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Create Lead</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                  <p className="text-[11px] text-slate-500 truncate">{rep.email}</p>
                  <p className="mt-1 text-[10px] text-slate-400 tabular-nums">
                    {assignedCount} lead(s) in current view
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold shrink-0 ${avail.pill}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${avail.dot}`} />
                  {avail.label}
                </span>
              </div>
            )
          })}
        </div>
      </section>

      {/* Lead Directory with Inline Rep Reassignment */}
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
      />

      {/* Team Call Activity Feed */}
      <CallActivityFeed
        calls={calls}
        title="Team Call Activity Feed"
        subtitle="Live log of incoming, outgoing, fallback, and completed calls across all reps."
        onSelectLead={onSelectLead}
      />
    </div>
  )
}
