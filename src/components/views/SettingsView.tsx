import { useRef, useState, type ChangeEvent } from 'react';
import { Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useEventTraceStore } from '../../store/useEventTraceStore';
import { ConfirmDialog } from '../common/ConfirmDialog';

export function SettingsView() {
  const preferences = useEventTraceStore((s) => s.preferences);
  const updatePreferences = useEventTraceStore((s) => s.updatePreferences);
  const savedPayloads = useEventTraceStore((s) => s.savedPayloads);
  const deleteSavedPayload = useEventTraceStore((s) => s.deleteSavedPayload);
  const workflows = useEventTraceStore((s) => s.workflows);
  const events = useEventTraceStore((s) => s.events);
  const clearEventHistory = useEventTraceStore((s) => s.clearEventHistory);
  const clearDemoEvents = useEventTraceStore((s) => s.clearDemoEvents);
  const factoryResetWorkspace = useEventTraceStore((s) => s.factoryResetWorkspace);
  const importFullBackup = useEventTraceStore((s) => s.importFullBackup);
  const showToast = useEventTraceStore((s) => s.showToast);

  const backupInputRef = useRef<HTMLInputElement>(null);
  const [confirmMode, setConfirmMode] = useState<'history' | 'demo' | 'factory' | null>(null);

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      version: 1,
      workflows,
      events,
      savedPayloads,
      preferences,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eventtrace-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported complete workspace backup', 'success');
  };

  const handleImportBackup = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importFullBackup(String(reader.result || ''));
      if (!res.ok) {
        showToast(res.error || 'Failed to restore backup', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold text-[#F8FAFC]">Settings &amp; Persistence</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Configure local simulation behavior, manage saved payloads, and back up or reset
          localStorage data.
        </p>
      </div>

      {/* Simulation Engine Preferences */}
      <section className="p-5 rounded-lg border border-[#232833] bg-[#111419] space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#F1F5F9]">Simulation Engine Preferences</h2>
          <p className="text-xs text-[#7D8798] mt-0.5">
            EventTrace runs entirely in your browser without connecting to external message brokers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
              Default Max Retries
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
              className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
              Default Retry Delay (ms)
            </label>
            <input
              type="number"
              min={50}
              max={5000}
              step={50}
              value={preferences.defaultRetryDelayMs}
              onChange={(e) =>
                updatePreferences({
                  defaultRetryDelayMs: Math.max(50, Number(e.target.value) || 50),
                })
              }
              className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
              Canvas Step Delay (ms)
            </label>
            <input
              type="number"
              min={0}
              max={1000}
              step={20}
              value={preferences.stepAnimationDelayMs}
              onChange={(e) =>
                updatePreferences({
                  stepAnimationDelayMs: Math.max(0, Math.min(1000, Number(e.target.value) || 0)),
                })
              }
              className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF]"
            />
          </div>
        </div>

        <div className="pt-2 space-y-2.5">
          <label className="flex items-center gap-2.5 text-xs text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.autoOpenConsole}
              onChange={(e) => updatePreferences({ autoOpenConsole: e.target.checked })}
              className="accent-blue-500"
            />
            <span>Automatically open bottom execution console when publishing an event</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.showMinimap}
              onChange={(e) => updatePreferences({ showMinimap: e.target.checked })}
              className="accent-blue-500"
            />
            <span>Display minimap overlay in Workflow Builder</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.compactTable}
              onChange={(e) => updatePreferences({ compactTable: e.target.checked })}
              className="accent-blue-500"
            />
            <span>Use compact row density in Event Stream Explorer</span>
          </label>
        </div>
      </section>

      {/* Saved Payloads */}
      <section className="p-5 rounded-lg border border-[#232833] bg-[#111419] space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#F1F5F9]">
              Saved Payload Presets ({savedPayloads.length})
            </h2>
            <p className="text-xs text-[#7D8798] mt-0.5">
              Reusable JSON payloads persisted in localStorage for the Event Producer.
            </p>
          </div>
        </div>

        {savedPayloads.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#64748B]">No saved payloads.</div>
        ) : (
          <div className="divide-y divide-[#1D222C] border border-[#1E2430] rounded-md overflow-hidden">
            {savedPayloads.map((sp) => (
              <div
                key={sp.id}
                className="px-3.5 py-2.5 bg-[#0D1015] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#E6E9EF] truncate">{sp.name}</div>
                  <div className="text-[11px] font-mono text-[#64748B]">
                    {sp.eventName} · {sp.source}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteSavedPayload(sp.id)}
                  title="Delete saved payload"
                  className="p-1.5 rounded text-[#94A3B8] hover:text-red-400 hover:bg-[#1B202A]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Backup & Restore */}
      <section className="p-5 rounded-lg border border-[#232833] bg-[#111419] space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[#F1F5F9]">Workspace Backup</h2>
          <p className="text-xs text-[#7D8798] mt-0.5">
            Export or restore workflows, event history, payloads, and preferences as a JSON file.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={backupInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportBackup}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-[#262C38] bg-[#171B22] text-[#E6E9EF] hover:bg-[#1E2430]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Workspace JSON</span>
          </button>
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-[#262C38] bg-[#171B22] text-[#E6E9EF] hover:bg-[#1E2430]"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Backup JSON</span>
          </button>
        </div>
      </section>

      {/* Reset & Clear Controls */}
      <section className="p-5 rounded-lg border border-red-900/40 bg-[#111419] space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-red-300">Data Management &amp; Reset</h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Clear local simulation history or restore factory templates. Actions require
            confirmation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmMode('demo')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-[#262C38] bg-[#171B22] text-[#CBD5E1] hover:text-white"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove Seeded Demo Events</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmMode('history')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-red-900/50 bg-red-950/30 text-red-200 hover:bg-red-950/50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear All Event History ({events.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmMode('factory')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-red-600 hover:bg-red-500 text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Factory Reset Workspace</span>
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmMode === 'demo'}
        title="Remove seeded demo events?"
        description="This deletes only the initial demo records while keeping every event you simulated yourself."
        confirmLabel="Remove Demo Events"
        danger={false}
        onCancel={() => setConfirmMode(null)}
        onConfirm={() => {
          clearDemoEvents();
          setConfirmMode(null);
        }}
      />

      <ConfirmDialog
        open={confirmMode === 'history'}
        title="Clear all event history?"
        description="This permanently removes all simulated and demo events, retry records, and DLQ items from localStorage. Your workflows will remain intact."
        confirmLabel="Clear History"
        onCancel={() => setConfirmMode(null)}
        onConfirm={() => {
          clearEventHistory();
          setConfirmMode(null);
        }}
      />

      <ConfirmDialog
        open={confirmMode === 'factory'}
        title="Factory reset EventTrace?"
        description="This resets all workflows, node configurations, saved payloads, preferences, and event history back to the initial defaults."
        confirmLabel="Reset Workspace"
        onCancel={() => setConfirmMode(null)}
        onConfirm={() => {
          factoryResetWorkspace();
          setConfirmMode(null);
        }}
      />
    </div>
  );
}
