
export const PaymentEventTypes = {
    PAYMENT_REQUESTED: "payment.requested",
    PAYMENT_APPROVED: "payment.approved",
    PAYMENT_REJECTED: "payment.rejected",
    PAYMENT_REFUNDED: "payment.refunded",
} as const;

export interface PaymentRequestedPayload {
    paymentId: string;
    orderId: string;
    amount: number;
    customerId: string;
}

export interface PaymentApprovedPayload {
    paymentId: string;
    orderId: string;
    transactionId: string;
}

export interface PaymentRejectedPayload {
    paymentId: string;
    orderId: string;
    reason: string;
}

export interface PaymentRefundedPayload {
    paymentId: string;
    orderId: string;
    refundTransactionId: string;
}