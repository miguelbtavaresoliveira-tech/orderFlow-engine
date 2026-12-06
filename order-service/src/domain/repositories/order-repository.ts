import { Order } from "../entities/order";

export interface OrderRepository {
  save(order: Order): Promise<void>;
  findById(id: string): Promise<Order | null>;
  updateStatus(id: string, status: string): Promise<void>;
}
