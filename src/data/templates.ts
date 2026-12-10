import type {
  EventRecord,
  NodeKind,
  SavedPayload,
  WorkflowDefinition,
  WorkflowNode,
  WorkflowNodeData,
} from '../types/eventtrace';

export interface SampleEventPreset {
  id: string;
  label: string;
  eventName: string;
  source: string;
  description: string;
  payload: Record<string, unknown>;
}

export const SAMPLE_EVENT_PRESETS: SampleEventPreset[] = [
  {
    id: 'preset-order-created',
    label: 'order.created (Standard)',
    eventName: 'order.created',
    source: 'checkout-api',
    description: 'Valid e-commerce order that routes through validation, enrichment, and fulfillment.',
    payload: {
      orderId: 'ORD-98412',
      customerId: 'CUS-4091',
      currency: 'USD',
      total: 249.5,
      priority: 'standard',
      paymentMethod: 'card_visa',
      items: [
        { sku: 'MECH-KB-87', qty: 1, unitPrice: 189.5 },
        { sku: 'DESK-MAT-XL', qty: 1, unitPrice: 60.0 },
      ],
      shippingCountry: 'US',
    },
  },
  {
    id: 'preset-order-failing',
    label: 'order.created (Declined Card -> Retry/DLQ)',
    eventName: 'order.created',
    source: 'checkout-api',
    description: 'Triggers deterministic payment failure to test Retry Handler and Dead Letter Queue.',
    payload: {
      orderId: 'ORD-98419',
      customerId: 'CUS-7712',
      currency: 'USD',
      total: 410.0,
      priority: 'express',
      paymentMethod: 'declined_card',
      items: [{ sku: 'MON-4K-27', qty: 1, unitPrice: 410.0 }],
      shippingCountry: 'US',
    },
  },
  {
    id: 'preset-order-low-value',
    label: 'order.created (Filtered Out)',
    eventName: 'order.created',
    source: 'mobile-storefront',
    description: 'Order below minimum threshold ($25) to demonstrate Filter node drop behavior.',
    payload: {
      orderId: 'ORD-98422',
      customerId: 'CUS-1109',
      currency: 'USD',
      total: 12.0,
      priority: 'standard',
      paymentMethod: 'apple_pay',
      items: [{ sku: 'USB-C-CABLE', qty: 1, unitPrice: 12.0 }],
      shippingCountry: 'CA',
    },
  },
  {
    id: 'preset-payment-completed',
    label: 'payment.completed',
    eventName: 'payment.completed',
    source: 'stripe-webhook-gateway',
    description: 'Captured payment settlement event for ledger and receipt consumers.',
    payload: {
      paymentId: 'PAY-552019',
      orderId: 'ORD-98412',
      amount: 249.5,
      currency: 'USD',
      riskScore: 18,
      provider: 'stripe',
      status: 'captured',
    },
  },
  {
    id: 'preset-user-registered',
    label: 'user.registered',
    eventName: 'user.registered',
    source: 'identity-service',
    description: 'New account signup event triggering onboarding emails and CRM sync.',
    payload: {
      userId: 'USR-20491',
      email: 'maya.chen@acme-logistics.io',
      plan: 'team',
      emailVerified: true,
      region: 'us-west-2',
      referralSource: 'github',
    },
  },
  {
    id: 'preset-inventory-updated',
    label: 'inventory.updated',
    eventName: 'inventory.updated',
    source: 'warehouse-scanner-eu',
    description: 'Warehouse stock delta event for low-stock alerts and ERP sync.',
    payload: {
      sku: 'MECH-KB-87',
      warehouseId: 'WH-FRA-02',
      previousQty: 14,
      availableQty: 4,
      reorderPoint: 10,
      unitCost: 92.0,
    },
  },
];

export const INITIAL_SAVED_PAYLOADS: SavedPayload[] = SAMPLE_EVENT_PRESETS.slice(0, 4).map(
  (preset) => ({
    id: preset.id,
    name: preset.label,
    eventName: preset.eventName,
    source: preset.source,
    payload: JSON.stringify(preset.payload, null, 2),
    updatedAt: '2026-12-10T09:00:00.000Z',
  })
);

export const NODE_CATALOG: Array<{
  kind: NodeKind;
  title: string;
  shortDesc: string;
  accentHex: string;
}> = [
  {
    kind: 'producer',
    title: 'Event Producer',
    shortDesc: 'Emits incoming domain events into the graph',
    accentHex: '#3B82F6',
  },
  {
    kind: 'router',
    title: 'Event Router',
    shortDesc: 'Routes events across branches by field rules',
    accentHex: '#8B5CF6',
  },
  {
    kind: 'filter',
    title: 'Filter',
    shortDesc: 'Allows or drops events using payload predicates',
    accentHex: '#06B6D4',
  },
  {
    kind: 'transformer',
    title: 'Transformer',
    shortDesc: 'Enriches, renames, or redacts payload fields',
    accentHex: '#14B8A6',
  },
  {
    kind: 'consumer',
    title: 'Event Consumer',
    shortDesc: 'Executes target service logic with latency/faults',
    accentHex: '#10B981',
  },
  {
    kind: 'retry',
    title: 'Retry Handler',
    shortDesc: 'Retries failed deliveries with backoff delay',
    accentHex: '#F59E0B',
  },
  {
    kind: 'dlq',
    title: 'Dead Letter Queue',
    shortDesc: 'Captures exhausted or unrecoverable events',
    accentHex: '#EF4444',
  },
];

