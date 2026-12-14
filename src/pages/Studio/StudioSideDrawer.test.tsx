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
});
