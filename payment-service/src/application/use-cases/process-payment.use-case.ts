import { Injectable, Inject } from "@nestjs/common";
import { v4 as uuidv4 } from "uuid";
import { OutboxRepository } from "@saga-ecosystem/shared-kernel";
import { Payment } from "../../domain/entities/payment";
import { PaymentRepository } from "../../domain/repositories/payment-repository";

@Injectable()
export class ProcessPaymentUseCase {
  constructor(
    @Inject("PaymentRepository") private readonly paymentRepo: PaymentRepository,
    @Inject("OutboxRepository") private readonly outboxRepo: OutboxRepository
  ) {}

  async execute(orderId: string, customerId: string, amount: number, correlationId: string): Promise<void> {
    const payment = Payment.create(orderId, customerId, amount, correlationId);

    // Simulate payment gateway (approve if amount < 10000, else reject)
    const transactionId = uuidv4();
    if (amount < 10000) {
      payment.approve(transactionId, correlationId);
    } else {
      payment.reject("Amount exceeds limit", correlationId);
    }

    await this.paymentRepo.save(payment);

    const events = payment.clearDomainEvents();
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

  async refund(orderId: string, correlationId: string): Promise<void> {
    const payment = await this.paymentRepo.findByOrderId(orderId);
    if (!payment) throw new Error(`No payment found for order ${orderId}`);

    payment.refund(correlationId);
    await this.paymentRepo.save(payment);

    const events = payment.clearDomainEvents();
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
