export interface OutboxMessage {
  id: string;
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: string;
  createdAt: Date;
  publishedAt: Date | null;
  retryCount: number;
}

export interface OutboxRepository {
  store(message: Omit<OutboxMessage, "publishedAt" | "retryCount">): Promise<void>;
  fetchUnpublished(batchSize: number): Promise<OutboxMessage[]>;
  markAsPublished(id: string): Promise<void>;
  incrementRetry(id: string): Promise<void>;
}
