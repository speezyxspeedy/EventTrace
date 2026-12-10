import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Copy,
  FileUp,
  Layers,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { useEventTraceStore } from '../../store/useEventTraceStore';
import { EventStatusIndicator } from '../common/StatusBadge';

export function OverviewView() {
  const events = useEventTraceStore((s) => s.events);
  const workflows = useEventTraceStore((s) => s.workflows);
  const setActiveWorkflowId = useEventTraceStore((s) => s.setActiveWorkflowId);
  const setActiveSection = useEventTraceStore((s) => s.setActiveSection);
  const setSelectedEventId = useEventTraceStore((s) => s.setSelectedEventId);
  const setProducerModalOpen = useEventTraceStore((s) => s.setProducerModalOpen);
  const createBlankWorkflow = useEventTraceStore((s) => s.createBlankWorkflow);
  const duplicateWorkflow = useEventTraceStore((s) => s.duplicateWorkflow);
  const deleteWorkflow = useEventTraceStore((s) => s.deleteWorkflow);
  const importWorkflowJson = useEventTraceStore((s) => s.importWorkflowJson);
  const showToast = useEventTraceStore((s) => s.showToast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newWfModalOpen, setNewWfModalOpen] = useState(false);
  const [newWfName, setNewWfName] = useState('');
  const [newWfDesc, setNewWfDesc] = useState('');

  const metrics = useMemo(() => {
    const total = events.length;
    const delivered = events.filter((e) => e.status === 'delivered').length;
    const failed = events.filter((e) => e.status === 'failed' || e.status === 'dlq').length;
    const filtered = events.filter((e) => e.status === 'filtered').length;
    const retries = events.reduce((acc, e) => acc + e.retryCount, 0);
    const avgDuration =
      total > 0 ? Math.round(events.reduce((acc, e) => acc + e.durationMs, 0) / total) : 0;
    const demoCount = events.filter((e) => e.isDemo).length;
    const liveCount = total - demoCount;
    return {
      total,
      delivered,
      failed,
      filtered,
      retries,
      avgDuration,
      demoCount,
      liveCount,
    };
  }, [events]);

  // Throughput over time derived directly from actual event timestamps
  const throughputData = useMemo(() => {
    const chronological = [...events].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    const buckets = new Map<
      string,
      { label: string; total: number; delivered: number; failed: number }
    >();
    chronological.forEach((ev) => {
      const d = new Date(ev.createdAt);
      const key = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const existing = buckets.get(key) || { label: key, total: 0, delivered: 0, failed: 0 };
      existing.total += 1;
      if (ev.status === 'delivered') existing.delivered += 1;
      if (ev.status === 'failed' || ev.status === 'dlq') existing.failed += 1;
      buckets.set(key, existing);
    });
    return Array.from(buckets.values());
  }, [events]);

  const outcomeDistribution = useMemo(
    () => [
      { name: 'Delivered', count: metrics.delivered, color: '#10B981' },
      { name: 'Failed', count: events.filter((e) => e.status === 'failed').length, color: '#EF4444' },
      { name: 'DLQ', count: events.filter((e) => e.status === 'dlq').length, color: '#F43F5E' },
      { name: 'Filtered', count: metrics.filtered, color: '#64748B' },
    ],
    [events, metrics.delivered, metrics.filtered]
  );

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importWorkflowJson(String(reader.result || ''));
      if (!result.ok) {
        showToast(result.error || 'Failed to import workflow JSON', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCreateWorkflow = () => {
    if (!newWfName.trim()) return;
    createBlankWorkflow(newWfName, newWfDesc || 'Custom event-driven pipeline');
    setNewWfName('');
    setNewWfDesc('');
    setNewWfModalOpen(false);
  };

  const recentEvents = events.slice(0, 6);

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[#F8FAFC]">Workspace Overview</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Local simulation telemetry across {workflows.length} workflow(s) ·{' '}
            <span className="font-mono text-xs tabular-nums text-[#CBD5E1]">
              {metrics.liveCount} simulated
            </span>{' '}
            /{' '}
            <span className="font-mono text-xs tabular-nums text-amber-400">
              {metrics.demoCount} seeded demo
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#262C38] bg-[#151921] text-[#CBD5E1] hover:bg-[#1C222D] transition-colors whitespace-nowrap"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Import Workflow</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('templates')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#262C38] bg-[#151921] text-[#CBD5E1] hover:bg-[#1C222D] transition-colors whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Templates</span>
          </button>
          <button
            type="button"
            onClick={() => setNewWfModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#2E3545] bg-[#171B22] text-[#E6E9EF] hover:bg-[#1F2530] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Workflow</span>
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

      {/* 6 KPI Strip (Single Flat Bordered Container with Clean Dividers) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 rounded-lg border border-[#232833] bg-[#111419] divide-y md:divide-y-0 md:divide-x divide-[#232833]">
        <div className="p-4">
          <div className="text-xs text-[#7D8798]">Total Events</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono text-[#F8FAFC] tabular-nums">
            {metrics.total}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">Local simulation records</div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#7D8798]">Successful</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono text-emerald-400 tabular-nums">
            {metrics.delivered}
          </div>
          <div className="mt-1 text-[11px] font-mono text-[#64748B] tabular-nums">
            {metrics.total > 0 ? Math.round((metrics.delivered / metrics.total) * 100) : 0}% delivery
            rate
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#7D8798]">Failed / DLQ</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono text-red-400 tabular-nums">
            {metrics.failed}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">Requires retry or triage</div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#7D8798]">Retry Count</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono text-amber-400 tabular-nums">
            {metrics.retries}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">Total retry attempts</div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#7D8798]">Avg Processing Time</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono text-[#F8FAFC] tabular-nums">
            {metrics.avgDuration}ms
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">Simulated end-to-end</div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#7D8798]">Active Workflows</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono text-sky-400 tabular-nums">
            {workflows.length}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">Saved in localStorage</div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Throughput Chart */}
        <div className="lg:col-span-7 p-5 rounded-lg border border-[#232833] bg-[#111419]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#F1F5F9]">Event Throughput</h2>
              <p className="text-xs text-[#7D8798]">
                Events processed per minute bucket (local simulation records)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('analytics')}
              className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
            >
              <span>Full Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-56 w-full">
            {throughputData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
                Publish events to plot throughput activity.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={throughputData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ovTotalGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#1E2430" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="#64748B"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    stroke="#64748B"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#151921',
                      border: '1px solid #2A3142',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#E6E9EF',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    name="Total Events"
                    stroke="#3B82F6"
                    strokeWidth={2}
                    fill="url(#ovTotalGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="delivered"
                    name="Delivered"
                    stroke="#10B981"
                    strokeWidth={1.75}
                    fill="transparent"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Success / Failure Distribution */}
        <div className="lg:col-span-5 p-5 rounded-lg border border-[#232833] bg-[#111419]">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Outcome Distribution</h2>
            <p className="text-xs text-[#7D8798]">
              Breakdown by final simulated delivery state
            </p>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={outcomeDistribution}
                margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
              >
                <CartesianGrid stroke="#1E2430" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="name"
                  stroke="#94A3B8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="#64748B"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                  contentStyle={{
                    backgroundColor: '#151921',
                    border: '1px solid #2A3142',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#E6E9EF',
                  }}
                />
                <Bar dataKey="count" name="Events" radius={[4, 4, 0, 0]} maxBarSize={44}>
                  {outcomeDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Split: Active Workflows + Recent Event Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent Workflow Activity */}
        <div className="lg:col-span-5 rounded-lg border border-[#232833] bg-[#111419] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#232833] bg-[#0D1015]">
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Workflows</h2>
            <button
              type="button"
              onClick={() => setActiveSection('builder')}
              className="text-xs text-blue-400 hover:text-blue-300"
            >
              Open Builder
            </button>
          </div>

          <div className="divide-y divide-[#1D222C]">
            {workflows.map((wf) => {
              const wfEventCount = events.filter((e) => e.workflowId === wf.id).length;
              return (
                <div
                  key={wf.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#151A22] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveWorkflowId(wf.id);
                      setActiveSection('builder');
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="text-xs font-semibold text-[#F1F5F9] truncate">{wf.name}</div>
                    <div className="mt-0.5 text-[11px] font-mono text-[#7D8798] tabular-nums">
                      {wf.nodes.length} nodes · {wf.edges.length} edges · {wfEventCount} runs
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => duplicateWorkflow(wf.id)}
                      title="Duplicate workflow"
                      className="p-1.5 rounded text-[#94A3B8] hover:text-white hover:bg-[#232938]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {workflows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteWorkflow(wf.id)}
                        title="Delete workflow"
                        className="p-1.5 rounded text-[#94A3B8] hover:text-red-400 hover:bg-[#232938]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Event Stream */}
        <div className="lg:col-span-7 rounded-lg border border-[#232833] bg-[#111419] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#232833] bg-[#0D1015]">
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Recent Event Stream</h2>
            <button
              type="button"
              onClick={() => setActiveSection('explorer')}
              className="text-xs text-blue-400 hover:text-blue-300"
            >
              View All Events
            </button>
          </div>

          {recentEvents.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#64748B]">
              No events recorded yet. Click Publish Event to run your first simulation.
            </div>
          ) : (
            <div className="divide-y divide-[#1D222C]">
              {recentEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedEventId(ev.id)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#151A22] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-medium text-[#F1F5F9] truncate">
                        {ev.eventName}
                      </span>
                      {ev.isDemo && (
                        <span className="text-[10.5px] font-mono text-amber-400/90">· demo</span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] font-mono text-[#64748B] truncate tabular-nums">
                      {ev.id} · {ev.source} · {ev.workflowName}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
                      {ev.durationMs}ms
                    </span>
                    <EventStatusIndicator status={ev.status} compact />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create Blank Workflow Modal */}
      {newWfModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Create New Workflow"
        >
          <div className="w-full max-w-md rounded-xl border border-[#232833] bg-[#111419] p-6 shadow-2xl space-y-4">
            <h2 className="text-base font-semibold text-[#F8FAFC]">Create New Workflow</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  Workflow Name
                </label>
                <input
                  type="text"
                  autoFocus
                  value={newWfName}
                  onChange={(e) => setNewWfName(e.target.value)}
                  placeholder="e.g. Webhook Ingestion Pipeline"
                  className="w-full px-3 py-2 text-sm rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={newWfDesc}
                  onChange={(e) => setNewWfDesc(e.target.value)}
                  placeholder="Short description of this event flow..."
                  className="w-full px-3 py-2 text-xs rounded-md bg-[#0B0D10] border border-[#262C38] text-[#CBD5E1] focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewWfModalOpen(false)}
                className="px-3.5 py-2 text-xs font-medium rounded-md border border-[#262C38] bg-[#171B22] text-[#CBD5E1]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!newWfName.trim()}
                onClick={handleCreateWorkflow}
                className="px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-40"
              >
                Create &amp; Open Builder
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
