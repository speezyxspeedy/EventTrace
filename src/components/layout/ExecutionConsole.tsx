import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Search, Terminal, Trash2 } from 'lucide-react';
import { useEventTraceStore } from '../../store/useEventTraceStore';
import type { ConsoleLogLevel } from '../../types/eventtrace';

const LEVEL_STYLES: Record<ConsoleLogLevel, string> = {
  info: 'text-sky-400',
  success: 'text-emerald-400',
  warn: 'text-amber-400',
  error: 'text-red-400',
};

export function ExecutionConsole() {
  const consoleOpen = useEventTraceStore((s) => s.consoleOpen);
  const setConsoleOpen = useEventTraceStore((s) => s.setConsoleOpen);
  const consoleLogs = useEventTraceStore((s) => s.consoleLogs);
  const clearLogs = useEventTraceStore((s) => s.clearLogs);
  const setSelectedEventId = useEventTraceStore((s) => s.setSelectedEventId);
  const events = useEventTraceStore((s) => s.events);

  const [levelFilter, setLevelFilter] = useState<ConsoleLogLevel | 'all'>('all');
  const [query, setQuery] = useState('');

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return consoleLogs.filter((log) => {
      if (levelFilter !== 'all' && log.level !== levelFilter) return false;
      if (!q) return true;
      return (
        log.message.toLowerCase().includes(q) ||
        (log.nodeName || '').toLowerCase().includes(q) ||
        (log.eventId || '').toLowerCase().includes(q)
      );
    });
  }, [consoleLogs, levelFilter, query]);

  return (
    <section
      aria-label="Event execution console"
      className="border-t border-[#232833] bg-[#0D1015] shrink-0 flex flex-col"
    >
      {/* Header Bar */}
      <div className="h-9 px-4 flex items-center justify-between gap-3 bg-[#111419] border-b border-[#1E2430]">
        <button
          type="button"
          onClick={() => setConsoleOpen(!consoleOpen)}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#CBD5E1] hover:text-white"
        >
          <Terminal className="w-3.5 h-3.5 text-[#7D8798]" />
          <span>Event Execution Console</span>
          <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
            ({filteredLogs.length})
          </span>
          {consoleOpen ? (
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 text-[#64748B]" />
          )}
        </button>

        {consoleOpen && (
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-0.5 p-0.5 rounded bg-[#0B0D10] border border-[#1E2430]">
              {(['all', 'info', 'success', 'warn', 'error'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  className={`px-2 py-0.5 text-[11px] capitalize rounded transition-colors ${
                    levelFilter === lvl
                      ? 'bg-[#1D2432] text-[#F8FAFC]'
                      : 'text-[#7D8798] hover:text-[#CBD5E1]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <div className="relative hidden md:block">
              <Search className="w-3 h-3 text-[#64748B] absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter logs..."
                className="w-40 pl-6 pr-2 py-0.5 text-[11px] rounded bg-[#0B0D10] border border-[#232833] text-[#CBD5E1] placeholder:text-[#526077] focus:outline-none focus:border-blue-500"
              />
            </div>

            <button
              type="button"
              onClick={clearLogs}
              title="Clear console output"
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] text-[#7D8798] hover:text-[#E6E9EF] rounded hover:bg-[#1B202A]"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          </div>
        )}
      </div>

      {/* Collapsible Log Stream */}
      {consoleOpen && (
        <div className="h-44 overflow-y-auto px-4 py-2 font-mono text-[11.5px] space-y-1">
          {filteredLogs.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[#526077]">
              No execution logs match the active filter.
            </div>
          ) : (
            filteredLogs.map((log) => {
              const hasEvent =
                Boolean(log.eventId) && events.some((ev) => ev.id === log.eventId);

              return (
                <div
                  key={log.id}
                  className="flex items-start gap-2.5 py-0.5 leading-relaxed hover:bg-[#141821] px-1.5 rounded"
                >
                  <span className="text-[#526077] tabular-nums shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                      hour12: false,
                    })}
                  </span>
                  <span
                    className={`w-14 uppercase text-[10.5px] font-semibold shrink-0 ${LEVEL_STYLES[log.level]}`}
                  >
                    {log.level}
                  </span>
                  {log.nodeName && (
                    <span className="text-[#94A3B8] shrink-0">[{log.nodeName}]</span>
                  )}
                  <span className="text-[#CBD5E1] flex-1 break-words">{log.message}</span>
                  {hasEvent && log.eventId && (
                    <button
                      type="button"
                      onClick={() => setSelectedEventId(log.eventId!)}
                      className="text-blue-400 hover:underline shrink-0"
                    >
                      {log.eventId}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
