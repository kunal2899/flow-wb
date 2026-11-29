# Flow Workflow Builder — Frontend Implementation Plan (`web/`)

## 1. Executive Summary & Feasibility Assessment

### Can we build an n8n-style drag-and-drop node & connection editor?
**Yes — 100% feasible.** The existing backend in `flow-wb` already models workflows as directed graphs (`Workflow`, `WorkflowNode`, `WorkflowNodeConnection`, `Rule`, `ActionNodeConfig`, `DelayNodeConfig`) and executes them asynchronously via BullMQ + Redis + PostgreSQL with node-level input/output logging.

Using **React Flow (`@xyflow/react`)**, we can deliver an attractive, presentation-ready n8n-style visual builder in `web/` (monorepo-style alongside the Express backend) with:
- **Drag-and-drop node palette** (`action`, `condition`, `delay` nodes) onto an interactive zoom/pan canvas.
- **Visual edge wiring** by dragging between node handles, mapped directly to `/v1/workflows/:workflowId/connections`.
- **Node & Edge Inspector Drawer** to configure HTTP endpoints, JSON-Logic condition rules, delay durations, and retry overrides.
- **Live Execution & Timeline Visualizer** that polls `/v1/user-workflows/:userWorkflowId/executions/:workflowExecutionId` and animates node statuses (`queued`, `running`, `completed`, `failed`, `paused`, `cancelled`) directly on the canvas with inspectable input/output JSON payloads.
- **Trigger & Dashboard Management** for manual runs (`POST /start`), CRON (`daily`/`weekly`/`monthly`/`custom`), and one-time scheduled runs.

---

## 2. Backend Alignment & Minimal Required Additions

Before or alongside building `web/`, a few small, non-breaking backend enhancements in the root Express app will make the visual editor seamless:

1. **CORS & Dev Rate-Limit Adjustment (`app.js`)**
   - **Current state:** `app.js` has no `cors` middleware and enforces a strict `100 requests / 15 mins` rate limit (`express-rate-limit`) on `/v1`. Canvas interactions + 2-second execution polling will quickly hit `429 Too Many Requests`.
   - **Change:**
     - Install `cors` and enable it for `FRONTEND_URL` (default `http://localhost:5173`).
     - Increase or bypass the rate limiter when `NODE_ENV === "local"` (or configure Vite dev proxy `/v1 -> http://localhost:3000/v1`).

2. **Persist Canvas Node Coordinates (`models/WorkflowNode.model.js`)**
   - **Current state:** `WorkflowNode` has `workflowId`, `nodeId`, `overrideConfig`, `isStart`, `onErrorAction` — no `x`/`y` canvas coordinates.
   - **Change:**
     - Add `position: { type: DataTypes.JSON, defaultValue: { x: 0, y: 0 } }` to `WorkflowNode.model.js` and run `npm run sync:alter`.
     - Accept optional `position` in `createWorkflowNode` (`schemas/node.js` + `controllers/workflows.controller.js`) and add a lightweight `PATCH /v1/nodes/:workflowNodeId/position` endpoint so dragging nodes persists layout across reloads.
     - *Fallback:* Auto-layout new or `{ x: 0, y: 0 }` nodes on the frontend with `@dagrejs/dagre`.

3. **Include Rule Labels in Graph Response (`controllers/workflows.controller.js`)**
   - **Current state:** `getWorkflowGraph` (`GET /v1/workflows/:workflowId/graph`) returns `workflowNodes` (with `Node`) and `connections` (`WorkflowNodeConnection`), without `Rule` labels/expressions.
   - **Change:** Include `Rule` (`attributes: ["id", "label", "expression"]`) in the `WorkflowNodeConnection` query inside `getWorkflowGraph` so conditional edges immediately display their branch label (e.g., `"Status === 200"`) on the canvas.

4. **List Triggers for a User Workflow (`routes/userWorkflow.routes.js`)**
   - **Current state:** Triggers can be created (`POST /v1/user-workflows/:userWorkflowId/triggers`), toggled (`PATCH /v1/user-workflow-triggers/:id/toggle`), and deleted (`DELETE /v1/user-workflow-triggers/:id`), but there is no dedicated list endpoint if `getUserWorkflow` doesn't include them.
   - **Change:** Ensure `GET /v1/user-workflows/:userWorkflowId` (or a new `GET /v1/user-workflows/:userWorkflowId/triggers`) returns associated `UserWorkflowTrigger` records for the Triggers tab.

---

## 3. Recommended Frontend Tech Stack (`web/`)

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Framework** | React 19 + TypeScript + Vite | Fast HMR, strong typing for complex node/execution schemas |
| **Workflow Canvas** | `@xyflow/react` (React Flow v12) | Industry-standard node-based UI (used by n8n-like builders), built-in pan/zoom, minimap, custom nodes/edges, handle-to-handle drag connections |
| **Auto-Layout** | `@dagrejs/dagre` | Clean automatic DAG layout when opening workflows without saved positions |
| **Styling & UI** | Tailwind CSS v4 + `shadcn/ui` + `lucide-react` | Sleek dark/light studio aesthetic, accessible drawers, modals, badges, and forms |
| **Server State** | `@tanstack/react-query` | Caching, optimistic updates, and clean `refetchInterval` polling for live execution status |
| **Client/Canvas State** | `zustand` | Lightweight store for selected node/edge, active execution overlay, and auth session |
| **HTTP Client** | `axios` | Interceptors for JWT Bearer token injection and 401 redirect handling |
| **Code/JSON Viewer** | `@uiw/react-json-view` (or lightweight syntax-highlighted `<pre>`) | Clean inspection of `input`, `output`, `triggerPayload`, and `expression` JSON |

