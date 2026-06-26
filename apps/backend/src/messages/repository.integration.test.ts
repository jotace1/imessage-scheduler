import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runMigrations } from "../db/migrate.js";
import { MessageRepository, type MessageRow } from "./repository.js";

let container: StartedPostgreSqlContainer;
let pool: Pool;
let repository: MessageRepository;

beforeAll(async () => {
  container = await new PostgreSqlContainer("postgres:16-alpine").start();
  pool = new Pool({ connectionString: container.getConnectionUri(), max: 16 });
  await runMigrations(pool);
  repository = new MessageRepository(pool);
}, 120_000);

afterAll(async () => {
  await pool?.end();
  await container?.stop();
});

beforeEach(async () => {
  await pool.query("TRUNCATE messages RESTART IDENTITY");
  await pool.query("UPDATE scheduler_state SET last_released_at = NULL WHERE id = 1");
});

async function seedQueue(count: number): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    await repository.insertQueued("+15550000000", `message ${i}`);
  }
}

describe("MessageRepository queue claiming", () => {
  it("claims queued messages in FIFO order", async () => {
    await seedQueue(3);
    const first = await repository.claimNextMessage(new Date());
    const second = await repository.claimNextMessage(new Date());
    expect(first?.body).toBe("message 0");
    expect(second?.body).toBe("message 1");
    expect(first?.status).toBe("ACCEPTED");
  });

  it("never hands the same message to two concurrent claimers", async () => {
    await seedQueue(20);
    const attempts = Array.from({ length: 32 }, () => repository.claimNextMessage(new Date()));
    const claimed = (await Promise.all(attempts)).filter(Boolean) as MessageRow[];

    const ids = claimed.map((row) => row.id);
    expect(claimed).toHaveLength(20);
    expect(new Set(ids).size).toBe(20);

    const seqs = claimed.map((row) => Number(row.seq)).sort((a, b) => a - b);
    expect(seqs).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it("enforces the send interval between releases", async () => {
    await seedQueue(3);
    const interval = 10_000;
    const start = new Date("2026-01-01T00:00:00.000Z");

    const first = await repository.claimDueMessage(interval, start);
    expect(first?.body).toBe("message 0");

    const tooSoon = await repository.claimDueMessage(interval, new Date(start.getTime() + 5_000));
    expect(tooSoon).toBeNull();

    const onTime = await repository.claimDueMessage(interval, new Date(start.getTime() + 10_000));
    expect(onTime?.body).toBe("message 1");
  });

  it("treats a manual send-now as consuming the current interval slot", async () => {
    await seedQueue(2);
    const interval = 10_000;
    const now = new Date("2026-01-01T00:00:00.000Z");

    const manual = await repository.claimNextMessage(now);
    expect(manual?.body).toBe("message 0");

    const scheduled = await repository.claimDueMessage(interval, new Date(now.getTime() + 5_000));
    expect(scheduled).toBeNull();

    const afterInterval = await repository.claimDueMessage(interval, new Date(now.getTime() + interval));
    expect(afterInterval?.body).toBe("message 1");
  });

  it("releases the first message immediately when nothing has been sent yet", async () => {
    await seedQueue(1);
    const claimed = await repository.claimDueMessage(3_600_000, new Date());
    expect(claimed?.body).toBe("message 0");
  });
});

describe("MessageRepository status writes", () => {
  it("preserves earlier timestamps when advancing status", async () => {
    await seedQueue(1);
    const claimed = await repository.claimNextMessage(new Date());
    const id = claimed!.id;
    const sentAt = new Date("2026-01-01T00:00:01.000Z");

    await repository.recordStatus(
      id,
      "SENT",
      { sentAt, deliveredAt: null, readAt: null, failedAt: null, failureReason: null },
      new Date(),
    );
    const delivered = await repository.recordStatus(
      id,
      "DELIVERED",
      {
        sentAt: null,
        deliveredAt: new Date("2026-01-01T00:00:03.000Z"),
        readAt: null,
        failedAt: null,
        failureReason: null,
      },
      new Date(),
    );

    expect(delivered?.status).toBe("DELIVERED");
    expect(delivered?.sent_at?.toISOString()).toBe(sentAt.toISOString());
    expect(delivered?.delivered_at).not.toBeNull();
  });

  it("only cancels messages that are still queued", async () => {
    await seedQueue(2);
    const claimed = await repository.claimNextMessage(new Date());
    expect(await repository.deleteQueued(claimed!.id)).toBe(false);

    const stillQueued = (await repository.listAll()).find((row) => row.status === "QUEUED");
    expect(await repository.deleteQueued(stillQueued!.id)).toBe(true);
  });
});
