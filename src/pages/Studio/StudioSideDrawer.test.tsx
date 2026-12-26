import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import StudioSideDrawer from "./StudioSideDrawer";

describe("StudioSideDrawer", () => {
  it("closes the open drawer on Escape while a hidden drawer is also mounted", () => {
    const onCloseHidden = vi.fn();
    const onCloseOpen = vi.fn();
    render(
      <>
        <StudioSideDrawer open={false} title="Basic" onClose={onCloseHidden}>
          task fields
        </StudioSideDrawer>
        <StudioSideDrawer open title="Schedule" onClose={onCloseOpen}>
          schedule fields
        </StudioSideDrawer>
      </>,
    );

    fireEvent.keyDown(document.body, { key: "Escape" });

    expect(onCloseOpen).toHaveBeenCalledTimes(1);
    expect(onCloseHidden).not.toHaveBeenCalled();
  });

  it("names the dialog with its title", () => {
    render(
      <StudioSideDrawer open title="Alerts" onClose={() => undefined}>
        alerts fields
      </StudioSideDrawer>,
    );

    expect(screen.getByRole("dialog", { name: "Alerts" })).toBeInTheDocument();
  });

  it("widens from the left edge and keeps the width across reopening", () => {
    const drawer = (open: boolean) => (
      <StudioSideDrawer open={open} title="Schedule" onClose={() => undefined}>
        schedule fields
      </StudioSideDrawer>
    );
    const { rerender } = render(drawer(true));
    const handle = screen.getByRole("separator", { name: "Resize right panel" });
    const drag = (type: string, clientX: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientX });
      Object.defineProperty(event, "pointerId", { value: 1 });
      fireEvent(handle, event);
    };
    // jsdom does not implement pointer capture.
    Object.defineProperty(handle, "setPointerCapture", { value: vi.fn() });

    drag("pointerdown", 400);
    drag("pointermove", 350);
    drag("pointerup", 350);
    expect(handle).toHaveAttribute("aria-valuenow", "410");

    rerender(drawer(false));
    expect(screen.queryByRole("separator", { name: "Resize right panel" })).not.toBeInTheDocument();
    rerender(drawer(true));
    const reopenedHandle = screen.getByRole("separator", { name: "Resize right panel" });
    expect(reopenedHandle).toHaveAttribute("aria-valuenow", "410");

    fireEvent.keyDown(reopenedHandle, { key: "ArrowLeft" });
    expect(reopenedHandle).toHaveAttribute("aria-valuenow", "420");
  });
});
