export type { Result } from "./types/result";
export { ok, err } from "./types/result";
export type { DomainEvent } from "./types/domain-event";
export { createDomainEvent } from "./types/domain-event";
export { AggregateRoot } from "./types/aggregate-root";

export { OrderEventTypes } from "./events/order-events";
export type {
  OrderCreatedPayload,
  OrderCancelledPayload,
} from "./events/order-events";

export { PaymentEventTypes } from "./events/payment-events";
export type {
  PaymentRequestedPayload,
  PaymentApprovedPayload,
  PaymentRejectedPayload,
  PaymentRefundedPayload,
} from "./events/payment-events";

export { InventoryEventTypes } from "./events/inventory-events";
export type {
  StockReservedPayload,
  StockReservationFailedPayload,
  StockReleasedPayload,
} from "./events/inventory-events";

export { SagaEventTypes } from "./events/saga-events";
export type {
  SagaStatus,
  SagaState,
} from "./events/saga-events";

export type {
  OutboxMessage,
  OutboxRepository,
} from "./infrastructure/outbox";

export type {
  IdempotencyRecord,
  IdempotencyStore,
} from "./infrastructure/idempotency";
export { withIdempotency } from "./infrastructure/idempotency";

export type { MessageBroker } from "./infrastructure/message-broker";
