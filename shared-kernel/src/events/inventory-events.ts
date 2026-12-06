
export const InventoryEventTypes = {
    STOCK_RESERVED: "inventory.stock_reserved",
    STOCK_RESERVATION_FAILED: "inventory.stock_reservation_failed",
    STOCK_RELEASED: "inventory.stock_reeleased",
    STOCK_CONFIRMED:  "inventory.stock_confirmed",
} as const;

export interface StockReservedPayload {
    reservationId: string;
    orderId: string;
    items: Array<{
        productId: string,
        quantity: number,
    }>
}

export interface StockReservationFailedPayload {
    orderId: string,
    reason: string,
    failedItems: Array<{
        productId: string,
        requestedQuantity: number,
        availableQuantity: number,
    }>
}

export interface StockReleasedPayload {
    reservationId: string,
    orderId: string,
}