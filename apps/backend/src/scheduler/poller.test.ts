import { describe, expect, it, vi } from "vitest";
import type { StatusResult } from "@scheduler/shared";
import { ManualClock } from "../clock.js";
import type { GatewayClient } from "../gateway/client.js";
import type { MessageRepository, MessageRow } from "../messages/repository.js";
import type { MessageService } from "../messages/service.js";
import { StatusPoller } from "./poller.js";

const noopLogger = { error: vi.fn(), warn: vi.fn(), info: vi.fn() } as never;

function makeRow(overrides: Partial<MessageRow>): MessageRow {
  return {
    id: "11111111-1111-1111-1111-111111111111",
    seq: "1",
    recipient: "+15550000000",
    body: "hi",
    status: "ACCEPTED",
    gateway_ref: { sentAtUnix: 0, baselineRowId: 0 },
    created_at: new Date(),
    accepted_at: new Date(),
    sent_at: null,
    delivered_at: null,
    read_at: null,
    failed_at: null,
    failure_reason: null,
    updated_at: new Date(),
    ...overrides,
  };
}

function buildPoller(row: MessageRow, statusResult: StatusResult) {
  const recordStatus = vi.fn(async () => makeRow({ ...row, status: statusResult.status }));
  const repository = {
    getPollable: async () => [row],
    recordStatus,
  } as unknown as MessageRepository;
  const gateway = {
    getStatus: async (): Promise<StatusResult> => statusResult,
  } as unknown as GatewayClient;
  const service = { publishMessage: vi.fn(async () => undefined) } as unknown as MessageService;
  const clock = new ManualClock(new Date("2026-01-01T00:00:00.000Z"));

  const poller = new StatusPoller(repository, gateway, service, 1000, 90_000, 300_000, clock, noopLogger);
  return { poller, recordStatus, clock };
}

const result = (status: StatusResult["status"], extra: Partial<StatusResult> = {}): StatusResult => ({
  status,
  sentAt: null,
  deliveredAt: null,
  readAt: null,
  failedAt: null,
  failureReason: null,
  ...extra,
});

describe("StatusPoller", () => {
  it("advances a SENT message to DELIVERED", async () => {
    const row = makeRow({ status: "SENT", sent_at: new Date() });
    const { poller, recordStatus } = buildPoller(row, result("DELIVERED", { deliveredAt: new Date().toISOString() }));
    await poller.tick();
    expect(recordStatus).toHaveBeenCalledWith(row.id, "DELIVERED", expect.anything(), expect.any(Date));
  });

  it("does not write when the status has not progressed", async () => {
    const row = makeRow({ status: "DELIVERED", delivered_at: new Date() });
    const { poller, recordStatus } = buildPoller(row, result("SENT"));
    await poller.tick();
    expect(recordStatus).not.toHaveBeenCalled();
  });

  it("fails an accepted message that exceeds the send timeout", async () => {
    const acceptedAt = new Date("2026-01-01T00:00:00.000Z");
    const row = makeRow({ status: "ACCEPTED", accepted_at: acceptedAt });
    const { poller, recordStatus, clock } = buildPoller(row, result("ACCEPTED"));
    clock.set(new Date(acceptedAt.getTime() + 91_000));
    await poller.tick();
    expect(recordStatus).toHaveBeenCalledWith(row.id, "FAILED", expect.anything(), expect.any(Date));
  });
});
