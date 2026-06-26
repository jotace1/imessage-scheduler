import { describe, expect, it } from "vitest";
import { ChatDb } from "./chat-db.js";
import { LiveGateway } from "./live-gateway.js";

describe("LiveGateway without Full Disk Access", () => {
  const unreadableDb = new ChatDb("/nonexistent/path/to/chat.db");
  const gateway = new LiveGateway(unreadableDb);

  it("reports an unreadable chat.db as unavailable", () => {
    expect(unreadableDb.available()).toBe(false);
  });

  it("degrades status to SENT instead of failing when chat.db cannot be read", async () => {
    const sentAtUnix = Date.now() - 1000;
    const result = await gateway.getStatus({
      recipient: "+15551234567",
      body: "hi",
      ref: { sentAtUnix, baselineRowId: 0 },
    });
    expect(result.status).toBe("SENT");
    expect(result.sentAt).toBe(new Date(sentAtUnix).toISOString());
    expect(result.failureReason).toBeNull();
  });
});
