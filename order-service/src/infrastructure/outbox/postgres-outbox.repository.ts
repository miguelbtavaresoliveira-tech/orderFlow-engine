import { Injectable, Inject } from "@nestjs/common";
import { Pool } from "pg";
import { OutboxMessage, OutboxRepository } from "@saga-ecosystem/shared-kernel";

@Injectable()
export class PostgresOutboxRepository implements OutboxRepository {
  constructor(@Inject("DATABASE_POOL") private readonly pool: Pool) {}

  async store(message: Omit<OutboxMessage, "publishedAt" | "retryCount">): Promise<void> {
    await this.pool.query(
      `INSERT INTO outbox_messages (id, aggregate_type, aggregate_id, event_type, payload, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [message.id, message.aggregateType, message.aggregateId, message.eventType, message.payload, message.createdAt]
    );
  }

  async fetchUnpublished(batchSize: number): Promise<OutboxMessage[]> {
    const result = await this.pool.query(
      `SELECT * FROM outbox_messages
       WHERE published_at IS NULL AND retry_count < 5
       ORDER BY created_at ASC
       LIMIT $1
       FOR UPDATE SKIP LOCKED`,
      [batchSize]
    );
    return result.rows.map(this.mapRow);
  }

  async markAsPublished(id: string): Promise<void> {
    await this.pool.query(
      "UPDATE outbox_messages SET published_at = NOW() WHERE id = $1",
      [id]
    );
  }

  async incrementRetry(id: string): Promise<void> {
    await this.pool.query(
      "UPDATE outbox_messages SET retry_count = retry_count + 1 WHERE id = $1",
      [id]
    );
  }

  private mapRow(row: any): OutboxMessage {
    return {
      id: row.id,
      aggregateType: row.aggregate_type,
      aggregateId: row.aggregate_id,
      eventType: row.event_type,
      payload: row.payload,
      createdAt: row.created_at,
      publishedAt: row.published_at,
      retryCount: row.retry_count,
    };
  }
}
