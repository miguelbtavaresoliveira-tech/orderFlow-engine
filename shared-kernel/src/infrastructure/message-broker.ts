export interface MessageBroker {
    publish(exchange: string, routingKey: string, message: Buffer): Promise<void> 

    subscribe(
        queue: string,
        exchange: string,
        routingKey: string,
        handler: (message: Buffer) => Promise<void>
    ): Promise<void>

    close(): Promise<void>
}