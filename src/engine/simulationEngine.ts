import type {
  ConsoleLogEntry,
  EventRecord,
  EventStatus,
  FilterOperator,
  LiveNodeExecutionState,
  RetryAttemptRecord,
  TimelineStep,
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowNode,
} from '../types/eventtrace';

export interface SimulationCallbacks {
  onNodeState?: (nodeId: string, state: LiveNodeExecutionState) => void;
  onActiveEdge?: (edgeId: string | null) => void;
  onLog?: (log: Omit<ConsoleLogEntry, 'id' | 'timestamp'>) => void;
  stepDelayMs?: number;
}

export interface PublishEventInput {
  id?: string;
  eventName: string;
  source: string;
  payload: Record<string, unknown>;
  timestamp?: string;
  replayedFromId?: string;
}

export interface SimulationOptions {
  defaultMaxRetries: number;
  defaultRetryDelayMs: number;
  stepDelayMs: number;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getByPath(obj: Record<string, unknown>, path: string): unknown {
  if (!path) return undefined;
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

export function setByPath(obj: Record<string, unknown>, path: string, value: unknown): void {
  if (!path) return;
  const parts = path.split('.');
  let current: Record<string, unknown> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (typeof current[key] !== 'object' || current[key] === null) {
      current[key] = {};
    }
    current = current[key] as Record<string, unknown>;
  }
  current[parts[parts.length - 1]] = value;
}

export function deleteByPath(obj: Record<string, unknown>, path: string): void {
  if (!path) return;
  const parts = path.split('.');
  let current: Record<string, unknown> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (typeof current[key] !== 'object' || current[key] === null) {
      return;
    }
    current = current[key] as Record<string, unknown>;
  }
  delete current[parts[parts.length - 1]];
}

function parseSmartValue(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (trimmed !== '' && !Number.isNaN(Number(trimmed))) return Number(trimmed);
  return raw;
}

export function evaluateFilter(
  actual: unknown,
  operator: FilterOperator,
  expectedRaw: string
): boolean {
  if (operator === 'exists') {
    return actual !== undefined && actual !== null && actual !== '';
  }

  const expected = parseSmartValue(expectedRaw);

  switch (operator) {
    case 'equals':
      return String(actual) === String(expected);
    case 'not_equals':
      return String(actual) !== String(expected);
    case 'gt':
      return Number(actual) > Number(expected);
    case 'gte':
      return Number(actual) >= Number(expected);
    case 'lt':
      return Number(actual) < Number(expected);
    case 'lte':
      return Number(actual) <= Number(expected);
    case 'contains':
      return String(actual ?? '')
        .toLowerCase()
        .includes(String(expectedRaw).toLowerCase());
    default:
      return false;
  }
}

function evaluateConsumerFailure(
  node: WorkflowNode,
  payload: Record<string, unknown>,
  isRetryAttempt = false
): { failed: boolean; reason?: string } {
  const cfg = node.data.consumerConfig;
  if (!cfg) return { failed: false };

  if (cfg.forceFail) {
    return {
      failed: true,
      reason: cfg.errorMessage || `Forced failure enabled on ${node.data.label}`,
    };
  }

  if (cfg.failConditionField && cfg.failConditionValue) {
    const fieldVal = getByPath(payload, cfg.failConditionField);
    if (fieldVal !== undefined && String(fieldVal) === cfg.failConditionValue) {
      return {
        failed: true,
        reason:
          cfg.errorMessage ||
          `Condition matched (${cfg.failConditionField} === ${cfg.failConditionValue})`,
      };
    }
  }

  // Probabilistic failure rate (on retries, slightly lower chance of repeating transient fault)
  const effectiveRate = isRetryAttempt ? cfg.failureRate * 0.55 : cfg.failureRate;
  if (effectiveRate > 0 && Math.random() * 100 < effectiveRate) {
    return {
      failed: true,
      reason:
        cfg.errorMessage ||
        `Simulated transient error (${cfg.failureRate}% failure rate) in ${cfg.serviceName}`,
    };
  }

  return { failed: false };
}

function getOutgoingEdges(workflow: WorkflowDefinition, nodeId: string): WorkflowEdge[] {
  return workflow.edges.filter((edge) => edge.source === nodeId);
}

function getNodeById(workflow: WorkflowDefinition, nodeId: string): WorkflowNode | undefined {
  return workflow.nodes.find((n) => n.id === nodeId);
}

