import { useEffect, useState } from 'react';
import { BookmarkPlus, Layers, RefreshCw, Send, Sparkles, X } from 'lucide-react';
import { useEventTraceStore } from '../../store/useEventTraceStore';
import { SAMPLE_EVENT_PRESETS } from '../../data/templates';
import { JsonEditor } from '../common/JsonEditor';

function generateEventId(): string {
  return `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function EventProducerModal() {
  const open = useEventTraceStore((s) => s.producerModalOpen);
  const setOpen = useEventTraceStore((s) => s.setProducerModalOpen);
  const workflows = useEventTraceStore((s) => s.workflows);
  const activeWorkflowId = useEventTraceStore((s) => s.activeWorkflowId);
  const savedPayloads = useEventTraceStore((s) => s.savedPayloads);
  const publishEvent = useEventTraceStore((s) => s.publishEvent);
  const publishBatchEvents = useEventTraceStore((s) => s.publishBatchEvents);
  const savePayloadPreset = useEventTraceStore((s) => s.savePayloadPreset);
  const isSimulating = useEventTraceStore((s) => s.isSimulating);

  const [targetWorkflowId, setTargetWorkflowId] = useState(activeWorkflowId);
  const [eventName, setEventName] = useState(SAMPLE_EVENT_PRESETS[0].eventName);
  const [eventId, setEventId] = useState(generateEventId);
  const [source, setSource] = useState(SAMPLE_EVENT_PRESETS[0].source);
  const [timestamp, setTimestamp] = useState(() => new Date().toISOString());
  const [payloadText, setPayloadText] = useState(() =>
    JSON.stringify(SAMPLE_EVENT_PRESETS[0].payload, null, 2)
  );
  const [isValidJson, setIsValidJson] = useState(true);
  const [saveName, setSaveName] = useState('');
  const [showSaveInput, setShowSaveInput] = useState(false);

  useEffect(() => {
    if (open) {
      setTargetWorkflowId(activeWorkflowId);
      setTimestamp(new Date().toISOString());
    }
  }, [open, activeWorkflowId]);

  if (!open) return null;

  const effectiveWorkflowId = workflows.some((w) => w.id === targetWorkflowId)
    ? targetWorkflowId
    : activeWorkflowId;

  const applyPreset = (presetId: string) => {
    const sample = SAMPLE_EVENT_PRESETS.find((p) => p.id === presetId);
    if (sample) {
      setEventName(sample.eventName);
      setSource(sample.source);
      setPayloadText(JSON.stringify(sample.payload, null, 2));
      setEventId(generateEventId());
      setTimestamp(new Date().toISOString());
      return;
    }
    const saved = savedPayloads.find((p) => p.id === presetId);
    if (saved) {
      setEventName(saved.eventName);
      setSource(saved.source);
      setPayloadText(saved.payload);
      setEventId(generateEventId());
      setTimestamp(new Date().toISOString());
    }
  };

  const handlePublish = async () => {
    if (!isValidJson) return;
    const parsed = JSON.parse(payloadText) as Record<string, unknown>;
    setOpen(false);
    await publishEvent(
      {
        id: eventId.trim() || generateEventId(),
        eventName: eventName.trim() || 'custom.event',
        source: source.trim() || 'manual-producer',
        timestamp: timestamp.trim() || new Date().toISOString(),
        payload: parsed,
      },
      effectiveWorkflowId
    );
    setEventId(generateEventId());
    setTimestamp(new Date().toISOString());
  };

  const handlePublishBurst = async () => {
    if (!isValidJson) return;
    const basePayload = JSON.parse(payloadText) as Record<string, unknown>;
    setOpen(false);
    const burst = Array.from({ length: 5 }, (_, idx) => {
      const cloned = structuredClone(basePayload);
      if (typeof cloned.total === 'number') {
        cloned.total = idx === 2 ? 15 : Math.round((cloned.total + idx * 35) * 100) / 100;
      }
      if (idx === 3 && 'paymentMethod' in cloned) {
        cloned.paymentMethod = 'declined_card';
      }
      cloned.batchSeq = idx + 1;
      return {
        id: generateEventId(),
        eventName: eventName.trim() || 'custom.event',
        source: source.trim() || 'burst-simulator',
        timestamp: new Date().toISOString(),
        payload: cloned,
      };
    });
    await publishBatchEvents(burst, effectiveWorkflowId);
  };

  const handleSavePreset = () => {
    if (!saveName.trim() || !isValidJson) return;
    savePayloadPreset({
      name: saveName.trim(),
      eventName: eventName.trim() || 'custom.event',
      source: source.trim() || 'manual-producer',
      payload: payloadText,
    });
    setSaveName('');
    setShowSaveInput(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Event Producer"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl border border-[#232833] bg-[#111419] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#232833]">
          <div>
            <h2 className="text-base font-semibold text-[#F1F5F9]">Event Producer</h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Construct and publish a simulated JSON event directly into a local workflow.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close Event Producer"
            className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#E6E9EF] hover:bg-[#1B202A] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Quick Sample Presets */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-[#CBD5E1]">Load Sample Event</label>
              <span className="text-[11px] text-[#64748B]">Local simulation presets</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_EVENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  title={preset.description}
                  className="px-2.5 py-1.5 text-xs font-mono rounded-md border border-[#262C38] bg-[#171B22] text-[#CBD5E1] hover:border-blue-500/60 hover:text-white transition-colors whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
              {savedPayloads
                .filter((sp) => !SAMPLE_EVENT_PRESETS.some((p) => p.id === sp.id))
                .map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => applyPreset(sp.id)}
                    className="px-2.5 py-1.5 text-xs font-mono rounded-md border border-blue-500/30 bg-blue-500/10 text-blue-200 hover:border-blue-400 transition-colors whitespace-nowrap"
                  >
                    {sp.name}
                  </button>
                ))}
            </div>
          </div>

          {/* Metadata Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                Target Workflow
              </label>
              <select
                value={effectiveWorkflowId}
                onChange={(e) => setTargetWorkflowId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
              >
                {workflows.map((wf) => (
                  <option key={wf.id} value={wf.id}>
                    {wf.name} ({wf.nodes.length} nodes)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Event Name</label>
              <input
                type="text"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                placeholder="e.g. order.created"
                className="w-full px-3 py-2 text-sm font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Event ID</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={eventId}
                  onChange={(e) => setEventId(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setEventId(generateEventId())}
                  title="Generate new Event ID"
                  className="px-2.5 py-2 rounded-md border border-[#262C38] bg-[#171B22] text-[#94A3B8] hover:text-[#E6E9EF] transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Source</label>
                <input
                  type="text"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  placeholder="checkout-api"
                  className="w-full px-3 py-2 text-sm font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Timestamp</label>
                <div className="flex gap-1">
                  <input
                    type="text"
                    value={timestamp}
                    onChange={(e) => setTimestamp(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#CBD5E1] focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setTimestamp(new Date().toISOString())}
                    title="Set current ISO timestamp"
                    className="px-2 py-2 text-[11px] rounded-md border border-[#262C38] bg-[#171B22] text-[#94A3B8] hover:text-white shrink-0"
                  >
                    Now
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Monaco JSON Payload Editor */}
          <JsonEditor
            value={payloadText}
            onChange={setPayloadText}
            height="250px"
            title="Event Payload (JSON)"
            fileName={`${eventName || 'event'}.json`}
            onValidityChange={(valid) => setIsValidJson(valid)}
          />

          {/* Optional Save Payload Bar */}
          {showSaveInput && (
            <div className="flex items-center gap-2 p-3 rounded-lg border border-[#262C38] bg-[#0D1015]">
              <input
                type="text"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="Preset name (e.g. High-Value EU Order)"
                className="flex-1 px-3 py-1.5 text-xs rounded-md bg-[#111419] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={handleSavePreset}
                disabled={!saveName.trim() || !isValidJson}
                className="px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-40 whitespace-nowrap"
              >
                Save Preset
              </button>
              <button
                type="button"
                onClick={() => setShowSaveInput(false)}
                className="px-2.5 py-1.5 text-xs text-[#94A3B8] hover:text-white whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-[#232833] bg-[#0D1015]">
          <button
            type="button"
            onClick={() => setShowSaveInput((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#262C38] bg-[#171B22] text-[#CBD5E1] hover:bg-[#1E2430] transition-colors whitespace-nowrap"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Save Payload</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!isValidJson || isSimulating}
              onClick={handlePublishBurst}
              title="Publish 5 varied events sequentially to populate charts and test retries"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-[#2E3545] bg-[#171B22] text-[#E6E9EF] hover:bg-[#1F2530] transition-colors disabled:opacity-40 whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5 text-sky-400" />
              <span>Simulate Burst (5)</span>
            </button>
            <button
              type="button"
              disabled={!isValidJson || isSimulating}
              onClick={handlePublish}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors disabled:opacity-40 whitespace-nowrap"
            >
              {isSimulating ? (
                <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>Publish Event</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
