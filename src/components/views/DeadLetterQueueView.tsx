import { useState } from 'react';
import {
  AlertOctagon,
  ExternalLink,
  Play,
  Skull,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useEventTraceStore } from '../../store/useEventTraceStore';
import { JsonEditor } from '../common/JsonEditor';
import type { EventRecord } from '../../types/eventtrace';

export function DeadLetterQueueView() {
  const events = useEventTraceStore((s) => s.events);
  const replayEvents = useEventTraceStore((s) => s.replayEvents);
  const removeDlqEvent = useEventTraceStore((s) => s.removeDlqEvent);
  const setSelectedEventId = useEventTraceStore((s) => s.setSelectedEventId);
  const isSimulating = useEventTraceStore((s) => s.isSimulating);

  const [editingEvent, setEditingEvent] = useState<EventRecord | null>(null);
  const [editedPayloadText, setEditedPayloadText] = useState('');
  const [isEditedValid, setIsEditedValid] = useState(true);

  const dlqEvents = events.filter((e) => e.status === 'dlq');

  const openFixModal = (ev: EventRecord) => {
    setEditingEvent(ev);
    setEditedPayloadText(JSON.stringify(ev.originalPayload, null, 2));
    setIsEditedValid(true);
  };

  const handleReplayWithFix = async () => {
    if (!editingEvent || !isEditedValid) return;
    const parsed = JSON.parse(editedPayloadText) as Record<string, unknown>;
    const targetId = editingEvent.id;
    const wfId = editingEvent.workflowId;
    setEditingEvent(null);
    await replayEvents([targetId], wfId, { [targetId]: parsed });
  };

  const handleReplayAll = async () => {
    if (dlqEvents.length === 0) return;
    await replayEvents(dlqEvents.map((e) => e.id));
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[#F8FAFC]">Dead Letter Queue</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Quarantined events whose retry budgets were exhausted. Inspect failure diagnostics,
            patch payloads safely, and replay without mutating original DLQ records.
          </p>
        </div>

        <button
          type="button"
          disabled={dlqEvents.length === 0 || isSimulating}
          onClick={handleReplayAll}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors disabled:opacity-40 whitespace-nowrap"
        >
          <Play className="w-3.5 h-3.5" />
          <span>Replay All DLQ ({dlqEvents.length})</span>
        </button>
      </div>

      {/* DLQ List */}
      {dlqEvents.length === 0 ? (
        <div className="py-16 px-6 text-center rounded-lg border border-[#232833] bg-[#111419]">
          <Skull className="w-7 h-7 mx-auto mb-3 text-[#475569]" />
          <div className="text-sm font-medium text-[#CBD5E1]">Dead Letter Queue is empty</div>
          <p className="mt-1 text-xs text-[#64748B] max-w-md mx-auto">
            Publish the sample "Declined Card" event in the E-Commerce Order Processing workflow to
            watch retries exhaust and land here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {dlqEvents.map((ev) => (
            <div
              key={ev.id}
              className="p-4 rounded-lg border border-[#232833] bg-[#111419] space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="text-sm font-mono font-semibold text-[#F8FAFC]">
                      {ev.eventName}
                    </span>
                    <span className="text-[#475569]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-mono text-rose-400">
                      {ev.dlqQueueName || 'default.dlq'}
                    </span>
                    <span className="text-[#475569]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-mono text-[#94A3B8]">{ev.id}</span>
                    {ev.isDemo && (
                      <>
                        <span className="text-[#475569]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs text-amber-400">Demo</span>
                      </>
                    )}
                  </div>

                  <div className="mt-1 flex items-center flex-wrap gap-x-2 text-xs text-[#7D8798] font-mono tabular-nums">
                    <span>Workflow: {ev.workflowName}</span>
                    <span aria-hidden="true">·</span>
                    <span>Retries: {ev.retryCount}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Quarantined:{' '}
                      {new Date(ev.completedAt || ev.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                        hour12: false,
                      })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setSelectedEventId(ev.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border border-[#262C38] bg-[#151921] text-[#CBD5E1] hover:text-white whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Timeline</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openFixModal(ev)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#2E3545] bg-[#171B22] text-[#E6E9EF] hover:border-blue-500/60 whitespace-nowrap"
                  >
                    <Wrench className="w-3.5 h-3.5 text-amber-400" />
                    <span>Fix &amp; Replay</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSimulating}
                    onClick={() => replayEvents([ev.id], ev.workflowId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-40 whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Replay</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeDlqEvent(ev.id)}
                    title="Purge from DLQ"
                    className="p-1.5 rounded-md border border-[#262C38] bg-[#151921] text-[#94A3B8] hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Diagnostic Failure Reason */}
              <div className="flex items-start gap-2 px-3 py-2 rounded-md bg-red-950/30 border border-red-900/40 text-xs font-mono text-red-200">
                <AlertOctagon className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                <span>
                  {ev.failedNodeName ? `${ev.failedNodeName}: ` : ''}
                  {ev.failureReason || 'Unrecoverable processing error'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Fix Payload & Replay Modal */}
      {editingEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Fix Payload and Replay from DLQ"
        >
          <div className="w-full max-w-2xl rounded-xl border border-[#232833] bg-[#111419] shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#232833]">
              <h2 className="text-base font-semibold text-[#F1F5F9]">
                Patch Payload &amp; Replay from DLQ
              </h2>
              <p className="text-xs text-[#94A3B8] mt-1">
                Tip: e.g. change <code className="text-amber-300">"paymentMethod": "declined_card"</code>{' '}
                to <code className="text-emerald-300">"card_visa"</code>. Original record{' '}
                <span className="font-mono text-[#CBD5E1]">{editingEvent.id}</span> stays untouched.
              </p>
            </div>

            <div className="p-6">
              <JsonEditor
                value={editedPayloadText}
                onChange={setEditedPayloadText}
                height="280px"
                title={`Patched Copy of ${editingEvent.eventName}`}
                fileName={`${editingEvent.id}-patched.json`}
                onValidityChange={(valid) => setIsEditedValid(valid)}
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[#232833] bg-[#0D1015]">
              <button
                type="button"
                onClick={() => setEditingEvent(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-md border border-[#262C38] bg-[#171B22] text-[#CBD5E1] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!isEditedValid || isSimulating}
                onClick={handleReplayWithFix}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-40"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Replay Patched Event</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