---

## 4. Proposed Folder Structure (`web/`)

```text
flow-wb/
├── app.js                          # Existing Express API
├── workers/                        # Existing BullMQ workers
├── ...
└── web/                            # New Frontend Application
    ├── index.html
    ├── package.json
    ├── vite.config.ts              # Proxy /v1 -> http://localhost:3000
    ├── tailwind.config.ts
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── api/                    # Typed API client & React Query hooks
        │   ├── client.ts           # Axios instance + JWT interceptor
        │   ├── auth.api.ts         # /v1/users/login, /register
        │   ├── workflows.api.ts    # /v1/workflows, /v1/user-workflows
        │   ├── nodes.api.ts        # /v1/workflows/:id/nodes, /v1/nodes/:id
        │   ├── connections.api.ts  # /v1/workflows/:id/connections
        │   ├── triggers.api.ts     # /v1/user-workflows/:id/triggers, /start
        │   └── executions.api.ts   # /v1/.../executions, /status, /stop
        ├── types/
        │   └── flow.types.ts       # Mirrors Sequelize models & Joi schemas
        ├── store/
        │   ├── authStore.ts        # JWT token & user state
        │   └── studioStore.ts      # Selected node/edge, active execution ID, mode
        ├── components/
        │   ├── layout/
        │   │   ├── AppShell.tsx    # Top bar + sidebar navigation
        │   │   └── ProtectedRoute.tsx
        │   ├── canvas/
        │   │   ├── WorkflowCanvas.tsx      # React Flow wrapper + drop handler
        │   │   ├── NodePalette.tsx         # Draggable Action / Condition / Delay cards
        │   │   ├── CustomNodes/
        │   │   │   ├── ActionNode.tsx      # HTTP method badge, URL preview, status ring
        │   │   │   ├── ConditionNode.tsx   # Rule/branch indicator, status ring
        │   │   │   └── DelayNode.tsx       # Duration + unit badge, status ring
        │   │   └── CustomEdges/
        │   │       └── FlowEdge.tsx        # Animated edge + rule label + delete button
        │   ├── inspector/
        │   │   ├── NodeInspector.tsx       # Right-side drawer for selected node
        │   │   ├── ActionConfigForm.tsx    # URL, method, headers, body, authConfig
        │   │   ├── ConditionConfigForm.tsx # JSON-Logic builder / JSON editor + label
        │   │   ├── DelayConfigForm.tsx     # Duration + unit selector
        │   │   ├── RetryOverrideForm.tsx   # maxAttempts, backoffStrategy, delays, jitter
        │   │   └── EdgeInspector.tsx       # Toggle isActive, assign ruleId, delete edge
        │   ├── execution/
        │   │   ├── RunTriggerModal.tsx     # Manual run with JSON triggerPayload
        │   │   ├── ExecutionBar.tsx        # Live status pill, elapsed time, Stop button
        │   │   └── ExecutionDrawer.tsx     # History list + node-by-node input/output logs
        │   └── triggers/
        │       └── TriggersModal.tsx       # Create/toggle/delete CRON & Schedule triggers
        └── pages/
            ├── LoginPage.tsx
            ├── RegisterPage.tsx
            ├── DashboardPage.tsx           # Workflow cards, status/visibility badges, quick-run
            └── WorkflowStudioPage.tsx      # Main n8n-style editor + execution visualizer
```

---

## 5. Key UI/UX Features & Backend Mapping

### 5.1 Authentication & Dashboard (`/login`, `/register`, `/`)
- **Auth:** Clean split-screen login/register calling `POST /v1/users/login` and `POST /v1/users/register`, storing the JWT in `localStorage` and attaching `Authorization: Bearer <token>`.
- **Dashboard (`GET /v1/user-workflows`):**
  - Grid/list of user workflows showing `name`, `description`, `role` (`owner`/`editor`/`viewer`), `status` (`draft`/`published`/`archived`), and `visibility` (`public`/`private`).
  - Quick actions: **Create Workflow** (`POST /v1/workflows`), **Open Studio**, **Status/Visibility toggle** (`PATCH /v1/workflows/:id/status`, `PATCH /v1/workflows/:id/visibility`), **Delete** (`DELETE /v1/workflows/:id`).

### 5.2 Interactive Visual Studio (`/workflows/:workflowId`)
- **Left Sidebar — Node Palette:**
  - Three draggable node templates matching `NODE_TYPE` (`action`, `condition`, `delay`).
  - Dragging a template onto the React Flow canvas opens a quick-create modal (or creates with sensible defaults and opens the Right Inspector) calling `POST /v1/workflows/:workflowId/nodes`.