export function createDefaultNodeData(kind: NodeKind, index = 1): WorkflowNodeData {
  switch (kind) {
    case 'producer':
      return {
        label: `Event Producer ${index}`,
        kind: 'producer',
        description: 'Ingests domain events into the workflow pipeline.',
        producerConfig: {
          eventName: 'order.created',
          source: 'checkout-api',
          defaultPayload: JSON.stringify(SAMPLE_EVENT_PRESETS[0].payload, null, 2),
        },
      };
    case 'router':
      return {
        label: `Event Router ${index}`,
        kind: 'router',
        description: 'Directs events to downstream channels based on payload values.',
        routerConfig: {
          routeField: 'priority',
          routes: [
            { id: 'r-1', label: 'express', operator: 'equals', matchValue: 'express' },
            { id: 'r-2', label: 'default', operator: 'default', matchValue: '' },
          ],
        },
      };
    case 'filter':
      return {
        label: `Threshold Filter ${index}`,
        kind: 'filter',
        description: 'Evaluates a predicate against the event payload.',
        filterConfig: {
          field: 'total',
          operator: 'gte',
          value: '25',
          dropOnMismatch: true,
        },
      };
    case 'transformer':
      return {
        label: `Payload Transformer ${index}`,
        kind: 'transformer',
        description: 'Mutates and enriches the working copy of the payload.',
        transformerConfig: {
          operations: [
            {
              id: 't-1',
              op: 'set',
              path: 'processedBy',
              value: 'eventtrace-pipeline',
            },
            {
              id: 't-2',
              op: 'enrich_timestamp',
              path: 'enrichedAt',
            },
          ],
        },
      };
    case 'consumer':
      return {
        label: `Service Consumer ${index}`,
        kind: 'consumer',
        description: 'Downstream microservice subscriber.',
        consumerConfig: {
          serviceName: 'fulfillment-worker',
          latencyMs: 65,
          failureRate: 0,
          forceFail: false,
          failConditionField: 'paymentMethod',
          failConditionValue: 'declined_card',
          errorMessage: 'Downstream gateway rejected transaction (HTTP 422)',
        },
      };
    case 'retry':
      return {
        label: `Retry Policy ${index}`,
        kind: 'retry',
        description: 'Re-attempts failed consumer execution with exponential backoff.',
        retryConfig: {
          maxAttempts: 3,
          delayMs: 250,
          backoffMultiplier: 1.5,
        },
      };
    case 'dlq':
      return {
        label: `Dead Letter Queue ${index}`,
        kind: 'dlq',
        description: 'Quarantines failed events for manual inspection and replay.',
        dlqConfig: {
          queueName: 'orders.dlq',
          retentionHours: 168,
          alertChannel: '#ops-event-alerts',
        },
      };
  }
}

