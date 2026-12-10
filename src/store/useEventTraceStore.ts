import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ConsoleLogEntry,
  EventRecord,
  LiveNodeExecutionState,
  NavSection,
  NodeKind,
  SavedPayload,
  UserPreferences,
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeData,
} from '../types/eventtrace';
import {
  cloneTemplateToWorkflow,
  createWorkflowNode,
  INITIAL_DEMO_EVENTS,
  INITIAL_SAVED_PAYLOADS,
  INITIAL_WORKFLOWS,
  WORKFLOW_TEMPLATES,
} from '../data/templates';
import {
  executeManualRetry,
  runWorkflowSimulation,
  type PublishEventInput,
} from '../engine/simulationEngine';

interface EventTraceState {
  workflows: WorkflowDefinition[];
  activeWorkflowId: string;
  events: EventRecord[];
  savedPayloads: SavedPayload[];
  consoleLogs: ConsoleLogEntry[];
  preferences: UserPreferences;
  activeSection: NavSection;
  selectedNodeId: string | null;
  selectedEventId: string | null;
  sidebarCollapsed: boolean;
  consoleOpen: boolean;
  producerModalOpen: boolean;

  // Ephemeral runtime simulation visual state
  isSimulating: boolean;
  liveNodeStates: Record<string, LiveNodeExecutionState>;
  liveActiveEdgeId: string | null;
  toastMessage: { id: string; text: string; tone: 'info' | 'success' | 'error' } | null;

  // Navigation & UI
  setActiveSection: (section: NavSection) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setConsoleOpen: (open: boolean) => void;
  setProducerModalOpen: (open: boolean) => void;
  setSelectedNodeId: (nodeId: string | null) => void;
  setSelectedEventId: (eventId: string | null) => void;
  showToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
  clearToast: () => void;

  // Workflows
  setActiveWorkflowId: (id: string) => void;
  createBlankWorkflow: (name: string, description?: string) => WorkflowDefinition;
  loadTemplateIntoWorkspace: (templateId: string) => WorkflowDefinition | null;
  importWorkflowJson: (jsonText: string) => { ok: boolean; error?: string; workflow?: WorkflowDefinition };
  duplicateWorkflow: (id: string) => void;
  deleteWorkflow: (id: string) => void;
  renameWorkflow: (id: string, name: string, description?: string) => void;
  updateActiveWorkflowGraph: (nodes: WorkflowNode[], edges: WorkflowEdge[]) => void;
  addNodeToActiveWorkflow: (kind: NodeKind, position: { x: number; y: number }) => WorkflowNode | null;
  updateNodeData: (nodeId: string, patch: Partial<WorkflowNodeData>) => void;
  duplicateNode: (nodeId: string) => void;
  deleteNode: (nodeId: string) => void;
  resetActiveWorkflowToTemplate: () => void;

  // Simulation, Retries, DLQ & Replay
  publishEvent: (input: PublishEventInput, workflowIdOverride?: string) => Promise<EventRecord | null>;
  publishBatchEvents: (inputs: PublishEventInput[], workflowIdOverride?: string) => Promise<EventRecord[]>;
  retryEvent: (eventId: string, overrideMaxRetries?: number, overrideDelayMs?: number) => Promise<void>;
  retryAllFailedEvents: () => Promise<number>;
  moveEventToDlq: (eventId: string, reason?: string) => void;
  removeDlqEvent: (eventId: string) => void;
  replayEvents: (
    eventIds: string[],
    targetWorkflowId?: string,
    payloadOverrides?: Record<string, Record<string, unknown>>
  ) => Promise<EventRecord[]>;
  clearLiveCanvasStates: () => void;

  // Saved Payloads
  savePayloadPreset: (preset: Omit<SavedPayload, 'id' | 'updatedAt'>) => void;
  deleteSavedPayload: (id: string) => void;

