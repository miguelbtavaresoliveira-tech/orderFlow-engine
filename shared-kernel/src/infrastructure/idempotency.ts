export interface IdempotencyRecord {
    eventId: string;
    consumerGroup: string;
    processedAt: Date;
    result: string;
}

export interface IdempotencyStore {
    hasBeenProcessed(eventId: string, consumerGroup: string): Promise<boolean>
    markAsProcessed(
        eventId: string,
        consumerGroup: string,
        result: string,
    ): Promise<void>
}

export async function withIdempotency<T>(
    store: IdempotencyStore,
    eventId: string,
    consumerGroup: string,
    handler: () => Promise<T>
): Promise<T | null> {
    const alreadyProcessed = await store.hasBeenProcessed(eventId, consumerGroup);
    if(alreadyProcessed) {
        console.log(
            `[Idempotency] Event ${eventId} already processed by ${consumerGroup}, skipping`
        )
        return null
    }

    const result = await handler();
    await store.markAsProcessed(eventId, consumerGroup, JSON.stringify(result))
    return result
}