export async function runWorkflowSimulation(
  workflow: WorkflowDefinition,
  input: PublishEventInput,
  options: SimulationOptions,
  callbacks: SimulationCallbacks = {}
): Promise<EventRecord> {
  const eventId = input.id?.trim() || uid('evt');
  const createdAt = input.timestamp || new Date().toISOString();
  const originalPayload = structuredClone(input.payload);
  const workingPayload = structuredClone(input.payload);

  const timeline: TimelineStep[] = [];
  const retryHistory: RetryAttemptRecord[] = [];
  let totalDurationMs = 0;
  let totalRetries = 0;
  let maxRetriesObserved = options.defaultMaxRetries;
  let deliveredCount = 0;
  let filteredCount = 0;
  let dlqReached = false;
  let dlqQueueName: string | undefined;
  let failureReason: string | undefined;
  let failedNodeId: string | undefined;
  let failedNodeName: string | undefined;

  const log = (level: ConsoleLogEntry['level'], message: string, nodeName?: string) => {
    callbacks.onLog?.({ level, eventId, nodeName, message });
  };

  const stepDelay = callbacks.stepDelayMs ?? options.stepDelayMs;

  const addStep = (step: Omit<TimelineStep, 'id' | 'timestamp'>) => {
    totalDurationMs += step.durationMs;
    timeline.push({
      ...step,
      id: uid('step'),
      timestamp: new Date().toISOString(),
    });
  };

  // Locate entry producer node
  const producers = workflow.nodes.filter((n) => n.data.kind === 'producer');
  const startNode =
    producers.find((p) => p.data.producerConfig?.eventName === input.eventName) ||
    producers[0] ||
    workflow.nodes[0];

  if (!startNode) {
    const msg = 'Workflow contains no nodes. Add an Event Producer to run simulations.';
    log('error', msg, 'Engine');
    addStep({
      nodeId: 'engine',
      nodeName: 'Simulation Engine',
      nodeKind: 'producer',
      stage: 'failed',
      status: 'failed',
      durationMs: 2,
      message: msg,
    });
    return {
      id: eventId,
      eventName: input.eventName,
      source: input.source,
      workflowId: workflow.id,
      workflowName: workflow.name,
      originalPayload,
      finalPayload: workingPayload,
      status: 'failed',
      createdAt,
      completedAt: new Date().toISOString(),
      durationMs: 2,
      retryCount: 0,
      maxRetries: options.defaultMaxRetries,
      failureReason: msg,
      failedNodeId: 'engine',
      failedNodeName: 'Simulation Engine',
      timeline,
      retryHistory,
      replayedFromId: input.replayedFromId,
      isDemo: false,
    };
  }

  log(
    'info',
    `Dispatched ${input.eventName} (${eventId}) into "${workflow.name}"`,
    startNode.data.label
  );

  const visitedEdges = new Set<string>();

  async function processNode(
    node: WorkflowNode,
    payload: Record<string, unknown>,
    incomingEdgeId?: string,
    failedUpstreamConsumer?: { node: WorkflowNode; reason: string }
  ): Promise<void> {
    if (incomingEdgeId) {
      callbacks.onActiveEdge?.(incomingEdgeId);
    }
    callbacks.onNodeState?.(node.id, 'processing');
    await sleep(stepDelay);

    const outgoing = getOutgoingEdges(workflow, node.id);

    switch (node.data.kind) {
      case 'producer': {
        const dur = 5 + Math.floor(Math.random() * 6);
        addStep({
          nodeId: node.id,
          nodeName: node.data.label,
          nodeKind: 'producer',
          stage: 'received',
          status: 'success',
          durationMs: dur,
          message: `Event ${input.eventName} received from ${input.source}`,
          payloadSnapshot: structuredClone(payload),
        });
        callbacks.onNodeState?.(node.id, 'success');
        log('info', `Event received from ${input.source}`, node.data.label);

        if (outgoing.length === 0) {
          const warnMsg = 'Producer has no connected downstream nodes.';
          failureReason = warnMsg;
          failedNodeId = node.id;
          failedNodeName = node.data.label;
          addStep({
            nodeId: node.id,
            nodeName: node.data.label,
            nodeKind: 'producer',
            stage: 'failed',
            status: 'warning',
            durationMs: 2,
            message: warnMsg,
          });
          log('warn', warnMsg, node.data.label);
          return;
        }

        for (const edge of outgoing) {
          const next = getNodeById(workflow, edge.target);
          if (next && !visitedEdges.has(edge.id)) {
            visitedEdges.add(edge.id);
            await processNode(next, payload, edge.id);
          }
        }
        break;
      }

      case 'filter': {
        const cfg = node.data.filterConfig;
        const dur = 4 + Math.floor(Math.random() * 6);
        const actual = cfg ? getByPath(payload, cfg.field) : undefined;
        const passed = cfg ? evaluateFilter(actual, cfg.operator, cfg.value) : true;

        if (!passed && cfg?.dropOnMismatch) {
          filteredCount += 1;
          const msg = `Dropped by filter: ${cfg.field} (${String(actual ?? 'undefined')}) failed ${cfg.operator} ${cfg.value}`;
          addStep({
            nodeId: node.id,
            nodeName: node.data.label,
            nodeKind: 'filter',
            stage: 'filtered',
            status: 'skipped',
            durationMs: dur,
            message: msg,
          });
          callbacks.onNodeState?.(node.id, 'skipped');
          log('warn', msg, node.data.label);
          return;
        }

        const passMsg = cfg
          ? `Passed filter: ${cfg.field} (${String(actual ?? 'undefined')}) ${cfg.operator} ${cfg.value}`
          : 'Passed filter (no rule configured)';
        addStep({
          nodeId: node.id,
          nodeName: node.data.label,
          nodeKind: 'filter',
          stage: 'filtered',
          status: 'success',
          durationMs: dur,
          message: passMsg,
        });
        callbacks.onNodeState?.(node.id, 'success');
        log('info', passMsg, node.data.label);

        for (const edge of outgoing) {
          const next = getNodeById(workflow, edge.target);
          if (next && !visitedEdges.has(edge.id)) {
            visitedEdges.add(edge.id);
            await processNode(next, payload, edge.id);
          }
        }
        break;
      }

      case 'transformer': {
        const cfg = node.data.transformerConfig;
        const dur = 7 + Math.floor(Math.random() * 8);
        const ops = cfg?.operations || [];
        const appliedLabels: string[] = [];

        for (const op of ops) {
          if (op.op === 'set' && op.path) {
            setByPath(payload, op.path, parseSmartValue(op.value ?? ''));
            appliedLabels.push(`set ${op.path}`);
          } else if (op.op === 'enrich_timestamp' && op.path) {
            setByPath(payload, op.path, new Date().toISOString());
            appliedLabels.push(`timestamp ${op.path}`);
          } else if (op.op === 'delete' && op.path) {
            deleteByPath(payload, op.path);
            appliedLabels.push(`delete ${op.path}`);
          } else if (op.op === 'rename' && op.path && op.targetPath) {
            const existing = getByPath(payload, op.path);
            if (existing !== undefined) {
              setByPath(payload, op.targetPath, existing);
              deleteByPath(payload, op.path);
              appliedLabels.push(`rename ${op.path} -> ${op.targetPath}`);
            }
          }
        }

        const msg =
          appliedLabels.length > 0
            ? `Applied ${appliedLabels.length} transform(s): ${appliedLabels.join(', ')}`
            : 'No transform operations configured (passthrough)';

        addStep({
          nodeId: node.id,
          nodeName: node.data.label,
          nodeKind: 'transformer',
          stage: 'transformed',
          status: 'success',
          durationMs: dur,
          message: msg,
          payloadSnapshot: structuredClone(payload),
        });
        callbacks.onNodeState?.(node.id, 'success');
        log('info', msg, node.data.label);

        for (const edge of outgoing) {
          const next = getNodeById(workflow, edge.target);
          if (next && !visitedEdges.has(edge.id)) {
            visitedEdges.add(edge.id);
            await processNode(next, payload, edge.id);
          }
        }
        break;
      }

      case 'router': {
        const cfg = node.data.routerConfig;
        const dur = 5 + Math.floor(Math.random() * 6);
        const fieldValue =
          cfg?.routeField === 'eventName'
            ? input.eventName
            : cfg?.routeField
              ? getByPath(payload, cfg.routeField)
              : undefined;

        const matchedRouteLabels = new Set<string>();
        if (cfg?.routes && cfg.routes.length > 0) {
          for (const rule of cfg.routes) {
            if (rule.operator === 'default') {
              matchedRouteLabels.add(rule.label.toLowerCase());
            } else if (
              rule.operator === 'exists' &&
              fieldValue !== undefined &&
              fieldValue !== null &&
              fieldValue !== ''
            ) {
              matchedRouteLabels.add(rule.label.toLowerCase());
            } else if (
              rule.operator === 'equals' &&
              String(fieldValue ?? '').toLowerCase() === rule.matchValue.toLowerCase()
            ) {
              matchedRouteLabels.add(rule.label.toLowerCase());
            } else if (
              rule.operator === 'contains' &&
              String(fieldValue ?? '')
                .toLowerCase()
                .includes(rule.matchValue.toLowerCase())
            ) {
              matchedRouteLabels.add(rule.label.toLowerCase());
            }
          }
        }

        // Select matching outgoing edges; if edge has no routeMatch/label, treat as broadcast
        const selectedEdges = outgoing.filter((edge) => {
          const edgeTag = String(edge.data?.routeMatch || edge.label || '')
            .trim()
            .toLowerCase();
          if (!edgeTag) return true;
          if (matchedRouteLabels.size === 0) return true;
          return matchedRouteLabels.has(edgeTag);
        });

        const finalEdges = selectedEdges.length > 0 ? selectedEdges : outgoing;
        const branchNames = finalEdges.map(
          (e) =>
            String(e.label || e.data?.conditionLabel || getNodeById(workflow, e.target)?.data.label || e.target)
        );

        const msg =
          finalEdges.length > 0
            ? `Routed on ${cfg?.routeField || 'default'} (${String(fieldValue ?? '*')}) to ${finalEdges.length} branch(es): ${branchNames.join(', ')}`
            : 'Router has no connected outgoing branches';

        addStep({
          nodeId: node.id,
          nodeName: node.data.label,
          nodeKind: 'router',
          stage: 'routed',
          status: finalEdges.length > 0 ? 'success' : 'warning',
          durationMs: dur,
          message: msg,
        });
        callbacks.onNodeState?.(node.id, finalEdges.length > 0 ? 'success' : 'warning');
        log('info', msg, node.data.label);

        for (const edge of finalEdges) {
          const next = getNodeById(workflow, edge.target);
          if (next && !visitedEdges.has(edge.id)) {
            visitedEdges.add(edge.id);
            await processNode(next, structuredClone(payload), edge.id);
          }
        }
        break;
      }

      case 'consumer': {
        const cfg = node.data.consumerConfig;
        const baseLatency = cfg?.latencyMs ?? 60;
        const simulatedDur = Math.max(12, Math.round(baseLatency * (0.85 + Math.random() * 0.3)));

        const result = evaluateConsumerFailure(node, payload, false);

        if (!result.failed) {
          deliveredCount += 1;
          const msg = `Delivered to ${cfg?.serviceName || node.data.label} (${simulatedDur}ms)`;
          addStep({
            nodeId: node.id,
            nodeName: node.data.label,
            nodeKind: 'consumer',
            stage: 'delivered',
            status: 'success',
            durationMs: simulatedDur,
            message: msg,
            payloadSnapshot: structuredClone(payload),
          });
          callbacks.onNodeState?.(node.id, 'success');
          log('success', msg, node.data.label);

          // Continue to any non-failure downstream nodes (e.g. chained consumers)
          for (const edge of outgoing) {
            const next = getNodeById(workflow, edge.target);
            const isFailureTarget =
              edge.data?.isFailurePath ||
              next?.data.kind === 'retry' ||
              next?.data.kind === 'dlq';
            if (next && !isFailureTarget && !visitedEdges.has(edge.id)) {
              visitedEdges.add(edge.id);
              await processNode(next, payload, edge.id);
            }
          }
          return;
        }

        // Consumer failed
        failureReason = result.reason;
        failedNodeId = node.id;
        failedNodeName = node.data.label;

        addStep({
          nodeId: node.id,
          nodeName: node.data.label,
          nodeKind: 'consumer',
          stage: 'failed',
          status: 'failed',
          durationMs: simulatedDur,
          message: result.reason || 'Consumer execution failed',
        });
        callbacks.onNodeState?.(node.id, 'failed');
        log('error', result.reason || 'Consumer failed', node.data.label);

        // Route to connected Retry Handler or DLQ if present
        const failureEdges = outgoing.filter((edge) => {
          const target = getNodeById(workflow, edge.target);
          return (
            edge.data?.isFailurePath ||
            target?.data.kind === 'retry' ||
            target?.data.kind === 'dlq'
          );
        });

        for (const edge of failureEdges) {
          const next = getNodeById(workflow, edge.target);
          if (next && !visitedEdges.has(edge.id)) {
            visitedEdges.add(edge.id);
            await processNode(next, payload, edge.id, {
              node,
              reason: result.reason || 'Consumer execution failed',
            });
          }
        }
        break;
      }

      case 'retry': {
        const cfg = node.data.retryConfig;
        const maxAttempts = cfg?.maxAttempts ?? options.defaultMaxRetries;
        const baseDelay = cfg?.delayMs ?? options.defaultRetryDelayMs;
        const multiplier = cfg?.backoffMultiplier ?? 1.5;
        maxRetriesObserved = maxAttempts;

        const targetConsumer = failedUpstreamConsumer?.node;
        let recovered = false;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          const delayForAttempt = Math.round(baseDelay * Math.pow(multiplier, attempt - 1));
          totalRetries += 1;

          callbacks.onNodeState?.(node.id, 'warning');
          await sleep(Math.min(stepDelay, 220));

          const evalOutcome = targetConsumer
            ? evaluateConsumerFailure(targetConsumer, payload, true)
            : { failed: false };

          const attemptRecord: RetryAttemptRecord = {
            id: uid('retry'),
            attemptNumber: attempt,
            timestamp: new Date().toISOString(),
            delayMs: delayForAttempt,
            nodeId: targetConsumer?.id || node.id,
            nodeName: targetConsumer?.data.label || node.data.label,
            outcome: evalOutcome.failed ? 'failed' : 'success',
            errorMessage: evalOutcome.reason,
          };
          retryHistory.push(attemptRecord);

          if (!evalOutcome.failed) {
            recovered = true;
            deliveredCount += 1;
            failureReason = undefined;
            failedNodeId = undefined;
            failedNodeName = undefined;

            const okMsg = `Retry attempt ${attempt}/${maxAttempts} succeeded after ${delayForAttempt}ms simulated delay`;
            addStep({
              nodeId: node.id,
              nodeName: node.data.label,
              nodeKind: 'retry',
              stage: 'retry_initiated',
              status: 'success',
              durationMs: delayForAttempt,
              attempt,
              message: okMsg,
            });
            callbacks.onNodeState?.(node.id, 'success');
            if (targetConsumer) {
              callbacks.onNodeState?.(targetConsumer.id, 'success');
            }
            log('success', okMsg, node.data.label);
            break;
          } else {
            failureReason = evalOutcome.reason || failedUpstreamConsumer?.reason;
            const retryFailMsg = `Retry attempt ${attempt}/${maxAttempts} failed after ${delayForAttempt}ms: ${failureReason}`;
            addStep({
              nodeId: node.id,
              nodeName: node.data.label,
              nodeKind: 'retry',
              stage: 'retry_initiated',
              status: 'warning',
              durationMs: delayForAttempt,
              attempt,
              message: retryFailMsg,
            });
            log('warn', retryFailMsg, node.data.label);
          }
        }

        if (!recovered) {
          callbacks.onNodeState?.(node.id, 'failed');
          log(
            'error',
            `Retry policy exhausted (${maxAttempts}/${maxAttempts}). Routing to Dead Letter Queue.`,
            node.data.label
          );

          for (const edge of outgoing) {
            const next = getNodeById(workflow, edge.target);
            if (next && !visitedEdges.has(edge.id)) {
              visitedEdges.add(edge.id);
              await processNode(next, payload, edge.id, failedUpstreamConsumer);
            }
          }
        }
        break;
      }

      case 'dlq': {
        const cfg = node.data.dlqConfig;
        const dur = 12 + Math.floor(Math.random() * 10);
        dlqReached = true;
        dlqQueueName = cfg?.queueName || 'default.dlq';

        const msg = `Event moved to DLQ "${dlqQueueName}" (retention: ${cfg?.retentionHours ?? 168}h). Reason: ${failureReason || 'Unhandled failure'}`;
        addStep({
          nodeId: node.id,
          nodeName: node.data.label,
          nodeKind: 'dlq',
          stage: 'dlq',
          status: 'failed',
          durationMs: dur,
          message: msg,
          payloadSnapshot: structuredClone(payload),
        });
        callbacks.onNodeState?.(node.id, 'failed');
        log('error', msg, node.data.label);
        break;
      }
    }
  }

  await processNode(startNode, workingPayload);
  callbacks.onActiveEdge?.(null);

  // Determine final event status
  let status: EventStatus = 'delivered';
  if (dlqReached) {
    status = 'dlq';
  } else if (failureReason) {
    status = 'failed';
  } else if (deliveredCount > 0) {
    status = 'delivered';
  } else if (filteredCount > 0) {
    status = 'filtered';
  } else {
    status = 'delivered';
  }

  return {
    id: eventId,
    eventName: input.eventName,
    source: input.source,
    workflowId: workflow.id,
    workflowName: workflow.name,
    originalPayload,
    finalPayload: workingPayload,
    status,
    createdAt,
    completedAt: new Date().toISOString(),
    durationMs: totalDurationMs,
    retryCount: totalRetries,
    maxRetries: maxRetriesObserved,
    failureReason,
    failedNodeId,
    failedNodeName,
    dlqQueueName,
    timeline,
    retryHistory,
    replayedFromId: input.replayedFromId,
    isDemo: false,
  };
}

