import { v4 as uuidv4 } from "uuid";

export interface DomainEvent {
  eventId: string;
  eventType: string;
  aggregateId: string;
  aggregateType: string;
  payload: Record<string, unknown>;
  occurredAt: Date;
  metadata: {
    correlationId: string;
    causationId?: string;
  };
}

export function createDomainEvent(
  params: Omit<DomainEvent, "eventId" | "occurredAt"> & {
    eventId?: string;
    occurredAt?: Date;
  }
): DomainEvent {
  return {
    eventId: params.eventId ?? uuidv4(),
    occurredAt: params.occurredAt ?? new Date(),
    ...params,
  };
}
