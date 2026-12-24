import {
  ChevronRight,
  MapPin,
  PhoneIncoming,
  PhoneOutgoing,
  RefreshCw,
  Search,
} from 'lucide-react'
import { getPipelineStyle } from '../lib/config.js'

const PIPELINE_FILTERS = ['All', 'Webinar', 'Seminar', 'Meta Ads', 'College Data']

export default function LeadsTable({
  leads,
  loading,
  pipelineFilter,
  searchQuery,
  onPipelineChange,
  onSearchChange,
  onRefresh,
  onSelectLead,
  repOptions = null,
  onReassignRep = null,
  title = 'Lead Directory & Call Counts',
  subtitle = 'Click any lead to inspect parent details, pipeline notes, and full call timeline.',
}) {
  return (
    <section className="rounded-2xl border border-[#1E293B] bg-[#111827] overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 border-b border-[#1E293B] p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {/* Search Input */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, phone, city..."
              className="w-full sm:w-64 rounded-lg border border-[#1E293B] bg-[#090D16] pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500/60 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#090D16] px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-white transition disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Pipeline Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#1E293B] bg-[#090D16]/40 px-5 py-3">
        {PIPELINE_FILTERS.map((pipeline) => {
          const active = pipelineFilter === pipeline
          const style = getPipelineStyle(pipeline)
          return (
            <button
              key={pipeline}
              type="button"
              onClick={() => onPipelineChange(pipeline)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                active
                  ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-200'
                  : 'border-[#1E293B] bg-[#111827] text-slate-400 hover:border-slate-600 hover:text-slate-200'
              }`}
            >
              {pipeline !== 'All' && (
                <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
              )}
              <span>{pipeline}</span>
            </button>
          )
        })}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-left">
          <thead>
            <tr className="border-b border-[#1E293B] bg-[#090D16]/60 text-[11px] font-medium uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3">Lead</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Pipeline</th>
              <th className="px-4 py-3">Assigned Rep</th>
              <th className="px-4 py-3 text-center">In / Out</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E293B]/70 text-sm">
            {loading && leads.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-xs text-slate-500">
                  Loading leads from PostgreSQL...
                </td>
              </tr>
            ) : leads.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-xs text-slate-500">
                  No leads match the current filters.
                </td>
              </tr>
            ) : (
              leads.map((lead) => {
                const style = getPipelineStyle(lead.pipeline)
                return (
                  <tr
                    key={lead.id}
                    onClick={() => onSelectLead(lead.id)}
                    className="group cursor-pointer hover:bg-slate-800/40 transition"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-white group-hover:text-indigo-300 transition">
                        {lead.name}
                      </p>
                      {lead.location && (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                          <MapPin className="h-3 w-3" />
                          {lead.location}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3.5 font-mono text-xs text-slate-300 tabular-nums">
                      {lead.phone_number}
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${style.badge}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                        {lead.pipeline}
                      </span>
                    </td>

                    <td
                      className="px-4 py-3.5 text-xs text-slate-300"
                      onClick={(e) => {
                        if (repOptions && onReassignRep) e.stopPropagation()
                      }}
                    >
                      {repOptions && onReassignRep ? (
                        <select
                          value={lead.assigned_rep || ''}
                          onChange={(e) => onReassignRep(lead.id, e.target.value)}
                          className="rounded-md border border-[#1E293B] bg-[#090D16] px-2 py-1 text-xs text-slate-200 focus:border-indigo-500/60 focus:outline-none"
                        >
                          <option value="">Unassigned</option>
                          {lead.assigned_rep &&
                            !repOptions.some((r) => r.name === lead.assigned_rep) && (
                              <option value={lead.assigned_rep}>{lead.assigned_rep}</option>
                            )}
                          {repOptions.map((rep) => (
                            <option key={rep.id} value={rep.name}>
                              {rep.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        lead.assigned_rep || 'Unassigned'
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-center gap-3 text-xs tabular-nums">
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <PhoneIncoming className="h-3 w-3" />
                          {lead.incoming_count ?? 0}
                        </span>
                        <span className="inline-flex items-center gap-1 text-indigo-400">
                          <PhoneOutgoing className="h-3 w-3" />
                          {lead.outgoing_count ?? 0}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span className="inline-flex rounded-md border border-[#1E293B] bg-[#090D16] px-2 py-0.5 text-[11px] font-medium text-slate-300">
                        {lead.status}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500 group-hover:text-indigo-300 transition">
                        <span>View</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
