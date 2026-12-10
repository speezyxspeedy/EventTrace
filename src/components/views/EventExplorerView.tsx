import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  ExternalLink,
  Search,
  Send,
} from 'lucide-react';
import { useEventTraceStore } from '../../store/useEventTraceStore';
import type { EventStatus } from '../../types/eventtrace';
import { EventStatusIndicator } from '../common/StatusBadge';

const STATUS_FILTERS: Array<{ value: EventStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'failed', label: 'Failed' },
  { value: 'dlq', label: 'DLQ' },
  { value: 'filtered', label: 'Filtered' },
];

export function EventExplorerView() {
  const events = useEventTraceStore((s) => s.events);
  const setSelectedEventId = useEventTraceStore((s) => s.setSelectedEventId);
  const setProducerModalOpen = useEventTraceStore((s) => s.setProducerModalOpen);
  const compactTable = useEventTraceStore((s) => s.preferences.compactTable);
  const showToast = useEventTraceStore((s) => s.showToast);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<EventStatus | 'all'>('all');
  const [eventNameFilter, setEventNameFilter] = useState<string>('all');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const distinctEventNames = useMemo(
    () => Array.from(new Set(events.map((e) => e.eventName))).sort(),
    [events]
  );

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events
      .filter((ev) => {
        if (statusFilter !== 'all' && ev.status !== statusFilter) return false;
        if (eventNameFilter !== 'all' && ev.eventName !== eventNameFilter) return false;
        if (!q) return true;
        return (
          ev.id.toLowerCase().includes(q) ||
          ev.eventName.toLowerCase().includes(q) ||
          ev.source.toLowerCase().includes(q) ||
          ev.workflowName.toLowerCase().includes(q) ||
          JSON.stringify(ev.originalPayload).toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ta = new Date(a.createdAt).getTime();
        const tb = new Date(b.createdAt).getTime();
        return sortDir === 'desc' ? tb - ta : ta - tb;
      });
  }, [events, search, statusFilter, eventNameFilter, sortDir]);

  const handleCopyPayload = async (id: string, payload: Record<string, unknown>) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard error
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(filteredEvents, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eventtrace-events-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredEvents.length} events as JSON`, 'success');
  };

  const handleExportCsv = () => {
    const headers = [
      'Event ID',
      'Event Name',
      'Source',
      'Workflow',
      'Status',
      'Timestamp',
      'Duration (ms)',
      'Retries',
      'Origin',
    ];
    const rows = filteredEvents.map((ev) => [
      ev.id,
      ev.eventName,
      ev.source,
      ev.workflowName,
      ev.status,
      ev.createdAt,
      String(ev.durationMs),
      String(ev.retryCount),
      ev.isDemo ? 'demo' : 'simulated',
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eventtrace-events-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredEvents.length} events as CSV`, 'success');
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[#F8FAFC]">Event Stream Explorer</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Inspect locally simulated events, payloads, and execution timelines. No external broker
            connection required.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportJson}
            disabled={filteredEvents.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#262C38] bg-[#151921] text-[#CBD5E1] hover:bg-[#1C222D] transition-colors disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredEvents.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#262C38] bg-[#151921] text-[#CBD5E1] hover:bg-[#1C222D] transition-colors disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setProducerModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Publish Event</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-[#232833] bg-[#111419]">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, event name, source, or payload..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] placeholder:text-[#526077] focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={eventNameFilter}
            onChange={(e) => setEventNameFilter(e.target.value)}
            aria-label="Filter by event name"
            className="px-2.5 py-1.5 text-xs font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#CBD5E1] focus:outline-none focus:border-blue-500"
          >
            <option value="all">All Event Names</option>
            {distinctEventNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-[#0B0D10] border border-[#1E2430]">
            {STATUS_FILTERS.map((sf) => (
              <button
                key={sf.value}
                type="button"
                onClick={() => setStatusFilter(sf.value)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  statusFilter === sf.value
                    ? 'bg-[#1D2432] text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#E6E9EF]'
                }`}
              >
                {sf.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-[#94A3B8] font-mono tabular-nums">
          <span>
            {filteredEvents.length} of {events.length} events
          </span>
          <button
            type="button"
            onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-sans rounded-md border border-[#262C38] bg-[#151921] text-[#CBD5E1] hover:text-white whitespace-nowrap"
          >
            {sortDir === 'desc' ? (
              <ArrowDown className="w-3.5 h-3.5" />
            ) : (
              <ArrowUp className="w-3.5 h-3.5" />
            )}
            <span>Timestamp</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-[#232833] bg-[#111419] overflow-hidden">
        {filteredEvents.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <div className="text-sm font-medium text-[#CBD5E1]">No matching events found</div>
            <p className="mt-1 text-xs text-[#64748B]">
              Adjust your search filters or publish a simulated event to inspect live traces.
            </p>
            <button
              type="button"
              onClick={() => setProducerModalOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Publish First Event</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#232833] bg-[#0D1015] text-[11px] font-medium text-[#7D8798]">
                  <th className="px-4 py-2.5">Event ID</th>
                  <th className="px-4 py-2.5">Event Name</th>
                  <th className="px-4 py-2.5">Source</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5 text-right">Duration</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1D222C] text-xs">
                {filteredEvents.map((ev) => (
                  <tr
                    key={ev.id}
                    onClick={() => setSelectedEventId(ev.id)}
                    className="hover:bg-[#161B24] cursor-pointer transition-colors"
                  >
                    <td className={`px-4 ${compactTable ? 'py-2' : 'py-3'} font-mono text-[#94A3B8]`}>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[#CBD5E1]">{ev.id}</span>
                        {ev.isDemo && (
                          <span className="text-[10.5px] text-amber-400/90">· demo</span>
                        )}
                        {ev.replayedFromId && (
                          <span className="text-[10.5px] text-sky-400">· replay</span>
                        )}
                      </div>
                    </td>
                    <td className={`px-4 ${compactTable ? 'py-2' : 'py-3'} font-mono text-[#F1F5F9]`}>
                      <div>{ev.eventName}</div>
                      <div className="text-[11px] font-sans text-[#64748B] truncate max-w-[200px]">
                        {ev.workflowName}
                      </div>
                    </td>
                    <td className={`px-4 ${compactTable ? 'py-2' : 'py-3'} font-mono text-[#94A3B8]`}>
                      {ev.source}
                    </td>
                    <td className={`px-4 ${compactTable ? 'py-2' : 'py-3'}`}>
                      <EventStatusIndicator status={ev.status} compact />
                    </td>
                    <td
                      className={`px-4 ${compactTable ? 'py-2' : 'py-3'} font-mono text-[#94A3B8] tabular-nums whitespace-nowrap`}
                    >
                      {new Date(ev.createdAt).toLocaleString([], {
                        month: 'short',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        hour12: false,
                      })}
                    </td>
                    <td
                      className={`px-4 ${compactTable ? 'py-2' : 'py-3'} font-mono text-right text-[#CBD5E1] tabular-nums whitespace-nowrap`}
                    >
                      {ev.durationMs}ms
                    </td>
                    <td
                      className={`px-4 ${compactTable ? 'py-2' : 'py-3'} text-right whitespace-nowrap`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyPayload(ev.id, ev.originalPayload)}
                          title="Copy original JSON payload"
                          className="p-1.5 rounded text-[#94A3B8] hover:text-white hover:bg-[#232938] transition-colors"
                        >
                          {copiedId === ev.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedEventId(ev.id)}
                          title="Inspect event details"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border border-[#262C38] bg-[#151921] text-[#CBD5E1] hover:text-white transition-colors"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Inspect</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