- **Center — React Flow Canvas (`GET /v1/workflows/:workflowId/graph`):**
  - Custom node cards with distinct color accents (e.g., Indigo for **Action**, Amber for **Condition**, Emerald for **Delay**), a **"START"** badge when `isStart === true`, and `onErrorAction` indicator (`stop`/`continue`/`retry`).
  - **Start-node guard:** Since `WorkflowNode.beforeDestroy` forbids deleting the start node, disable/hide the delete button on the `isStart` node with a helpful tooltip.
  - **Drag-to-Connect:** Dragging from a source handle to a target handle calls `POST /v1/workflows/:workflowId/connections` (`{ sourceNodeId, destinationNodeId, ruleId? }`).
  - **Edge Controls:** Clicking an edge opens `EdgeInspector` to toggle `isActive` (`PATCH .../status`) or delete (`DELETE .../connections/:connectionId`).
  - **Auto-Layout Button:** Runs Dagre left-to-right (`LR`) layout and batch-updates positions.

### 5.3 Right Inspector Drawer
- Clicking a node fetches `GET /v1/nodes/:workflowNodeId` and displays:
  - **Config Summary & Details:** Action endpoint (`method`, `url`, `headers`, `body`), Condition (`label`, `expression`), or Delay (`duration`, `unit`).
  - **Retry Override Editor:** Directly edits `overrideConfig.retry` (`maxAttempts`, `backoffStrategy`: `exponential`/`linear`/`constant`, `baseDelayMs`, `maxDelayMs`, `jitter`) via `PUT /v1/nodes/:workflowNodeId`.

### 5.4 Live Execution Visualizer & Run History
- **Run Now:** Top-right **"Execute Workflow"** button opens `RunTriggerModal` (optional `triggerPayload` JSON) and calls `POST /v1/user-workflows/:userWorkflowId/start`.
- **Real-Time Canvas Overlay:**
  - Polls `GET /v1/user-workflows/:userWorkflowId/executions?limit=10` and `GET /v1/user-workflows/:userWorkflowId/executions/:workflowExecutionId?includeNodeLevelLogs=true` every 2s while status is `queued`, `running`, or `pending`.
  - Maps each `WorkflowNodeExecution.status` (`queued`, `running`, `pending`, `completed`, `paused`, `failed`, `cancelled`) to glowing node borders, animated pulse rings, and animated dashed edges along the active path.
  - Clicking a node during/after a run shows its exact **`input`**, **`output`**, **`attempts`**, **`startedAt` / `endedAt`**, and **`reason`** (error message) in the Execution Drawer.
  - **Stop Button:** Calls `POST /v1/user-workflows/:userWorkflowId/executions/:workflowExecutionId/stop` when running.

### 5.5 Triggers Manager
- Accessible from the Studio top bar:
  - Add **CRON** triggers (`daily`, `weekly`, `monthly`, `custom` expression) or **Schedule** triggers (`scheduleAt` datetime picker) via `POST /v1/user-workflows/:userWorkflowId/triggers`.
  - Toggle active/inactive (`PATCH /v1/user-workflow-triggers/:id/toggle`) or delete (`DELETE /v1/user-workflow-triggers/:id`).

---

## 6. Phased Implementation Roadmap

### Phase 1: Backend Prep & `web/` Scaffolding
- Add `cors` + local rate-limit bypass in `app.js`.
- Add `position` JSON column to `WorkflowNode.model.js` + `PATCH /v1/nodes/:workflowNodeId/position`; include `Rule` in `getWorkflowGraph`.
- Scaffold `web/` with Vite + React + TypeScript + Tailwind CSS + `shadcn/ui` + `@xyflow/react`.
- Configure `vite.config.ts` proxy for `/v1` and add root `npm run dev:all` script to run API, workers, and `web/` together.

### Phase 2: Auth & Workflow Dashboard
- Implement `authStore`, Axios JWT client, `LoginPage`, `RegisterPage`.
- Implement `DashboardPage` with workflow CRUD, status/visibility controls, and empty-state onboarding.

### Phase 3: Visual Workflow Builder (Canvas & Connections)
- Build `WorkflowCanvas`, `NodePalette`, `ActionNode`, `ConditionNode`, `DelayNode`, and `FlowEdge`.
- Wire drag-and-drop node creation, handle-to-handle connection creation, node position saving, Dagre auto-layout, and node/edge deletion.
- Build `NodeInspector` + `RetryOverrideForm` + `EdgeInspector`.

### Phase 4: Execution Visualizer, Logs & Triggers
- Build `RunTriggerModal`, `ExecutionBar`, and `ExecutionDrawer` with live 2s polling and canvas status highlighting.
- Build `TriggersModal` for CRON and Schedule triggers.

### Phase 5: Demo Polish & Verification
- Add a one-click **"Seed Demo Workflow"** (or pre-built template JSON) for presentations (e.g., *API Fetch → Condition Check → Delay → Webhook/Action*).
- Verify end-to-end flow: Register/Login → Create Workflow → Drag & Connect Nodes → Run Workflow → Watch Live Node Execution → Inspect Input/Output Logs.
