import { Injectable, Inject } from "@nestjs/common";
import { Pool } from "pg";
import { Payment, PaymentStatus } from "../../../domain/entities/payment";
import { PaymentRepository } from "../../../domain/repositories/payment-repository";

@Injectable()
export class PostgresPaymentRepository implements PaymentRepository {
  constructor(@Inject("DATABASE_POOL") private readonly pool: Pool) {}

  async save(payment: Payment): Promise<void> {
    await this.pool.query(
      `INSERT INTO payments (id, order_id, customer_id, amount, status, transaction_id, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET status = $5, transaction_id = $6`,
      [payment.id, payment.orderId, payment.customerId, payment.amount, payment.status, payment.transactionId, payment.createdAt]
    );
  }

  async findById(id: string): Promise<Payment | null> {
    const result = await this.pool.query("SELECT * FROM payments WHERE id = $1", [id]);
    if (result.rows.length === 0) return null;
    return this.mapRow(result.rows[0]);
  }

  async findByOrderId(orderId: string): Promise<Payment | null> {
    const result = await this.pool.query("SELECT * FROM payments WHERE order_id = $1", [orderId]);
    if (result.rows.length === 0) return null;
    return this.mapRow(result.rows[0]);
  }

  private mapRow(row: any): Payment {
    return Payment.reconstitute(
      row.id, row.order_id, row.customer_id, parseFloat(row.amount),
      row.status as PaymentStatus, row.transaction_id, row.created_at
    );
  }
}
