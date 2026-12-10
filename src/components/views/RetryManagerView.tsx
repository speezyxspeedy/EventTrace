import { useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  RotateCcw,
  Skull,
  Sliders,
} from 'lucide-react';
import { useEventTraceStore } from '../../store/useEventTraceStore';
import { EventStatusIndicator } from '../common/StatusBadge';

export function RetryManagerView() {
  const events = useEventTraceStore((s) => s.events);
  const preferences = useEventTraceStore((s) => s.preferences);
  const updatePreferences = useEventTraceStore((s) => s.updatePreferences);
  const retryEvent = useEventTraceStore((s) => s.retryEvent);
  const retryAllFailedEvents = useEventTraceStore((s) => s.retryAllFailedEvents);
  const moveEventToDlq = useEventTraceStore((s) => s.moveEventToDlq);
  const setSelectedEventId = useEventTraceStore((s) => s.setSelectedEventId);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [retryingAll, setRetryingAll] = useState(false);

  const failedEvents = events.filter((e) => e.status === 'failed' || e.status === 'retrying');
  const allRetryRecords = events
    .flatMap((ev) =>
      ev.retryHistory.map((r) => ({
        ...r,
        eventId: ev.id,
        eventName: ev.eventName,
        workflowName: ev.workflowName,
        eventStatus: ev.status,
      }))
    )
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const handleRetryOne = async (id: string) => {
    setBusyId(id);
    await retryEvent(id, preferences.defaultMaxRetries, preferences.defaultRetryDelayMs);
    setBusyId(null);
  };

  const handleRetryAll = async () => {
    setRetryingAll(true);
    await retryAllFailedEvents();
    setRetryingAll(false);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[#F8FAFC]">Retry Manager</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Configure simulated retry policies, inspect failure reasons, re-attempt failed events,
            and route exhausted items to the Dead Letter Queue.
          </p>
        </div>

        <button
          type="button"
          disabled={failedEvents.length === 0 || retryingAll}
          onClick={handleRetryAll}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors disabled:opacity-40 whitespace-nowrap"
        >
          <RotateCcw className={`w-3.5 h-3.5 ${retryingAll ? 'animate-spin' : ''}`} />
          <span>Retry All Failed ({failedEvents.length})</span>
        </button>
      </div>

      {/* Retry Policy Configuration Strip */}
      <div className="p-4 rounded-lg border border-[#232833] bg-[#111419] grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <div className="flex items-start gap-2.5">
          <Sliders className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-semibold text-[#F1F5F9]">Default Retry Policy</div>
            <p className="text-[11px] text-[#7D8798] mt-0.5">
              Applied to manual retries and workflows without a custom Retry Handler node.
            </p>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
            Maximum Retry Attempts
          </label>
          <input
            type="number"
            min={1}
            max={10}
            value={preferences.defaultMaxRetries}
            onChange={(e) =>
              updatePreferences({
                defaultMaxRetries: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
              })
            }
            className="w-full px-3 py-1.5 text-xs font-mono tabular-nums rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
            Simulated Retry Delay (ms)
          </label>
          <input
            type="number"
            min={50}
            max={5000}
            step={50}
            value={preferences.defaultRetryDelayMs}
            onChange={(e) =>
              updatePreferences({
                defaultRetryDelayMs: Math.max(50, Math.min(5000, Number(e.target.value) || 50)),
              })
            }
            className="w-full px-3 py-1.5 text-xs font-mono tabular-nums rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* Active Failed Events Queue */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F1F5F9]">
            Failed Events Pending Retry ({failedEvents.length})
          </h2>
          <span className="text-xs text-[#64748B]">
            Exhausted retries automatically move to Dead Letter Queue
          </span>
        </div>

        {failedEvents.length === 0 ? (
          <div className="p-10 text-center rounded-lg border border-[#232833] bg-[#111419]">
            <div className="text-sm font-medium text-[#CBD5E1]">No failed events awaiting retry</div>
            <p className="mt-1 text-xs text-[#64748B]">
              Events that fail at a Consumer without reaching a DLQ appear here for manual retry.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {failedEvents.map((ev) => (
              <div
                key={ev.id}
                className="p-4 rounded-lg border border-[#232833] bg-[#111419] flex flex-wrap items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="text-sm font-mono font-medium text-[#F1F5F9]">
                      {ev.eventName}
                    </span>
                    <EventStatusIndicator status={ev.status} compact />
                    <span className="text-[#475569]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-mono text-[#94A3B8]">{ev.id}</span>
                    <span className="text-[#475569]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-mono text-amber-400 tabular-nums">
                      Attempts: {ev.retryCount}/{preferences.defaultMaxRetries}
                    </span>
                  </div>

                  <div className="flex items-start gap-1.5 text-xs font-mono text-red-300">
                    <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                    <span>
                      {ev.failedNodeName ? `[${ev.failedNodeName}] ` : ''}
                      {ev.failureReason || 'Consumer returned an error'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedEventId(ev.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border border-[#262C38] bg-[#151921] text-[#CBD5E1] hover:text-white whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Inspect</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => moveEventToDlq(ev.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border border-[#262C38] bg-[#151921] text-rose-300 hover:border-rose-500/50 whitespace-nowrap"
                  >
                    <Skull className="w-3.5 h-3.5" />
                    <span>Move to DLQ</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === ev.id}
                    onClick={() => handleRetryOne(ev.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-40 whitespace-nowrap"
                  >
                    <RotateCcw
                      className={`w-3.5 h-3.5 ${busyId === ev.id ? 'animate-spin' : ''}`}
                    />
                    <span>Retry Event</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Retry Attempt History Table */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-semibold text-[#F1F5F9]">
          Retry Execution History ({allRetryRecords.length})
        </h2>

        <div className="rounded-lg border border-[#232833] bg-[#111419] overflow-hidden">
          {allRetryRecords.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#64748B]">
              No retry attempts have been recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#232833] bg-[#0D1015] text-[11px] text-[#7D8798]">
                    <th className="px-4 py-2.5">Event ID</th>
                    <th className="px-4 py-2.5">Event / Node</th>
                    <th className="px-4 py-2.5">Attempt</th>
                    <th className="px-4 py-2.5 text-right">Delay</th>
                    <th className="px-4 py-2.5">Outcome</th>
                    <th className="px-4 py-2.5">Error Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1D222C]">
                  {allRetryRecords.map((rec) => (
                    <tr
                      key={rec.id}
                      onClick={() => setSelectedEventId(rec.eventId)}
                      className="hover:bg-[#161B24] cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-2.5 font-mono text-[#CBD5E1]">{rec.eventId}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-mono text-[#E6E9EF]">{rec.eventName}</div>
                        <div className="text-[11px] text-[#64748B]">{rec.nodeName}</div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-amber-400 tabular-nums">
                        #{rec.attemptNumber}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-right text-[#94A3B8] tabular-nums">
                        {rec.delayMs}ms
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`font-medium ${
                            rec.outcome === 'success' ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {rec.outcome === 'success' ? 'Recovered' : 'Failed'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#94A3B8] max-w-xs truncate">
                        {rec.errorMessage || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
