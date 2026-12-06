import { Injectable, Inject } from "@nestjs/common";
import { Pool } from "pg";
import { v4 as uuidv4 } from "uuid";
import {
  OutboxRepository,
  createDomainEvent,
  InventoryEventTypes,
} from "@saga-ecosystem/shared-kernel";
import { StockRepository } from "../../domain/repositories/stock-repository";
import { StockReservation } from "../../domain/entities/stock-reservation";

@Injectable()
export class ReserveStockUseCase {
  constructor(
    @Inject("StockRepository") private readonly stockRepo: StockRepository,
    @Inject("OutboxRepository") private readonly outboxRepo: OutboxRepository,
    @Inject("DATABASE_POOL") private readonly pool: Pool
  ) {}

  async execute(
    orderId: string,
    items: Array<{ productId: string; quantity: number }>,
    correlationId: string
  ): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const failedItems: Array<{ productId: string; requestedQuantity: number; availableQuantity: number }> = [];

      for (const item of items) {
        const result = await client.query(
          "SELECT * FROM product_stocks WHERE product_id = $1 FOR UPDATE",
          [item.productId]
        );
        const row = result.rows[0];
        const available = row?.available_quantity ?? 0;
        if (!row || available < item.quantity) {
          failedItems.push({
            productId: item.productId,
            requestedQuantity: item.quantity,
            availableQuantity: available,
          });
        }
      }

      if (failedItems.length > 0) {
        const failEvent = createDomainEvent({
          eventType: InventoryEventTypes.STOCK_RESERVATION_FAILED,
          aggregateId: orderId,
          aggregateType: "StockReservation",
          payload: { orderId, reason: "Insufficient stock", failedItems },
          metadata: { correlationId },
        });
        await client.query(
          `INSERT INTO outbox_messages (id, aggregate_type, aggregate_id, event_type, payload, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [failEvent.eventId, failEvent.aggregateType, failEvent.aggregateId, failEvent.eventType, JSON.stringify(failEvent), failEvent.occurredAt]
        );
        await client.query("COMMIT");
        return;
      }

      for (const item of items) {
        await client.query(
          `UPDATE product_stocks SET available_quantity = available_quantity - $1, reserved_quantity = reserved_quantity + $1
           WHERE product_id = $2`,
          [item.quantity, item.productId]
        );
      }

      const reservation = StockReservation.create(orderId, items, correlationId);
      await client.query(
        `INSERT INTO stock_reservations (id, order_id, items, status, created_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [reservation.id, reservation.orderId, JSON.stringify(reservation.items), reservation.status, reservation.createdAt]
      );

      const events = reservation.clearDomainEvents();
      for (const event of events) {
        await client.query(
          `INSERT INTO outbox_messages (id, aggregate_type, aggregate_id, event_type, payload, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [event.eventId, event.aggregateType, event.aggregateId, event.eventType, JSON.stringify(event), event.occurredAt]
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

  async release(orderId: string, correlationId: string): Promise<void> {
    const reservation = await this.stockRepo.findReservationByOrderId(orderId);
    if (!reservation) return;

    for (const item of reservation.items) {
      const stock = await this.stockRepo.findProductStock(item.productId);
      if (stock) {
        stock.release(item.quantity);
        await this.stockRepo.updateStock(stock);
      }
    }

    reservation.release(correlationId);
    await this.stockRepo.saveReservation(reservation);

    const events = reservation.clearDomainEvents();
    for (const event of events) {
      await this.outboxRepo.store({
        id: event.eventId,
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
        eventType: event.eventType,
        payload: JSON.stringify(event),
        createdAt: event.occurredAt,
      });
    }
  }
}
