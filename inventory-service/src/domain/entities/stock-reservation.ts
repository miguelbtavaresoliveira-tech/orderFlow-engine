import { v4 as uuidv4 } from "uuid";
import {
  AggregateRoot,
  createDomainEvent,
  InventoryEventTypes,
} from "@saga-ecosystem/shared-kernel";
import { metadata } from "reflect-metadata/no-conflict";


export type ReservationStatus = 'ACTIVE' | 'CONFIRMED' | 'RELEASED';

export class StockReservation extends AggregateRoot {
    private constructor(
        public readonly id: string,
        public readonly orderId: string,
        public readonly items: Array<{ productId: string; quantity: number }>,
        private _status: ReservationStatus,
        public readonly createdAt: Date,
    ){
        super()
    }

    get status(): ReservationStatus {
        return this._status;
    }

    static create (
        orderId: string,
        items: Array<{ productId: string; quantity: number }>,
        correlationId: string
    ) : StockReservation {
        const id = uuidv4();
        const reservation = new Stockreservation(id, orderId, items, 'ACTIVE', new Date());

        reservation.addDomainEvent(
            createDomainEvent({
                eventType: InventoryEventTypes.STOCK_RESERVED,
                aggregateId: id,
                aggregateType: 'StockRservation',
                payload: { reservation: id, orderId, items },
                metadata: { correlationId },
            })
        )

        return reservation
    }
}