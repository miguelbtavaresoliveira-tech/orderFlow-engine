# OrderFlow Engine

Distributed transaction engine built with NestJS microservices, implementing the **Saga Orchestrator** pattern with **Transactional Outbox**, **Eventual Consistency** and **RabbitMQ** messaging.

## Architecture

```
                         ┌──────────────┐
                         │   Dashboard   │ :3000
                         └──────┬───────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        │                       │                       │
  ┌─────▼─────┐          ┌─────▼─────┐          ┌──────▼──────┐
  │   Order    │          │  Payment  │          │  Inventory  │
  │  Service   │          │  Service  │          │   Service   │
  │   :3001    │          │   :3002   │          │    :3003    │
  └─────┬──────┘          └─────┬─────┘          └──────┬──────┘
        │                       │                       │
        │  ┌────────────────────┼───────────────────┐   │
        │  │         Saga Orchestrator :3004         │   │
        │  └────────────────────┼───────────────────┘   │
        │                       │                       │
        ▼                       ▼                       ▼
  ┌──────────┐           ┌──────────┐            ┌──────────┐
  │ order_db │           │ saga_db  │            │inventory_db│
  └──────────┘           └──────────┘            └──────────┘
        │               ┌──────────┐                    │
        │               │payment_db│                    │
        │               └──────────┘                    │
        │                     │                         │
        └─────────┬───────────┴─────────────────────────┘
                  │
           ┌──────▼──────┐        ┌────────────┐
           │ Outbox Relay │───────▶│  RabbitMQ  │
           └─────────────┘        └────────────┘
```

### Services

| Service | Port | Database | Description |
|---------|------|----------|-------------|
| **Order Service** | 3001 | order_db | Creates and manages orders, receives saga commands |
| **Payment Service** | 3002 | payment_db | Processes payments via simulated gateway (approves if amount < 10,000) |
| **Inventory Service** | 3003 | inventory_db | Manages stock with `SELECT FOR UPDATE` to prevent race conditions |
| **Saga Orchestrator** | 3004 | saga_db | Orchestrates the distributed transaction across services |
| **Outbox Relay** | - | polls all DBs | Publishes outbox messages to RabbitMQ |
| **Dashboard** | 3000 | - | Visual frontend for monitoring all services |

### Saga Flow

The orchestrator runs a 3-step saga for each order:

1. **RESERVE_STOCK** - Command sent to Inventory Service
2. **PROCESS_PAYMENT** - Command sent to Payment Service
3. **CONFIRM_ORDER** - Command sent to Order Service

On failure at any step, compensating commands run in reverse order (release stock, refund payment, reject order).

### Key Patterns

- **Saga Orchestrator**: Centralized coordinator manages the transaction lifecycle, sending commands and processing events step-by-step.
- **Transactional Outbox**: Domain changes and outbox messages are written in a single DB transaction. The Outbox Relay polls and publishes to RabbitMQ, guaranteeing no events are lost.
- **Eventual Consistency**: Each service owns its database exclusively. No distributed transactions (2PC). The system converges to a consistent state through events and compensation.
- **Idempotency**: Every consumer uses a `processed_events` table with `withIdempotency()` to ensure exactly-once processing with at-least-once delivery.
- **Domain-Driven Design**: Aggregate roots, domain events, value objects, and the Result pattern across all services.

### Messaging Topology (RabbitMQ)

- **saga.commands** (Topic Exchange) - Routes commands to service queues by routing key
  - `saga.command.reserve_stock`, `saga.command.process_payment`, `saga.command.confirm_order`
  - `saga.command.release_stock`, `saga.command.refund_payment`, `saga.command.reject_order`
- **saga.events** (Topic Exchange) - Domain events consumed by the Saga Orchestrator
  - `order.created`, `inventory.stock_reserved`, `payment.approved`, `order.completed`, etc.

## Tech Stack

