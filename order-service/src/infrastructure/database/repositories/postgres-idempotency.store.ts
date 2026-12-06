import { Injectable, Inject } from "@nestjs/common";
import { Pool } from "pg";
import { IdempotencyStore } from "@saga-ecosystem/shared-kernel";

@Injectable()
export class PostgresIdempotencyStore implements IdempotencyStore {
  constructor(@Inject("DATABASE_POOL") private readonly pool: Pool) {}

  async hasBeenProcessed(eventId: string, consumerGroup: string): Promise<boolean> {
    const result = await this.pool.query(
      "SELECT 1 FROM processed_events WHERE event_id = $1 AND consumer_group = $2",
      [eventId, consumerGroup]
    );
    return result.rows.length > 0;
  }

  async markAsProcessed(
    eventId: string,
    consumerGroup: string,
    result: string
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO processed_events (event_id, consumer_group, processed_at, result)
       VALUES ($1, $2, NOW(), $3)
       ON CONFLICT (event_id, consumer_group) DO NOTHING`,
      [eventId, consumerGroup, result]
    );
  }
}
