import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App as AntApp, ConfigProvider } from "antd";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { STORAGE_KEYS } from "@/constants/storage";
import { useThemeStore } from "@/stores/themeStore";
import { APP_APPEARANCE, type AppAppearance, appThemes } from "@/theme";

import ThemeSwitcher from "./index";

const originalStartViewTransition = Object.getOwnPropertyDescriptor(document, "startViewTransition");

function mockViewTransition() {
  const startViewTransition = vi.fn<(update: ViewTransitionUpdateCallback) => void>();
  Object.defineProperty(document, "startViewTransition", { configurable: true, value: startViewTransition });
  return startViewTransition;
}

beforeEach(() => {
  useThemeStore.getState().setAppearance(APP_APPEARANCE.LIGHT);
});

afterEach(() => {
  if (originalStartViewTransition) Object.defineProperty(document, "startViewTransition", originalStartViewTransition);
  else Reflect.deleteProperty(document, "startViewTransition");
  vi.restoreAllMocks();
  localStorage.removeItem(STORAGE_KEYS.theme);
});

it("stores the new theme inside the browser's view transition update", async () => {
  const startViewTransition = mockViewTransition();
  render(<ThemeSwitcher />);

  await userEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));

  expect(startViewTransition).toHaveBeenCalledOnce();
  expect(localStorage.getItem(STORAGE_KEYS.theme)).toBe(APP_APPEARANCE.LIGHT);
  const [update] = startViewTransition.mock.calls[0] ?? [];
  await act(async () => {
    await update?.();
  });

  expect(localStorage.getItem(STORAGE_KEYS.theme)).toBe(APP_APPEARANCE.DARK);
  expect(screen.getByRole("button", { name: "Switch to light theme" })).toBeInTheDocument();
});

it("switches immediately when the user prefers reduced motion", async () => {
  const startViewTransition = mockViewTransition();
  const matchMedia = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((query) => {
    const result = matchMedia(query);
    if (query === "(prefers-reduced-motion: reduce)") Object.defineProperty(result, "matches", { value: true });
    return result;
  });
  render(<ThemeSwitcher />);

  await userEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));

  expect(localStorage.getItem(STORAGE_KEYS.theme)).toBe(APP_APPEARANCE.DARK);
  expect(startViewTransition).not.toHaveBeenCalled();
});

it("switches immediately without the View Transitions API", async () => {
  Object.defineProperty(document, "startViewTransition", { configurable: true, value: undefined });
  render(<ThemeSwitcher />);

  await userEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));

  expect(localStorage.getItem(STORAGE_KEYS.theme)).toBe(APP_APPEARANCE.DARK);
});

it("applies separate Ant Design CSS variable scopes when switching from dark back to light", () => {
  const renderAppearance = (appearance: AppAppearance) => (
    <ConfigProvider theme={appThemes[appearance].config}>
      <AntApp>
        <main>Runs</main>
      </AntApp>
    </ConfigProvider>
  );
  const { container, rerender } = render(renderAppearance(APP_APPEARANCE.LIGHT));
  expect(container.firstElementChild).toHaveClass("runnelo-light");

  rerender(renderAppearance(APP_APPEARANCE.DARK));
  expect(container.firstElementChild).toHaveClass("runnelo-dark");

  rerender(renderAppearance(APP_APPEARANCE.LIGHT));
  expect(container.firstElementChild).toHaveClass("runnelo-light");
});
