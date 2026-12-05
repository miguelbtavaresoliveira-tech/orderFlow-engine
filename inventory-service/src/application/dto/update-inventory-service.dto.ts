import { PartialType } from '@nestjs/mapped-types';
import { CreateInventoryServiceDto } from './create-inventory-service.dto.js';

export class UpdateInventoryServiceDto extends PartialType(CreateInventoryServiceDto) {
  id: number;
}