  // Logs & Settings
  appendLog: (entry: Omit<ConsoleLogEntry, 'id' | 'timestamp'>) => void;
  clearLogs: () => void;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  clearEventHistory: () => void;
  clearDemoEvents: () => void;
  factoryResetWorkspace: () => void;
  importFullBackup: (jsonText: string) => { ok: boolean; error?: string };
}

const DEFAULT_PREFERENCES: UserPreferences = {
  defaultMaxRetries: 3,
  defaultRetryDelayMs: 220,
  stepAnimationDelayMs: 140,
  autoOpenConsole: true,
  showMinimap: true,
  compactTable: false,
};

const INITIAL_LOGS: ConsoleLogEntry[] = [
  {
    id: 'log-init-1',
    timestamp: new Date().toISOString(),
    level: 'info',
    nodeName: 'Simulation Engine',
    message:
      'Local EventTrace simulation engine ready. Seeded 5 demo event records across 2 workflows (stored in localStorage).',
  },
];

export const useEventTraceStore = create<EventTraceState>()(
  persist(
    (set, get) => ({
      workflows: INITIAL_WORKFLOWS,
      activeWorkflowId: INITIAL_WORKFLOWS[0].id,
      events: INITIAL_DEMO_EVENTS,
      savedPayloads: INITIAL_SAVED_PAYLOADS,
      consoleLogs: INITIAL_LOGS,
      preferences: DEFAULT_PREFERENCES,
      activeSection: 'overview',
      selectedNodeId: null,
      selectedEventId: null,
      sidebarCollapsed: false,
      consoleOpen: false,
      producerModalOpen: false,

      isSimulating: false,
      liveNodeStates: {},
      liveActiveEdgeId: null,
      toastMessage: null,

      setActiveSection: (section) => set({ activeSection: section }),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setConsoleOpen: (open) => set({ consoleOpen: open }),
      setProducerModalOpen: (open) => set({ producerModalOpen: open }),
      setSelectedNodeId: (nodeId) => set({ selectedNodeId: nodeId }),
      setSelectedEventId: (eventId) => set({ selectedEventId: eventId }),

      showToast: (text, tone = 'info') => {
        const id = `toast-${Date.now()}`;
        set({ toastMessage: { id, text, tone } });
        setTimeout(() => {
          if (get().toastMessage?.id === id) {
            set({ toastMessage: null });
          }
        }, 3600);
      },
      clearToast: () => set({ toastMessage: null }),

      setActiveWorkflowId: (id) =>
        set({
          activeWorkflowId: id,
          selectedNodeId: null,
          liveNodeStates: {},
          liveActiveEdgeId: null,
        }),

      createBlankWorkflow: (name, description = 'Custom event-driven workflow') => {
        const now = new Date().toISOString();
        const producer = createWorkflowNode('producer', { x: 80, y: 180 }, undefined, 1);
        const consumer = createWorkflowNode('consumer', { x: 420, y: 180 }, undefined, 1);
        const wf: WorkflowDefinition = {
          id: `wf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: name.trim() || 'Untitled Workflow',
          description,
          category: 'Custom',
          nodes: [producer, consumer],
          edges: [
            {
              id: `edge-${Date.now()}`,
              source: producer.id,
              target: consumer.id,
            },
          ],
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({
          workflows: [wf, ...state.workflows],
          activeWorkflowId: wf.id,
          selectedNodeId: null,
          activeSection: 'builder',
        }));
        get().showToast(`Created workflow "${wf.name}"`, 'success');
        return wf;
      },

      loadTemplateIntoWorkspace: (templateId) => {
        const tpl = WORKFLOW_TEMPLATES.find((t) => t.id === templateId);
        if (!tpl) return null;
        const existingCount = get().workflows.filter((w) => w.name.startsWith(tpl.name)).length;
        const name = existingCount > 0 ? `${tpl.name} (${existingCount + 1})` : tpl.name;
        const wf = cloneTemplateToWorkflow(tpl, name);
        set((state) => ({
          workflows: [wf, ...state.workflows],
          activeWorkflowId: wf.id,
          selectedNodeId: null,
          liveNodeStates: {},
          liveActiveEdgeId: null,
          activeSection: 'builder',
        }));
        get().appendLog({
          level: 'info',
          nodeName: 'Templates',
          message: `Loaded template "${tpl.name}" as editable workflow "${wf.name}".`,
        });
        get().showToast(`Loaded "${wf.name}" into Workflow Builder`, 'success');
        return wf;
      },

      importWorkflowJson: (jsonText) => {
        try {
          const parsed = JSON.parse(jsonText) as Partial<WorkflowDefinition>;
          if (!parsed || !Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
            return { ok: false, error: 'JSON must include valid "nodes" and "edges" arrays.' };
          }
          const now = new Date().toISOString();
          const wf: WorkflowDefinition = {
            id: `wf-import-${Date.now()}`,
            name: parsed.name?.trim() || 'Imported Workflow',
            description: parsed.description || 'Imported workflow definition',
            category: parsed.category || 'Imported',
            nodes: parsed.nodes as WorkflowNode[],
            edges: parsed.edges as WorkflowEdge[],
            createdAt: now,
            updatedAt: now,
          };
          set((state) => ({
            workflows: [wf, ...state.workflows],
            activeWorkflowId: wf.id,
            selectedNodeId: null,
            activeSection: 'builder',
          }));
          get().showToast(`Imported workflow "${wf.name}"`, 'success');
          return { ok: true, workflow: wf };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Invalid JSON format',
          };
        }
      },

      duplicateWorkflow: (id) => {
        const source = get().workflows.find((w) => w.id === id);
        if (!source) return;
        const now = new Date().toISOString();
        const copy: WorkflowDefinition = {
          ...structuredClone(source),
          id: `wf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: `${source.name} (Copy)`,
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({
          workflows: [copy, ...state.workflows],
          activeWorkflowId: copy.id,
        }));
        get().showToast(`Duplicated "${source.name}"`, 'success');
      },

      deleteWorkflow: (id) => {
        const { workflows, activeWorkflowId } = get();
        if (workflows.length <= 1) {
          get().showToast('At least one workflow must remain in the workspace.', 'error');
          return;
        }
        const remaining = workflows.filter((w) => w.id !== id);
        set({
          workflows: remaining,
          activeWorkflowId: activeWorkflowId === id ? remaining[0].id : activeWorkflowId,
          selectedNodeId: null,
        });
        get().showToast('Workflow deleted', 'info');
      },

      renameWorkflow: (id, name, description) => {
        set((state) => ({
          workflows: state.workflows.map((wf) =>
            wf.id === id
              ? {
                  ...wf,
                  name: name.trim() || wf.name,
                  description: description ?? wf.description,
                  updatedAt: new Date().toISOString(),
                }
              : wf
          ),
        }));
      },

      updateActiveWorkflowGraph: (nodes, edges) => {
        const activeId = get().activeWorkflowId;
        set((state) => ({
          workflows: state.workflows.map((wf) =>
            wf.id === activeId
              ? { ...wf, nodes, edges, updatedAt: new Date().toISOString() }
              : wf
          ),
        }));
      },

      addNodeToActiveWorkflow: (kind, position) => {
        const wf = get().workflows.find((w) => w.id === get().activeWorkflowId);
        if (!wf) return null;
        const sameKindCount = wf.nodes.filter((n) => n.data.kind === kind).length + 1;
        const newNode = createWorkflowNode(kind, position, undefined, sameKindCount);
        get().updateActiveWorkflowGraph([...wf.nodes, newNode], wf.edges);
        set({ selectedNodeId: newNode.id });
        return newNode;
      },

      updateNodeData: (nodeId, patch) => {
        const activeId = get().activeWorkflowId;
        set((state) => ({
          workflows: state.workflows.map((wf) => {
            if (wf.id !== activeId) return wf;
            return {
              ...wf,
              updatedAt: new Date().toISOString(),
              nodes: wf.nodes.map((node) =>
                node.id === nodeId
                  ? { ...node, data: { ...node.data, ...patch } }
                  : node
              ),
            };
          }),
        }));
      },

      duplicateNode: (nodeId) => {
        const wf = get().workflows.find((w) => w.id === get().activeWorkflowId);
        if (!wf) return;
        const target = wf.nodes.find((n) => n.id === nodeId);
        if (!target) return;
        const copy: WorkflowNode = {
          ...structuredClone(target),
          id: `${target.data.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          position: { x: target.position.x + 48, y: target.position.y + 48 },
          selected: true,
          data: {
            ...structuredClone(target.data),
            label: `${target.data.label} (Copy)`,
          },
        };
        const deselected = wf.nodes.map((n) => ({ ...n, selected: false }));
        get().updateActiveWorkflowGraph([...deselected, copy], wf.edges);
        set({ selectedNodeId: copy.id });
        get().showToast(`Duplicated "${target.data.label}"`, 'info');
      },

      deleteNode: (nodeId) => {
        const wf = get().workflows.find((w) => w.id === get().activeWorkflowId);
        if (!wf) return;
        const nextNodes = wf.nodes.filter((n) => n.id !== nodeId);
        const nextEdges = wf.edges.filter((e) => e.source !== nodeId && e.target !== nodeId);
        get().updateActiveWorkflowGraph(nextNodes, nextEdges);
        if (get().selectedNodeId === nodeId) {
          set({ selectedNodeId: null });
        }
      },

      resetActiveWorkflowToTemplate: () => {
        const wf = get().workflows.find((w) => w.id === get().activeWorkflowId);
        if (!wf) return;
        const matchedTemplate =
          WORKFLOW_TEMPLATES.find((t) => wf.name.startsWith(t.name)) || WORKFLOW_TEMPLATES[0];
        const fresh = cloneTemplateToWorkflow(matchedTemplate, wf.name, wf.id);
        set((state) => ({
          workflows: state.workflows.map((w) => (w.id === wf.id ? fresh : w)),
          selectedNodeId: null,
          liveNodeStates: {},
          liveActiveEdgeId: null,
        }));
        get().showToast(`Reset "${wf.name}" to default graph`, 'info');
      },

      publishEvent: async (input, workflowIdOverride) => {
        const state = get();
        const wfId = workflowIdOverride || state.activeWorkflowId;
        const workflow = state.workflows.find((w) => w.id === wfId);
        if (!workflow) return null;

        set({
          isSimulating: true,
          liveNodeStates: {},
          liveActiveEdgeId: null,
          consoleOpen: state.preferences.autoOpenConsole ? true : state.consoleOpen,
        });

        const record = await runWorkflowSimulation(
          workflow,
          input,
          {
            defaultMaxRetries: state.preferences.defaultMaxRetries,
            defaultRetryDelayMs: state.preferences.defaultRetryDelayMs,
            stepDelayMs: state.preferences.stepAnimationDelayMs,
          },
          {
            onNodeState: (nodeId, execState) => {
              set((s) => ({
                liveNodeStates: { ...s.liveNodeStates, [nodeId]: execState },
              }));
            },
            onActiveEdge: (edgeId) => {
              set({ liveActiveEdgeId: edgeId });
            },
            onLog: (entry) => {
              get().appendLog(entry);
            },
          }
        );

        set((s) => ({
          events: [record, ...s.events],
          isSimulating: false,
          liveActiveEdgeId: null,
        }));

        const tone =
          record.status === 'delivered'
            ? 'success'
            : record.status === 'filtered'
              ? 'info'
              : 'error';
        get().showToast(
          `Event ${record.eventName} finished: ${record.status.toUpperCase()} (${record.durationMs}ms)`,
          tone
        );
        return record;
      },

      publishBatchEvents: async (inputs, workflowIdOverride) => {
        const results: EventRecord[] = [];
        for (const item of inputs) {
          const rec = await get().publishEvent(item, workflowIdOverride);
          if (rec) results.push(rec);
        }
        return results;
      },

      retryEvent: async (eventId, overrideMaxRetries, overrideDelayMs) => {
        const state = get();
        const target = state.events.find((e) => e.id === eventId);
        if (!target) return;
        const wf = state.workflows.find((w) => w.id === target.workflowId);

        const maxRetries = overrideMaxRetries ?? state.preferences.defaultMaxRetries;
        const retryDelayMs = overrideDelayMs ?? state.preferences.defaultRetryDelayMs;

        const { updatedEvent, log } = await executeManualRetry(target, wf, {
          maxRetries,
          retryDelayMs,
        });

        set((s) => ({
          events: s.events.map((e) => (e.id === eventId ? updatedEvent : e)),
        }));
        get().appendLog(log);
        get().showToast(
          updatedEvent.status === 'delivered'
            ? `Retry succeeded for ${eventId}`
            : updatedEvent.status === 'dlq'
              ? `${eventId} exhausted retries and moved to DLQ`
              : `Retry failed for ${eventId}`,
          updatedEvent.status === 'delivered' ? 'success' : 'error'
        );
      },

      retryAllFailedEvents: async () => {
        const failed = get().events.filter((e) => e.status === 'failed');
        for (const ev of failed) {
          await get().retryEvent(ev.id);
        }
        return failed.length;
      },

      moveEventToDlq: (eventId, reason) => {
        const state = get();
        const target = state.events.find((e) => e.id === eventId);
        if (!target) return;
        const wf = state.workflows.find((w) => w.id === target.workflowId);
        const dlqNode = wf?.nodes.find((n) => n.data.kind === 'dlq');
        const queueName = dlqNode?.data.dlqConfig?.queueName || `${target.eventName}.dlq`;

        const updated: EventRecord = {
          ...target,
          status: 'dlq',
          dlqQueueName: queueName,
          failureReason: reason || target.failureReason || 'Manually moved to DLQ',
          timeline: [
            ...target.timeline,
            {
              id: `step-dlq-${Date.now()}`,
              nodeId: dlqNode?.id || 'dlq',
              nodeName: dlqNode?.data.label || 'Dead Letter Queue',
              nodeKind: 'dlq',
              stage: 'dlq',
              status: 'failed',
              timestamp: new Date().toISOString(),
              durationMs: 5,
              message: `Manually quarantined into "${queueName}"`,
            },
          ],
        };

        set((s) => ({
          events: s.events.map((e) => (e.id === eventId ? updated : e)),
        }));
        get().appendLog({
          level: 'warn',
          eventId,
          nodeName: 'Retry Manager',
          message: `Moved ${eventId} to Dead Letter Queue (${queueName}).`,
        });
        get().showToast(`Moved ${eventId} to DLQ`, 'info');
      },

      removeDlqEvent: (eventId) => {
        set((s) => ({
          events: s.events.filter((e) => e.id !== eventId),
          selectedEventId: s.selectedEventId === eventId ? null : s.selectedEventId,
        }));
        get().appendLog({
          level: 'info',
          eventId,
          nodeName: 'Dead Letter Queue',
          message: `Purged event ${eventId} from local DLQ history.`,
        });
        get().showToast(`Removed ${eventId} from DLQ`, 'info');
      },

      replayEvents: async (eventIds, targetWorkflowId, payloadOverrides) => {
        const state = get();
        const results: EventRecord[] = [];
        for (const id of eventIds) {
          const original = state.events.find((e) => e.id === id);
          if (!original) continue;
          // Original event record is never mutated — we construct a fresh event with replayedFromId
          const payloadToSend = payloadOverrides?.[id]
            ? structuredClone(payloadOverrides[id])
            : structuredClone(original.originalPayload);

          const wfId = targetWorkflowId || original.workflowId || state.activeWorkflowId;
          const replayed = await get().publishEvent(
            {
              eventName: original.eventName,
              source: `${original.source} (replay)`,
              payload: payloadToSend,
              replayedFromId: original.id,
            },
            wfId
          );
          if (replayed) results.push(replayed);
        }
        return results;
      },

      clearLiveCanvasStates: () => set({ liveNodeStates: {}, liveActiveEdgeId: null }),

      savePayloadPreset: (preset) => {
        const entry: SavedPayload = {
          ...preset,
          id: `payload-${Date.now()}`,
          updatedAt: new Date().toISOString(),
        };
        set((s) => ({ savedPayloads: [entry, ...s.savedPayloads] }));
        get().showToast(`Saved payload "${entry.name}"`, 'success');
      },

      deleteSavedPayload: (id) => {
        set((s) => ({
          savedPayloads: s.savedPayloads.filter((p) => p.id !== id),
        }));
        get().showToast('Saved payload removed', 'info');
      },

      appendLog: (entry) => {
        const full: ConsoleLogEntry = {
          ...entry,
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
        };
        set((s) => ({
          consoleLogs: [full, ...s.consoleLogs].slice(0, 300),
        }));
      },

      clearLogs: () => set({ consoleLogs: [] }),

      updatePreferences: (patch) =>
        set((s) => ({ preferences: { ...s.preferences, ...patch } })),

      clearEventHistory: () => {
        set({ events: [], selectedEventId: null });
        get().appendLog({
          level: 'warn',
          nodeName: 'Settings',
          message: 'Cleared all local event history records.',
        });
        get().showToast('Event history cleared', 'info');
      },

      clearDemoEvents: () => {
        set((s) => ({
          events: s.events.filter((e) => !e.isDemo),
          selectedEventId: null,
        }));
        get().showToast('Removed seeded demo records', 'info');
      },

      factoryResetWorkspace: () => {
        set({
          workflows: INITIAL_WORKFLOWS,
          activeWorkflowId: INITIAL_WORKFLOWS[0].id,
          events: INITIAL_DEMO_EVENTS,
          savedPayloads: INITIAL_SAVED_PAYLOADS,
          consoleLogs: INITIAL_LOGS,
          preferences: DEFAULT_PREFERENCES,
          selectedNodeId: null,
          selectedEventId: null,
          liveNodeStates: {},
          liveActiveEdgeId: null,
        });
        get().showToast('Workspace reset to factory defaults', 'info');
      },

      importFullBackup: (jsonText) => {
        try {
          const parsed = JSON.parse(jsonText) as Partial<{
            workflows: WorkflowDefinition[];
            events: EventRecord[];
            savedPayloads: SavedPayload[];
            preferences: UserPreferences;
          }>;
          if (!Array.isArray(parsed.workflows) || parsed.workflows.length === 0) {
            return { ok: false, error: 'Backup must include at least one workflow.' };
          }
          set({
            workflows: parsed.workflows,
            activeWorkflowId: parsed.workflows[0].id,
            events: Array.isArray(parsed.events) ? parsed.events : [],
            savedPayloads: Array.isArray(parsed.savedPayloads)
              ? parsed.savedPayloads
              : INITIAL_SAVED_PAYLOADS,
            preferences: parsed.preferences
              ? { ...DEFAULT_PREFERENCES, ...parsed.preferences }
              : DEFAULT_PREFERENCES,
            selectedNodeId: null,
            selectedEventId: null,
          });
          get().showToast('Workspace backup restored', 'success');
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Invalid backup JSON',
          };
        }
      },
    }),
    {
      name: 'eventtrace-workspace-v1',
      partialize: (state) => ({
        workflows: state.workflows,
        activeWorkflowId: state.activeWorkflowId,
        events: state.events,
        savedPayloads: state.savedPayloads,
        consoleLogs: state.consoleLogs,
        preferences: state.preferences,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
    }
  )
);
