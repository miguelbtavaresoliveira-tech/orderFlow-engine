import { v4 as uuidv4 } from "uuid";
import { SagaStatus, createDomainEvent } from "@saga-ecosystem/shared-kernel";

export interface SagaStep {
  name: string;
  command: { exchange: string; routingKey: string; payload: Record<string, unknown> };
  compensation?: { exchange: string; routingKey: string; payload: Record<string, unknown> };
}

export class OrderSaga {
  constructor(
    public readonly sagaId: string,
    public readonly orderId: string,
    private _status: SagaStatus,
    private _currentStep: number,
    private _data: Record<string, unknown>,
    public readonly createdAt: Date,
    private _updatedAt: Date
  ) {}

  get status(): SagaStatus {
    return this._status;
  }

  get currentStep(): number {
    return this._currentStep;
  }

  get data(): Record<string, unknown> {
    return { ...this._data };
  }

  static create(orderId: string, orderData: Record<string, unknown>): OrderSaga {
    return new OrderSaga(
      uuidv4(),
      orderId,
      "STARTED",
      0,
      orderData,
      new Date(),
      new Date()
    );
  }

  static reconstitute(
    sagaId: string, orderId: string, status: SagaStatus,
    currentStep: number, data: Record<string, unknown>,
    createdAt: Date, updatedAt: Date
  ): OrderSaga {
    return new OrderSaga(sagaId, orderId, status, currentStep, data, createdAt, updatedAt);
  }

  getSteps(): SagaStep[] {
    const correlationId = this.sagaId;
    const orderId = this.orderId;
    const orderData = this._data;

    return [
      {
        name: "RESERVE_STOCK",
        command: {
          exchange: "saga.commands",
          routingKey: "inventory.reserve",
          payload: {
            eventId: uuidv4(),
            eventType: "inventory.reserve",
            payload: { orderId, items: orderData.items },
            metadata: { correlationId },
          },
        },
        compensation: {
          exchange: "saga.commands",
          routingKey: "inventory.release",
          payload: {
            eventId: uuidv4(),
            eventType: "inventory.release",
            payload: { orderId },
            metadata: { correlationId },
          },
        },
      },
      {
        name: "PROCESS_PAYMENT",
        command: {
          exchange: "saga.commands",
          routingKey: "payment.process",
          payload: {
            eventId: uuidv4(),
            eventType: "payment.process",
            payload: {
              orderId,
              customerId: orderData.customerId,
              amount: orderData.totalAmount,
            },
            metadata: { correlationId },
          },
        },
        compensation: {
          exchange: "saga.commands",
          routingKey: "payment.refund",
          payload: {
            eventId: uuidv4(),
            eventType: "payment.refund",
            payload: { orderId },
            metadata: { correlationId },
          },
        },
      },
      {
        name: "CONFIRM_ORDER",
        command: {
          exchange: "saga.commands",
          routingKey: "order.complete",
          payload: {
            eventId: uuidv4(),
            eventType: "order.complete",
            payload: { orderId },
            metadata: { correlationId },
          },
        },
      },
    ];
  }

  advanceStep(): SagaStep | null {
    const steps = this.getSteps();
    if (this._currentStep >= steps.length) {
      this._status = "COMPLETED";
      this._updatedAt = new Date();
      return null;
    }

    const step = steps[this._currentStep];
    this._currentStep++;
    this._updatedAt = new Date();

    switch (step.name) {
      case "RESERVE_STOCK":
        this._status = "RESERVING_STOCK";
        break;
      case "PROCESS_PAYMENT":
        this._status = "PROCESSING_PAYMENT";
        break;
      case "CONFIRM_ORDER":
        this._status = "CONFIRMING_ORDER";
        break;
    }

    return step;
  }

  handleStepSuccess(eventType: string): void {
    switch (eventType) {
      case "inventory.stock_reserved":
        this._status = "STOCK_RESERVED";
        break;
      case "payment.approved":
        this._status = "PAYMENT_APPROVED";
        break;
      case "order.completed":
        this._status = "COMPLETED";
        break;
    }
    this._updatedAt = new Date();
  }

  startCompensation(): void {
    this._status = "COMPENSATING_PAYMENT";
    this._updatedAt = new Date();
  }

  getCompensationCommands(): SagaStep["compensation"][] {
    const steps = this.getSteps();
    const compensations: SagaStep["compensation"][] = [];

    for (let i = this._currentStep - 2; i >= 0; i--) {
      if (steps[i].compensation) {
        compensations.push(steps[i].compensation);
      }
    }

    return compensations;
  }

  markFailed(): void {
    this._status = "FAILED";
    this._updatedAt = new Date();
  }

  complete(): void {
    this._status = "COMPLETED";
    this._updatedAt = new Date();
  }
}
