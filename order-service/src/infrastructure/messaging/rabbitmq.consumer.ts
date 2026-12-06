import { Injectable, Inject } from "@nestjs/common";
import * as amqp from "amqplib";
import { withIdempotency, IdempotencyStore } from "@saga-ecosystem/shared-kernel";
import { OrderRepository } from "../../domain/repositories/order-repository";
import { PostgresIdempotencyStore } from "../database/repositories/postgres-idempotency.store";

@Injectable()
export class RabbitMQConsumer {
  private connection: amqp.ChannelModel | null = null;
  private channel: amqp.Channel | null = null;

  constructor(
    @Inject("OrderRepository") private readonly orderRepo: OrderRepository,
    private readonly idempotencyStore: PostgresIdempotencyStore
  ) {}

  async connect(): Promise<void> {
    const url = process.env.RABBITMQ_URL ?? "amqp://guest:guest@localhost:5672";
    this.connection = await amqp.connect(url);
    this.channel = await this.connection.createChannel();
    await this.channel.assertExchange("saga.commands", "topic", { durable: true });
    await this.channel.assertExchange("saga.events", "topic", { durable: true });
    console.log("[OrderService] Connected to RabbitMQ");
  }

  async subscribeToSagaCommands(): Promise<void> {
    if (!this.channel) throw new Error("Channel not initialized");

    const queue = "order-service.saga.commands";
    await this.channel.assertQueue(queue, { durable: true });
    await this.channel.bindQueue(queue, "saga.commands", "order.*");

    this.channel.consume(queue, async (msg) => {
      if (!msg) return;
      try {
        const event = JSON.parse(msg.content.toString());
        await withIdempotency(
          this.idempotencyStore,
          event.eventId,
          "order-service",
          async () => {
            await this.handleSagaCommand(event);
            return { processed: true };
          }
        );
        this.channel!.ack(msg);
      } catch (error) {
        console.error("[OrderService] Error processing message:", error);
        this.channel!.nack(msg, false, true);
      }
    });

    console.log("[OrderService] Subscribed to saga commands");
  }

  private async handleSagaCommand(event: any): Promise<void> {
    switch (event.eventType) {
      case "order.confirm":
        await this.orderRepo.updateStatus(event.payload.orderId, "CONFIRMED");
        console.log(`[OrderService] Order ${event.payload.orderId} confirmed`);
        break;
      case "order.cancel":
        await this.orderRepo.updateStatus(event.payload.orderId, "CANCELLED");
        console.log(`[OrderService] Order ${event.payload.orderId} cancelled`);
        break;
      case "order.complete":
        await this.orderRepo.updateStatus(event.payload.orderId, "COMPLETED");
        console.log(`[OrderService] Order ${event.payload.orderId} completed`);
        break;
    }
  }
}
