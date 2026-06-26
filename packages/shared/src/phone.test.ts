import { describe, expect, it } from "vitest";
import { formatPhoneNumber, isValidPhoneNumber, normalizePhoneNumber } from "./phone.js";

describe("normalizePhoneNumber", () => {
  it("normalizes US national format to E.164", () => {
    expect(normalizePhoneNumber("(555) 123-4567")).toBe("+15551234567");
  });

  it("accepts already-E.164 input", () => {
    expect(normalizePhoneNumber("+15551234567")).toBe("+15551234567");
  });

  it("trims surrounding whitespace", () => {
    expect(normalizePhoneNumber("  +1 555 123 4567 ")).toBe("+15551234567");
  });

  it("returns null for invalid input", () => {
    expect(normalizePhoneNumber("not-a-number")).toBeNull();
    expect(normalizePhoneNumber("123")).toBeNull();
  });
});

describe("formatPhoneNumber", () => {
  it("renders E.164 as international display", () => {
    expect(formatPhoneNumber("+15551234567")).toBe("+1 555 123 4567");
  });
});

describe("isValidPhoneNumber", () => {
  it("reflects normalization success", () => {
    expect(isValidPhoneNumber("(555) 123-4567")).toBe(true);
    expect(isValidPhoneNumber("abc")).toBe(false);
  });
});
