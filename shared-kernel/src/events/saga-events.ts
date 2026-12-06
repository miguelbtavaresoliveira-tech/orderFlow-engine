export const SagaEventTypes = {
  SAGA_STARTED: "saga.started",
  SAGA_STEP_COMPLETED: "saga.step_completed",
  SAGA_STEP_FAILED: "saga.step_failed",
  SAGA_COMPENSATING: "saga.compensating",
  SAGA_COMPLETED: "saga.completed",
  SAGA_FAILED: "saga.failed",
} as const;


export type SagaStatus =
  | "STARTED"
  | "RESERVING_STOCK"
  | "STOCK_RESERVED"
  | "PROCESSING_PAYMENT"
  | "PAYMENT_APPROVED"
  | "CONFIRMING_ORDER"
  | "COMPLETED"
  | "COMPENSATING_PAYMENT"
  | "COMPENSATING_STOCK"
  | "FAILED";

  export interface SagaState {
    sagaId: string;
    orderId: string;
    status: SagaStatus;
    currentStep: number;
    compensatingStep: number | null;
    data: Record<string, unknown>;
    createdAt: Date;
    updatedAt: Date;
  }