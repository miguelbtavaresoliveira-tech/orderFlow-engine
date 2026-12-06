import { Module, OnModuleInit } from "@nestjs/common";
import { Pool } from "pg";
import { SagaOrchestratorService } from "./application/saga-orchestrator.service";
import { SagaController } from "./infrastructure/http/saga.controller";

const databaseProvider = {
  provide: "DATABASE_POOL",
  useFactory: () =>
    new Pool({
      host: process.env.DB_HOST ?? "localhost",
      port: parseInt(process.env.DB_PORT ?? "5432"),
      database: process.env.DB_NAME ?? "saga_db",
      user: process.env.DB_USER ?? "postgres",
      password: process.env.DB_PASSWORD ?? "postgres",
    }),
};

@Module({
  controllers: [SagaController],
  providers: [databaseProvider, SagaOrchestratorService],
})
export class SagaModule implements OnModuleInit {
  constructor(private readonly orchestrator: SagaOrchestratorService) {}

  async onModuleInit() {
    await this.orchestrator.connect();
    await this.orchestrator.startListening();
  }
}
