import { Menu, Send, Terminal } from 'lucide-react';
import { useEventTraceStore } from '../../store/useEventTraceStore';
import type { NavSection } from '../../types/eventtrace';

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  builder: 'Workflow Builder',
  explorer: 'Event Explorer',
  retries: 'Retry Manager',
  dlq: 'Dead Letter Queue',
  replay: 'Event Replay',
  analytics: 'Analytics',
  templates: 'Templates',
  settings: 'Settings',
};

interface TopBarProps {
  onOpenMobileNav: () => void;
}

export function TopBar({ onOpenMobileNav }: TopBarProps) {
  const activeSection = useEventTraceStore((s) => s.activeSection);
  const workflows = useEventTraceStore((s) => s.workflows);
  const activeWorkflowId = useEventTraceStore((s) => s.activeWorkflowId);
  const setActiveWorkflowId = useEventTraceStore((s) => s.setActiveWorkflowId);
  const setProducerModalOpen = useEventTraceStore((s) => s.setProducerModalOpen);
  const consoleOpen = useEventTraceStore((s) => s.consoleOpen);
  const setConsoleOpen = useEventTraceStore((s) => s.setConsoleOpen);
  const consoleLogsCount = useEventTraceStore((s) => s.consoleLogs.length);

  return (
    <header className="h-14 px-4 md:px-6 flex items-center justify-between gap-4 border-b border-[#232833] bg-[#111419] shrink-0">
      {/* Left: Mobile Menu + Contextual Breadcrumb + Active Workflow Selector */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="md:hidden p-1.5 rounded-md text-[#94A3B8] hover:text-white hover:bg-[#1B202A] shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-xs min-w-0">
          <span className="text-[#7D8798] hidden sm:inline whitespace-nowrap">Workspace</span>
          <span className="text-[#475569] hidden sm:inline" aria-hidden="true">
            /
          </span>
          <span className="font-medium text-[#E6E9EF] whitespace-nowrap">
            {SECTION_TITLES[activeSection]}
          </span>
        </div>

        <span className="text-[#323949] hidden sm:inline" aria-hidden="true">
          |
        </span>

        <div className="hidden sm:flex items-center gap-2 min-w-0">
          <label htmlFor="workspace-workflow-select" className="sr-only">
            Active workflow
          </label>
          <select
            id="workspace-workflow-select"
            value={activeWorkflowId}
            onChange={(e) => setActiveWorkflowId(e.target.value)}
            className="max-w-[230px] px-2.5 py-1.5 text-xs rounded-md bg-[#0B0D10] border border-[#262C38] text-[#CBD5E1] hover:border-[#384357] focus:outline-none focus:border-blue-500 truncate"
          >
            {workflows.map((wf) => (
              <option key={wf.id} value={wf.id}>
                {wf.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Right: Console Toggle + Primary Action */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => setConsoleOpen(!consoleOpen)}
          title="Toggle execution console (Ctrl+J)"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
            consoleOpen
              ? 'border-blue-500/50 bg-[#182131] text-blue-200'
              : 'border-[#262C38] bg-[#151921] text-[#94A3B8] hover:text-[#E6E9EF]'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Console</span>
          <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
            {consoleLogsCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setProducerModalOpen(true)}
          title="Open Event Producer (Ctrl+K)"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Publish Event</span>
        </button>
      </div>
    </header>
  );
}
