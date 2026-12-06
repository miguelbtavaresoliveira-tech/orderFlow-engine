import { Injectable, Inject } from "@nestjs/common";
import { Result, ok, err, OutboxRepository } from "@saga-ecosystem/shared-kernel";
import { Order } from "../../domain/entities/order";
import { OrderRepository } from "../../domain/repositories/order-repository";

interface CreateOrderInput {
  customerId: string;
  items: Array<{
    productId: string;
    quantity: number;
    unitPrice: number;
  }>;
}

@Injectable()
export class CreateOrderUseCase {
  constructor(
    @Inject("OrderRepository") private readonly orderRepo: OrderRepository,
    @Inject("OutboxRepository") private readonly outboxRepo: OutboxRepository
  ) {}

  async execute(input: CreateOrderInput): Promise<Result<Order>> {
    try {
      const order = Order.create(input.customerId, input.items);

      // Within a DB transaction: save order + write events to outbox
      await this.orderRepo.save(order);

      const events = order.clearDomainEvents();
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

      return ok(order);
    } catch (error) {
      return err(error instanceof Error ? error : new Error(String(error)));
    }
  }
}
