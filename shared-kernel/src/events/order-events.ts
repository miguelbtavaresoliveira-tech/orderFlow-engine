export const OrderEventTypes = {
    ORDER_CREATED: "order.created",
    ORDER_CONFIRMED: "order.confirmed",
    ORDER_CANCELLED: "order.cancelled",
    ORDER_PAYMENT_FAILED: "order.payment_failed",
    OORDER_COMPLETED: "order.completed",
} as const;

export interface OrderCreatedPayload {
    orderId: string;
    customerId: string;
    items: Array<{
        productId: string;
        quantity: number;
        unitPrice: number;
    }>;
    totalAmount: number;
}

export interface OrderCancelledPayload {
    orderId: string;
    reason: string;
}