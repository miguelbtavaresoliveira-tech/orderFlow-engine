import { Injectable, Inject } from "@nestjs/common";
import { Pool } from "pg";
import { Order, OrderStatus } from "../../../domain/entities/order";
import { OrderRepository } from "../../../domain/repositories/order-repository";
import { OrderItem } from "../../../domain/value-objects/order-item";
import { Money } from "../../../domain/value-objects/money";

@Injectable()
export class PostgresOrderRepository implements OrderRepository {
  constructor(@Inject("DATABASE_POOL") private readonly pool: Pool) {}

  async save(order: Order): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      await client.query(
        `INSERT INTO orders (id, customer_id, status, total_amount, created_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET status = $3`,
        [order.id, order.customerId, order.status, order.totalAmount.amount, order.createdAt]
      );

      for (const item of order.items) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, quantity, unit_price)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT DO NOTHING`,
          [order.id, item.productId, item.quantity, item.unitPrice.amount]
        );
      }

      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async findById(id: string): Promise<Order | null> {
    const orderResult = await this.pool.query(
      "SELECT * FROM orders WHERE id = $1",
      [id]
    );
    if (orderResult.rows.length === 0) return null;

    const row = orderResult.rows[0];
    const itemsResult = await this.pool.query(
      "SELECT * FROM order_items WHERE order_id = $1",
      [id]
    );

    const items = itemsResult.rows.map(
      (r) => new OrderItem(r.product_id, r.quantity, Money.create(parseFloat(r.unit_price)))
    );

    return Order.reconstitute(
      row.id,
      row.customer_id,
      items,
      row.status as OrderStatus,
      row.created_at
    );
  }

  async updateStatus(id: string, status: string): Promise<void> {
    await this.pool.query("UPDATE orders SET status = $1 WHERE id = $2", [
      status,
      id,
    ]);
  }
}
