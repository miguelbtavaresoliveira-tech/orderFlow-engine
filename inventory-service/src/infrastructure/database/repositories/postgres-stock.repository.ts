import { Injectable, Inject } from "@nestjs/common";
import { Pool } from "pg";
import { ProductStock } from "../../../domain/entities/product-stock";
import { StockReservation, ReservationStatus } from "../../../domain/entities/stock-reservation";
import { StockRepository } from "../../../domain/repositories/stock-repository";

@Injectable()
export class PostgresStockRepository implements StockRepository {
  constructor(@Inject("DATABASE_POOL") private readonly pool: Pool) {}

  async findProductStock(productId: string): Promise<ProductStock | null> {
    const result = await this.pool.query(
      "SELECT * FROM product_stocks WHERE product_id = $1",
      [productId]
    );
    if (result.rows.length === 0) return null;
    const r = result.rows[0];
    return new ProductStock(r.product_id, r.available_quantity, r.reserved_quantity);
  }

  async updateStock(stock: ProductStock): Promise<void> {
    await this.pool.query(
      `UPDATE product_stocks SET available_quantity = $1, reserved_quantity = $2
       WHERE product_id = $3`,
      [stock.availableQuantity, stock.reservedQuantity, stock.productId]
    );
  }

  async saveReservation(reservation: StockReservation): Promise<void> {
    await this.pool.query(
      `INSERT INTO stock_reservations (id, order_id, items, status, created_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE SET status = $4`,
      [reservation.id, reservation.orderId, JSON.stringify(reservation.items), reservation.status, reservation.createdAt]
    );
  }

  async findReservationByOrderId(orderId: string): Promise<StockReservation | null> {
    const result = await this.pool.query(
      "SELECT * FROM stock_reservations WHERE order_id = $1 AND status = 'ACTIVE'",
      [orderId]
    );
    if (result.rows.length === 0) return null;
    const r = result.rows[0];
    return StockReservation.reconstitute(
      r.id, r.order_id, r.items, r.status as ReservationStatus, r.created_at
    );
  }
}
