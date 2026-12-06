import { v4 as uuidv4 } from "uuid";
import {
  AggregateRoot,
  createDomainEvent,
  PaymentEventTypes,
} from "@saga-ecosystem/shared-kernel";

export type PaymentStatus = "PENDING" | "APPROVED" | "REJECTED" | "REFUNDED";

export class Payment extends AggregateRoot {
  private constructor(
    public readonly id: string,
    public readonly orderId: string,
    public readonly customerId: string,
    public readonly amount: number,
    private _status: PaymentStatus,
    private _transactionId: string | null,
    public readonly createdAt: Date
  ) {
    super();
  }

  get status(): PaymentStatus {
    return this._status;
  }

  get transactionId(): string | null {
    return this._transactionId;
  }

  static create(orderId: string, customerId: string, amount: number, correlationId: string): Payment {
    const id = uuidv4();
    const payment = new Payment(id, orderId, customerId, amount, "PENDING", null, new Date());

    payment.addDomainEvent(
      createDomainEvent({
        eventType: PaymentEventTypes.PAYMENT_REQUESTED,
        aggregateId: id,
        aggregateType: "Payment",
        payload: { paymentId: id, orderId, amount, customerId },
        metadata: { correlationId },
      })
    );

    return payment;
  }

  static reconstitute(
    id: string, orderId: string, customerId: string, amount: number,
    status: PaymentStatus, transactionId: string | null, createdAt: Date
  ): Payment {
    return new Payment(id, orderId, customerId, amount, status, transactionId, createdAt);
  }

  approve(transactionId: string, correlationId: string): void {
    if (this._status !== "PENDING") throw new Error(`Cannot approve payment in status ${this._status}`);
    this._status = "APPROVED";
    this._transactionId = transactionId;

    this.addDomainEvent(
      createDomainEvent({
        eventType: PaymentEventTypes.PAYMENT_APPROVED,
        aggregateId: this.id,
        aggregateType: "Payment",
        payload: { paymentId: this.id, orderId: this.orderId, transactionId },
        metadata: { correlationId },
      })
    );
  }

  reject(reason: string, correlationId: string): void {
    if (this._status !== "PENDING") throw new Error(`Cannot reject payment in status ${this._status}`);
    this._status = "REJECTED";

    this.addDomainEvent(
      createDomainEvent({
        eventType: PaymentEventTypes.PAYMENT_REJECTED,
        aggregateId: this.id,
        aggregateType: "Payment",
        payload: { paymentId: this.id, orderId: this.orderId, reason },
        metadata: { correlationId },
      })
    );
  }

  refund(correlationId: string): void {
    if (this._status !== "APPROVED") throw new Error(`Cannot refund payment in status ${this._status}`);
    this._status = "REFUNDED";
    const refundTxId = `refund-${uuidv4()}`;

    this.addDomainEvent(
      createDomainEvent({
        eventType: PaymentEventTypes.PAYMENT_REFUNDED,
        aggregateId: this.id,
        aggregateType: "Payment",
        payload: { paymentId: this.id, orderId: this.orderId, refundTransactionId: refundTxId },
        metadata: { correlationId },
      })
    );
  }
}
