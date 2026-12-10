import { useState } from 'react';
import { History, Play, RotateCcw, X } from 'lucide-react';
import { useEventTraceStore } from '../../store/useEventTraceStore';
import { EventStatusIndicator } from './StatusBadge';
import { ExecutionTimeline } from './ExecutionTimeline';
import { JsonEditor } from './JsonEditor';

export function EventDetailDrawer() {
  const selectedEventId = useEventTraceStore((s) => s.selectedEventId);
  const events = useEventTraceStore((s) => s.events);
  const setSelectedEventId = useEventTraceStore((s) => s.setSelectedEventId);
  const retryEvent = useEventTraceStore((s) => s.retryEvent);
  const replayEvents = useEventTraceStore((s) => s.replayEvents);
  const [activeTab, setActiveTab] = useState<'timeline' | 'original' | 'final' | 'retries'>(
    'timeline'
  );
  const [busy, setBusy] = useState(false);

  const event = events.find((e) => e.id === selectedEventId);
  if (!event) return null;

  const handleRetry = async () => {
    setBusy(true);
    await retryEvent(event.id);
    setBusy(false);
  };

  const handleReplay = async () => {
    setBusy(true);
    const replayed = await replayEvents([event.id]);
    setBusy(false);
    if (replayed[0]) {
      setSelectedEventId(replayed[0].id);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Event inspection for ${event.id}`}
    >
      <div className="w-full max-w-2xl h-full bg-[#111419] border-l border-[#232833] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#232833]">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-base font-semibold text-[#F1F5F9] font-mono truncate">
                {event.eventName}
              </h2>
              <EventStatusIndicator status={event.status} />
            </div>
            <div className="mt-1 flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-[#94A3B8] font-mono tabular-nums">
              <span>{event.id}</span>
              <span aria-hidden="true">·</span>
              <span>{event.source}</span>
              <span aria-hidden="true">·</span>
              <span>{event.workflowName}</span>
              {event.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-400">Demo record</span>
                </>
              )}
              {event.replayedFromId && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-400">Replayed from {event.replayedFromId}</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSelectedEventId(null)}
            aria-label="Close event inspector"
            className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#E6E9EF] hover:bg-[#1B202A] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Metrics Row */}
        <div className="grid grid-cols-4 border-b border-[#232833] bg-[#0D1015] divide-x divide-[#232833]">
          <div className="px-4 py-2.5">
            <div className="text-[11px] text-[#64748B]">Duration</div>
            <div className="mt-0.5 text-sm font-mono font-medium text-[#E6E9EF] tabular-nums">
              {event.durationMs}ms
            </div>
          </div>
          <div className="px-4 py-2.5">
            <div className="text-[11px] text-[#64748B]">Retries</div>
            <div className="mt-0.5 text-sm font-mono font-medium text-[#E6E9EF] tabular-nums">
              {event.retryCount} / {event.maxRetries}
            </div>
          </div>
          <div className="px-4 py-2.5">
            <div className="text-[11px] text-[#64748B]">Steps</div>
            <div className="mt-0.5 text-sm font-mono font-medium text-[#E6E9EF] tabular-nums">
              {event.timeline.length}
            </div>
          </div>
          <div className="px-4 py-2.5">
            <div className="text-[11px] text-[#64748B]">Created</div>
            <div className="mt-0.5 text-xs font-mono text-[#CBD5E1] tabular-nums">
              {new Date(event.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false,
              })}
            </div>
          </div>
        </div>

        {/* Failure Diagnostic Banner if failed / dlq */}
        {event.failureReason && (
          <div className="px-6 py-3 bg-red-950/30 border-b border-red-900/40 text-xs text-red-200">
            <div className="font-medium text-red-300">
              Failure recorded at {event.failedNodeName || 'Consumer'}
              {event.dlqQueueName ? ` · Routed to ${event.dlqQueueName}` : ''}
            </div>
            <div className="mt-0.5 font-mono text-red-200/90">{event.failureReason}</div>
          </div>
        )}

        {/* Action Bar & Tabs */}
        <div className="flex items-center justify-between gap-3 px-6 py-3 border-b border-[#232833]">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0D10] border border-[#1E2430]">
            {(
              [
                ['timeline', 'Timeline'],
                ['original', 'Original Payload'],
                ['final', 'Final Payload'],
                ['retries', `Retries (${event.retryHistory.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  activeTab === key
                    ? 'bg-[#1D2432] text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#E6E9EF]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(event.status === 'failed' || event.status === 'dlq') && (
              <button
                type="button"
                disabled={busy}
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#323949] bg-[#171B22] text-[#E6E9EF] hover:bg-[#1E2430] transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                <span>Retry Now</span>
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={handleReplay}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Replay Event</span>
            </button>
          </div>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'timeline' && <ExecutionTimeline steps={event.timeline} />}

          {activeTab === 'original' && (
            <div className="space-y-2.5">
              <p className="text-xs text-[#94A3B8]">
                Immutable original payload captured at ingestion. Replaying creates a new event
                without altering this record.
              </p>
              <JsonEditor
                value={JSON.stringify(event.originalPayload, null, 2)}
                readOnly
                height="420px"
                title="Original Payload (Immutable)"
                fileName={`${event.id}-original.json`}
              />
            </div>
          )}

          {activeTab === 'final' && (
            <div className="space-y-2.5">
              <p className="text-xs text-[#94A3B8]">
                Final payload state after passing through workflow Transformer nodes.
              </p>
              <JsonEditor
                value={JSON.stringify(event.finalPayload, null, 2)}
                readOnly
                height="420px"
                title="Final Processed Payload"
                fileName={`${event.id}-final.json`}
              />
            </div>
          )}

          {activeTab === 'retries' && (
            <div className="space-y-2.5">
              {event.retryHistory.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#64748B] border border-[#232833] rounded-lg bg-[#0D1015]">
                  <History className="w-5 h-5 mx-auto mb-2 text-[#475569]" />
                  No retry attempts recorded for this event.
                </div>
              ) : (
                event.retryHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-lg border border-[#232833] bg-[#0D1015] flex items-start justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-medium text-[#E6E9EF] tabular-nums">
                          Attempt #{item.attemptNumber}
                        </span>
                        <span className="text-[#475569]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[#94A3B8]">{item.nodeName}</span>
                        <span className="text-[#475569]" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-[#64748B] tabular-nums">
                          Delay {item.delayMs}ms
                        </span>
                      </div>
                      {item.errorMessage && (
                        <div className="mt-1 text-xs font-mono text-red-300">
                          {item.errorMessage}
                        </div>
                      )}
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap ${
                        item.outcome === 'success' ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {item.outcome === 'success' ? 'Succeeded' : 'Failed'}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
