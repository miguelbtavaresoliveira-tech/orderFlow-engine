import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { InventoryServiceModule } from './inventory-service/inventory-service.module.js';

@Module({
  imports: [InventoryServiceModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
