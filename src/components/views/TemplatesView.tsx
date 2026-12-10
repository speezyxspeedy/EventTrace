import { ArrowRight, Layers, Play } from 'lucide-react';
import { WORKFLOW_TEMPLATES } from '../../data/templates';
import { useEventTraceStore } from '../../store/useEventTraceStore';

export function TemplatesView() {
  const loadTemplateIntoWorkspace = useEventTraceStore((s) => s.loadTemplateIntoWorkspace);

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[#F8FAFC]">Workflow Templates</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Production-inspired event-driven architecture blueprints ready to load, customize, and
          simulate in the visual editor.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {WORKFLOW_TEMPLATES.map((tpl) => {
          const producer = tpl.nodes.find((n) => n.data.kind === 'producer');
          const defaultEvent = producer?.data.producerConfig?.eventName || 'custom.event';

          return (
            <div
              key={tpl.id}
              className="flex flex-col justify-between p-5 rounded-lg border border-[#232833] bg-[#111419] hover:border-[#354054] transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#7D8798]">
                  <span>{tpl.category}</span>
                  <span className="font-mono tabular-nums">
                    {tpl.nodes.length} nodes · {tpl.edges.length} edges
                  </span>
                </div>

                <h2 className="mt-2 text-base font-semibold text-[#F8FAFC]">{tpl.name}</h2>
                <p className="mt-1.5 text-xs text-[#94A3B8] leading-relaxed">{tpl.description}</p>

                {/* Topology Node Sequence Preview */}
                <div className="mt-4 pt-3 border-t border-[#1E2430] space-y-2">
                  <div className="text-[11px] text-[#64748B]">
                    Primary event:{' '}
                    <span className="font-mono text-[#CBD5E1]">{defaultEvent}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[#94A3B8]">
                    {tpl.nodes.map((node, idx) => (
                      <span key={node.id} className="inline-flex items-center gap-1.5">
                        <span className="text-[#CBD5E1]">{node.data.label}</span>
                        {idx < tpl.nodes.length - 1 && (
                          <ArrowRight className="w-3 h-3 text-[#475569]" aria-hidden="true" />
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#1E2430]">
                <button
                  type="button"
                  onClick={() => loadTemplateIntoWorkspace(tpl.id)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Load into Visual Editor</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-4 rounded-lg border border-[#232833] bg-[#0D1015] flex items-center gap-3 text-xs text-[#94A3B8]">
        <Layers className="w-4 h-4 text-blue-400 shrink-0" />
        <span>
          Loading a template creates a fresh editable copy in your local workspace without
          overwriting existing workflows.
        </span>
      </div>
    </div>
  );
}