- **Runtime**: Node.js + TypeScript
- **Framework**: NestJS
- **Database**: PostgreSQL (one per service)
- **Messaging**: RabbitMQ (AMQP)
- **Containerization**: Docker + Docker Compose
- **Monorepo**: npm workspaces
- **Testing**: Vitest
- **Linting**: oxlint + Prettier

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (includes Docker Compose)
- [Node.js](https://nodejs.org/) >= 18 (for local development only)

## Getting Started

### With Docker (recommended)

Start the entire ecosystem with a single command:

```bash
docker compose up --build
```

This will start:
- PostgreSQL (port 5432) with all 4 databases initialized
- RabbitMQ (port 5672, management UI at http://localhost:15672 - guest/guest)
- All 4 microservices (ports 3001-3004)
- Outbox Relay
- Dashboard (http://localhost:3000)

To stop everything:

```bash
docker compose down
```

To stop and remove all data (volumes):

```bash
docker compose down -v
```

### Local Development

1. **Install dependencies**:

```bash
npm install
```

2. **Start infrastructure** (PostgreSQL + RabbitMQ):

```bash
docker compose up postgres rabbitmq -d
```

3. **Build the shared kernel**:

```bash
npm run build --workspace=shared-kernel
```

4. **Build and run each service** (in separate terminals):

```bash
# Order Service
npx --workspace=order-service nest build && node order-service/dist/main.js

# Payment Service
npx --workspace=payment-service nest build && node payment-service/dist/main.js

# Inventory Service
npx --workspace=inventory-service nest build && node inventory-service/dist/main.js

# Saga Orchestrator
npx --workspace=saga-orchestrator nest build && node saga-orchestrator/dist/main.js
```

5. **Run the Outbox Relay**:

```bash
npm run build --workspace=outbox-relay && node outbox-relay/dist/index.js
```

6. **Serve the dashboard**:

```bash
cd dashboard && npx serve -s . -l 3000
```

## Usage

### Dashboard

Open http://localhost:3000 to access the visual dashboard with:

- **Orders** - Create orders and view order list
- **Payments** - View all payment transactions
- **Inventory** - View stock levels and reservations
- **Saga Monitor** - Track saga instances and their step progression
- **Outbox** - Inspect outbox messages per service (pending/published)
- **Architecture** - Visual documentation of all patterns and messaging topology

### API Endpoints

**Order Service** (http://localhost:3001):
```
POST /orders              - Create a new order
GET  /orders/all          - List recent orders
GET  /orders/outbox       - View outbox messages
GET  /orders/health       - Health check
```

**Payment Service** (http://localhost:3002):
```
GET  /payments            - List recent payments
GET  /payments/order/:id  - Payment by order ID
GET  /outbox              - View outbox messages
GET  /health              - Health check
```

**Inventory Service** (http://localhost:3003):
```
GET  /stock               - List all product stocks
GET  /reservations        - List recent reservations
GET  /outbox              - View outbox messages
GET  /health              - Health check
```

**Saga Orchestrator** (http://localhost:3004):
```
GET  /sagas               - List saga instances
GET  /sagas/:id           - Saga by ID
GET  /events              - List processed events
GET  /health              - Health check
```

### Creating an Order (example)

```bash
curl -X POST http://localhost:3001/orders \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "customer-001",
    "items": [
      {
        "productId": "product-001",
        "quantity": 2,
        "unitPrice": 49.99
      }
    ]
  }'
```

This triggers the full saga flow: reserve stock -> process payment -> confirm order.

## Project Structure

```
orderFlow-engine/
├── shared-kernel/          # Shared types, events, interfaces (DDD building blocks)
│   └── src/
│       ├── domain/         # AggregateRoot, DomainEvent, Result, ValueObject
│       ├── events/         # Order, Payment, Inventory, Saga event types
│       └── interfaces/     # Repository, MessageBroker, OutboxRepository contracts
├── order-service/          # Order management microservice
│   └── src/
│       ├── domain/         # Order aggregate, OrderItem entity
│       ├── application/    # CreateOrder use case
│       └── infrastructure/ # PostgreSQL repos, RabbitMQ consumer, HTTP controller
├── payment-service/        # Payment processing microservice
│   └── src/
│       ├── domain/         # Payment aggregate, PaymentGateway
│       ├── application/    # ProcessPayment, RefundPayment use cases
│       └── infrastructure/ # PostgreSQL repos, RabbitMQ consumer, HTTP controller
├── inventory-service/      # Stock management microservice
│   └── src/
│       ├── domain/         # StockReservation aggregate
│       ├── application/    # ReserveStock, ReleaseStock use cases
│       └── infrastructure/ # PostgreSQL repos, RabbitMQ consumer, HTTP controller
├── saga-orchestrator/      # Distributed transaction coordinator
│   └── src/
│       ├── application/    # SagaOrchestratorService (step definitions, compensation)
│       └── infrastructure/ # RabbitMQ consumer, HTTP controller
├── outbox-relay/           # Polls DBs and publishes to RabbitMQ
├── dashboard/              # Visual frontend (HTML/CSS/JS)
├── scripts/
│   └── init-databases.sql  # PostgreSQL schema for all 4 databases
├── docker-compose.yml      # Full ecosystem orchestration
├── Dockerfile              # Multi-stage build for NestJS services
└── Dockerfile.relay        # Build for outbox relay
```

## License

UNLICENSED
