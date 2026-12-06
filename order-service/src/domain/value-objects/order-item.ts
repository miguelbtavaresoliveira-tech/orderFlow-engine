import { Money } from "./money";

export class OrderItem {
  constructor(
    public readonly productId: string,
    public readonly quantity: number,
    public readonly unitPrice: Money
  ) {
    if (quantity <= 0) throw new Error("Quantity must be positive");
  }

  get total(): Money {
    return this.unitPrice.multiply(this.quantity);
  }
}
