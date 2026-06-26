import { describe, expect, it } from "vitest";
import type { StatusRequest } from "@scheduler/shared";
import { DryRunGateway } from "./dry-run-gateway.js";

function statusRequest(sentAtUnix: number): StatusRequest {
  return { recipient: "+15550000000", body: "hello", ref: { sentAtUnix, baselineRowId: 0 } };
}

describe("DryRunGateway", () => {
  it("accepts a send and returns a ref", async () => {
    const gateway = new DryRunGateway(0);
    const result = await gateway.send({ recipient: "+15550000000", body: "hi" });
    expect(result.status).toBe("ACCEPTED");
    expect(result.ref).not.toBeNull();
  });

  it("walks through the lifecycle as time passes", async () => {
    const gateway = new DryRunGateway(0);
    const start = Date.now() - 10_000;
    const result = await gateway.getStatus(statusRequest(start));
    expect(result.status).toBe("RECEIVED");
    expect(result.sentAt).not.toBeNull();
    expect(result.readAt).not.toBeNull();
  });

  it("reports a freshly sent message as still in flight", async () => {
    const gateway = new DryRunGateway(0);
    const result = await gateway.getStatus(statusRequest(Date.now()));
    expect(result.status).toBe("ACCEPTED");
  });

  it("fails deterministically when the failure rate is total", async () => {
    const gateway = new DryRunGateway(1);
    const result = await gateway.getStatus(statusRequest(Date.now() - 10_000));
    expect(result.status).toBe("FAILED");
    expect(result.failureReason).not.toBeNull();
  });

  it("never fails when the failure rate is zero", async () => {
    const gateway = new DryRunGateway(0);
    const result = await gateway.getStatus(statusRequest(Date.now() - 10_000));
    expect(result.status).toBe("RECEIVED");
  });
});
