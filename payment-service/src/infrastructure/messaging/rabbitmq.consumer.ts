import { Injectable } from "@nestjs/common";
import * as amqp from "amqplib";
import { withIdempotency } from "@saga-ecosystem/shared-kernel";
import { ProcessPaymentUseCase } from "../../application/use-cases/process-payment.use-case";
import { PostgresIdempotencyStore } from "../database/repositories/postgres-idempotency.store";

@Injectable()
export class RabbitMQConsumer {
  private connection: amqp.ChannelModel | null = null;
  private channel: amqp.Channel | null = null;

  constructor(
    private readonly processPayment: ProcessPaymentUseCase,
    private readonly idempotencyStore: PostgresIdempotencyStore
  ) {}

  async connect(): Promise<void> {
    const url = process.env.RABBITMQ_URL ?? "amqp://guest:guest@localhost:5672";
    this.connection = await amqp.connect(url);
    this.channel = await this.connection.createChannel();
    await this.channel.assertExchange("saga.commands", "topic", { durable: true });
    await this.channel.assertExchange("saga.events", "topic", { durable: true });
    console.log("[PaymentService] Connected to RabbitMQ");
  }

  async subscribeToSagaCommands(): Promise<void> {
    if (!this.channel) throw new Error("Channel not initialized");

    const queue = "payment-service.saga.commands";
    await this.channel.assertQueue(queue, { durable: true });
    await this.channel.bindQueue(queue, "saga.commands", "payment.*");

    this.channel.consume(queue, async (msg) => {
      if (!msg) return;
      try {
        const event = JSON.parse(msg.content.toString());
        await withIdempotency(
          this.idempotencyStore,
          event.eventId,
          "payment-service",
          async () => {
            await this.handleCommand(event);
            return { processed: true };
          }
        );
        this.channel!.ack(msg);
      } catch (error) {
        console.error("[PaymentService] Error:", error);
        this.channel!.nack(msg, false, true);
      }
    });

    console.log("[PaymentService] Subscribed to saga commands");
  }

  private async handleCommand(event: any): Promise<void> {
    switch (event.eventType) {
      case "payment.process":
        await this.processPayment.execute(
          event.payload.orderId,
          event.payload.customerId,
          event.payload.amount,
          event.metadata.correlationId
        );
        break;
      case "payment.refund":
        await this.processPayment.refund(
          event.payload.orderId,
          event.metadata.correlationId
        );
        break;
    }
  }
}
