import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  Copy,
  Filter,
  GitFork,
  Radio,
  RotateCcw,
  Server,
  Skull,
  Trash2,
  Wand2,
} from 'lucide-react';
import type { LiveNodeExecutionState, NodeKind, WorkflowNode } from '../../types/eventtrace';
import { useEventTraceStore } from '../../store/useEventTraceStore';

const KIND_META: Record<
  NodeKind,
  {
    label: string;
    iconColor: string;
    Icon: typeof Radio;
  }
> = {
  producer: { label: 'Producer', iconColor: 'text-blue-400', Icon: Radio },
  router: { label: 'Router', iconColor: 'text-violet-400', Icon: GitFork },
  filter: { label: 'Filter', iconColor: 'text-cyan-400', Icon: Filter },
  transformer: { label: 'Transformer', iconColor: 'text-teal-400', Icon: Wand2 },
  consumer: { label: 'Consumer', iconColor: 'text-emerald-400', Icon: Server },
  retry: { label: 'Retry', iconColor: 'text-amber-400', Icon: RotateCcw },
  dlq: { label: 'DLQ', iconColor: 'text-red-400', Icon: Skull },
};

const STATE_RING: Record<LiveNodeExecutionState, string> = {
  idle: 'border-[#272E3D]',
  processing: 'border-sky-400 ring-2 ring-sky-500/25',
  success: 'border-emerald-500/75 ring-1 ring-emerald-500/20',
  warning: 'border-amber-500/80 ring-1 ring-amber-500/20',
  failed: 'border-red-500/85 ring-2 ring-red-500/20',
  skipped: 'border-slate-500/70 opacity-85',
};

const STATE_LABEL: Record<LiveNodeExecutionState, { text: string; color: string } | null> = {
  idle: null,
  processing: { text: 'Processing', color: 'text-sky-400' },
  success: { text: 'Passed', color: 'text-emerald-400' },
  warning: { text: 'Retrying', color: 'text-amber-400' },
  failed: { text: 'Failed', color: 'text-red-400' },
  skipped: { text: 'Filtered', color: 'text-slate-400' },
};

function summarizeNode(node: WorkflowNode['data']): string {
  switch (node.kind) {
    case 'producer':
      return `${node.producerConfig?.eventName || 'event'} · ${node.producerConfig?.source || 'source'}`;
    case 'router':
      return `by ${node.routerConfig?.routeField || 'field'} · ${node.routerConfig?.routes.length || 0} rules`;
    case 'filter':
      return node.filterConfig
        ? `${node.filterConfig.field} ${node.filterConfig.operator} ${node.filterConfig.value}`
        : 'Predicate filter';
    case 'transformer':
      return `${node.transformerConfig?.operations.length || 0} payload transform(s)`;
    case 'consumer': {
      const cfg = node.consumerConfig;
      if (!cfg) return 'Service consumer';
      const faultTag = cfg.forceFail
        ? 'Force Fail'
        : cfg.failureRate > 0
          ? `${cfg.failureRate}% fault`
          : cfg.failConditionField
            ? `fail on ${cfg.failConditionField}`
            : 'nominal';
      return `${cfg.serviceName} · ${cfg.latencyMs}ms · ${faultTag}`;
    }
    case 'retry':
      return `max ${node.retryConfig?.maxAttempts ?? 3}x · ${node.retryConfig?.delayMs ?? 200}ms delay`;
    case 'dlq':
      return node.dlqConfig?.queueName || 'default.dlq';
  }
}

export const CustomWorkflowNode = memo(function CustomWorkflowNode({
  id,
  data,
  selected,
}: NodeProps<WorkflowNode>) {
  const execState = useEventTraceStore((s) => s.liveNodeStates[id] ?? 'idle');
  const duplicateNode = useEventTraceStore((s) => s.duplicateNode);
  const deleteNode = useEventTraceStore((s) => s.deleteNode);

  const meta = KIND_META[data.kind];
  const Icon = meta.Icon;
  const stateLabel = STATE_LABEL[execState];

  return (
    <div
      className={`group w-[228px] rounded-lg bg-[#151921] border transition-all duration-150 ${
        selected
          ? 'border-blue-500 ring-2 ring-blue-500/25 shadow-lg shadow-black/40'
          : STATE_RING[execState]
      }`}
    >
      {data.kind !== 'producer' && (
        <Handle type="target" position={Position.Left} className="!-left-[5px]" />
      )}

      {/* Node Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#222733]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className={`w-3.5 h-3.5 shrink-0 ${meta.iconColor}`} aria-hidden="true" />
          <span className="text-[11px] font-medium text-[#94A3B8] truncate">{meta.label}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {stateLabel && (
            <span className={`text-[11px] font-medium ${stateLabel.color}`}>
              {stateLabel.text}
            </span>
          )}
          <div className="hidden group-hover:flex items-center gap-0.5 ml-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                duplicateNode(id);
              }}
              title="Duplicate node"
              className="p-1 rounded text-[#94A3B8] hover:text-white hover:bg-[#232938]"
            >
              <Copy className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                deleteNode(id);
              }}
              title="Delete node"
              className="p-1 rounded text-[#94A3B8] hover:text-red-400 hover:bg-[#232938]"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Node Body */}
      <div className="px-3 py-2.5">
        <div className="text-[13px] font-semibold text-[#F1F5F9] truncate">{data.label}</div>
        <div className="mt-1 text-[11px] font-mono text-[#8B95A7] truncate tabular-nums">
          {summarizeNode(data)}
        </div>
      </div>

      {data.kind !== 'dlq' && (
        <Handle type="source" position={Position.Right} className="!-right-[5px]" />
      )}
    </div>
  );
});
