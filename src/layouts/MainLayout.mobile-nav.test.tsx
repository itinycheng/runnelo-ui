import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import i18n from "@/i18n";

import MainLayout from "./MainLayout";

const { onCollapse, onMenuItemClick, viewport } = vi.hoisted(() => ({
  onCollapse: vi.fn(),
  onMenuItemClick: vi.fn(),
  viewport: { isMobile: true },
}));

vi.mock("@ant-design/pro-components", () => ({
  ProLayout: ({
    logo,
    headerContentRender,
    menuItemRender,
    route,
    children,
  }: {
    logo?: ReactNode;
    headerContentRender?: (props: {
      isMobile: boolean;
      collapsed: boolean;
      onCollapse: typeof onCollapse;
    }) => ReactNode;
    menuItemRender?: (
      item: { path: string; name: string; onClick: () => void },
      dom: ReactNode,
      menuProps: { isMobile: boolean },
    ) => ReactNode;
    route?: { children?: { path: string; name: string }[] };
    children: ReactNode;
  }) => (
    <div>
      <header>{logo}</header>
      {headerContentRender?.({ isMobile: viewport.isMobile, collapsed: true, onCollapse })}
      <nav>
        {route?.children?.map((item) => (
          <div key={item.path}>
            {menuItemRender?.({ ...item, onClick: onMenuItemClick }, <span>{item.name}</span>, viewport)}
          </div>
        ))}
      </nav>
      {children}
    </div>
  ),
}));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (selector: (state: { isAuthenticated: boolean; loadUserInfo: () => Promise<void> }) => unknown) =>
    selector({ isAuthenticated: false, loadUserInfo: async () => {} }),
  useAuthPermissions: () => ["WORKSPACE_VIEW", "TASK_VIEW"],
}));
vi.mock("@/components/UserAvatar", () => ({ default: () => null }));
vi.mock("@/components/LangSwitcher", () => ({ default: () => null }));
vi.mock("@/components/WorkspaceSwitcher", () => ({ default: () => null }));

describe("layout navigation", () => {
  beforeEach(() => {
    onCollapse.mockClear();
    onMenuItemClick.mockClear();
    viewport.isMobile = true;
  });

  it("provides a named button that opens the collapsed menu with a keyboard", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route path="/" element={<MainLayout />}>
            <Route path="dashboard" element={<div>Dashboard</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    const trigger = screen.getByRole("button", { name: /^Open navigation/ });
    expect(trigger).toHaveTextContent("Dashboard");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    trigger.focus();
    await user.keyboard("{Enter}");
    expect(onCollapse).toHaveBeenCalledWith(false);
  });

  it.each([
    { isMobile: true, clicks: 1 },
    { isMobile: false, clicks: 0 },
  ])("uses a keyboard-activatable link and closes only the mobile drawer ($isMobile)", async ({ isMobile, clicks }) => {
    viewport.isMobile = isMobile;
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route path="/" element={<MainLayout />}>
            <Route path="dashboard" element={<div>Dashboard</div>} />
            <Route path="runs" element={<div>Runs Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    const runsLink = screen.getByRole("link", { name: "Runs" });
    expect(runsLink).toHaveAttribute("href", "/runs");
    runsLink.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByText("Runs Content")).toBeInTheDocument();
    expect(onMenuItemClick).toHaveBeenCalledTimes(clicks);
  });

  it("translates navigation in place when the language changes", async () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <MainLayout />
      </MemoryRouter>,
    );
    const runsLink = screen.getByRole("link", { name: "Runs" });

    try {
      await act(async () => {
        await i18n.changeLanguage("zh");
      });
      expect(screen.getByRole("link", { name: "运行记录" })).toBe(runsLink);
    } finally {
      await act(async () => {
        await i18n.changeLanguage("en");
      });
    }
  });
});
