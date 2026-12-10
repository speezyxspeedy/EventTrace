import {
  Activity,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  History,
  Layers,
  LayoutDashboard,
  RotateCcw,
  Settings,
  Skull,
  X,
} from 'lucide-react';
import { useEventTraceStore } from '../../store/useEventTraceStore';
import type { NavSection } from '../../types/eventtrace';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  Icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'builder', label: 'Workflow Builder', Icon: GitBranch },
  { id: 'explorer', label: 'Event Explorer', Icon: Activity },
  { id: 'retries', label: 'Retry Manager', Icon: RotateCcw },
  { id: 'dlq', label: 'Dead Letter Queue', Icon: Skull },
  { id: 'replay', label: 'Event Replay', Icon: History },
  { id: 'analytics', label: 'Analytics', Icon: BarChart3 },
  { id: 'templates', label: 'Templates', Icon: Layers },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const activeSection = useEventTraceStore((s) => s.activeSection);
  const setActiveSection = useEventTraceStore((s) => s.setActiveSection);
  const collapsed = useEventTraceStore((s) => s.sidebarCollapsed);
  const setCollapsed = useEventTraceStore((s) => s.setSidebarCollapsed);
  const events = useEventTraceStore((s) => s.events);

  const failedCount = events.filter((e) => e.status === 'failed' || e.status === 'retrying').length;
  const dlqCount = events.filter((e) => e.status === 'dlq').length;

  const getCount = (id: NavSection): number | null => {
    if (id === 'explorer' && events.length > 0) return events.length;
    if (id === 'retries' && failedCount > 0) return failedCount;
    if (id === 'dlq' && dlqCount > 0) return dlqCount;
    return null;
  };

  const handleNavClick = (id: NavSection) => {
    setActiveSection(id);
    onCloseMobile();
  };

  const sidebarContent = (isMobile: boolean) => (
    <aside
      className={`h-full flex flex-col border-r border-[#232833] bg-[#111419] transition-[width] duration-150 ${
        !isMobile && collapsed ? 'w-16' : 'w-60'
      }`}
    >
      {/* Brand Row */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-[#232833] shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('overview')}
          className="flex items-center gap-2.5 min-w-0 text-left"
        >
          <span className="w-7 h-7 rounded-md bg-blue-600/15 border border-blue-500/40 flex items-center justify-center text-blue-400 shrink-0">
            <GitBranch className="w-4 h-4" />
          </span>
          {(isMobile || !collapsed) && (
            <span className="text-[15px] font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap">
              EventTrace
            </span>
          )}
        </button>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="p-1.5 rounded-md text-[#94A3B8] hover:text-white hover:bg-[#1B202A]"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-md text-[#7D8798] hover:text-[#E6E9EF] hover:bg-[#1B202A] transition-colors shrink-0"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto p-2.5 space-y-0.5" aria-label="Primary navigation">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = activeSection === id;
          const count = getCount(id);

          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNavClick(id)}
              title={!isMobile && collapsed ? label : undefined}
              className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium transition-colors ${
                active
                  ? 'bg-[#1A2130] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#E6E9EF] hover:bg-[#161B24]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-blue-400' : 'text-[#7D8798]'}`}
                  aria-hidden="true"
                />
                {(isMobile || !collapsed) && <span className="truncate">{label}</span>}
              </span>

              {(isMobile || !collapsed) && count !== null && (
                <span
                  className={`text-[11px] font-mono tabular-nums shrink-0 ${
                    id === 'dlq'
                      ? 'text-rose-400'
                      : id === 'retries'
                        ? 'text-amber-400'
                        : 'text-[#64748B]'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Quiet Local Simulation Disclaimer Footer */}
      {(isMobile || !collapsed) && (
        <div className="px-4 py-3 border-t border-[#232833] text-[11px] text-[#64748B] leading-relaxed">
          Local simulation workspace · Data stored in browser localStorage
        </div>
      )}
    </aside>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden md:block h-full shrink-0">{sidebarContent(false)}</div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div className="h-full z-10">{sidebarContent(true)}</div>
          <div
            className="flex-1 bg-black/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
        </div>
      )}
    </>
  );
}
