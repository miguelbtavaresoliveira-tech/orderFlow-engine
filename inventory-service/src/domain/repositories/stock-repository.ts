import { ProductStock } from "../entities/product-stock";
import { StockReservation } from "../entities/stock-reservation";

export interface StockRepository {
  findProductStock(productId: string): Promise<ProductStock | null>;
  updateStock(stock: ProductStock): Promise<void>;
  saveReservation(reservation: StockReservation): Promise<void>;
  findReservationByOrderId(orderId: string): Promise<StockReservation | null>;
}
