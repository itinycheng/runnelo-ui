import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAuthPermissions } from "@/stores/authStore";

import MainLayout from "./MainLayout";

vi.mock("@/stores/authStore", () => ({
  useAuthPermissions: vi.fn(),
}));
vi.mock("@/components/UserAvatar", () => ({ default: () => null }));
vi.mock("@/components/LangSwitcher", () => ({ default: () => null }));
vi.mock("@/components/WorkspaceSwitcher", () => ({ default: () => null }));

function renderLayout(path = "/dashboard") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route path="dashboard" element={<div>Dashboard Content</div>} />
          <Route path="admin/overview" element={<div>Admin Content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("MainLayout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuthPermissions).mockReturnValue(["WORKSPACE_VIEW"]);
  });

  it("keeps the desktop header navigation visible", async () => {
    renderLayout();

    expect(await screen.findByRole("link", { name: /Dashboard/ })).toBeInTheDocument();
  });

  it("shows the Admin links in untitled groups with separators", async () => {
    vi.mocked(useAuthPermissions).mockReturnValue(["WORKSPACE_VIEW", "WORKSPACE_MANAGE", "TASK_VIEW"]);
    renderLayout("/admin/overview");

    expect(await screen.findByRole("link", { name: "Workspaces" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Data Sources" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Workers" })).toBeVisible();
    expect(screen.getAllByRole("separator")).toHaveLength(3);
    expect(
      screen.queryByText(/^(access|resources|operations)$/i, { selector: ".ant-menu-item-group-title *" }),
    ).toBeNull();
  });
});
