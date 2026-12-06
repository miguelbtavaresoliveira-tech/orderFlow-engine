import { Injectable } from "@nestjs/common";
import * as amqp from "amqplib";
import { withIdempotency } from "@saga-ecosystem/shared-kernel";
import { ReserveStockUseCase } from "../../application/use-cases/reserve-stock.use-case";
import { PostgresIdempotencyStore } from "../database/repositories/postgres-idempotency.store";

@Injectable()
export class RabbitMQConsumer {
  private connection: amqp.ChannelModel | null = null;
  private channel: amqp.Channel | null = null;

  constructor(
    private readonly reserveStock: ReserveStockUseCase,
    private readonly idempotencyStore: PostgresIdempotencyStore
  ) {}

  async connect(): Promise<void> {
    const url = process.env.RABBITMQ_URL ?? "amqp://guest:guest@localhost:5672";
    this.connection = await amqp.connect(url);
    this.channel = await this.connection.createChannel();
    await this.channel.assertExchange("saga.commands", "topic", { durable: true });
    await this.channel.assertExchange("saga.events", "topic", { durable: true });
    console.log("[InventoryService] Connected to RabbitMQ");
  }

  async subscribeToSagaCommands(): Promise<void> {
    if (!this.channel) throw new Error("Channel not initialized");

    const queue = "inventory-service.saga.commands";
    await this.channel.assertQueue(queue, { durable: true });
    await this.channel.bindQueue(queue, "saga.commands", "inventory.*");

    this.channel.consume(queue, async (msg) => {
      if (!msg) return;
      try {
        const event = JSON.parse(msg.content.toString());
        await withIdempotency(
          this.idempotencyStore,
          event.eventId,
          "inventory-service",
          async () => {
            await this.handleCommand(event);
            return { processed: true };
          }
        );
        this.channel!.ack(msg);
      } catch (error) {
        console.error("[InventoryService] Error:", error);
        this.channel!.nack(msg, false, true);
      }
    });

    console.log("[InventoryService] Subscribed to saga commands");
  }

  private async handleCommand(event: any): Promise<void> {
    switch (event.eventType) {
      case "inventory.reserve":
        await this.reserveStock.execute(
          event.payload.orderId,
          event.payload.items,
          event.metadata.correlationId
        );
        break;
      case "inventory.release":
        await this.reserveStock.release(
          event.payload.orderId,
          event.metadata.correlationId
        );
        break;
    }
  }
}
