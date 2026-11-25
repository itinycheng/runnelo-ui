import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import LoginBackground from "./LoginBackground";

function setMedia({ mobile = false, reducedMotion = false } = {}) {
  window.matchMedia = (query: string) =>
    ({
      matches: query.includes("max-width") ? mobile : query.includes("prefers-reduced-motion") && reducedMotion,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

describe("LoginBackground", () => {
  beforeEach(() => setMedia());

  it("shows abstract routes without readable task or status copy", () => {
    const { getByTestId } = render(<LoginBackground />);
    const background = getByTestId("login-background");
    const desktop = background.querySelector('[data-layout="desktop"]');

    expect(background).toHaveAttribute("aria-hidden", "true");
    expect(desktop?.querySelectorAll("[data-route]").length).toBeGreaterThanOrEqual(5);
    expect(desktop?.querySelectorAll('[data-route="active"]')).toHaveLength(1);
    expect(background.querySelector("text")).not.toBeInTheDocument();
    expect(background.querySelector('[data-layout="mobile"]')).not.toBeInTheDocument();
  });

  it("uses a dedicated route composition on narrow screens", () => {
    setMedia({ mobile: true });
    const { getByTestId } = render(<LoginBackground />);
    const background = getByTestId("login-background");
    const mobile = background.querySelector('[data-layout="mobile"]');

    expect(background.querySelector('[data-layout="desktop"]')).not.toBeInTheDocument();
    expect(mobile).toHaveAttribute("viewBox", "0 0 390 844");
    expect(mobile?.querySelectorAll('[data-route="active"]')).toHaveLength(1);
  });

  it("stops SVG motion when reduced motion is requested", () => {
    const normal = render(<LoginBackground />);
    expect(normal.getByTestId("login-background").querySelectorAll("animate").length).toBeGreaterThan(0);
    normal.unmount();

    setMedia({ reducedMotion: true });
    const reduced = render(<LoginBackground />);
    expect(reduced.getByTestId("login-background").querySelectorAll("animate")).toHaveLength(0);
  });
});
