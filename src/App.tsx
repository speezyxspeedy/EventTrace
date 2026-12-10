import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useEventTraceStore } from './store/useEventTraceStore';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ExecutionConsole } from './components/layout/ExecutionConsole';
import { OverviewView } from './components/views/OverviewView';
import { WorkflowBuilderView } from './components/builder/WorkflowBuilderView';
import { EventExplorerView } from './components/views/EventExplorerView';
import { RetryManagerView } from './components/views/RetryManagerView';
import { DeadLetterQueueView } from './components/views/DeadLetterQueueView';
import { EventReplayView } from './components/views/EventReplayView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { TemplatesView } from './components/views/TemplatesView';
import { SettingsView } from './components/views/SettingsView';
import { EventDetailDrawer } from './components/common/EventDetailDrawer';
import { EventProducerModal } from './components/producer/EventProducerModal';

export default function App() {
  const activeSection = useEventTraceStore((s) => s.activeSection);
  const consoleOpen = useEventTraceStore((s) => s.consoleOpen);
  const setConsoleOpen = useEventTraceStore((s) => s.setConsoleOpen);
  const setProducerModalOpen = useEventTraceStore((s) => s.setProducerModalOpen);
  const toastMessage = useEventTraceStore((s) => s.toastMessage);
  const clearToast = useEventTraceStore((s) => s.clearToast);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Global keyboard shortcuts (Ctrl/Cmd+K -> Event Producer, Ctrl/Cmd+J -> Console)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setProducerModalOpen(true);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setConsoleOpen(!consoleOpen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [consoleOpen, setConsoleOpen, setProducerModalOpen]);

  const renderActiveView = () => {
    switch (activeSection) {
      case 'overview':
        return <OverviewView />;
      case 'builder':
        return <WorkflowBuilderView />;
      case 'explorer':
        return <EventExplorerView />;
      case 'retries':
        return <RetryManagerView />;
      case 'dlq':
        return <DeadLetterQueueView />;
      case 'replay':
        return <EventReplayView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'templates':
        return <TemplatesView />;
      case 'settings':
        return <SettingsView />;
    }
  };

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-[#0B0D10] text-[#E6E9EF]">
      <Sidebar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <TopBar onOpenMobileNav={() => setMobileNavOpen(true)} />

        <main className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#0B0D10]">
          {renderActiveView()}
        </main>

        <ExecutionConsole />
      </div>

      {/* Overlays */}
      <EventDetailDrawer />
      <EventProducerModal />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-12 right-5 z-50 flex items-center gap-3 px-4 py-2.5 rounded-lg border text-xs font-medium shadow-xl ${
            toastMessage.tone === 'success'
              ? 'bg-[#10221C] border-emerald-700/60 text-emerald-200'
              : toastMessage.tone === 'error'
                ? 'bg-[#261216] border-red-800/60 text-red-200'
                : 'bg-[#151A24] border-[#2C3548] text-[#E2E8F0]'
          }`}
        >
          <span>{toastMessage.text}</span>
          <button
            type="button"
            onClick={clearToast}
            aria-label="Dismiss notification"
            className="text-current opacity-70 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
