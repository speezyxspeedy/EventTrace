import {
  AlertTriangle,
  Copy,
  Play,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useEventTraceStore } from '../../store/useEventTraceStore';
import { SAMPLE_EVENT_PRESETS } from '../../data/templates';
import type { FilterOperator, RouteRule, TransformOperation } from '../../types/eventtrace';
import { EventStatusIndicator } from '../common/StatusBadge';

export function NodeConfigPanel() {
  const workflows = useEventTraceStore((s) => s.workflows);
  const activeWorkflowId = useEventTraceStore((s) => s.activeWorkflowId);
  const selectedNodeId = useEventTraceStore((s) => s.selectedNodeId);
  const setSelectedNodeId = useEventTraceStore((s) => s.setSelectedNodeId);
  const updateNodeData = useEventTraceStore((s) => s.updateNodeData);
  const duplicateNode = useEventTraceStore((s) => s.duplicateNode);
  const deleteNode = useEventTraceStore((s) => s.deleteNode);
  const renameWorkflow = useEventTraceStore((s) => s.renameWorkflow);
  const publishEvent = useEventTraceStore((s) => s.publishEvent);
  const setProducerModalOpen = useEventTraceStore((s) => s.setProducerModalOpen);
  const events = useEventTraceStore((s) => s.events);
  const setSelectedEventId = useEventTraceStore((s) => s.setSelectedEventId);
  const isSimulating = useEventTraceStore((s) => s.isSimulating);

  const workflow = workflows.find((w) => w.id === activeWorkflowId);
  if (!workflow) return null;

  const selectedNode = workflow.nodes.find((n) => n.id === selectedNodeId);

  // Detect disconnected nodes for helpful diagnostics
  const connectedIds = new Set<string>();
  workflow.edges.forEach((e) => {
    connectedIds.add(e.source);
    connectedIds.add(e.target);
  });
  const disconnectedNodes = workflow.nodes.filter(
    (n) => workflow.nodes.length > 1 && !connectedIds.has(n.id)
  );
  const hasProducer = workflow.nodes.some((n) => n.data.kind === 'producer');

  const workflowEvents = events.filter((e) => e.workflowId === workflow.id).slice(0, 5);

  if (!selectedNode) {
    return (
      <div className="w-80 shrink-0 border-l border-[#232833] bg-[#111419] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-[#232833]">
          <h3 className="text-xs font-semibold text-[#E6E9EF]">Workflow Inspector</h3>
          <p className="text-[11px] text-[#64748B] mt-0.5">
            Select a node on canvas to configure logic
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Workflow metadata editing */}
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                Workflow Name
              </label>
              <input
                type="text"
                value={workflow.name}
                onChange={(e) => renameWorkflow(workflow.id, e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                Description
              </label>
              <textarea
                rows={2}
                value={workflow.description}
                onChange={(e) => renameWorkflow(workflow.id, workflow.name, e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-md bg-[#0B0D10] border border-[#262C38] text-[#CBD5E1] focus:outline-none focus:border-blue-500 resize-none"
              />
            </div>
            <div className="flex items-center gap-3 text-xs text-[#94A3B8] font-mono tabular-nums pt-1">
              <span>{workflow.nodes.length} nodes</span>
              <span aria-hidden="true">·</span>
              <span>{workflow.edges.length} edges</span>
            </div>
          </div>

          {/* Graph validation warnings */}
          {(!hasProducer || disconnectedNodes.length > 0) && (
            <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-950/20 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Topology Diagnostics</span>
              </div>
              {!hasProducer && (
                <p className="text-[11px] text-amber-200/80">
                  No Event Producer node found. Add one to accept incoming events.
                </p>
              )}
              {disconnectedNodes.length > 0 && (
                <p className="text-[11px] text-amber-200/80">
                  {disconnectedNodes.length} disconnected node(s):{' '}
                  {disconnectedNodes.map((n) => n.data.label).join(', ')}
                </p>
              )}
            </div>
          )}

          {/* Quick Simulation Scenarios */}
          <div className="pt-3 border-t border-[#1E2430] space-y-2">
            <div className="text-xs font-semibold text-[#E6E9EF]">Quick Test Scenarios</div>
            <p className="text-[11px] text-[#7D8798]">
              Fire realistic local events through this canvas to inspect live propagation.
            </p>
            <div className="space-y-1.5">
              {SAMPLE_EVENT_PRESETS.slice(0, 3).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isSimulating}
                  onClick={() =>
                    publishEvent(
                      {
                        eventName: preset.eventName,
                        source: preset.source,
                        payload: preset.payload,
                      },
                      workflow.id
                    )
                  }
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md border border-[#232833] bg-[#151921] hover:border-blue-500/50 text-left transition-colors disabled:opacity-40"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-[#E6E9EF] truncate">{preset.label}</div>
                    <div className="text-[11px] text-[#64748B] truncate">{preset.description}</div>
                  </div>
                  <Play className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => setProducerModalOpen(true)}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Open Custom Event Producer</span>
              </button>
            </div>
          </div>

          {/* Recent Runs */}
          <div className="pt-3 border-t border-[#1E2430] space-y-2">
            <div className="text-xs font-semibold text-[#E6E9EF]">Recent Executions</div>
            {workflowEvents.length === 0 ? (
              <div className="text-xs text-[#64748B] py-2">
                No runs recorded for this workflow yet.
              </div>
            ) : (
              <div className="space-y-1.5">
                {workflowEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedEventId(ev.id)}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border border-[#1E2430] bg-[#0D1015] hover:border-[#323949] text-left transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-mono text-[#E6E9EF] truncate">
                        {ev.eventName}
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
                        {ev.durationMs}ms · {ev.timeline.length} steps
                      </div>
                    </div>
                    <EventStatusIndicator status={ev.status} compact />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const data = selectedNode.data;

  return (
    <div className="w-80 shrink-0 border-l border-[#232833] bg-[#111419] flex flex-col overflow-hidden">
      {/* Node Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#232833]">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#F1F5F9] truncate">Configure Node</div>
          <div className="text-[11px] text-[#64748B] capitalize">{data.kind} node</div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => duplicateNode(selectedNode.id)}
            title="Duplicate node"
            className="p-1.5 rounded text-[#94A3B8] hover:text-white hover:bg-[#1B202A]"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => deleteNode(selectedNode.id)}
            title="Delete node"
            className="p-1.5 rounded text-[#94A3B8] hover:text-red-400 hover:bg-[#1B202A]"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedNodeId(null)}
            title="Close node config"
            className="p-1.5 rounded text-[#94A3B8] hover:text-white hover:bg-[#1B202A]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Config Form */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div>
          <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">Node Label</label>
          <input
            type="text"
            value={data.label}
            onChange={(e) => updateNodeData(selectedNode.id, { label: e.target.value })}
            className="w-full px-2.5 py-1.5 text-xs rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
          />
        </div>

        {/* Producer Config */}
        {data.kind === 'producer' && data.producerConfig && (
          <div className="space-y-3 pt-2 border-t border-[#1E2430]">
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                Default Event Name
              </label>
              <input
                type="text"
                value={data.producerConfig.eventName}
                onChange={(e) =>
                  updateNodeData(selectedNode.id, {
                    producerConfig: { ...data.producerConfig!, eventName: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                Source Identifier
              </label>
              <input
                type="text"
                value={data.producerConfig.source}
                onChange={(e) =>
                  updateNodeData(selectedNode.id, {
                    producerConfig: { ...data.producerConfig!, source: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        )}

        {/* Filter Config */}
        {data.kind === 'filter' && data.filterConfig && (
          <div className="space-y-3 pt-2 border-t border-[#1E2430]">
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                JSON Field Path
              </label>
              <input
                type="text"
                value={data.filterConfig.field}
                onChange={(e) =>
                  updateNodeData(selectedNode.id, {
                    filterConfig: { ...data.filterConfig!, field: e.target.value },
                  })
                }
                placeholder="e.g. total or customer.tier"
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                  Operator
                </label>
                <select
                  value={data.filterConfig.operator}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      filterConfig: {
                        ...data.filterConfig!,
                        operator: e.target.value as FilterOperator,
                      },
                    })
                  }
                  className="w-full px-2 py-1.5 text-xs rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
                >
                  <option value="equals">equals (==)</option>
                  <option value="not_equals">not equals (!=)</option>
                  <option value="gt">greater (&gt;)</option>
                  <option value="gte">greater/eq (&gt;=)</option>
                  <option value="lt">less (&lt;)</option>
                  <option value="lte">less/eq (&lt;=)</option>
                  <option value="contains">contains</option>
                  <option value="exists">exists</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                  Expected Value
                </label>
                <input
                  type="text"
                  value={data.filterConfig.value}
                  disabled={data.filterConfig.operator === 'exists'}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      filterConfig: { ...data.filterConfig!, value: e.target.value },
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] disabled:opacity-40 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={data.filterConfig.dropOnMismatch}
                onChange={(e) =>
                  updateNodeData(selectedNode.id, {
                    filterConfig: { ...data.filterConfig!, dropOnMismatch: e.target.checked },
                  })
                }
                className="rounded border-[#323949] bg-[#0B0D10] accent-blue-500"
              />
              <span>Drop event when condition fails</span>
            </label>
          </div>
        )}

        {/* Router Config */}
        {data.kind === 'router' && data.routerConfig && (
          <div className="space-y-3 pt-2 border-t border-[#1E2430]">
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                Route Field (or eventName)
              </label>
              <input
                type="text"
                value={data.routerConfig.routeField}
                onChange={(e) =>
                  updateNodeData(selectedNode.id, {
                    routerConfig: { ...data.routerConfig!, routeField: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF] focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#94A3B8]">Route Rules</span>
                <button
                  type="button"
                  onClick={() => {
                    const nextRule: RouteRule = {
                      id: `rt-${Date.now()}`,
                      label: `branch-${data.routerConfig!.routes.length + 1}`,
                      operator: 'equals',
                      matchValue: '',
                    };
                    updateNodeData(selectedNode.id, {
                      routerConfig: {
                        ...data.routerConfig!,
                        routes: [...data.routerConfig!.routes, nextRule],
                      },
                    });
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Rule</span>
                </button>
              </div>

              {data.routerConfig.routes.map((rule) => (
                <div
                  key={rule.id}
                  className="p-2.5 rounded-md border border-[#1E2430] bg-[#0D1015] space-y-2"
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={rule.label}
                      placeholder="Branch label"
                      onChange={(e) =>
                        updateNodeData(selectedNode.id, {
                          routerConfig: {
                            ...data.routerConfig!,
                            routes: data.routerConfig!.routes.map((r) =>
                              r.id === rule.id ? { ...r, label: e.target.value } : r
                            ),
                          },
                        })
                      }
                      className="flex-1 px-2 py-1 text-xs font-mono rounded bg-[#111419] border border-[#262C38] text-[#E6E9EF]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateNodeData(selectedNode.id, {
                          routerConfig: {
                            ...data.routerConfig!,
                            routes: data.routerConfig!.routes.filter((r) => r.id !== rule.id),
                          },
                        })
                      }
                      className="p-1 text-[#64748B] hover:text-red-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={rule.operator}
                      onChange={(e) =>
                        updateNodeData(selectedNode.id, {
                          routerConfig: {
                            ...data.routerConfig!,
                            routes: data.routerConfig!.routes.map((r) =>
                              r.id === rule.id
                                ? { ...r, operator: e.target.value as RouteRule['operator'] }
                                : r
                            ),
                          },
                        })
                      }
                      className="px-2 py-1 text-[11px] rounded bg-[#111419] border border-[#262C38] text-[#CBD5E1]"
                    >
                      <option value="equals">equals</option>
                      <option value="contains">contains</option>
                      <option value="exists">exists</option>
                      <option value="default">default</option>
                    </select>
                    <input
                      type="text"
                      value={rule.matchValue}
                      disabled={rule.operator === 'default' || rule.operator === 'exists'}
                      placeholder="Match value"
                      onChange={(e) =>
                        updateNodeData(selectedNode.id, {
                          routerConfig: {
                            ...data.routerConfig!,
                            routes: data.routerConfig!.routes.map((r) =>
                              r.id === rule.id ? { ...r, matchValue: e.target.value } : r
                            ),
                          },
                        })
                      }
                      className="px-2 py-1 text-[11px] font-mono rounded bg-[#111419] border border-[#262C38] text-[#E6E9EF] disabled:opacity-40"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Transformer Config */}
        {data.kind === 'transformer' && data.transformerConfig && (
          <div className="space-y-3 pt-2 border-t border-[#1E2430]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#94A3B8]">
                Payload Transformations
              </span>
              <button
                type="button"
                onClick={() => {
                  const nextOp: TransformOperation = {
                    id: `op-${Date.now()}`,
                    op: 'set',
                    path: 'newField',
                    value: 'value',
                  };
                  updateNodeData(selectedNode.id, {
                    transformerConfig: {
                      operations: [...data.transformerConfig!.operations, nextOp],
                    },
                  });
                }}
                className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300"
              >
                <Plus className="w-3 h-3" />
                <span>Add Op</span>
              </button>
            </div>

            {data.transformerConfig.operations.map((op) => (
              <div
                key={op.id}
                className="p-2.5 rounded-md border border-[#1E2430] bg-[#0D1015] space-y-2"
              >
                <div className="flex items-center gap-1.5">
                  <select
                    value={op.op}
                    onChange={(e) =>
                      updateNodeData(selectedNode.id, {
                        transformerConfig: {
                          operations: data.transformerConfig!.operations.map((o) =>
                            o.id === op.id
                              ? { ...o, op: e.target.value as TransformOperation['op'] }
                              : o
                          ),
                        },
                      })
                    }
                    className="flex-1 px-2 py-1 text-[11px] rounded bg-[#111419] border border-[#262C38] text-[#CBD5E1]"
                  >
                    <option value="set">Set field</option>
                    <option value="enrich_timestamp">Add ISO timestamp</option>
                    <option value="rename">Rename field</option>
                    <option value="delete">Delete field</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      updateNodeData(selectedNode.id, {
                        transformerConfig: {
                          operations: data.transformerConfig!.operations.filter(
                            (o) => o.id !== op.id
                          ),
                        },
                      })
                    }
                    className="p-1 text-[#64748B] hover:text-red-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>

                <input
                  type="text"
                  value={op.path}
                  placeholder="Field path (e.g. metadata.tag)"
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      transformerConfig: {
                        operations: data.transformerConfig!.operations.map((o) =>
                          o.id === op.id ? { ...o, path: e.target.value } : o
                        ),
                      },
                    })
                  }
                  className="w-full px-2 py-1 text-xs font-mono rounded bg-[#111419] border border-[#262C38] text-[#E6E9EF]"
                />

                {op.op === 'set' && (
                  <input
                    type="text"
                    value={op.value ?? ''}
                    placeholder="Value"
                    onChange={(e) =>
                      updateNodeData(selectedNode.id, {
                        transformerConfig: {
                          operations: data.transformerConfig!.operations.map((o) =>
                            o.id === op.id ? { ...o, value: e.target.value } : o
                          ),
                        },
                      })
                    }
                    className="w-full px-2 py-1 text-xs font-mono rounded bg-[#111419] border border-[#262C38] text-[#E6E9EF]"
                  />
                )}

                {op.op === 'rename' && (
                  <input
                    type="text"
                    value={op.targetPath ?? ''}
                    placeholder="New field path"
                    onChange={(e) =>
                      updateNodeData(selectedNode.id, {
                        transformerConfig: {
                          operations: data.transformerConfig!.operations.map((o) =>
                            o.id === op.id ? { ...o, targetPath: e.target.value } : o
                          ),
                        },
                      })
                    }
                    className="w-full px-2 py-1 text-xs font-mono rounded bg-[#111419] border border-[#262C38] text-[#E6E9EF]"
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Consumer Config */}
        {data.kind === 'consumer' && data.consumerConfig && (
          <div className="space-y-3 pt-2 border-t border-[#1E2430]">
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                Service Name
              </label>
              <input
                type="text"
                value={data.consumerConfig.serviceName}
                onChange={(e) =>
                  updateNodeData(selectedNode.id, {
                    consumerConfig: { ...data.consumerConfig!, serviceName: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                  Simulated Latency (ms)
                </label>
                <input
                  type="number"
                  min={5}
                  max={5000}
                  value={data.consumerConfig.latencyMs}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      consumerConfig: {
                        ...data.consumerConfig!,
                        latencyMs: Number(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                  Failure Rate ({data.consumerConfig.failureRate}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={data.consumerConfig.failureRate}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      consumerConfig: {
                        ...data.consumerConfig!,
                        failureRate: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full mt-2 accent-blue-500"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={data.consumerConfig.forceFail}
                onChange={(e) =>
                  updateNodeData(selectedNode.id, {
                    consumerConfig: { ...data.consumerConfig!, forceFail: e.target.checked },
                  })
                }
                className="rounded border-[#323949] bg-[#0B0D10] accent-red-500"
              />
              <span>Force deterministic failure (debug retries/DLQ)</span>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                  Fail If Field
                </label>
                <input
                  type="text"
                  value={data.consumerConfig.failConditionField}
                  placeholder="paymentMethod"
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      consumerConfig: {
                        ...data.consumerConfig!,
                        failConditionField: e.target.value,
                      },
                    })
                  }
                  className="w-full px-2 py-1.5 text-xs font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                  Equals Value
                </label>
                <input
                  type="text"
                  value={data.consumerConfig.failConditionValue}
                  placeholder="declined_card"
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      consumerConfig: {
                        ...data.consumerConfig!,
                        failConditionValue: e.target.value,
                      },
                    })
                  }
                  className="w-full px-2 py-1.5 text-xs font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                Error Message
              </label>
              <input
                type="text"
                value={data.consumerConfig.errorMessage}
                onChange={(e) =>
                  updateNodeData(selectedNode.id, {
                    consumerConfig: { ...data.consumerConfig!, errorMessage: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-red-200"
              />
            </div>
          </div>
        )}

        {/* Retry Config */}
        {data.kind === 'retry' && data.retryConfig && (
          <div className="space-y-3 pt-2 border-t border-[#1E2430]">
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                Max Retry Attempts
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={data.retryConfig.maxAttempts}
                onChange={(e) =>
                  updateNodeData(selectedNode.id, {
                    retryConfig: {
                      ...data.retryConfig!,
                      maxAttempts: Math.max(1, Number(e.target.value) || 1),
                    },
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                  Base Delay (ms)
                </label>
                <input
                  type="number"
                  min={50}
                  max={10000}
                  value={data.retryConfig.delayMs}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      retryConfig: {
                        ...data.retryConfig!,
                        delayMs: Math.max(50, Number(e.target.value) || 50),
                      },
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                  Backoff Factor
                </label>
                <input
                  type="number"
                  step={0.1}
                  min={1}
                  max={5}
                  value={data.retryConfig.backoffMultiplier}
                  onChange={(e) =>
                    updateNodeData(selectedNode.id, {
                      retryConfig: {
                        ...data.retryConfig!,
                        backoffMultiplier: Math.max(1, Number(e.target.value) || 1),
                      },
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF]"
                />
              </div>
            </div>
          </div>
        )}

        {/* DLQ Config */}
        {data.kind === 'dlq' && data.dlqConfig && (
          <div className="space-y-3 pt-2 border-t border-[#1E2430]">
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                Queue Name
              </label>
              <input
                type="text"
                value={data.dlqConfig.queueName}
                onChange={(e) =>
                  updateNodeData(selectedNode.id, {
                    dlqConfig: { ...data.dlqConfig!, queueName: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                Retention Period (hours)
              </label>
              <input
                type="number"
                min={1}
                max={720}
                value={data.dlqConfig.retentionHours}
                onChange={(e) =>
                  updateNodeData(selectedNode.id, {
                    dlqConfig: {
                      ...data.dlqConfig!,
                      retentionHours: Math.max(1, Number(e.target.value) || 24),
                    },
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">
                Alert Channel
              </label>
              <input
                type="text"
                value={data.dlqConfig.alertChannel}
                onChange={(e) =>
                  updateNodeData(selectedNode.id, {
                    dlqConfig: { ...data.dlqConfig!, alertChannel: e.target.value },
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md bg-[#0B0D10] border border-[#262C38] text-[#E6E9EF]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
