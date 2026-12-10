import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useEventTraceStore } from '../../store/useEventTraceStore';

const EVENT_TYPE_COLORS = ['#3B82F6', '#10B981', '#8B5CF6', '#F59E0B', '#06B6D4', '#EC4899'];

export function AnalyticsView() {
  const allEvents = useEventTraceStore((s) => s.events);
  const [datasetFilter, setDatasetFilter] = useState<'all' | 'live' | 'demo'>('all');

  const events = useMemo(() => {
    if (datasetFilter === 'live') return allEvents.filter((e) => !e.isDemo);
    if (datasetFilter === 'demo') return allEvents.filter((e) => e.isDemo);
    return allEvents;
  }, [allEvents, datasetFilter]);

  const throughputSeries = useMemo(() => {
    const sorted = [...events].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    const map = new Map<string, { time: string; count: number; delivered: number; failed: number }>();
    sorted.forEach((ev) => {
      const d = new Date(ev.createdAt);
      const label = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const bucket = map.get(label) || { time: label, count: 0, delivered: 0, failed: 0 };
      bucket.count += 1;
      if (ev.status === 'delivered') bucket.delivered += 1;
      if (ev.status === 'failed' || ev.status === 'dlq') bucket.failed += 1;
      map.set(label, bucket);
    });
    return Array.from(map.values());
  }, [events]);

  const successVsFailure = useMemo(
    () => [
      {
        label: 'Delivered',
        value: events.filter((e) => e.status === 'delivered').length,
        color: '#10B981',
      },
      {
        label: 'Failed',
        value: events.filter((e) => e.status === 'failed').length,
        color: '#EF4444',
      },
      {
        label: 'DLQ',
        value: events.filter((e) => e.status === 'dlq').length,
        color: '#F43F5E',
      },
      {
        label: 'Filtered',
        value: events.filter((e) => e.status === 'filtered').length,
        color: '#64748B',
      },
    ],
    [events]
  );

  const durationSeries = useMemo(() => {
    return [...events]
      .slice(0, 14)
      .reverse()
      .map((ev, idx) => ({
        label: `#${idx + 1} ${ev.eventName.split('.')[0]}`,
        durationMs: ev.durationMs,
        status: ev.status,
      }));
  }, [events]);

  const failingNodesData = useMemo(() => {
    const counts = new Map<string, number>();
    events.forEach((ev) => {
      ev.timeline.forEach((step) => {
        if (step.status === 'failed' && step.nodeKind !== 'dlq') {
          counts.set(step.nodeName, (counts.get(step.nodeName) || 0) + 1);
        }
      });
    });
    return Array.from(counts.entries())
      .map(([node, failures]) => ({ node, failures }))
      .sort((a, b) => b.failures - a.failures)
      .slice(0, 6);
  }, [events]);

  const retryDistribution = useMemo(() => {
    const buckets: Record<string, number> = { '0 retries': 0, '1 retry': 0, '2 retries': 0, '3+ retries': 0 };
    events.forEach((ev) => {
      if (ev.retryCount === 0) buckets['0 retries'] += 1;
      else if (ev.retryCount === 1) buckets['1 retry'] += 1;
      else if (ev.retryCount === 2) buckets['2 retries'] += 1;
      else buckets['3+ retries'] += 1;
    });
    return Object.entries(buckets).map(([bucket, count]) => ({ bucket, count }));
  }, [events]);

  const eventTypeDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    events.forEach((ev) => {
      counts.set(ev.eventName, (counts.get(ev.eventName) || 0) + 1);
    });
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [events]);

  const tooltipStyle = {
    backgroundColor: '#151921',
    border: '1px solid #2A3142',
    borderRadius: '8px',
    fontSize: '12px',
    color: '#E6E9EF',
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[#F8FAFC]">Simulation Analytics</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            All charts derive strictly from your local event records ({events.length} record
            {events.length === 1 ? '' : 's'} shown).
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111419] border border-[#232833]">
          {(
            [
              ['all', `All (${allEvents.length})`],
              ['live', `User Simulated (${allEvents.filter((e) => !e.isDemo).length})`],
              ['demo', `Seeded Demo (${allEvents.filter((e) => e.isDemo).length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setDatasetFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                datasetFilter === key
                  ? 'bg-[#1D2432] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#E6E9EF]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {events.length === 0 ? (
        <div className="py-16 text-center rounded-lg border border-[#232833] bg-[#111419]">
          <div className="text-sm font-medium text-[#CBD5E1]">No simulation records in this slice</div>
          <p className="mt-1 text-xs text-[#64748B]">
            Run simulations from the Workflow Builder or Event Producer to populate live analytics.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 1. Throughput Over Time */}
          <div className="p-5 rounded-lg border border-[#232833] bg-[#111419]">
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Event Throughput Over Time</h2>
            <p className="text-xs text-[#7D8798] mb-4">Volume by minute timestamp</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={throughputSeries} margin={{ top: 5, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="#1E2430" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="time" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="count"
                    name="Total"
                    stroke="#3B82F6"
                    fill="#3B82F625"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="failed"
                    name="Failed/DLQ"
                    stroke="#EF4444"
                    fill="#EF444420"
                    strokeWidth={1.75}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 2. Success vs Failure */}
          <div className="p-5 rounded-lg border border-[#232833] bg-[#111419]">
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Success vs Failure Breakdown</h2>
            <p className="text-xs text-[#7D8798] mb-4">Final outcome counts across workflows</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={successVsFailure} margin={{ top: 5, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="#1E2430" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="value" name="Events" radius={[4, 4, 0, 0]} maxBarSize={48}>
                    {successVsFailure.map((item) => (
                      <Cell key={item.label} fill={item.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 3. Processing Duration Chart */}
          <div className="p-5 rounded-lg border border-[#232833] bg-[#111419]">
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Processing Duration (ms)</h2>
            <p className="text-xs text-[#7D8798] mb-4">Simulated latency of recent events</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={durationSeries} margin={{ top: 5, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="#1E2430" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" stroke="#64748B" fontSize={10.5} tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="durationMs" name="Duration (ms)" fill="#38BDF8" radius={[4, 4, 0, 0]} maxBarSize={34} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 4. Most Frequently Failing Nodes */}
          <div className="p-5 rounded-lg border border-[#232833] bg-[#111419]">
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Most Frequently Failing Nodes</h2>
            <p className="text-xs text-[#7D8798] mb-4">Nodes recording error execution steps</p>
            <div className="h-56">
              {failingNodesData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
                  Zero node failures recorded in this dataset.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={failingNodesData}
                    layout="vertical"
                    margin={{ top: 5, right: 16, left: 20, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#1E2430" strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} stroke="#64748B" fontSize={11} />
                    <YAxis
                      type="category"
                      dataKey="node"
                      width={130}
                      stroke="#CBD5E1"
                      fontSize={11}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="failures" name="Failures" fill="#EF4444" radius={[0, 4, 4, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* 5. Retry Distribution */}
          <div className="p-5 rounded-lg border border-[#232833] bg-[#111419]">
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Retry Distribution</h2>
            <p className="text-xs text-[#7D8798] mb-4">Events grouped by retry attempt count</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={retryDistribution} margin={{ top: 5, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="#1E2430" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="bucket" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Events" fill="#F59E0B" radius={[4, 4, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 6. Event Type Distribution */}
          <div className="p-5 rounded-lg border border-[#232833] bg-[#111419]">
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Event Type Distribution</h2>
            <p className="text-xs text-[#7D8798] mb-4">Proportion by domain event name</p>
            <div className="h-56 flex items-center gap-4">
              <div className="flex-1 h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={eventTypeDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {eventTypeDistribution.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={EVENT_TYPE_COLORS[idx % EVENT_TYPE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="w-44 space-y-2 pr-2">
                {eventTypeDistribution.map((entry, idx) => (
                  <div key={entry.name} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{
                          backgroundColor: EVENT_TYPE_COLORS[idx % EVENT_TYPE_COLORS.length],
                        }}
                      />
                      <span className="font-mono text-[#CBD5E1] truncate">{entry.name}</span>
                    </div>
                    <span className="font-mono text-[#94A3B8] tabular-nums">{entry.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
