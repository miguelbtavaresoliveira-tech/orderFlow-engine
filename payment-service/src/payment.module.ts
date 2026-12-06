import { Module, OnModuleInit } from "@nestjs/common";
import { Pool } from "pg";
import { ProcessPaymentUseCase } from "./application/use-cases/process-payment.use-case";
import { PostgresPaymentRepository } from "./infrastructure/database/repositories/postgres-payment.repository";
import { PostgresOutboxRepository } from "./infrastructure/outbox/postgres-outbox.repository";
import { PostgresIdempotencyStore } from "./infrastructure/database/repositories/postgres-idempotency.store";
import { RabbitMQConsumer } from "./infrastructure/messaging/rabbitmq.consumer";
import { PaymentController } from "./infrastructure/http/payment.controller";

const databaseProvider = {
  provide: "DATABASE_POOL",
  useFactory: () =>
    new Pool({
      host: process.env.DB_HOST ?? "localhost",
      port: parseInt(process.env.DB_PORT ?? "5432"),
      database: process.env.DB_NAME ?? "payment_db",
      user: process.env.DB_USER ?? "postgres",
      password: process.env.DB_PASSWORD ?? "postgres",
    }),
};

@Module({
  controllers: [PaymentController],
  providers: [
    databaseProvider,
    ProcessPaymentUseCase,
    PostgresIdempotencyStore,
    { provide: "PaymentRepository", useClass: PostgresPaymentRepository },
    { provide: "OutboxRepository", useClass: PostgresOutboxRepository },
    RabbitMQConsumer,
  ],
})
export class PaymentModule implements OnModuleInit {
  constructor(private readonly rabbitConsumer: RabbitMQConsumer) {}

  async onModuleInit() {
    await this.rabbitConsumer.connect();
    await this.rabbitConsumer.subscribeToSagaCommands();
  }
}
