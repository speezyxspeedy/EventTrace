import { useMemo, useState } from 'react';
import { CheckSquare, ExternalLink, Lock, Play, Square } from 'lucide-react';
import { useEventTraceStore } from '../../store/useEventTraceStore';
import { EventStatusIndicator } from '../common/StatusBadge';
import { JsonEditor } from '../common/JsonEditor';

export function EventReplayView() {
  const events = useEventTraceStore((s) => s.events);
  const workflows = useEventTraceStore((s) => s.workflows);
  const activeWorkflowId = useEventTraceStore((s) => s.activeWorkflowId);
  const replayEvents = useEventTraceStore((s) => s.replayEvents);
  const setSelectedEventId = useEventTraceStore((s) => s.setSelectedEventId);
  const isSimulating = useEventTraceStore((s) => s.isSimulating);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewEventId, setPreviewEventId] = useState<string | null>(events[0]?.id ?? null);
  const [targetWorkflowId, setTargetWorkflowId] = useState<string>('original');

  const replayedHistory = useMemo(
    () => events.filter((e) => Boolean(e.replayedFromId)),
    [events]
  );

  const previewEvent = events.find((e) => e.id === previewEventId) || events[0] || null;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAll = () => {
    if (selectedIds.length === events.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(events.map((e) => e.id));
    }
  };

  const handleReplaySelected = async () => {
    if (selectedIds.length === 0) return;
    const wfOverride =
      targetWorkflowId === 'original' ? undefined : targetWorkflowId || activeWorkflowId;
    await replayEvents(selectedIds, wfOverride);
    setSelectedIds([]);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[#F8FAFC]">Event Replay</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Select one or more previously processed events and replay their immutable original
            payloads through their original or a different workflow.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <select
            value={targetWorkflowId}
            onChange={(e) => setTargetWorkflowId(e.target.value)}
            aria-label="Replay target workflow"
            className="px-3 py-2 text-xs rounded-md bg-[#111419] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
          >
            <option value="original">Target: Original Workflow</option>
            {workflows.map((wf) => (
              <option key={wf.id} value={wf.id}>
                Target: {wf.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={selectedIds.length === 0 || isSimulating}
            onClick={handleReplaySelected}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors disabled:opacity-40 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>
              Replay Selected ({selectedIds.length})
            </span>
          </button>
        </div>
      </div>

      {/* Main Split: Selectable Event List + Read-Only Immutable Payload Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Historical Events Selector */}
        <div className="xl:col-span-7 rounded-lg border border-[#232833] bg-[#111419] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#232833] bg-[#0D1015]">
            <button
              type="button"
              onClick={toggleAll}
              className="inline-flex items-center gap-2 text-xs font-medium text-[#CBD5E1] hover:text-white"
            >
              {selectedIds.length > 0 && selectedIds.length === events.length ? (
                <CheckSquare className="w-4 h-4 text-blue-400" />
              ) : (
                <Square className="w-4 h-4 text-[#64748B]" />
              )}
              <span>Select All ({events.length})</span>
            </button>
            <span className="text-[11px] text-[#64748B]">Click a row to inspect original payload</span>
          </div>

          {events.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#64748B]">
              No processed events available to replay yet.
            </div>
          ) : (
            <div className="divide-y divide-[#1D222C] max-h-[420px] overflow-y-auto">
              {events.map((ev) => {
                const checked = selectedIds.includes(ev.id);
                const isPreview = previewEvent?.id === ev.id;
                return (
                  <div
                    key={ev.id}
                    onClick={() => setPreviewEventId(ev.id)}
                    className={`flex items-center justify-between gap-3 px-4 py-3 cursor-pointer transition-colors ${
                      isPreview ? 'bg-[#171D28]' : 'hover:bg-[#151A22]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSelect(ev.id);
                        }}
                        aria-label={`Select ${ev.id}`}
                        className="text-[#94A3B8] hover:text-white shrink-0"
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-blue-400" />
                        ) : (
                          <Square className="w-4 h-4 text-[#526077]" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-medium text-[#F1F5F9] truncate">
                            {ev.eventName}
                          </span>
                          <EventStatusIndicator status={ev.status} compact />
                        </div>
                        <div className="text-[11px] font-mono text-[#64748B] truncate tabular-nums">
                          {ev.id} · {ev.workflowName} · {ev.durationMs}ms
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isSimulating}
                      onClick={(e) => {
                        e.stopPropagation();
                        const wfOverride =
                          targetWorkflowId === 'original' ? undefined : targetWorkflowId;
                        replayEvents([ev.id], wfOverride);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-[#262C38] bg-[#151921] text-[#CBD5E1] hover:border-blue-500/60 hover:text-white shrink-0 disabled:opacity-40 whitespace-nowrap"
                    >
                      <Play className="w-3 h-3 text-blue-400" />
                      <span>Replay</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Immutable Original Payload Inspector */}
        <div className="xl:col-span-5 space-y-3">
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-[#232833] bg-[#111419]">
            <div className="flex items-center gap-2 text-xs text-[#CBD5E1]">
              <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Original records are immutable during replay</span>
            </div>
            {previewEvent && (
              <button
                type="button"
                onClick={() => setSelectedEventId(previewEvent.id)}
                className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 whitespace-nowrap"
              >
                <span>Full Trace</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
          </div>

          {previewEvent ? (
            <JsonEditor
              value={JSON.stringify(previewEvent.originalPayload, null, 2)}
              readOnly
              height="360px"
              title={`Original Payload · ${previewEvent.id}`}
              fileName={`${previewEvent.id}-original.json`}
            />
          ) : (
            <div className="h-[360px] flex items-center justify-center rounded-lg border border-[#232833] bg-[#111419] text-xs text-[#64748B]">
              Select an event to inspect its original payload.
            </div>
          )}
        </div>
      </div>

      {/* Replay Execution History */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-semibold text-[#F1F5F9]">
          Replay Execution History ({replayedHistory.length})
        </h2>

        <div className="rounded-lg border border-[#232833] bg-[#111419] overflow-hidden">
          {replayedHistory.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#64748B]">
              No events have been replayed yet. Select any event above and click Replay to compare
              outcomes.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#232833] bg-[#0D1015] text-[11px] text-[#7D8798]">
                    <th className="px-4 py-2.5">Replayed Event ID</th>
                    <th className="px-4 py-2.5">Original Event ID</th>
                    <th className="px-4 py-2.5">Event Name</th>
                    <th className="px-4 py-2.5">Target Workflow</th>
                    <th className="px-4 py-2.5">Outcome</th>
                    <th className="px-4 py-2.5 text-right">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1D222C]">
                  {replayedHistory.map((ev) => (
                    <tr
                      key={ev.id}
                      onClick={() => setSelectedEventId(ev.id)}
                      className="hover:bg-[#161B24] cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-2.5 font-mono text-[#E6E9EF]">{ev.id}</td>
                      <td className="px-4 py-2.5 font-mono text-sky-400">{ev.replayedFromId}</td>
                      <td className="px-4 py-2.5 font-mono text-[#CBD5E1]">{ev.eventName}</td>
                      <td className="px-4 py-2.5 text-[#94A3B8]">{ev.workflowName}</td>
                      <td className="px-4 py-2.5">
                        <EventStatusIndicator status={ev.status} compact />
                      </td>
                      <td className="px-4 py-2.5 font-mono text-right text-[#CBD5E1] tabular-nums">
                        {ev.durationMs}ms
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