export async function executeManualRetry(
  event: EventRecord,
  workflow: WorkflowDefinition | undefined,
  options: { maxRetries: number; retryDelayMs: number; forceSuccessOverride?: boolean }
): Promise<{ updatedEvent: EventRecord; log: Omit<ConsoleLogEntry, 'id' | 'timestamp'> }> {
  await sleep(Math.min(options.retryDelayMs, 320));

  const nextAttempt = event.retryCount + 1;
  const targetNode =
    workflow?.nodes.find((n) => n.id === event.failedNodeId) ||
    workflow?.nodes.find((n) => n.data.kind === 'consumer');

  const dlqNode = workflow?.nodes.find((n) => n.data.kind === 'dlq');

  let failed = false;
  let reason: string | undefined;

  if (!options.forceSuccessOverride && targetNode) {
    const check = evaluateConsumerFailure(targetNode, event.finalPayload, true);
    failed = check.failed;
    reason = check.reason;
  }

  const attemptRecord: RetryAttemptRecord = {
    id: uid('retry'),
    attemptNumber: nextAttempt,
    timestamp: new Date().toISOString(),
    delayMs: options.retryDelayMs,
    nodeId: targetNode?.id || event.failedNodeId || 'consumer',
    nodeName: targetNode?.data.label || event.failedNodeName || 'Consumer',
    outcome: failed ? 'failed' : 'success',
    errorMessage: reason,
  };

  const newSteps: TimelineStep[] = [
    {
      id: uid('step'),
      nodeId: targetNode?.id || 'retry-manager',
      nodeName: targetNode?.data.label || 'Retry Manager',
      nodeKind: 'retry',
      stage: 'retry_initiated',
      status: failed ? 'warning' : 'success',
      timestamp: new Date().toISOString(),
      durationMs: options.retryDelayMs,
      attempt: nextAttempt,
      message: failed
        ? `Manual retry #${nextAttempt} failed: ${reason}`
        : `Manual retry #${nextAttempt} delivered successfully`,
    },
  ];

  let nextStatus: EventStatus = failed ? 'failed' : 'delivered';
  let dlqQueueName = event.dlqQueueName;

  if (failed && nextAttempt >= options.maxRetries) {
    nextStatus = 'dlq';
    dlqQueueName = dlqNode?.data.dlqConfig?.queueName || `${event.eventName}.dlq`;
    newSteps.push({
      id: uid('step'),
      nodeId: dlqNode?.id || 'dlq',
      nodeName: dlqNode?.data.label || 'Dead Letter Queue',
      nodeKind: 'dlq',
      stage: 'dlq',
      status: 'failed',
      timestamp: new Date().toISOString(),
      durationMs: 14,
      message: `Max retries (${options.maxRetries}) reached. Moved to DLQ "${dlqQueueName}".`,
    });
  }

  const updatedEvent: EventRecord = {
    ...event,
    status: nextStatus,
    retryCount: nextAttempt,
    maxRetries: options.maxRetries,
    durationMs: event.durationMs + options.retryDelayMs,
    completedAt: new Date().toISOString(),
    failureReason: failed ? reason || event.failureReason : undefined,
    dlqQueueName,
    retryHistory: [...event.retryHistory, attemptRecord],
    timeline: [...event.timeline, ...newSteps],
  };

  return {
    updatedEvent,
    log: {
      level: failed ? (nextStatus === 'dlq' ? 'error' : 'warn') : 'success',
      eventId: event.id,
      nodeName: targetNode?.data.label || 'Retry Manager',
      message: failed
        ? nextStatus === 'dlq'
          ? `Retry #${nextAttempt} failed and moved ${event.id} to DLQ (${dlqQueueName})`
          : `Retry #${nextAttempt} failed for ${event.id}: ${reason}`
        : `Manual retry #${nextAttempt} succeeded for ${event.id}`,
    },
  };
}
