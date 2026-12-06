import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { SagaModule } from "./saga.module";

async function bootstrap() {
  const app = await NestFactory.create(SagaModule);
  const port = process.env.SAGA_SERVICE_PORT ?? 3004;
  await app.listen(port);
  console.log(`[SagaOrchestrator] Running on port ${port}`);
}

bootstrap();
