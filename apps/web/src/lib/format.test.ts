import { describe, expect, it } from "vitest";
import { formatCountdown } from "./format";

describe("formatCountdown", () => {
  it("formats sub-hour durations as mm:ss", () => {
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(45_000)).toBe("00:45");
    expect(formatCountdown(125_000)).toBe("02:05");
  });

  it("formats durations over an hour as h:mm:ss", () => {
    expect(formatCountdown(3_661_000)).toBe("1:01:01");
  });

  it("never returns a negative countdown", () => {
    expect(formatCountdown(-5_000)).toBe("00:00");
  });
});
