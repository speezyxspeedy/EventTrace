# EventTrace — Event-Driven Architecture Debugger

EventTrace is an interactive, browser-based developer workspace for designing, simulating, inspecting, replaying, and debugging event-driven workflows locally.

> **Note:** EventTrace is a local client-side simulation and educational debugging tool. All event processing, retries, and Dead Letter Queue routing run in your browser and persist to `localStorage`—it does not connect to an external Kafka, RabbitMQ, or cloud message broker.

---

## Key Features

- **Visual Workflow Builder (`@xyflow/react`)**
  - Drag-and-drop canvas with seven functional node types: **Event Producer**, **Event Router**, **Filter**, **Transformer**, **Event Consumer**, **Retry Handler**, and **Dead Letter Queue**.
  - Live execution highlighting on nodes and edges as events propagate sequentially through the graph.
  - Node configuration inspector for filter predicates, routing rules, payload transformations (`set`, `rename`, `delete`, `enrich_timestamp`), consumer latency/failure conditions, retry backoff policies, and DLQ settings.
  - Save, duplicate, delete, reset, export, and import workflows as JSON.
- **Event Producer & Payload Inspector (`@monaco-editor/react`)**
  - Create custom events with editable Event Name, Event ID, Source, ISO Timestamp, and JSON payload.
  - Real-time JSON syntax validation, formatting, copy, download, and reusable saved payload presets.
  - Built-in sample presets (`order.created`, `payment.completed`, `user.registered`, `inventory.updated`, plus failing and filtered test cases) and 5-event burst simulation.
- **Event Stream Explorer & Execution Timeline**
  - Searchable, filterable, sortable table of processed events with CSV and JSON export.
  - Slide-over inspector showing immutable original payloads, transformed final payloads, retry history, and a step-by-step chronological execution timeline with expandable payload snapshots.
- **Retry Manager & Dead Letter Queue (DLQ)**
  - Configure default maximum retry attempts and simulated retry delays.
  - Inspect failure diagnostics, retry individual or all failed events, or move events directly into the DLQ.
  - Patch payloads safely inside the DLQ via Monaco Editor and replay them without mutating original records.
- **Event Replay**
  - Select single or multiple historical events, inspect their immutable original payloads, replay them against the original or another workflow, and review replay lineage history.
- **Overview Dashboard & Analytics (`recharts`)**
  - Live KPI metrics and six charts (throughput over time, success vs. failure breakdown, processing duration, most frequently failing nodes, retry distribution, and event type distribution) derived directly from local simulation records.
  - Dataset filtering to separate seeded demo records from user-simulated events.
- **Workflow Templates**
  - Five ready-to-load templates: **E-Commerce Order Processing**, **Payment Processing**, **User Registration**, **Notification Pipeline**, and **Inventory Synchronization**.
- **Collapsible Event Execution Console**
  - Real-time simulation log stream with level filtering (`info`, `success`, `warn`, `error`), search, and direct links to event traces.
- **Local Persistence & Backups**
  - Automatically persists workflows, node configurations, event history, saved payloads, and preferences to `localStorage`.
  - Full workspace JSON export/import plus confirmed history clearing and factory reset controls.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4
- **Workflow Canvas:** `@xyflow/react`
- **State Management:** Zustand (with `localStorage` persistence)
- **JSON Editor:** `@monaco-editor/react`
- **Charts:** Recharts
- **Icons:** Lucide React

---

## Project Structure

```text
src/
├── components/
│   ├── builder/        # React Flow canvas, custom nodes, palette, node config panel
│   ├── common/         # Monaco JsonEditor, ExecutionTimeline, EventDetailDrawer, ConfirmDialog
│   ├── layout/         # Collapsible Sidebar, TopBar, bottom ExecutionConsole
│   ├── producer/       # EventProducerModal with sample & saved payload presets
│   └── views/          # Overview, Explorer, Retry Manager, DLQ, Replay, Analytics, Templates, Settings
├── data/
│   └── templates.ts    # 5 prebuilt templates, sample presets, node defaults, seeded demo events
├── engine/
│   └── simulationEngine.ts  # Sequential graph traversal, filter/router/transform/retry/DLQ engine
├── store/
│   └── useEventTraceStore.ts # Persisted Zustand workspace store
└── types/
    └── eventtrace.ts   # Strict TypeScript definitions
```

---

## Getting Started

### Prerequisites

- Node.js 20+
- npm

### Installation & Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Vite development server on port `3000` |
| `npm run build` | Builds the production bundle into `dist/` |
| `npm run preview` | Previews the production build locally |
| `npm run lint` | Runs TypeScript type checking (`tsc --noEmit`) |

---

## Keyboard Shortcuts

- **`Ctrl / Cmd + K`** — Open the Event Producer modal
- **`Ctrl / Cmd + J`** — Toggle the bottom Event Execution Console
- **`Ctrl / Cmd + S`** — Save workflow (in Workflow Builder)
- **`Ctrl / Cmd + D`** — Duplicate the selected node (in Workflow Builder)
- **`Delete / Backspace`** — Delete the selected node or edge (in Workflow Builder)

---

## License

Apache-2.0
