import type { DragEvent } from 'react';
import {
  Filter,
  GitFork,
  Plus,
  Radio,
  RotateCcw,
  Server,
  Skull,
  Wand2,
} from 'lucide-react';
import { NODE_CATALOG } from '../../data/templates';
import type { NodeKind } from '../../types/eventtrace';

const ICONS: Record<NodeKind, { Icon: typeof Radio; color: string }> = {
  producer: { Icon: Radio, color: 'text-blue-400' },
  router: { Icon: GitFork, color: 'text-violet-400' },
  filter: { Icon: Filter, color: 'text-cyan-400' },
  transformer: { Icon: Wand2, color: 'text-teal-400' },
  consumer: { Icon: Server, color: 'text-emerald-400' },
  retry: { Icon: RotateCcw, color: 'text-amber-400' },
  dlq: { Icon: Skull, color: 'text-red-400' },
};

interface NodePaletteProps {
  onAddNode: (kind: NodeKind) => void;
}

export function NodePalette({ onAddNode }: NodePaletteProps) {
  const onDragStart = (event: DragEvent, kind: NodeKind) => {
    event.dataTransfer.setData('application/eventtrace-node', kind);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div className="w-56 shrink-0 border-r border-[#232833] bg-[#111419] flex flex-col overflow-hidden">
      <div className="px-4 py-3 border-b border-[#232833]">
        <h3 className="text-xs font-semibold text-[#E6E9EF]">Node Palette</h3>
        <p className="text-[11px] text-[#64748B] mt-0.5">Drag onto canvas or click to add</p>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {NODE_CATALOG.map((item) => {
          const { Icon, color } = ICONS[item.kind];
          return (
            <div
              key={item.kind}
              draggable
              onDragStart={(e) => onDragStart(e, item.kind)}
              onClick={() => onAddNode(item.kind)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onAddNode(item.kind);
                }
              }}
              className="group flex items-start gap-2.5 p-2.5 rounded-lg border border-[#1E2430] bg-[#151921] hover:border-[#354054] hover:bg-[#191E28] cursor-grab active:cursor-grabbing transition-colors"
            >
              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${color}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-medium text-[#E6E9EF] truncate">{item.title}</span>
                  <Plus className="w-3 h-3 text-[#64748B] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </div>
                <p className="text-[11px] text-[#7D8798] leading-snug mt-0.5">{item.shortDesc}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="px-4 py-3 border-t border-[#232833] text-[11px] text-[#64748B] space-y-1">
        <div>Connect right handle to left handle</div>
        <div className="font-mono text-[10.5px] text-[#526077]">
          Del: remove · Ctrl+D: duplicate
        </div>
      </div>
    </div>
  );
}
