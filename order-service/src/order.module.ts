import { Module, OnModuleInit } from "@nestjs/common";
import { OrderController } from "./infrastructure/http/order.controller";
import { CreateOrderUseCase } from "./application/use-cases/create-order.use-case";
import { PostgresOrderRepository } from "./infrastructure/database/repositories/postgres-order.repository";
import { PostgresOutboxRepository } from "./infrastructure/outbox/postgres-outbox.repository";
import { PostgresIdempotencyStore } from "./infrastructure/database/repositories/postgres-idempotency.store";
import { RabbitMQConsumer } from "./infrastructure/messaging/rabbitmq.consumer";
import { DatabaseModule } from "./infrastructure/database/database.module";

@Module({
  imports: [DatabaseModule],
  controllers: [OrderController],
  providers: [
    CreateOrderUseCase,
    PostgresIdempotencyStore,
    {
      provide: "OrderRepository",
      useClass: PostgresOrderRepository,
    },
    {
      provide: "OutboxRepository",
      useClass: PostgresOutboxRepository,
    },
    RabbitMQConsumer,
  ],
})
export class OrderModule implements OnModuleInit {
  constructor(private readonly rabbitConsumer: RabbitMQConsumer) {}

  async onModuleInit() {
    await this.rabbitConsumer.connect();
    await this.rabbitConsumer.subscribeToSagaCommands();
  }
}
