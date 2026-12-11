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

function renderLayout() {
  return render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route path="dashboard" element={<div>Dashboard Content</div>} />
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
});
