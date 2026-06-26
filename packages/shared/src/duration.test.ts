import { describe, expect, it } from "vitest";
import { formatDuration, parseDuration } from "./duration.js";

describe("parseDuration", () => {
  it("parses each supported unit", () => {
    expect(parseDuration("500ms")).toBe(500);
    expect(parseDuration("15s")).toBe(15_000);
    expect(parseDuration("5m")).toBe(300_000);
    expect(parseDuration("1h")).toBe(3_600_000);
    expect(parseDuration("2d")).toBe(172_800_000);
  });

  it("tolerates whitespace between amount and unit", () => {
    expect(parseDuration("15 s")).toBe(15_000);
  });

  it("throws on malformed input", () => {
    expect(() => parseDuration("soon")).toThrow();
    expect(() => parseDuration("10")).toThrow();
  });
});

describe("formatDuration", () => {
  it("renders the largest whole unit", () => {
    expect(formatDuration(3_600_000)).toBe("1h");
    expect(formatDuration(300_000)).toBe("5m");
    expect(formatDuration(15_000)).toBe("15s");
    expect(formatDuration(250)).toBe("250ms");
  });
});
