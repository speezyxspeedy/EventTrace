import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Filter,
  Loader2,
  RotateCcw,
  Skull,
  XCircle,
} from 'lucide-react';
import type { EventStatus, StepStatus } from '../../types/eventtrace';

interface EventStatusIndicatorProps {
  status: EventStatus;
  compact?: boolean;
}

const EVENT_STATUS_META: Record<
  EventStatus,
  { label: string; colorClass: string; Icon: typeof CheckCircle2 }
> = {
  delivered: {
    label: 'Delivered',
    colorClass: 'text-emerald-400',
    Icon: CheckCircle2,
  },
  failed: {
    label: 'Failed',
    colorClass: 'text-red-400',
    Icon: XCircle,
  },
  dlq: {
    label: 'DLQ',
    colorClass: 'text-rose-400',
    Icon: Skull,
  },
  retrying: {
    label: 'Retrying',
    colorClass: 'text-amber-400',
    Icon: RotateCcw,
  },
  processing: {
    label: 'Processing',
    colorClass: 'text-sky-400',
    Icon: Loader2,
  },
  pending: {
    label: 'Pending',
    colorClass: 'text-slate-400',
    Icon: Clock,
  },
  filtered: {
    label: 'Filtered',
    colorClass: 'text-slate-400',
    Icon: Filter,
  },
};

export function EventStatusIndicator({ status, compact = false }: EventStatusIndicatorProps) {
  const meta = EVENT_STATUS_META[status];
  const Icon = meta.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${
        compact ? 'text-xs' : 'text-[13px]'
      } ${meta.colorClass}`}
    >
      <Icon
        className={`w-3.5 h-3.5 shrink-0 ${status === 'processing' ? 'animate-spin' : ''}`}
        aria-hidden="true"
      />
      <span>{meta.label}</span>
    </span>
  );
}

const STEP_STATUS_META: Record<
  StepStatus,
  { label: string; colorClass: string; Icon: typeof CheckCircle2 }
> = {
  success: { label: 'Success', colorClass: 'text-emerald-400', Icon: CheckCircle2 },
  failed: { label: 'Failed', colorClass: 'text-red-400', Icon: XCircle },
  warning: { label: 'Warning', colorClass: 'text-amber-400', Icon: AlertTriangle },
  skipped: { label: 'Filtered', colorClass: 'text-slate-400', Icon: Filter },
  processing: { label: 'Running', colorClass: 'text-sky-400', Icon: Loader2 },
  pending: { label: 'Pending', colorClass: 'text-slate-400', Icon: Clock },
};

export function StepStatusIndicator({ status }: { status: StepStatus }) {
  const meta = STEP_STATUS_META[status];
  const Icon = meta.Icon;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.colorClass}`}>
      <Icon
        className={`w-3.5 h-3.5 shrink-0 ${status === 'processing' ? 'animate-spin' : ''}`}
        aria-hidden="true"
      />
      <span>{meta.label}</span>
    </span>
  );
}
