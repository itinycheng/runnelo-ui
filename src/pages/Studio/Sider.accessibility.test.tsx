import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import SiderPanel, { DEFAULT_PANEL_WIDTH } from "./Sider";

vi.mock("./JobTree", () => ({ default: () => <div>Job tree content</div> }));

describe("Studio explorer accessibility", () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it("resizes the desktop explorer with arrow keys", () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(<SiderPanel />);
    const resizer = screen.getByRole("separator", { name: /resize/i });
    expect(resizer).toHaveAttribute("aria-valuenow", String(DEFAULT_PANEL_WIDTH));
    fireEvent.keyDown(resizer, { key: "ArrowRight" });
    expect(resizer).toHaveAttribute("aria-valuenow", String(DEFAULT_PANEL_WIDTH + 10));
  });
});
