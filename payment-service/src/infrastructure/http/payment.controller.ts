import { Controller, Get, Param, Inject } from "@nestjs/common";
import { Pool } from "pg";

@Controller()
export class PaymentController {
  constructor(@Inject("DATABASE_POOL") private readonly pool: Pool) {}

  @Get("payments")
  async getPayments() {
    const result = await this.pool.query(
      "SELECT id, order_id, customer_id, amount, status, transaction_id, created_at FROM payments ORDER BY created_at DESC LIMIT 50"
    );
    return result.rows.map((r) => ({
      id: r.id,
      orderId: r.order_id,
      customerId: r.customer_id,
      amount: parseFloat(r.amount),
      status: r.status,
      transactionId: r.transaction_id,
      createdAt: r.created_at,
    }));
  }

  @Get("payments/order/:orderId")
  async getByOrder(@Param("orderId") orderId: string) {
    const result = await this.pool.query(
      "SELECT * FROM payments WHERE order_id = $1",
      [orderId]
    );
    if (result.rows.length === 0) return { error: "Not found" };
    const r = result.rows[0];
    return {
      id: r.id,
      orderId: r.order_id,
      customerId: r.customer_id,
      amount: parseFloat(r.amount),
      status: r.status,
      transactionId: r.transaction_id,
      createdAt: r.created_at,
    };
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
    return { service: "payment-service", status: "up" };
  }
}
