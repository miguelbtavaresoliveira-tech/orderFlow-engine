import { Injectable, Inject } from "@nestjs/common";
import * as amqp from "amqplib";
import { Pool } from "pg";
import { v4 as uuidv4 } from "uuid";
import { withIdempotency } from "@saga-ecosystem/shared-kernel";
import { OrderSaga } from "../domain/order-saga";

@Injectable()
export class SagaOrchestratorService {
  private connection: amqp.ChannelModel | null = null;
  private channel: amqp.Channel | null = null;

  constructor(@Inject("DATABASE_POOL") private readonly pool: Pool) {}

  async connect(): Promise<void> {
    const url = process.env.RABBITMQ_URL ?? "amqp://guest:guest@localhost:5672";
    this.connection = await amqp.connect(url);
    this.channel = await this.connection.createChannel();
    await this.channel.assertExchange("saga.commands", "topic", { durable: true });
    await this.channel.assertExchange("saga.events", "topic", { durable: true });
    console.log("[SagaOrchestrator] Connected to RabbitMQ");
  }

  async startListening(): Promise<void> {
    if (!this.channel) throw new Error("Channel not initialized");

    // Listen for order.created events (triggers new saga)
    const triggerQueue = "saga-orchestrator.triggers";
    await this.channel.assertQueue(triggerQueue, { durable: true });
    await this.channel.bindQueue(triggerQueue, "saga.events", "order.created");

    this.channel.consume(triggerQueue, async (msg) => {
      if (!msg) return;
      try {
        const event = JSON.parse(msg.content.toString());
        await this.startSaga(event);
        this.channel!.ack(msg);
      } catch (error) {
        console.error("[SagaOrchestrator] Error starting saga:", error);
        this.channel!.nack(msg, false, true);
      }
    });

    // Listen for saga step results
    const resultsQueue = "saga-orchestrator.results";
    await this.channel.assertQueue(resultsQueue, { durable: true });
    await this.channel.bindQueue(resultsQueue, "saga.events", "inventory.#");
    await this.channel.bindQueue(resultsQueue, "saga.events", "payment.#");

    this.channel.consume(resultsQueue, async (msg) => {
      if (!msg) return;
      try {
        const event = JSON.parse(msg.content.toString());
        const processed = await this.isProcessed(event.eventId);
        if (!processed) {
          await this.handleStepResult(event);
          await this.markProcessed(event.eventId);
        }
        this.channel!.ack(msg);
      } catch (error) {
        console.error("[SagaOrchestrator] Error handling result:", error);
        this.channel!.nack(msg, false, true);
      }
    });

    console.log("[SagaOrchestrator] Listening for events");
  }

  private async startSaga(event: any): Promise<void> {
    const orderData = event.payload;
    const saga = OrderSaga.create(orderData.orderId, orderData);

    await this.saveSaga(saga);
    console.log(`[SagaOrchestrator] Started saga ${saga.sagaId} for order ${saga.orderId}`);

    await this.executeNextStep(saga);
  }

  private async handleStepResult(event: any): Promise<void> {
    const orderId = event.payload?.orderId ?? event.aggregateId;
    const saga = await this.loadSagaByOrderId(orderId);
    if (!saga) {
      console.warn(`[SagaOrchestrator] No saga found for order ${orderId}`);
      return;
    }

    const failureEvents = [
      "inventory.stock_reservation_failed",
      "payment.rejected",
    ];
    const successEvents = [
      "inventory.stock_reserved",
      "payment.approved",
    ];

    const isFailure = failureEvents.includes(event.eventType);
    const isSuccess = successEvents.includes(event.eventType);

    if (!isFailure && !isSuccess) {
      return;
    }

    if (isFailure) {
      console.log(`[SagaOrchestrator] Step failed for saga ${saga.sagaId}: ${event.eventType}`);
      saga.startCompensation();
      await this.saveSaga(saga);
      await this.executeCompensation(saga, event.payload?.reason ?? "Step failed");
      return;
    }

    saga.handleStepSuccess(event.eventType);
    await this.saveSaga(saga);

    console.log(`[SagaOrchestrator] Step succeeded for saga ${saga.sagaId}: ${event.eventType}`);
    await this.executeNextStep(saga);
  }

  private async executeNextStep(saga: OrderSaga): Promise<void> {
    const step = saga.advanceStep();
    if (!step) {
      saga.complete();
      await this.saveSaga(saga);
      console.log(`[SagaOrchestrator] Saga ${saga.sagaId} completed successfully`);
      return;
    }

    await this.saveSaga(saga);
    console.log(`[SagaOrchestrator] Executing step: ${step.name}`);

    await this.channel!.publish(
      step.command.exchange,
      step.command.routingKey,
      Buffer.from(JSON.stringify(step.command.payload))
    );

    if (!step.compensation) {
      saga.complete();
      await this.saveSaga(saga);
      console.log(`[SagaOrchestrator] Saga ${saga.sagaId} completed (final step fire-and-forget)`);
    }
  }

  private async executeCompensation(saga: OrderSaga, reason: string): Promise<void> {
    const compensations = saga.getCompensationCommands();
    console.log(
      `[SagaOrchestrator] Running ${compensations.length} compensation(s) for saga ${saga.sagaId}`
    );

    for (const comp of compensations) {
      if (comp) {
        await this.channel!.publish(
          comp.exchange,
          comp.routingKey,
          Buffer.from(JSON.stringify(comp.payload))
        );
      }
    }

    // Send cancel order command
    await this.channel!.publish(
      "saga.commands",
      "order.cancel",
      Buffer.from(
        JSON.stringify({
          eventId: uuidv4(),
          eventType: "order.cancel",
          payload: { orderId: saga.orderId, reason },
          metadata: { correlationId: saga.sagaId },
        })
      )
    );

    saga.markFailed();
    await this.saveSaga(saga);
    console.log(`[SagaOrchestrator] Saga ${saga.sagaId} failed and compensated`);
  }

  private async saveSaga(saga: OrderSaga): Promise<void> {
    await this.pool.query(
      `INSERT INTO sagas (saga_id, order_id, status, current_step, data, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (saga_id) DO UPDATE SET
         status = $3, current_step = $4, data = $5, updated_at = NOW()`,
      [saga.sagaId, saga.orderId, saga.status, saga.currentStep, JSON.stringify(saga.data), saga.createdAt]
    );
  }

  private async loadSagaByOrderId(orderId: string): Promise<OrderSaga | null> {
    const result = await this.pool.query(
      "SELECT * FROM sagas WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1",
      [orderId]
    );
    if (result.rows.length === 0) return null;
    const r = result.rows[0];
    return OrderSaga.reconstitute(
      r.saga_id, r.order_id, r.status, r.current_step, r.data, r.created_at, r.updated_at
    );
  }

  private async isProcessed(eventId: string): Promise<boolean> {
    const result = await this.pool.query(
      "SELECT 1 FROM processed_events WHERE event_id = $1 AND consumer_group = 'saga-orchestrator'",
      [eventId]
    );
    return result.rows.length > 0;
  }

  private async markProcessed(eventId: string): Promise<void> {
    await this.pool.query(
      `INSERT INTO processed_events (event_id, consumer_group, processed_at)
       VALUES ($1, 'saga-orchestrator', NOW())
       ON CONFLICT DO NOTHING`,
      [eventId]
    );
  }
}
