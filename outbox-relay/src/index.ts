import { Pool } from "pg";
import * as amqp from "amqplib";

interface OutboxConfig {
  dbName: string;
  pollIntervalMs: number;
  batchSize: number;
}

async function createRelay(config: OutboxConfig) {
  const pool = new Pool({
    host: process.env.DB_HOST ?? "localhost",
    port: parseInt(process.env.DB_PORT ?? "5432"),
    database: config.dbName,
    user: process.env.DB_USER ?? "postgres",
    password: process.env.DB_PASSWORD ?? "postgres",
  });

  const rabbitUrl = process.env.RABBITMQ_URL ?? "amqp://guest:guest@localhost:5672";
  const connection = await amqp.connect(rabbitUrl);
  const channel = await connection.createChannel();
  await channel.assertExchange("saga.events", "topic", { durable: true });

  console.log(`[OutboxRelay:${config.dbName}] Started polling every ${config.pollIntervalMs}ms`);

  async function poll() {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const result = await client.query(
        `SELECT * FROM outbox_messages
         WHERE published_at IS NULL AND retry_count < 5
         ORDER BY created_at ASC
         LIMIT $1
         FOR UPDATE SKIP LOCKED`,
        [config.batchSize]
      );

      for (const row of result.rows) {
        try {
          const event = typeof row.payload === "string"
            ? JSON.parse(row.payload)
            : row.payload;

          channel.publish(
            "saga.events",
            event.eventType ?? row.event_type,
            Buffer.from(JSON.stringify(event)),
            { persistent: true, messageId: row.id }
          );

          await client.query(
            "UPDATE outbox_messages SET published_at = NOW() WHERE id = $1",
            [row.id]
          );

          console.log(
            `[OutboxRelay:${config.dbName}] Published: ${row.event_type} (${row.id})`
          );
        } catch (error) {
          console.error(
            `[OutboxRelay:${config.dbName}] Failed to publish ${row.id}:`,
            error
          );
          await client.query(
            "UPDATE outbox_messages SET retry_count = retry_count + 1 WHERE id = $1",
            [row.id]
          );
        }
      }

      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      console.error(`[OutboxRelay:${config.dbName}] Poll error:`, error);
    } finally {
      client.release();
    }
  }

  setInterval(poll, config.pollIntervalMs);
}

async function main() {
  const databases: OutboxConfig[] = [
    { dbName: "order_db", pollIntervalMs: 1000, batchSize: 10 },
    { dbName: "payment_db", pollIntervalMs: 1000, batchSize: 10 },
    { dbName: "inventory_db", pollIntervalMs: 1000, batchSize: 10 },
  ];

  console.log("[OutboxRelay] Starting relays for all service databases...");

  for (const config of databases) {
    await createRelay(config);
  }
}

main().catch(console.error);
