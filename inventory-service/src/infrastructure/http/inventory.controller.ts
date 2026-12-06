import { Controller, Get, Inject } from "@nestjs/common";
import { Pool } from "pg";

@Controller()
export class InventoryController {
  constructor(@Inject("DATABASE_POOL") private readonly pool: Pool) {}

  @Get("stock")
  async getStock() {
    const result = await this.pool.query(
      "SELECT product_id, available_quantity, reserved_quantity FROM product_stocks ORDER BY product_id"
    );
    return result.rows.map((r) => ({
      productId: r.product_id,
      availableQuantity: r.available_quantity,
      reservedQuantity: r.reserved_quantity,
    }));
  }

  @Get("reservations")
  async getReservations() {
    const result = await this.pool.query(
      "SELECT id, order_id, items, status, created_at FROM stock_reservations ORDER BY created_at DESC LIMIT 50"
    );
    return result.rows.map((r) => ({
      id: r.id,
      orderId: r.order_id,
      items: r.items,
      status: r.status,
      createdAt: r.created_at,
    }));
  }

  @Get("outbox")
  async getOutbox() {
    const result = await this.pool.query(
      "SELECT id, aggregate_type, aggregate_id, event_type, payload, created_at, published_at, retry_count FROM outbox_messages ORDER BY created_at DESC LIMIT 50"
    );
    return result.rows.map((r) => ({
      id: r.id,
      aggregateType: r.aggregate_type,
      aggregateId: r.aggregate_id,
      eventType: r.event_type,
      payload: r.payload,
      createdAt: r.created_at,
      publishedAt: r.published_at,
      retryCount: r.retry_count,
    }));
  }

  @Get("health")
  health() {
    return { service: "inventory-service", status: "up" };
  }
}
