import { Controller, Post, Body, Get, Param, Inject } from "@nestjs/common";
import { CreateOrderUseCase } from "../../application/use-cases/create-order.use-case";
import { OrderRepository } from "../../domain/repositories/order-repository";

interface CreateOrderDto {
  customerId: string;
  items: Array<{
    productId: string;
    quantity: number;
    unitPrice: number;
  }>;
}

@Controller("orders")
export class OrderController {
  constructor(
    private readonly createOrder: CreateOrderUseCase,
    @Inject("OrderRepository") private readonly orderRepo: OrderRepository
  ) {}

  @Post()
  async create(@Body() dto: CreateOrderDto) {
    const result = await this.createOrder.execute(dto);
    if (!result.ok) {
      return { error: result.error.message };
    }
    return { orderId: result.value.id, status: result.value.status };
  }

  @Get(":id")
  async findById(@Param("id") id: string) {
    const order = await this.orderRepo.findById(id);
    if (!order) {
      return { error: "Order not found" };
    }
    return {
      id: order.id,
      customerId: order.customerId,
      status: order.status,
      items: order.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        unitPrice: i.unitPrice.amount,
      })),
      totalAmount: order.totalAmount.amount,
    };
  }
}
