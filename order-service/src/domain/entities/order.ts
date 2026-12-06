import { v4 as uuidv4 } from "uuid";
import {
  AggregateRoot,
  createDomainEvent,
  OrderEventTypes,
} from "@saga-ecosystem/shared-kernel";
import { Money } from "../value-objects/money";
import { OrderItem } from "../value-objects/order-item";

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "COMPLETED"
  | "CANCELLED";

export class Order extends AggregateRoot {
  private constructor(
    public readonly id: string,
    public readonly customerId: string,
    public readonly items: OrderItem[],
    private _status: OrderStatus,
    public readonly createdAt: Date
  ) {
    super();
  }

  get status(): OrderStatus {
    return this._status;
  }

  get totalAmount(): Money {
    return this.items.reduce(
      (sum, item) => sum.add(item.total),
      Money.create(0)
    );
  }

  static create(
    customerId: string,
    items: Array<{ productId: string; quantity: number; unitPrice: number }>,
    correlationId?: string
  ): Order {
    const orderId = uuidv4();
    const orderItems = items.map(
      (i) => new OrderItem(i.productId, i.quantity, Money.create(i.unitPrice))
    );

    const order = new Order(orderId, customerId, orderItems, "PENDING", new Date());

    const totalAmount = orderItems.reduce(
      (sum, item) => sum + item.unitPrice.amount * item.quantity,
      0
    );

    order.addDomainEvent(
      createDomainEvent({
        eventType: OrderEventTypes.ORDER_CREATED,
        aggregateId: orderId,
        aggregateType: "Order",
        payload: {
          orderId,
          customerId,
          items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
          })),
          totalAmount,
        },
        metadata: { correlationId: correlationId ?? orderId },
      })
    );

    return order;
  }

  static reconstitute(
    id: string,
    customerId: string,
    items: OrderItem[],
    status: OrderStatus,
    createdAt: Date
  ): Order {
    return new Order(id, customerId, items, status, createdAt);
  }

  confirm(correlationId: string): void {
    if (this._status !== "PENDING") {
      throw new Error(`Cannot confirm order in status ${this._status}`);
    }
    this._status = "CONFIRMED";
    this.addDomainEvent(
      createDomainEvent({
        eventType: OrderEventTypes.ORDER_CONFIRMED,
        aggregateId: this.id,
        aggregateType: "Order",
        payload: { orderId: this.id },
        metadata: { correlationId },
      })
    );
  }

  markProcessing(): void {
    if (this._status !== "PENDING") {
      throw new Error(`Cannot mark processing order in status ${this._status}`);
    }
    this._status = "PROCESSING";
  }

  complete(correlationId: string): void {
    this._status = "COMPLETED";
    this.addDomainEvent(
      createDomainEvent({
        eventType: OrderEventTypes.ORDER_COMPLETED,
        aggregateId: this.id,
        aggregateType: "Order",
        payload: { orderId: this.id },
        metadata: { correlationId },
      })
    );
  }

  cancel(reason: string, correlationId: string): void {
    if (this._status === "COMPLETED") {
      throw new Error("Cannot cancel a completed order");
    }
    this._status = "CANCELLED";
    this.addDomainEvent(
      createDomainEvent({
        eventType: OrderEventTypes.ORDER_CANCELLED,
        aggregateId: this.id,
        aggregateType: "Order",
        payload: { orderId: this.id, reason },
        metadata: { correlationId },
      })
    );
  }
}
