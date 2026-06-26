import { describe, expect, it, vi } from "vitest";
import type { SendResult } from "@scheduler/shared";
import { ManualClock } from "../clock.js";
import type { GatewayClient } from "../gateway/client.js";
import type { MessageRepository, MessageRow } from "../messages/repository.js";
import type { MessageService } from "../messages/service.js";
import { Dispatcher } from "./dispatcher.js";

const noopLogger = { error: vi.fn(), warn: vi.fn(), info: vi.fn() } as never;

function makeRow(): MessageRow {
  const now = new Date("2026-01-01T00:00:00.000Z");
  return {
    id: "22222222-2222-2222-2222-222222222222",
    seq: "1",
    recipient: "+15550000000",
    body: "hi",
    status: "ACCEPTED",
    gateway_ref: null,
    created_at: now,
    accepted_at: now,
    sent_at: null,
    delivered_at: null,
    read_at: null,
    failed_at: null,
    failure_reason: null,
    updated_at: now,
  };
}

function build(send: () => Promise<SendResult>) {
  const row = makeRow();
  const recordStatus = vi.fn(async () => ({ ...row, status: "FAILED" as const }));
  const setGatewayRef = vi.fn(async () => undefined);
  const repository = {
    claimNextMessage: async () => row,
    recordStatus,
    setGatewayRef,
  } as unknown as MessageRepository;
  const gateway = { send } as unknown as GatewayClient;
  const service = {
    publishMessage: vi.fn(async () => undefined),
    publishSchedule: vi.fn(async () => undefined),
  } as unknown as MessageService;
  const dispatcher = new Dispatcher(
    repository,
    gateway,
    service,
    15_000,
    1_000,
    new ManualClock(),
    noopLogger,
  );
  return { dispatcher, recordStatus, setGatewayRef, row };
}

const ok = (): Promise<SendResult> =>
  Promise.resolve({ status: "ACCEPTED", ref: { sentAtUnix: 1, baselineRowId: 0 }, failureReason: null });

describe("Dispatcher failure handling", () => {
  it("marks the message FAILED when the gateway rejects it", async () => {
    const { dispatcher, recordStatus, setGatewayRef, row } = build(() =>
      Promise.resolve({ status: "FAILED", ref: null, failureReason: "no iMessage account" }),
    );
    await dispatcher.sendNext();
    expect(recordStatus).toHaveBeenCalledWith(
      row.id,
      "FAILED",
      expect.objectContaining({ failureReason: "no iMessage account" }),
      expect.any(Date),
    );
    expect(setGatewayRef).not.toHaveBeenCalled();
  });

  it("marks the message FAILED when the gateway call throws", async () => {
    const { dispatcher, recordStatus, row } = build(() =>
      Promise.reject(new Error("connection refused")),
    );
    await dispatcher.sendNext();
    expect(recordStatus).toHaveBeenCalledWith(
      row.id,
      "FAILED",
      expect.objectContaining({ failureReason: "connection refused" }),
      expect.any(Date),
    );
  });

  it("stores the gateway ref and does not fail on a successful send", async () => {
    const { dispatcher, recordStatus, setGatewayRef } = build(ok);
    await dispatcher.sendNext();
    expect(setGatewayRef).toHaveBeenCalledOnce();
    expect(recordStatus).not.toHaveBeenCalled();
  });
});