export function createWorkflowNode(
  kind: NodeKind,
  position: { x: number; y: number },
  id?: string,
  index = 1
): WorkflowNode {
  return {
    id: id || `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'workflowNode',
    position,
    data: createDefaultNodeData(kind, index),
  };
}

export const WORKFLOW_TEMPLATES: WorkflowDefinition[] = [
  {
    id: 'tpl-ecommerce-orders',
    name: 'E-Commerce Order Processing',
    description:
      'End-to-end order pipeline with minimum-value filtering, metadata enrichment, priority routing, payment/fulfillment processing, exponential retries, and DLQ quarantine.',
    category: 'Commerce',
    createdAt: '2026-12-09T14:00:00.000Z',
    updatedAt: '2026-12-10T08:30:00.000Z',
    isTemplate: true,
    nodes: [
      {
        id: 'ecom-producer',
        type: 'workflowNode',
        position: { x: 40, y: 180 },
        data: {
          label: 'Checkout Producer',
          kind: 'producer',
          description: 'Receives order.created events from checkout-api.',
          producerConfig: {
            eventName: 'order.created',
            source: 'checkout-api',
            defaultPayload: JSON.stringify(SAMPLE_EVENT_PRESETS[0].payload, null, 2),
          },
        },
      },
      {
        id: 'ecom-filter',
        type: 'workflowNode',
        position: { x: 310, y: 180 },
        data: {
          label: 'Min Order Filter',
          kind: 'filter',
          description: 'Drops micro-orders under $25 from fulfillment pipeline.',
          filterConfig: {
            field: 'total',
            operator: 'gte',
            value: '25',
            dropOnMismatch: true,
          },
        },
      },
      {
        id: 'ecom-transform',
        type: 'workflowNode',
        position: { x: 580, y: 180 },
        data: {
          label: 'Order Enricher',
          kind: 'transformer',
          description: 'Attaches schema version, processing timestamp, and region tag.',
          transformerConfig: {
            operations: [
              { id: 'op-1', op: 'set', path: 'pipelineVersion', value: '2.4' },
              { id: 'op-2', op: 'set', path: 'fulfillmentStatus', value: 'queued' },
              { id: 'op-3', op: 'enrich_timestamp', path: 'enrichedAt' },
            ],
          },
        },
      },
      {
        id: 'ecom-router',
        type: 'workflowNode',
        position: { x: 850, y: 180 },
        data: {
          label: 'Channel Router',
          kind: 'router',
          description: 'Fans out validated orders to Billing and Analytics consumers.',
          routerConfig: {
            routeField: 'currency',
            routes: [
              { id: 'rt-1', label: 'billing', operator: 'exists', matchValue: '' },
              { id: 'rt-2', label: 'analytics', operator: 'default', matchValue: '' },
            ],
          },
        },
      },
      {
        id: 'ecom-billing-consumer',
        type: 'workflowNode',
        position: { x: 1130, y: 70 },
        data: {
          label: 'Payment & Fulfillment',
          kind: 'consumer',
          description: 'Charges payment method and reserves inventory. Fails on declined_card.',
          consumerConfig: {
            serviceName: 'billing-fulfillment-svc',
            latencyMs: 85,
            failureRate: 0,
            forceFail: false,
            failConditionField: 'paymentMethod',
            failConditionValue: 'declined_card',
            errorMessage: 'Card issuer declined authorization (ERR_PAYMENT_DECLINED)',
          },
        },
      },
      {
        id: 'ecom-analytics-consumer',
        type: 'workflowNode',
        position: { x: 1130, y: 290 },
        data: {
          label: 'Order Analytics Sink',
          kind: 'consumer',
          description: 'Appends order telemetry to local analytics warehouse.',
          consumerConfig: {
            serviceName: 'analytics-clickhouse-sink',
            latencyMs: 32,
            failureRate: 0,
            forceFail: false,
            failConditionField: '',
            failConditionValue: '',
            errorMessage: 'Analytics sink write timeout',
          },
        },
      },
      {
        id: 'ecom-retry',
        type: 'workflowNode',
        position: { x: 1410, y: 70 },
        data: {
          label: 'Billing Retry Handler',
          kind: 'retry',
          description: 'Retries failed billing operations up to 3 attempts.',
          retryConfig: {
            maxAttempts: 3,
            delayMs: 180,
            backoffMultiplier: 1.5,
          },
        },
      },
      {
        id: 'ecom-dlq',
        type: 'workflowNode',
        position: { x: 1680, y: 70 },
        data: {
          label: 'Orders Dead Letter Queue',
          kind: 'dlq',
          description: 'Stores unprocessable orders for triage and manual replay.',
          dlqConfig: {
            queueName: 'ecommerce.orders.dlq',
            retentionHours: 168,
            alertChannel: '#commerce-incidents',
          },
        },
      },
    ],
    edges: [
      { id: 'e-ecom-1', source: 'ecom-producer', target: 'ecom-filter' },
      { id: 'e-ecom-2', source: 'ecom-filter', target: 'ecom-transform' },
      { id: 'e-ecom-3', source: 'ecom-transform', target: 'ecom-router' },
      {
        id: 'e-ecom-4',
        source: 'ecom-router',
        target: 'ecom-billing-consumer',
        label: 'billing',
        data: { conditionLabel: 'billing', routeMatch: 'billing' },
      },
      {
        id: 'e-ecom-5',
        source: 'ecom-router',
        target: 'ecom-analytics-consumer',
        label: 'analytics',
        data: { conditionLabel: 'analytics', routeMatch: 'analytics' },
      },
      {
        id: 'e-ecom-6',
        source: 'ecom-billing-consumer',
        target: 'ecom-retry',
        label: 'on failure',
        data: { conditionLabel: 'on failure', isFailurePath: true },
      },
      {
        id: 'e-ecom-7',
        source: 'ecom-retry',
        target: 'ecom-dlq',
        label: 'exhausted',
        data: { conditionLabel: 'exhausted', isFailurePath: true },
      },
    ],
  },
  {
    id: 'tpl-payment-processing',
    name: 'Payment Processing',
    description:
      'High-integrity payment settlement pipeline with fraud risk screening, currency normalization, ledger commit, and automated retry/DLQ recovery.',
    category: 'FinTech',
    createdAt: '2026-12-09T14:15:00.000Z',
    updatedAt: '2026-12-09T14:15:00.000Z',
    isTemplate: true,
    nodes: [
      {
        id: 'pay-producer',
        type: 'workflowNode',
        position: { x: 40, y: 160 },
        data: {
          label: 'Payment Gateway Hook',
          kind: 'producer',
          producerConfig: {
            eventName: 'payment.completed',
            source: 'stripe-webhook-gateway',
            defaultPayload: JSON.stringify(SAMPLE_EVENT_PRESETS[3].payload, null, 2),
          },
        },
      },
      {
        id: 'pay-filter',
        type: 'workflowNode',
        position: { x: 320, y: 160 },
        data: {
          label: 'Fraud Risk Gate',
          kind: 'filter',
          filterConfig: {
            field: 'riskScore',
            operator: 'lt',
            value: '75',
            dropOnMismatch: true,
          },
        },
      },
      {
        id: 'pay-transform',
        type: 'workflowNode',
        position: { x: 600, y: 160 },
        data: {
          label: 'Ledger Normalizer',
          kind: 'transformer',
          transformerConfig: {
            operations: [
              { id: 'pt-1', op: 'set', path: 'ledgerAccount', value: 'AR-SETTLEMENT-01' },
              { id: 'pt-2', op: 'enrich_timestamp', path: 'settledAt' },
            ],
          },
        },
      },
      {
        id: 'pay-consumer',
        type: 'workflowNode',
        position: { x: 880, y: 160 },
        data: {
          label: 'Ledger Settlement Worker',
          kind: 'consumer',
          consumerConfig: {
            serviceName: 'ledger-core-svc',
            latencyMs: 95,
            failureRate: 15,
            forceFail: false,
            failConditionField: 'status',
            failConditionValue: 'disputed',
            errorMessage: 'Ledger lock contention timeout (ERR_LOCK_WAIT)',
          },
        },
      },
      {
        id: 'pay-retry',
        type: 'workflowNode',
        position: { x: 1160, y: 160 },
        data: {
          label: 'Settlement Retry',
          kind: 'retry',
          retryConfig: { maxAttempts: 3, delayMs: 220, backoffMultiplier: 2 },
        },
      },
      {
        id: 'pay-dlq',
        type: 'workflowNode',
        position: { x: 1440, y: 160 },
        data: {
          label: 'Settlement DLQ',
          kind: 'dlq',
          dlqConfig: {
            queueName: 'payments.settlement.dlq',
            retentionHours: 720,
            alertChannel: '#payments-oncall',
          },
        },
      },
    ],
    edges: [
      { id: 'e-pay-1', source: 'pay-producer', target: 'pay-filter' },
      { id: 'e-pay-2', source: 'pay-filter', target: 'pay-transform' },
      { id: 'e-pay-3', source: 'pay-transform', target: 'pay-consumer' },
      { id: 'e-pay-4', source: 'pay-consumer', target: 'pay-retry', label: 'on failure', data: { isFailurePath: true } },
      { id: 'e-pay-5', source: 'pay-retry', target: 'pay-dlq', label: 'exhausted', data: { isFailurePath: true } },
    ],
  },
  {
    id: 'tpl-user-registration',
    name: 'User Registration',
    description:
      'Identity onboarding workflow that filters verified accounts, enriches profile metadata, and fans out to Welcome Email and CRM Sync consumers.',
    category: 'Identity',
    createdAt: '2026-12-09T14:20:00.000Z',
    updatedAt: '2026-12-09T14:20:00.000Z',
    isTemplate: true,
    nodes: [
      {
        id: 'usr-producer',
        type: 'workflowNode',
        position: { x: 40, y: 170 },
        data: {
          label: 'Identity Signup Producer',
          kind: 'producer',
          producerConfig: {
            eventName: 'user.registered',
            source: 'identity-service',
            defaultPayload: JSON.stringify(SAMPLE_EVENT_PRESETS[4].payload, null, 2),
          },
        },
      },
      {
        id: 'usr-filter',
        type: 'workflowNode',
        position: { x: 320, y: 170 },
        data: {
          label: 'Verified Email Check',
          kind: 'filter',
          filterConfig: {
            field: 'emailVerified',
            operator: 'equals',
            value: 'true',
            dropOnMismatch: true,
          },
        },
      },
      {
        id: 'usr-transform',
        type: 'workflowNode',
        position: { x: 600, y: 170 },
        data: {
          label: 'Profile Enricher',
          kind: 'transformer',
          transformerConfig: {
            operations: [
              { id: 'ut-1', op: 'set', path: 'onboardingCohort', value: '2026-Q4' },
              { id: 'ut-2', op: 'enrich_timestamp', path: 'onboardedAt' },
            ],
          },
        },
      },
      {
        id: 'usr-router',
        type: 'workflowNode',
        position: { x: 880, y: 170 },
        data: {
          label: 'Onboarding Fan-Out',
          kind: 'router',
          routerConfig: {
            routeField: 'plan',
            routes: [
              { id: 'ur-1', label: 'welcome', operator: 'exists', matchValue: '' },
              { id: 'ur-2', label: 'crm', operator: 'default', matchValue: '' },
            ],
          },
        },
      },
      {
        id: 'usr-email-consumer',
        type: 'workflowNode',
        position: { x: 1160, y: 70 },
        data: {
          label: 'Welcome Email Worker',
          kind: 'consumer',
          consumerConfig: {
            serviceName: 'mailer-ses-worker',
            latencyMs: 55,
            failureRate: 0,
            forceFail: false,
            failConditionField: '',
            failConditionValue: '',
            errorMessage: 'SMTP relay quota exceeded',
          },
        },
      },
      {
        id: 'usr-crm-consumer',
        type: 'workflowNode',
        position: { x: 1160, y: 270 },
        data: {
          label: 'CRM Contact Sync',
          kind: 'consumer',
          consumerConfig: {
            serviceName: 'crm-hubspot-sync',
            latencyMs: 110,
            failureRate: 10,
            forceFail: false,
            failConditionField: '',
            failConditionValue: '',
            errorMessage: 'CRM API rate limit reached (HTTP 429)',
          },
        },
      },
      {
        id: 'usr-retry',
        type: 'workflowNode',
        position: { x: 1440, y: 270 },
        data: {
          label: 'CRM Retry Policy',
          kind: 'retry',
          retryConfig: { maxAttempts: 2, delayMs: 200, backoffMultiplier: 2 },
        },
      },
      {
        id: 'usr-dlq',
        type: 'workflowNode',
        position: { x: 1700, y: 270 },
        data: {
          label: 'Onboarding DLQ',
          kind: 'dlq',
          dlqConfig: {
            queueName: 'identity.onboarding.dlq',
            retentionHours: 72,
            alertChannel: '#growth-eng',
          },
        },
      },
    ],
    edges: [
      { id: 'e-usr-1', source: 'usr-producer', target: 'usr-filter' },
      { id: 'e-usr-2', source: 'usr-filter', target: 'usr-transform' },
      { id: 'e-usr-3', source: 'usr-transform', target: 'usr-router' },
      { id: 'e-usr-4', source: 'usr-router', target: 'usr-email-consumer', label: 'welcome', data: { routeMatch: 'welcome' } },
      { id: 'e-usr-5', source: 'usr-router', target: 'usr-crm-consumer', label: 'crm', data: { routeMatch: 'crm' } },
      { id: 'e-usr-6', source: 'usr-crm-consumer', target: 'usr-retry', label: 'on failure', data: { isFailurePath: true } },
      { id: 'e-usr-7', source: 'usr-retry', target: 'usr-dlq', label: 'exhausted', data: { isFailurePath: true } },
    ],
  },
  {
    id: 'tpl-notification-pipeline',
    name: 'Notification Pipeline',
    description:
      'Multi-channel notification router dispatching formatted messages to Email and Push delivery workers with retry protection.',
    category: 'Messaging',
    createdAt: '2026-12-09T14:25:00.000Z',
    updatedAt: '2026-12-09T14:25:00.000Z',
    isTemplate: true,
    nodes: [
      {
        id: 'ntf-producer',
        type: 'workflowNode',
        position: { x: 40, y: 170 },
        data: {
          label: 'Notification Dispatcher',
          kind: 'producer',
          producerConfig: {
            eventName: 'notification.requested',
            source: 'comms-orchestrator',
            defaultPayload: JSON.stringify(
              {
                notificationId: 'NTF-8821',
                recipientId: 'USR-20491',
                channel: 'push',
                priority: 'high',
                template: 'shipment_dispatched',
                orderId: 'ORD-98412',
              },
              null,
              2
            ),
          },
        },
      },
      {
        id: 'ntf-transform',
        type: 'workflowNode',
        position: { x: 330, y: 170 },
        data: {
          label: 'Template Renderer',
          kind: 'transformer',
          transformerConfig: {
            operations: [
              { id: 'nt-1', op: 'set', path: 'renderedLocale', value: 'en-US' },
              { id: 'nt-2', op: 'enrich_timestamp', path: 'renderedAt' },
            ],
          },
        },
      },
      {
        id: 'ntf-router',
        type: 'workflowNode',
        position: { x: 620, y: 170 },
        data: {
          label: 'Channel Router',
          kind: 'router',
          routerConfig: {
            routeField: 'channel',
            routes: [
              { id: 'nr-1', label: 'push', operator: 'equals', matchValue: 'push' },
              { id: 'nr-2', label: 'email', operator: 'default', matchValue: '' },
            ],
          },
        },
      },
      {
        id: 'ntf-push',
        type: 'workflowNode',
        position: { x: 920, y: 70 },
        data: {
          label: 'Mobile Push Gateway',
          kind: 'consumer',
          consumerConfig: {
            serviceName: 'fcm-apns-gateway',
            latencyMs: 40,
            failureRate: 5,
            forceFail: false,
            failConditionField: '',
            failConditionValue: '',
            errorMessage: 'Device token expired (ERR_UNREGISTERED_TOKEN)',
          },
        },
      },
      {
        id: 'ntf-email',
        type: 'workflowNode',
        position: { x: 920, y: 270 },
        data: {
          label: 'Transactional Email',
          kind: 'consumer',
          consumerConfig: {
            serviceName: 'postmark-relay',
            latencyMs: 65,
            failureRate: 0,
            forceFail: false,
            failConditionField: '',
            failConditionValue: '',
            errorMessage: 'Postmark relay unavailable',
          },
        },
      },
      {
        id: 'ntf-retry',
        type: 'workflowNode',
        position: { x: 1210, y: 70 },
        data: {
          label: 'Push Retry Policy',
          kind: 'retry',
          retryConfig: { maxAttempts: 2, delayMs: 150, backoffMultiplier: 1.5 },
        },
      },
      {
        id: 'ntf-dlq',
        type: 'workflowNode',
        position: { x: 1480, y: 70 },
        data: {
          label: 'Undelivered Alerts DLQ',
          kind: 'dlq',
          dlqConfig: {
            queueName: 'notifications.dlq',
            retentionHours: 48,
            alertChannel: '#comms-ops',
          },
        },
      },
    ],
    edges: [
      { id: 'e-ntf-1', source: 'ntf-producer', target: 'ntf-transform' },
      { id: 'e-ntf-2', source: 'ntf-transform', target: 'ntf-router' },
      { id: 'e-ntf-3', source: 'ntf-router', target: 'ntf-push', label: 'push', data: { routeMatch: 'push' } },
      { id: 'e-ntf-4', source: 'ntf-router', target: 'ntf-email', label: 'email', data: { routeMatch: 'email' } },
      { id: 'e-ntf-5', source: 'ntf-push', target: 'ntf-retry', label: 'on failure', data: { isFailurePath: true } },
      { id: 'e-ntf-6', source: 'ntf-retry', target: 'ntf-dlq', label: 'exhausted', data: { isFailurePath: true } },
    ],
  },
  {
    id: 'tpl-inventory-sync',
    name: 'Inventory Synchronization',
    description:
      'Warehouse inventory stream that detects low-stock thresholds, normalizes SKU payloads, and synchronizes ERP stock levels with fault isolation.',
    category: 'Supply Chain',
    createdAt: '2026-12-09T14:30:00.000Z',
    updatedAt: '2026-12-09T14:30:00.000Z',
    isTemplate: true,
    nodes: [
      {
        id: 'inv-producer',
        type: 'workflowNode',
        position: { x: 40, y: 160 },
        data: {
          label: 'Warehouse Stock Stream',
          kind: 'producer',
          producerConfig: {
            eventName: 'inventory.updated',
            source: 'warehouse-scanner-eu',
            defaultPayload: JSON.stringify(SAMPLE_EVENT_PRESETS[5].payload, null, 2),
          },
        },
      },
      {
        id: 'inv-filter',
        type: 'workflowNode',
        position: { x: 320, y: 160 },
        data: {
          label: 'Low Stock Threshold',
          kind: 'filter',
          filterConfig: {
            field: 'availableQty',
            operator: 'lte',
            value: '10',
            dropOnMismatch: true,
          },
        },
      },
      {
        id: 'inv-transform',
        type: 'workflowNode',
        position: { x: 600, y: 160 },
        data: {
          label: 'ERP Schema Mapper',
          kind: 'transformer',
          transformerConfig: {
            operations: [
              { id: 'it-1', op: 'set', path: 'replenishmentRequired', value: 'true' },
              { id: 'it-2', op: 'enrich_timestamp', path: 'syncedAt' },
            ],
          },
        },
      },
      {
        id: 'inv-consumer',
        type: 'workflowNode',
        position: { x: 880, y: 160 },
        data: {
          label: 'ERP Stock Writer',
          kind: 'consumer',
          consumerConfig: {
            serviceName: 'sap-erp-bridge',
            latencyMs: 120,
            failureRate: 10,
            forceFail: false,
            failConditionField: 'warehouseId',
            failConditionValue: 'WH-OFFLINE',
            errorMessage: 'ERP bridge SOAP endpoint unreachable (HTTP 503)',
          },
        },
      },
      {
        id: 'inv-retry',
        type: 'workflowNode',
        position: { x: 1160, y: 160 },
        data: {
          label: 'ERP Retry Queue',
          kind: 'retry',
          retryConfig: { maxAttempts: 3, delayMs: 250, backoffMultiplier: 1.5 },
        },
      },
      {
        id: 'inv-dlq',
        type: 'workflowNode',
        position: { x: 1440, y: 160 },
        data: {
          label: 'Inventory Sync DLQ',
          kind: 'dlq',
          dlqConfig: {
            queueName: 'inventory.erp.dlq',
            retentionHours: 168,
            alertChannel: '#supply-chain-ops',
          },
        },
      },
    ],
    edges: [
      { id: 'e-inv-1', source: 'inv-producer', target: 'inv-filter' },
      { id: 'e-inv-2', source: 'inv-filter', target: 'inv-transform' },
      { id: 'e-inv-3', source: 'inv-transform', target: 'inv-consumer' },
      { id: 'e-inv-4', source: 'inv-consumer', target: 'inv-retry', label: 'on failure', data: { isFailurePath: true } },
      { id: 'e-inv-5', source: 'inv-retry', target: 'inv-dlq', label: 'exhausted', data: { isFailurePath: true } },
    ],
  },
];

export function cloneTemplateToWorkflow(
  template: WorkflowDefinition,
  customName?: string,
  customId?: string
): WorkflowDefinition {
  const now = new Date().toISOString();
  return {
    ...structuredClone(template),
    id: customId || `wf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: customName || template.name,
    isTemplate: false,
    createdAt: now,
    updatedAt: now,
  };
}

