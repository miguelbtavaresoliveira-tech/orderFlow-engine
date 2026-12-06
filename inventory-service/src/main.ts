import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { InventoryModule } from "./inventory.module";

async function bootstrap() {
  const app = await NestFactory.create(InventoryModule);
  app.enableCors();
  const port = process.env.INVENTORY_SERVICE_PORT ?? 3003;
  await app.listen(port);
  console.log(`[InventoryService] Running on port ${port}`);
}

bootstrap();
