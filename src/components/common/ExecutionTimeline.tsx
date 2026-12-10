import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { TimelineStage, TimelineStep } from '../../types/eventtrace';
import { StepStatusIndicator } from './StatusBadge';

const STAGE_LABEL: Record<TimelineStage, string> = {
  received: 'Event Received',
  started: 'Node Execution Started',
  completed: 'Processing Completed',
  filtered: 'Filter Decision',
  routed: 'Route Decision',
  transformed: 'Payload Transformed',
  retry_initiated: 'Retry Initiated',
  failed: 'Failure Recorded',
  delivered: 'Event Delivered',
  dlq: 'Moved to DLQ',
};

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return iso;
  }
}

export function ExecutionTimeline({ steps }: { steps: TimelineStep[] }) {
  const [expandedStepId, setExpandedStepId] = useState<string | null>(null);

  if (steps.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-[#64748B] border border-[#232833] rounded-lg bg-[#0D1015]">
        No execution steps recorded for this event.
      </div>
    );
  }

  return (
    <div className="relative space-y-2">
      {steps.map((step, idx) => {
        const hasSnapshot = Boolean(step.payloadSnapshot);
        const isExpanded = expandedStepId === step.id;

        return (
          <div
            key={step.id}
            className="border border-[#232833] rounded-lg bg-[#111419] px-3.5 py-3 transition-colors hover:border-[#323949]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span className="font-mono text-[#64748B] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="font-medium text-[#E6E9EF]">{step.nodeName}</span>
                  <span className="text-[#475569]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#94A3B8]">{STAGE_LABEL[step.stage]}</span>
                  {step.attempt !== undefined && (
                    <>
                      <span className="text-[#475569]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono text-amber-400 tabular-nums">
                        Attempt #{step.attempt}
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-1.5 text-[13px] text-[#CBD5E1] leading-relaxed">{step.message}</p>
              </div>

              <div className="flex flex-col items-end gap-1 shrink-0">
                <StepStatusIndicator status={step.status} />
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#64748B] tabular-nums">
                  <span>{formatTime(step.timestamp)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{step.durationMs}ms</span>
                </div>
              </div>
            </div>

            {hasSnapshot && (
              <div className="mt-2.5 pt-2 border-t border-[#1D222C]">
                <button
                  type="button"
                  onClick={() => setExpandedStepId(isExpanded ? null : step.id)}
                  className="inline-flex items-center gap-1 text-xs text-[#94A3B8] hover:text-[#E6E9EF] transition-colors"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  <span>{isExpanded ? 'Hide payload snapshot' : 'Inspect payload snapshot'}</span>
                </button>
                {isExpanded && (
                  <pre className="mt-2 p-2.5 rounded bg-[#0B0D10] border border-[#1E2430] text-[11.5px] font-mono text-[#CBD5E1] overflow-x-auto max-h-48">
                    {JSON.stringify(step.payloadSnapshot, null, 2)}
                  </pre>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
