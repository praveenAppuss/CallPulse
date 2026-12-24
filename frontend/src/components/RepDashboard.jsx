import { CheckCircle2, PauseCircle } from 'lucide-react'
import CallActivityFeed from './CallActivityFeed.jsx'
import KpiGrid from './KpiGrid.jsx'
import LeadsTable from './LeadsTable.jsx'
import TestCallSimulator from './TestCallSimulator.jsx'

/**
 * Sales Rep sidebar tab views: My Dashboard, My Leads, Call History, Test Simulator.
 */
export default function RepDashboard({
  activeTab,
  currentRepName,
  availability,
  availabilityBusy,
  onToggleAvailability,
  stats,
  lastLatencyMs,
  leads = [],
  allLeads = [],
  calls = [],
  leadsLoading,
  pipelineFilter,
  searchQuery,
  onPipelineChange,
  onSearchChange,
  onRefresh,
  onSelectLead,
  onSimulated,
}) {
  const isAvailable = availability !== 'on_leave'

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
        title={`My Assigned Leads (${currentRepName})`}
        subtitle="Leads assigned to you plus any fallback calls routed to your desk."
      />
    )
  }

  if (activeTab === 'calls') {
    return (
      <CallActivityFeed
        calls={calls}
        showFilters
        title="My Call History"
        subtitle="Strictly calls handled, answered, rejected, or fallback-routed to you."
        onSelectLead={onSelectLead}
      />
    )
  }

  if (activeTab === 'simulator') {
    return (
      <div className="space-y-4">
        <TestCallSimulator
          currentRep={currentRepName}
          leads={allLeads}
          defaultOpen
          onSimulated={onSimulated}
        />
        <div className="rounded-xl border border-[#1E293B] bg-[#111827]/70 px-5 py-4 text-xs text-slate-400 leading-relaxed">
          <strong className="text-slate-200">How fallback routing works:</strong> If a lead&apos;s
          assigned sales rep is set to <span className="text-rose-300 font-medium">On Leave</span>{' '}
          (or clicks <span className="text-rose-300 font-medium">Reject</span> / lets the 20s ring
          timer expire), CallPulse automatically routes the call to the next{' '}
          <span className="text-emerald-300 font-medium">Available</span> rep and displays a{' '}
          <span className="text-amber-300 font-medium">Fallback</span> badge.
        </div>
      </div>
    )
  }

  // Default: My Dashboard tab
  return (
    <div className="space-y-6">
      {/* Availability Banner */}
      <section
        className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border px-5 py-4 ${
          isAvailable
            ? 'border-emerald-500/25 bg-emerald-500/5'
            : 'border-rose-500/30 bg-rose-500/10'
        }`}
      >
        <div className="flex items-start gap-3">
          {isAvailable ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-400 mt-0.5 shrink-0" />
          ) : (
            <PauseCircle className="h-5 w-5 text-rose-400 mt-0.5 shrink-0" />
          )}
          <div>
            <p className="text-sm font-semibold text-white">
              {isAvailable
                ? 'You are Available for Incoming Calls'
                : 'You are Currently On Leave'}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              {isAvailable
                ? 'Calls assigned to you and fallback calls from teammates on leave will pop up here live.'
                : 'Incoming calls for your leads are automatically fallback-routed to available teammates.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={availabilityBusy}
          onClick={onToggleAvailability}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition disabled:opacity-60 shrink-0 ${
            isAvailable
              ? 'border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
              : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
          }`}
        >
          <span>{isAvailable ? 'Switch to On Leave' : 'Switch to Available'}</span>
        </button>
      </section>

      <KpiGrid stats={stats} scope="rep" lastLatencyMs={lastLatencyMs} />

      <CallActivityFeed
        calls={calls}
        maxItems={6}
        title="My Recent Call Activity"
        subtitle="Latest 6 calls handled or fallback-routed to your desk."
        onSelectLead={onSelectLead}
      />
    </div>
  )
}
