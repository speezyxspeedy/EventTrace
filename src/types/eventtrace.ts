import type { Edge, Node } from '@xyflow/react';

export type NodeKind =
  | 'producer'
  | 'router'
  | 'filter'
  | 'transformer'
  | 'consumer'
  | 'retry'
  | 'dlq';

export type FilterOperator =
  | 'equals'
  | 'not_equals'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'contains'
  | 'exists';

export interface RouteRule {
  id: string;
  label: string;
  operator: 'equals' | 'contains' | 'exists' | 'default';
  matchValue: string;
}

export interface TransformOperation {
  id: string;
  op: 'set' | 'rename' | 'delete' | 'enrich_timestamp';
  path: string;
  value?: string;
  targetPath?: string;
}

export interface ProducerConfig {
  eventName: string;
  source: string;
  defaultPayload: string;
}

export interface RouterConfig {
  routeField: string;
  routes: RouteRule[];
}

export interface FilterConfig {
  field: string;
  operator: FilterOperator;
  value: string;
  dropOnMismatch: boolean;
}

export interface TransformerConfig {
  operations: TransformOperation[];
}

export interface ConsumerConfig {
  serviceName: string;
  latencyMs: number;
  failureRate: number; // 0 to 100
  forceFail: boolean;
  failConditionField: string;
  failConditionValue: string;
  errorMessage: string;
}

export interface RetryConfig {
  maxAttempts: number;
  delayMs: number;
  backoffMultiplier: number;
}

export interface DlqConfig {
  queueName: string;
  retentionHours: number;
  alertChannel: string;
}

export interface WorkflowNodeData extends Record<string, unknown> {
  label: string;
  kind: NodeKind;
  description?: string;
  producerConfig?: ProducerConfig;
  routerConfig?: RouterConfig;
  filterConfig?: FilterConfig;
  transformerConfig?: TransformerConfig;
  consumerConfig?: ConsumerConfig;
  retryConfig?: RetryConfig;
  dlqConfig?: DlqConfig;
}

export type WorkflowNode = Node<WorkflowNodeData>;

export interface WorkflowEdgeData extends Record<string, unknown> {
  conditionLabel?: string;
  routeMatch?: string;
  isFailurePath?: boolean;
}

export type WorkflowEdge = Edge<WorkflowEdgeData>;

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  category: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  createdAt: string;
  updatedAt: string;
  isTemplate?: boolean;
}

export type EventStatus =
  | 'pending'
  | 'processing'
  | 'delivered'
  | 'failed'
  | 'retrying'
  | 'dlq'
  | 'filtered';

export type TimelineStage =
  | 'received'
  | 'started'
  | 'completed'
  | 'filtered'
  | 'routed'
  | 'transformed'
  | 'retry_initiated'
  | 'failed'
  | 'delivered'
  | 'dlq';

export type StepStatus = 'success' | 'failed' | 'pending' | 'processing' | 'skipped' | 'warning';

export interface TimelineStep {
  id: string;
  nodeId: string;
  nodeName: string;
  nodeKind: NodeKind;
  stage: TimelineStage;
  status: StepStatus;
  timestamp: string;
  durationMs: number;
  message: string;
  attempt?: number;
  payloadSnapshot?: Record<string, unknown>;
}

export interface RetryAttemptRecord {
  id: string;
  attemptNumber: number;
  timestamp: string;
  delayMs: number;
  nodeId: string;
  nodeName: string;
  outcome: 'success' | 'failed';
  errorMessage?: string;
}

export interface EventRecord {
  id: string;
  eventName: string;
  source: string;
  workflowId: string;
  workflowName: string;
  originalPayload: Record<string, unknown>;
  finalPayload: Record<string, unknown>;
  status: EventStatus;
  createdAt: string;
  completedAt?: string;
  durationMs: number;
  retryCount: number;
  maxRetries: number;
  failureReason?: string;
  failedNodeId?: string;
  failedNodeName?: string;
  dlqQueueName?: string;
  timeline: TimelineStep[];
  retryHistory: RetryAttemptRecord[];
  replayedFromId?: string;
  isDemo?: boolean;
}

export type ConsoleLogLevel = 'info' | 'success' | 'warn' | 'error';

export interface ConsoleLogEntry {
  id: string;
  timestamp: string;
  level: ConsoleLogLevel;
  eventId?: string;
  nodeName?: string;
  message: string;
}

export interface SavedPayload {
  id: string;
  name: string;
  eventName: string;
  source: string;
  payload: string;
  updatedAt: string;
}

export interface UserPreferences {
  defaultMaxRetries: number;
  defaultRetryDelayMs: number;
  stepAnimationDelayMs: number;
  autoOpenConsole: boolean;
  showMinimap: boolean;
  compactTable: boolean;
}

export type LiveNodeExecutionState =
  | 'idle'
  | 'processing'
  | 'success'
  | 'failed'
  | 'warning'
  | 'skipped';

export type NavSection =
  | 'overview'
  | 'builder'
  | 'explorer'
  | 'retries'
  | 'dlq'
  | 'replay'
  | 'analytics'
  | 'templates'
  | 'settings';
