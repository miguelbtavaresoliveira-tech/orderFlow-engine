import { Controller, Get, Param, Inject } from "@nestjs/common";
import { Pool } from "pg";

@Controller()
export class SagaController {
  constructor(@Inject("DATABASE_POOL") private readonly pool: Pool) {}

  @Get("sagas")
  async getSagas() {
    const result = await this.pool.query(
      "SELECT saga_id, order_id, status, current_step, data, created_at, updated_at FROM sagas ORDER BY created_at DESC LIMIT 50"
    );
    return result.rows.map((r) => ({
      sagaId: r.saga_id,
      orderId: r.order_id,
      status: r.status,
      currentStep: r.current_step,
      data: r.data,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  @Get("sagas/:id")
  async getSaga(@Param("id") id: string) {
    const result = await this.pool.query(
      "SELECT * FROM sagas WHERE saga_id = $1",
      [id]
    );
    if (result.rows.length === 0) return { error: "Saga not found" };
    const r = result.rows[0];
    return {
      sagaId: r.saga_id,
      orderId: r.order_id,
      status: r.status,
      currentStep: r.current_step,
      data: r.data,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  @Get("events")
  async getProcessedEvents() {
    const result = await this.pool.query(
      "SELECT event_id, consumer_group, processed_at FROM processed_events ORDER BY processed_at DESC LIMIT 50"
    );
    return result.rows.map((r) => ({
      eventId: r.event_id,
      consumerGroup: r.consumer_group,
      processedAt: r.processed_at,
    }));
  }

  @Get("health")
  health() {
    return { service: "saga-orchestrator", status: "up" };
  }
}