export const INITIAL_WORKFLOWS: WorkflowDefinition[] = [
  cloneTemplateToWorkflow(
    WORKFLOW_TEMPLATES[0],
    'E-Commerce Order Processing',
    'wf-ecommerce-default'
  ),
  cloneTemplateToWorkflow(
    WORKFLOW_TEMPLATES[1],
    'Payment Processing',
    'wf-payment-default'
  ),
];

function minutesAgoIso(minutesAgo: number): string {
  return new Date(Date.now() - minutesAgo * 60_000).toISOString();
}

export const INITIAL_DEMO_EVENTS: EventRecord[] = [
  {
    id: 'evt-demo-1001',
    eventName: 'order.created',
    source: 'checkout-api',
    workflowId: 'wf-ecommerce-default',
    workflowName: 'E-Commerce Order Processing',
    originalPayload: {
      orderId: 'ORD-98390',
      customerId: 'CUS-3102',
      currency: 'USD',
      total: 329.0,
      priority: 'express',
      paymentMethod: 'card_visa',
      shippingCountry: 'US',
    },
    finalPayload: {
      orderId: 'ORD-98390',
      customerId: 'CUS-3102',
      currency: 'USD',
      total: 329.0,
      priority: 'express',
      paymentMethod: 'card_visa',
      shippingCountry: 'US',
      pipelineVersion: '2.4',
      fulfillmentStatus: 'queued',
      enrichedAt: minutesAgoIso(42),
    },
    status: 'delivered',
    createdAt: minutesAgoIso(42),
    completedAt: minutesAgoIso(42),
    durationMs: 138,
    retryCount: 0,
    maxRetries: 3,
    isDemo: true,
    retryHistory: [],
    timeline: [
      {
        id: 'ts-1001-1',
        nodeId: 'ecom-producer',
        nodeName: 'Checkout Producer',
        nodeKind: 'producer',
        stage: 'received',
        status: 'success',
        timestamp: minutesAgoIso(42),
        durationMs: 6,
        message: 'Event order.created received from checkout-api',
      },
      {
        id: 'ts-1001-2',
        nodeId: 'ecom-filter',
        nodeName: 'Min Order Filter',
        nodeKind: 'filter',
        stage: 'filtered',
        status: 'success',
        timestamp: minutesAgoIso(42),
        durationMs: 4,
        message: 'Passed filter: total (329) >= 25',
      },
      {
        id: 'ts-1001-3',
        nodeId: 'ecom-transform',
        nodeName: 'Order Enricher',
        nodeKind: 'transformer',
        stage: 'transformed',
        status: 'success',
        timestamp: minutesAgoIso(42),
        durationMs: 9,
        message: 'Applied 3 payload transformations (pipelineVersion, fulfillmentStatus, enrichedAt)',
      },
      {
        id: 'ts-1001-4',
        nodeId: 'ecom-router',
        nodeName: 'Channel Router',
        nodeKind: 'router',
        stage: 'routed',
        status: 'success',
        timestamp: minutesAgoIso(42),
        durationMs: 5,
        message: 'Routed to 2 branches: billing, analytics',
      },
      {
        id: 'ts-1001-5',
        nodeId: 'ecom-billing-consumer',
        nodeName: 'Payment & Fulfillment',
        nodeKind: 'consumer',
        stage: 'delivered',
        status: 'success',
        timestamp: minutesAgoIso(42),
        durationMs: 82,
        message: 'Delivered to billing-fulfillment-svc (200 OK)',
      },
      {
        id: 'ts-1001-6',
        nodeId: 'ecom-analytics-consumer',
        nodeName: 'Order Analytics Sink',
        nodeKind: 'consumer',
        stage: 'delivered',
        status: 'success',
        timestamp: minutesAgoIso(42),
        durationMs: 32,
        message: 'Delivered to analytics-clickhouse-sink (200 OK)',
      },
    ],
  },
  {
    id: 'evt-demo-1002',
    eventName: 'order.created',
    source: 'checkout-api',
    workflowId: 'wf-ecommerce-default',
    workflowName: 'E-Commerce Order Processing',
    originalPayload: {
      orderId: 'ORD-98395',
      customerId: 'CUS-7712',
      currency: 'USD',
      total: 410.0,
      priority: 'express',
      paymentMethod: 'declined_card',
      shippingCountry: 'US',
    },
    finalPayload: {
      orderId: 'ORD-98395',
      customerId: 'CUS-7712',
      currency: 'USD',
      total: 410.0,
      priority: 'express',
      paymentMethod: 'declined_card',
      shippingCountry: 'US',
      pipelineVersion: '2.4',
      fulfillmentStatus: 'queued',
      enrichedAt: minutesAgoIso(29),
    },
    status: 'dlq',
    createdAt: minutesAgoIso(29),
    completedAt: minutesAgoIso(29),
    durationMs: 742,
    retryCount: 3,
    maxRetries: 3,
    failureReason: 'Card issuer declined authorization (ERR_PAYMENT_DECLINED)',
    failedNodeId: 'ecom-billing-consumer',
    failedNodeName: 'Payment & Fulfillment',
    dlqQueueName: 'ecommerce.orders.dlq',
    isDemo: true,
    retryHistory: [
      {
        id: 'rh-1002-1',
        attemptNumber: 1,
        timestamp: minutesAgoIso(29),
        delayMs: 180,
        nodeId: 'ecom-billing-consumer',
        nodeName: 'Payment & Fulfillment',
        outcome: 'failed',
        errorMessage: 'Card issuer declined authorization (ERR_PAYMENT_DECLINED)',
      },
      {
        id: 'rh-1002-2',
        attemptNumber: 2,
        timestamp: minutesAgoIso(29),
        delayMs: 270,
        nodeId: 'ecom-billing-consumer',
        nodeName: 'Payment & Fulfillment',
        outcome: 'failed',
        errorMessage: 'Card issuer declined authorization (ERR_PAYMENT_DECLINED)',
      },
      {
        id: 'rh-1002-3',
        attemptNumber: 3,
        timestamp: minutesAgoIso(29),
        delayMs: 405,
        nodeId: 'ecom-billing-consumer',
        nodeName: 'Payment & Fulfillment',
        outcome: 'failed',
        errorMessage: 'Card issuer declined authorization (ERR_PAYMENT_DECLINED)',
      },
    ],
    timeline: [
      {
        id: 'ts-1002-1',
        nodeId: 'ecom-producer',
        nodeName: 'Checkout Producer',
        nodeKind: 'producer',
        stage: 'received',
        status: 'success',
        timestamp: minutesAgoIso(29),
        durationMs: 5,
        message: 'Event order.created received from checkout-api',
      },
      {
        id: 'ts-1002-2',
        nodeId: 'ecom-filter',
        nodeName: 'Min Order Filter',
        nodeKind: 'filter',
        stage: 'filtered',
        status: 'success',
        timestamp: minutesAgoIso(29),
        durationMs: 4,
        message: 'Passed filter: total (410) >= 25',
      },
      {
        id: 'ts-1002-3',
        nodeId: 'ecom-transform',
        nodeName: 'Order Enricher',
        nodeKind: 'transformer',
        stage: 'transformed',
        status: 'success',
        timestamp: minutesAgoIso(29),
        durationMs: 8,
        message: 'Applied 3 payload transformations',
      },
      {
        id: 'ts-1002-4',
        nodeId: 'ecom-billing-consumer',
        nodeName: 'Payment & Fulfillment',
        nodeKind: 'consumer',
        stage: 'failed',
        status: 'failed',
        timestamp: minutesAgoIso(29),
        durationMs: 88,
        message: 'Card issuer declined authorization (ERR_PAYMENT_DECLINED)',
      },
      {
        id: 'ts-1002-5',
        nodeId: 'ecom-retry',
        nodeName: 'Billing Retry Handler',
        nodeKind: 'retry',
        stage: 'retry_initiated',
        status: 'warning',
        timestamp: minutesAgoIso(29),
        durationMs: 620,
        attempt: 3,
        message: 'Exhausted 3/3 retry attempts with backoff',
      },
      {
        id: 'ts-1002-6',
        nodeId: 'ecom-dlq',
        nodeName: 'Orders Dead Letter Queue',
        nodeKind: 'dlq',
        stage: 'dlq',
        status: 'failed',
        timestamp: minutesAgoIso(29),
        durationMs: 17,
        message: 'Quarantined in ecommerce.orders.dlq for manual inspection',
      },
    ],
  },
  {
    id: 'evt-demo-1003',
    eventName: 'payment.completed',
    source: 'stripe-webhook-gateway',
    workflowId: 'wf-payment-default',
    workflowName: 'Payment Processing',
    originalPayload: {
      paymentId: 'PAY-551880',
      orderId: 'ORD-98390',
      amount: 329.0,
      currency: 'USD',
      riskScore: 14,
      provider: 'stripe',
      status: 'captured',
    },
    finalPayload: {
      paymentId: 'PAY-551880',
      orderId: 'ORD-98390',
      amount: 329.0,
      currency: 'USD',
      riskScore: 14,
      provider: 'stripe',
      status: 'captured',
      ledgerAccount: 'AR-SETTLEMENT-01',
      settledAt: minutesAgoIso(19),
    },
    status: 'delivered',
    createdAt: minutesAgoIso(19),
    completedAt: minutesAgoIso(19),
    durationMs: 312,
    retryCount: 1,
    maxRetries: 3,
    isDemo: true,
    retryHistory: [
      {
        id: 'rh-1003-1',
        attemptNumber: 1,
        timestamp: minutesAgoIso(19),
        delayMs: 220,
        nodeId: 'pay-consumer',
        nodeName: 'Ledger Settlement Worker',
        outcome: 'success',
      },
    ],
    timeline: [
      {
        id: 'ts-1003-1',
        nodeId: 'pay-producer',
        nodeName: 'Payment Gateway Hook',
        nodeKind: 'producer',
        stage: 'received',
        status: 'success',
        timestamp: minutesAgoIso(19),
        durationMs: 5,
        message: 'Event payment.completed received from stripe-webhook-gateway',
      },
      {
        id: 'ts-1003-2',
        nodeId: 'pay-filter',
        nodeName: 'Fraud Risk Gate',
        nodeKind: 'filter',
        stage: 'filtered',
        status: 'success',
        timestamp: minutesAgoIso(19),
        durationMs: 4,
        message: 'Passed filter: riskScore (14) < 75',
      },
      {
        id: 'ts-1003-3',
        nodeId: 'pay-transform',
        nodeName: 'Ledger Normalizer',
        nodeKind: 'transformer',
        stage: 'transformed',
        status: 'success',
        timestamp: minutesAgoIso(19),
        durationMs: 7,
        message: 'Assigned ledgerAccount AR-SETTLEMENT-01',
      },
      {
        id: 'ts-1003-4',
        nodeId: 'pay-consumer',
        nodeName: 'Ledger Settlement Worker',
        nodeKind: 'consumer',
        stage: 'failed',
        status: 'warning',
        timestamp: minutesAgoIso(19),
        durationMs: 91,
        message: 'Transient failure: Ledger lock contention timeout (ERR_LOCK_WAIT)',
      },
      {
        id: 'ts-1003-5',
        nodeId: 'pay-retry',
        nodeName: 'Settlement Retry',
        nodeKind: 'retry',
        stage: 'retry_initiated',
        status: 'success',
        timestamp: minutesAgoIso(19),
        durationMs: 205,
        attempt: 1,
        message: 'Retry attempt 1/3 succeeded after 220ms backoff',
      },
    ],
  },
  {
    id: 'evt-demo-1004',
    eventName: 'order.created',
    source: 'mobile-storefront',
    workflowId: 'wf-ecommerce-default',
    workflowName: 'E-Commerce Order Processing',
    originalPayload: {
      orderId: 'ORD-98401',
      customerId: 'CUS-1109',
      currency: 'USD',
      total: 14.5,
      priority: 'standard',
      paymentMethod: 'apple_pay',
      shippingCountry: 'CA',
    },
    finalPayload: {
      orderId: 'ORD-98401',
      customerId: 'CUS-1109',
      currency: 'USD',
      total: 14.5,
      priority: 'standard',
      paymentMethod: 'apple_pay',
      shippingCountry: 'CA',
    },
    status: 'filtered',
    createdAt: minutesAgoIso(12),
    completedAt: minutesAgoIso(12),
    durationMs: 11,
    retryCount: 0,
    maxRetries: 3,
    isDemo: true,
    retryHistory: [],
    timeline: [
      {
        id: 'ts-1004-1',
        nodeId: 'ecom-producer',
        nodeName: 'Checkout Producer',
        nodeKind: 'producer',
        stage: 'received',
        status: 'success',
        timestamp: minutesAgoIso(12),
        durationMs: 6,
        message: 'Event order.created received from mobile-storefront',
      },
      {
        id: 'ts-1004-2',
        nodeId: 'ecom-filter',
        nodeName: 'Min Order Filter',
        nodeKind: 'filter',
        stage: 'filtered',
        status: 'skipped',
        timestamp: minutesAgoIso(12),
        durationMs: 5,
        message: 'Dropped by filter: total (14.5) did not satisfy >= 25',
      },
    ],
  },
  {
    id: 'evt-demo-1005',
    eventName: 'payment.completed',
    source: 'stripe-webhook-gateway',
    workflowId: 'wf-payment-default',
    workflowName: 'Payment Processing',
    originalPayload: {
      paymentId: 'PAY-551944',
      orderId: 'ORD-98409',
      amount: 1280.0,
      currency: 'USD',
      riskScore: 42,
      provider: 'stripe',
      status: 'disputed',
    },
    finalPayload: {
      paymentId: 'PAY-551944',
      orderId: 'ORD-98409',
      amount: 1280.0,
      currency: 'USD',
      riskScore: 42,
      provider: 'stripe',
      status: 'disputed',
      ledgerAccount: 'AR-SETTLEMENT-01',
      settledAt: minutesAgoIso(6),
    },
    status: 'failed',
    createdAt: minutesAgoIso(6),
    completedAt: minutesAgoIso(6),
    durationMs: 118,
    retryCount: 1,
    maxRetries: 3,
    failureReason: 'Ledger lock contention timeout (ERR_LOCK_WAIT)',
    failedNodeId: 'pay-consumer',
    failedNodeName: 'Ledger Settlement Worker',
    isDemo: true,
    retryHistory: [
      {
        id: 'rh-1005-1',
        attemptNumber: 1,
        timestamp: minutesAgoIso(6),
        delayMs: 220,
        nodeId: 'pay-consumer',
        nodeName: 'Ledger Settlement Worker',
        outcome: 'failed',
        errorMessage: 'Ledger lock contention timeout (ERR_LOCK_WAIT)',
      },
    ],
    timeline: [
      {
        id: 'ts-1005-1',
        nodeId: 'pay-producer',
        nodeName: 'Payment Gateway Hook',
        nodeKind: 'producer',
        stage: 'received',
        status: 'success',
        timestamp: minutesAgoIso(6),
        durationMs: 6,
        message: 'Event payment.completed received from stripe-webhook-gateway',
      },
      {
        id: 'ts-1005-2',
        nodeId: 'pay-filter',
        nodeName: 'Fraud Risk Gate',
        nodeKind: 'filter',
        stage: 'filtered',
        status: 'success',
        timestamp: minutesAgoIso(6),
        durationMs: 4,
        message: 'Passed filter: riskScore (42) < 75',
      },
      {
        id: 'ts-1005-3',
        nodeId: 'pay-consumer',
        nodeName: 'Ledger Settlement Worker',
        nodeKind: 'consumer',
        stage: 'failed',
        status: 'failed',
        timestamp: minutesAgoIso(6),
        durationMs: 108,
        message: 'Matched fail condition status === disputed (ERR_LOCK_WAIT)',
      },
    ],
  },
];
