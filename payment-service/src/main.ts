import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { PaymentModule } from "./payment.module";

async function bootstrap() {
  const app = await NestFactory.create(PaymentModule);
  app.enableCors();
  const port = process.env.PAYMENT_SERVICE_PORT ?? 3002;
  await app.listen(port);
  console.log(`[PaymentService] Running on port ${port}`);
}

bootstrap();
