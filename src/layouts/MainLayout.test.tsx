import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import MainLayout from "./MainLayout";
import { useAuthPermissions } from "@/stores/authStore";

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
