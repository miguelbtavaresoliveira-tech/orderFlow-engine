import { errorContext } from "rxjs/internal/util/errorContext";

export class ProductStock {
    constructor(
        public readonly productId: string,
        private _availableQuantity: number,
        private _reservedQuantity: number,
    ){}

    get availableQuantity(): number {
        return this._availableQuantity;
    }

    get reservedQuantity(): number {
        return this.reservedQuantity;
    }

    canReserve(quantity: number): boolean {
        return this._availableQuantity >= quantity
    }

    reserve(quantity: number): void {
        if (!this.canReserve(quantity)) {
            throw new Error(
                `Insufficient  stock> requested ${quantity}, avalable ${this._availableQuantity}`
            )
        }
        this._availableQuantity -= quantity
        this._reservedQuantity += quantity
    }

    release(quantity: number): void {
        this._availableQuantity += quantity;
        this._reservedQuantity -= quantity
    }

    confirmReservation(quantity: number): void {
        this._reservedQuantity -= quantity;
    }
}
