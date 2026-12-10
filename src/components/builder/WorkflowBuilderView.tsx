import { useCallback, useEffect, useMemo, useRef, type DragEvent } from 'react';
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type OnEdgesChange,
  type OnNodesChange,
} from '@xyflow/react';
import {
  Download,
  Eraser,
  Play,
  RotateCcw,
  Save,
  Send,
} from 'lucide-react';
import { useEventTraceStore } from '../../store/useEventTraceStore';
import type { NodeKind, WorkflowEdge, WorkflowNode } from '../../types/eventtrace';
import { CustomWorkflowNode } from './CustomWorkflowNode';
import { NodePalette } from './NodePalette';
import { NodeConfigPanel } from './NodeConfigPanel';
import { SAMPLE_EVENT_PRESETS } from '../../data/templates';

const nodeTypes = {
  workflowNode: CustomWorkflowNode,
};

function WorkflowCanvasInner() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition, fitView } = useReactFlow();

  const workflows = useEventTraceStore((s) => s.workflows);
  const activeWorkflowId = useEventTraceStore((s) => s.activeWorkflowId);
  const selectedNodeId = useEventTraceStore((s) => s.selectedNodeId);
  const setSelectedNodeId = useEventTraceStore((s) => s.setSelectedNodeId);
  const updateActiveWorkflowGraph = useEventTraceStore((s) => s.updateActiveWorkflowGraph);
  const addNodeToActiveWorkflow = useEventTraceStore((s) => s.addNodeToActiveWorkflow);
  const duplicateNode = useEventTraceStore((s) => s.duplicateNode);
  const deleteNode = useEventTraceStore((s) => s.deleteNode);
  const resetActiveWorkflowToTemplate = useEventTraceStore(
    (s) => s.resetActiveWorkflowToTemplate
  );
  const publishEvent = useEventTraceStore((s) => s.publishEvent);
  const setProducerModalOpen = useEventTraceStore((s) => s.setProducerModalOpen);
  const liveActiveEdgeId = useEventTraceStore((s) => s.liveActiveEdgeId);
  const clearLiveCanvasStates = useEventTraceStore((s) => s.clearLiveCanvasStates);
  const isSimulating = useEventTraceStore((s) => s.isSimulating);
  const showMinimap = useEventTraceStore((s) => s.preferences.showMinimap);
  const showToast = useEventTraceStore((s) => s.showToast);

  const workflow = workflows.find((w) => w.id === activeWorkflowId);

  const nodes = useMemo(() => workflow?.nodes ?? [], [workflow]);
  const edges = useMemo<WorkflowEdge[]>(() => {
    const raw = workflow?.edges ?? [];
    return raw.map((edge) => ({
      ...edge,
      animated: edge.id === liveActiveEdgeId,
      style: {
        stroke:
          edge.id === liveActiveEdgeId
            ? '#38BDF8'
            : edge.data?.isFailurePath
              ? '#7F1D1D'
              : '#3C4658',
        strokeWidth: edge.id === liveActiveEdgeId ? 2.5 : 1.75,
      },
      labelStyle: {
        fill: edge.data?.isFailurePath ? '#FCA5A5' : '#94A3B8',
        fontSize: 10.5,
        fontFamily: 'JetBrains Mono, monospace',
      },
      labelBgStyle: {
        fill: '#111419',
        fillOpacity: 0.92,
      },
      labelBgPadding: [4, 2] as [number, number],
      labelBgBorderRadius: 4,
    }));
  }, [workflow, liveActiveEdgeId]);

  const onNodesChange: OnNodesChange<WorkflowNode> = useCallback(
    (changes) => {
      if (!workflow) return;
      const updated = changes.applyTo(workflow.nodes);
      updateActiveWorkflowGraph(updated, workflow.edges);
    },
    [workflow, updateActiveWorkflowGraph]
  );

  const onEdgesChange: OnEdgesChange<WorkflowEdge> = useCallback(
    (changes) => {
      if (!workflow) return;
      const updated = changes.applyTo(workflow.edges);
      updateActiveWorkflowGraph(workflow.nodes, updated);
    },
    [workflow, updateActiveWorkflowGraph]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!workflow) return;
      const sourceNode = workflow.nodes.find((n) => n.id === connection.source);
      const targetNode = workflow.nodes.find((n) => n.id === connection.target);

      const isFailure =
        (sourceNode?.data.kind === 'consumer' &&
          (targetNode?.data.kind === 'retry' || targetNode?.data.kind === 'dlq')) ||
        (sourceNode?.data.kind === 'retry' && targetNode?.data.kind === 'dlq');

      const label =
        sourceNode?.data.kind === 'consumer' && targetNode?.data.kind === 'retry'
          ? 'on failure'
          : sourceNode?.data.kind === 'retry' && targetNode?.data.kind === 'dlq'
            ? 'exhausted'
            : undefined;

      const newEdge: WorkflowEdge = {
        ...connection,
        id: `edge-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        source: connection.source!,
        target: connection.target!,
        label,
        data: isFailure ? { isFailurePath: true, conditionLabel: label } : undefined,
      };
      const updatedEdges = addEdge(newEdge, workflow.edges);
      updateActiveWorkflowGraph(workflow.nodes, updatedEdges);
    },
    [workflow, updateActiveWorkflowGraph]
  );

  const onDragOver = useCallback((event: DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: DragEvent) => {
      event.preventDefault();
      const kind = event.dataTransfer.getData('application/eventtrace-node') as NodeKind;
      if (!kind) return;
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      addNodeToActiveWorkflow(kind, position);
    },
    [screenToFlowPosition, addNodeToActiveWorkflow]
  );

  const handleQuickAddNode = useCallback(
    (kind: NodeKind) => {
      const count = workflow?.nodes.length ?? 0;
      const pos = {
        x: 180 + (count % 4) * 240,
        y: 120 + Math.floor(count / 4) * 140,
      };
      addNodeToActiveWorkflow(kind, pos);
    },
    [workflow, addNodeToActiveWorkflow]
  );

  const handleRunDefault = async () => {
    if (!workflow) return;
    const producer = workflow.nodes.find((n) => n.data.kind === 'producer');
    const eventName = producer?.data.producerConfig?.eventName || 'order.created';
    const source = producer?.data.producerConfig?.source || 'workflow-runner';
    let payload: Record<string, unknown> = SAMPLE_EVENT_PRESETS[0].payload;
    if (producer?.data.producerConfig?.defaultPayload) {
      try {
        payload = JSON.parse(producer.data.producerConfig.defaultPayload);
      } catch {
        // fall back to default preset
      }
    }
    await publishEvent({ eventName, source, payload }, workflow.id);
  };

  const handleExportWorkflow = () => {
    if (!workflow) return;
    const blob = new Blob([JSON.stringify(workflow, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${workflow.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.eventtrace.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported "${workflow.name}" as JSON`, 'success');
  };

  // Keyboard shortcuts for Workflow Builder
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditingText) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && selectedNodeId) {
        e.preventDefault();
        duplicateNode(selectedNodeId);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        showToast('Workflow saved to localStorage', 'success');
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNodeId) {
        e.preventDefault();
        deleteNode(selectedNodeId);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedNodeId, duplicateNode, deleteNode, showToast]);

  // Fit view when switching workflow
  useEffect(() => {
    const timer = setTimeout(() => {
      fitView({ padding: 0.18, duration: 250 });
    }, 60);
    return () => clearTimeout(timer);
  }, [activeWorkflowId, fitView]);

  if (!workflow) return null;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Builder Toolbar */}
      <div className="flex items-center justify-between gap-4 px-4 py-2.5 border-b border-[#232833] bg-[#111419] shrink-0 overflow-x-auto">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-[#F1F5F9] truncate">{workflow.name}</span>
          <span className="text-[#475569]" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-mono text-[#64748B] tabular-nums whitespace-nowrap">
            {nodes.length} nodes / {edges.length} edges
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isSimulating}
            onClick={handleRunDefault}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors disabled:opacity-40 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{isSimulating ? 'Simulating...' : 'Run Simulation'}</span>
          </button>

          <button
            type="button"
            onClick={() => setProducerModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2E3545] bg-[#171B22] text-[#E6E9EF] hover:bg-[#1F2530] transition-colors whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5 text-sky-400" />
            <span>Custom Event</span>
          </button>

          <button
            type="button"
            onClick={() => {
              clearLiveCanvasStates();
              showToast('Cleared execution highlights', 'info');
            }}
            title="Clear simulation state highlights"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md border border-[#232833] bg-[#151921] text-[#94A3B8] hover:text-[#E6E9EF] transition-colors whitespace-nowrap"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Clear State</span>
          </button>

          <button
            type="button"
            onClick={() => showToast('Workflow saved to localStorage', 'success')}
            title="Save workflow (Ctrl+S)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md border border-[#232833] bg-[#151921] text-[#94A3B8] hover:text-[#E6E9EF] transition-colors whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>

          <button
            type="button"
            onClick={handleExportWorkflow}
            title="Export workflow JSON"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md border border-[#232833] bg-[#151921] text-[#94A3B8] hover:text-[#E6E9EF] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={resetActiveWorkflowToTemplate}
            title="Reset workflow graph to template default"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md border border-[#232833] bg-[#151921] text-[#94A3B8] hover:text-amber-300 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Main 3-Column Builder Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <NodePalette onAddNode={handleQuickAddNode} />

        <div ref={wrapperRef} className="flex-1 h-full relative min-w-0">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onDrop={onDrop}
            onDragOver={onDragOver}
            onNodeClick={(_, node) => setSelectedNodeId(node.id)}
            onPaneClick={() => setSelectedNodeId(null)}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            snapToGrid
            snapGrid={[16, 16]}
            deleteKeyCode={['Delete', 'Backspace']}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={20}
              size={1.2}
              color="#232938"
            />
            <Controls position="bottom-left" />
            {showMinimap && (
              <MiniMap
                position="bottom-right"
                nodeColor="#2B3345"
                maskColor="rgba(11, 13, 16, 0.72)"
              />
            )}
          </ReactFlow>
        </div>

        <NodeConfigPanel />
      </div>
    </div>
  );
}

export function WorkflowBuilderView() {
  return (
    <ReactFlowProvider>
      <WorkflowCanvasInner />
    </ReactFlowProvider>
  );
}
