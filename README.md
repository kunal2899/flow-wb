# Flow: Workflow Builder 🧩

**Build, automate, and orchestrate workflows effortlessly**

## Live Deployment

- **Web App:** https://flow.kunaljain.me
- **API:** https://flow-api.kunaljain.me
- **API Docs (Swagger):** https://flow-api.kunaljain.me/api-docs
- **Status Page:** https://flow-api.kunaljain.me/status

## Project Overview

Flow is a backend-first, modular workflow automation platform designed to orchestrate and automate tasks across services and APIs. Inspired by tools like n8n and Zapier, it focuses on a resilient, scalable backend architecture—separating API handling from distributed background job processing—paired with a lightweight companion web UI.

### Core Purpose

In today's interconnected digital landscape, businesses and developers need flexible tools to automate repetitive tasks, integrate services, and create intelligent workflow pipelines. Flow solves this by providing a robust, extensible backend engine for building, scheduling, and executing custom workflow automations.

## Key Features

### MVP Capabilities
- **Flexible Workflow Creation**
  - Supports multiple node types: Action, Condition, Delay
  - Supports multiple trigger types: CRON, Schedule, Manual
  - Workflow design through REST APIs
  - Per-node configuration and overrides

- **Robust Authentication**
  - JWT-based secure user management
  - Role-based access control

- **Logging**
  - Workflow level execution logs
  - Node level execution logs

- **Advanced Workflow Mechanics**
  - Rule-based conditional branching
  - Delay scheduling
  - Real-time workflow updates (via polling)
  - Fault-tolerant runtime state recovery

- **Infrastructure**
  - Dockerized deployment
  - Scalable architecture
  - Worker and API service separation
  - Rate limitation of 100 reqs/15 mins per IP applied at API level

### Future Roadmap
- Support different types of node and triggers
- Dedicated queue for nodes execution
- Workflow Pause/Resume capability
- Enhanced third-party integrations (Slack, Gmail, Notion)
- Custom node development SDK
- Comprehensive audit logging
- Advanced analytics dashboard
- OAuth2 credential management

## Architecture Overview

### System Design
```mermaid
  graph
  A[Client / Web UI] --> B[API Service]
  B --> E[PostgreSQL Database]
  B --> C[Redis, Queue]
  C --> D[Worker Service]
  D --> E  
```

### Key Components
- **API Service**: RESTful endpoint management
- **Worker Service**: Background job processing
- **Redis, Queue**: Distributed queue and state management
- **PostgreSQL**: Persistent data storage
- **BullMQ**: Job queue and scheduling

### Workflow Execution Flow
1. Workflow is triggered
2. Jobs are queued in Redis
3. Worker processes nodes sequentially
4. Runtime state is continuously managed
5. Fault recovery mechanisms ensure reliability

## Tech Stack

- **Backend**: Node.js, Express
- **ORM**: Sequelize
- **Databases**: PostgreSQL, Redis
- **Queue Management**: BullMQ
- **Containerization**: Docker
- **Authentication**: JSON Web Tokens
- **Frontend**: React, TypeScript, Vite, React Flow, Tailwind CSS

## Project Structure

```plaintext
flow-wb/
├── app.js
├── configs/
├── constants/
├── controllers/
├── docker-compose.yml
├── Dockerfile
├── entities/
├── helpers/
├── middlewares/
│   └── validators/
├── migrations/
├── models/
├── routes/
├── schemas/
├── services/
│   └── coreServices/
│   └── queueServices/
├── utils/
├── web/
└── workers/
    └── mainWorker/
        ├── helpers/
        ├── processors/
        │   ├── main/
        │   │   ├── coreProcessors/
        │   │   └── nodeProcessors/
        │   └── scheduled/
        ├── states/
        └── validators/
```

## API Endpoints

Comprehensive Swagger documentation available at `/api-docs`

### Key Endpoint Groups
- **User Management**: `/v1/users`
- **Workflow Management**: `/v1/workflows`
- **Node Configuration**: `/v1/nodes`
- **User Workflow Actions**: `/v1/user-workflows`
- **Workflow Triggers Configuration**: `/v1/user-workflow-triggers`

**Authentication**: Bearer Token (JWT)

## Database Schema

### Primary Tables
- `workflows`: Workflow definitions
- `workflow_nodes`: Individual node configurations
- `user_workflows`: User-workflow relationships
- `workflow_executions`: Execution tracking
- `nodes`: Reusable node templates
- `connections`: Node interconnections
- `rules`: Conditional logic definitions

## Getting Started

### Prerequisites
- Docker [v27.3.1]
- Node.js [v22]
- npm [v10.8.2]
- PostgreSQL [v17.4]
- Redis [v7.2.6]

### Environment Configuration
```env
PORT=3000
NODE_ENV=local
JWT_SECRET=your_secret

DB_HOST=postgres
DB_PORT=5432
DB_USER=flow_user
DB_PASSWORD=password
DB_NAME=flow_db

REDIS_HOST=redis
REDIS_PORT=6379
```

### Installation

#### Docker Deployment
Starts PostgreSQL, Redis, the API service, and the worker service:
```bash
docker-compose up --build
```

#### Local Development
Backend (API + Workers):
```bash
npm install
npm run sync
npm run local-all
```

With Companion Frontend:
```bash
npm --prefix web install
npm run dev:all
```
(Or run the frontend standalone against a running backend with `npm run web:dev`.)

#### If everything goes right then server will be up at port mentioned in env (default 3000)
After that you can access API routes at `localhost:3000`
and API documentation at `localhost:3000/api-docs`

![API doc](assets/api-doc-ss.png)


## Credits

Created by Kunal J. 

**Technologies**: Node.js, Sequelize, PostgreSQL, Redis, Docker, BullMQ
