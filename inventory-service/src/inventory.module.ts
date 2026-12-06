import { Module, OnModuleInit } from "@nestjs/common";
import { Pool } from "pg";
import { ReserveStockUseCase } from "./application/use-cases/reserve-stock.use-case";
import { PostgresStockRepository } from "./infrastructure/database/repositories/postgres-stock.repository";
import { PostgresOutboxRepository } from "./infrastructure/outbox/postgres-outbox.repository";
import { PostgresIdempotencyStore } from "./infrastructure/database/repositories/postgres-idempotency.store";
import { RabbitMQConsumer } from "./infrastructure/messaging/rabbitmq.consumer";
import { InventoryController } from "./infrastructure/http/inventory.controller";

const databaseProvider = {
  provide: "DATABASE_POOL",
  useFactory: () =>
    new Pool({
      host: process.env.DB_HOST ?? "localhost",
      port: parseInt(process.env.DB_PORT ?? "5432"),
      database: process.env.DB_NAME ?? "inventory_db",
      user: process.env.DB_USER ?? "postgres",
      password: process.env.DB_PASSWORD ?? "postgres",
    }),
};

@Module({
  controllers: [InventoryController],
  providers: [
    databaseProvider,
    ReserveStockUseCase,
    PostgresIdempotencyStore,
    { provide: "StockRepository", useClass: PostgresStockRepository },
    { provide: "OutboxRepository", useClass: PostgresOutboxRepository },
    RabbitMQConsumer,
  ],
})
export class InventoryModule implements OnModuleInit {
  constructor(private readonly rabbitConsumer: RabbitMQConsumer) {}

  async onModuleInit() {
    await this.rabbitConsumer.connect();
    await this.rabbitConsumer.subscribeToSagaCommands();
  }
}
