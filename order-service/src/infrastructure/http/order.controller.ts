import { Controller, Post, Body, Get, Param, Inject } from "@nestjs/common";
import { Pool } from "pg";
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
    @Inject("OrderRepository") private readonly orderRepo: OrderRepository,
    @Inject("DATABASE_POOL") private readonly pool: Pool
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

  @Get("all")
  async listAll() {
    const result = await this.pool.query(
      "SELECT id, customer_id, status, total_amount, created_at FROM orders ORDER BY created_at DESC LIMIT 50"
    );
    return result.rows.map((r) => ({
      id: r.id,
      customerId: r.customer_id,
      status: r.status,
      totalAmount: parseFloat(r.total_amount),
      createdAt: r.created_at,
    }));
  }

  @Get("outbox")
  async getOutbox() {
    const result = await this.pool.query(
      "SELECT id, aggregate_type, aggregate_id, event_type, payload, created_at, published_at, retry_count FROM outbox_messages ORDER BY created_at DESC LIMIT 50"
    );
    return result.rows.map((r) => ({
      id: r.id,
      aggregateType: r.aggregate_type,
      aggregateId: r.aggregate_id,
      eventType: r.event_type,
      payload: r.payload,
      createdAt: r.created_at,
      publishedAt: r.published_at,
      retryCount: r.retry_count,
    }));
  }

  @Get("health")
  health() {
    return { service: "order-service", status: "up" };
  }
}
