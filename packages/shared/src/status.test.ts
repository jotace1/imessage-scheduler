import { describe, expect, it } from "vitest";
import {
  isInFlightStatus,
  isPendingStatus,
  isProgressionForward,
  isTerminalStatus,
} from "./status.js";

describe("isTerminalStatus", () => {
  it("treats RECEIVED and FAILED as terminal", () => {
    expect(isTerminalStatus("RECEIVED")).toBe(true);
    expect(isTerminalStatus("FAILED")).toBe(true);
  });

  it("treats earlier states as non-terminal", () => {
    expect(isTerminalStatus("QUEUED")).toBe(false);
    expect(isTerminalStatus("DELIVERED")).toBe(false);
  });
});

describe("isInFlightStatus", () => {
  it("matches states the backend should keep polling", () => {
    expect(isInFlightStatus("ACCEPTED")).toBe(true);
    expect(isInFlightStatus("SENT")).toBe(true);
    expect(isInFlightStatus("DELIVERED")).toBe(true);
    expect(isInFlightStatus("QUEUED")).toBe(false);
    expect(isInFlightStatus("RECEIVED")).toBe(false);
  });
});

describe("isPendingStatus", () => {
  it("treats not-yet-sent states as pending", () => {
    expect(isPendingStatus("QUEUED")).toBe(true);
    expect(isPendingStatus("ACCEPTED")).toBe(true);
  });

  it("treats sent and later states as not pending", () => {
    expect(isPendingStatus("SENT")).toBe(false);
    expect(isPendingStatus("DELIVERED")).toBe(false);
    expect(isPendingStatus("RECEIVED")).toBe(false);
    expect(isPendingStatus("FAILED")).toBe(false);
  });
});

describe("isProgressionForward", () => {
  it("allows forward lifecycle transitions", () => {
    expect(isProgressionForward("QUEUED", "ACCEPTED")).toBe(true);
    expect(isProgressionForward("SENT", "DELIVERED")).toBe(true);
  });

  it("rejects backward or repeated transitions", () => {
    expect(isProgressionForward("DELIVERED", "SENT")).toBe(false);
    expect(isProgressionForward("SENT", "SENT")).toBe(false);
  });

  it("allows failure from any non-final state", () => {
    expect(isProgressionForward("ACCEPTED", "FAILED")).toBe(true);
    expect(isProgressionForward("RECEIVED", "FAILED")).toBe(false);
  });
});
