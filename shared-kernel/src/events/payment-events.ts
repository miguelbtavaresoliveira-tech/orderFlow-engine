
export const PaymentEventTypes = {
    PAYMENT_REQUESTED: "paymennt.requested",
    PAYMENT_APPROVED: "paymennt.approved",
    PAYMENT_REJECTED: "paymennt.rejected",
    PAYMENT_REFUNDED: "paymennt.refunded",
}  as const;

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
    refundTransationId: string;
}