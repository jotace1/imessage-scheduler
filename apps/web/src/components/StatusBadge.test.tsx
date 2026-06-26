import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "./StatusBadge";

describe("StatusBadge", () => {
  it("renders the human label for a status", () => {
    render(<StatusBadge status="DELIVERED" />);
    expect(screen.getByText("Delivered")).toBeTruthy();
  });

  it("labels RECEIVED as Read to match iMessage", () => {
    render(<StatusBadge status="RECEIVED" />);
    expect(screen.getByText("Read")).toBeTruthy();
  });
});
