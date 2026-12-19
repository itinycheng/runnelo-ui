import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAuthPermissions, useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";

import UserAvatar from "./index";

vi.mock("@/stores/authStore", () => ({
  useAuthStore: vi.fn(),
  useAuthPermissions: vi.fn(),
}));
vi.mock("@/stores/workspaceStore", () => ({
  useWorkspaceStore: vi.fn(),
}));

function renderAvatar() {
  return render(
    <MemoryRouter>
      <UserAvatar />
    </MemoryRouter>,
  );
}

describe("UserAvatar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuthStore).mockImplementation((selector) =>
      selector({
        user: {
          username: "admin",
          roles: { global: "SUPER_ADMIN", workspaces: { 1: "DEVELOPER", 2: "VIEWER" } },
          avatar: null,
        },
        logout: vi.fn(),
      } as never),
    );
    vi.mocked(useAuthPermissions).mockReturnValue(["SYSTEM_MANAGE", "WORKSPACE_VIEW"]);
    vi.mocked(useWorkspaceStore).mockImplementation((selector) =>
      selector({
        currentId: 1,
        workspaces: [
          { id: 1, name: "Default Workspace" },
          { id: 2, name: "Analytics", isDefault: false },
        ],
      } as never),
    );
  });

  it("renders current-workspace roles and permissions with other workspace roles", async () => {
    renderAvatar();

    await userEvent.click(screen.getByRole("button", { name: "Account: admin" }));

    expect(await screen.findByText("Super Admin")).toBeInTheDocument();
    expect(screen.getByText("Developer")).toBeInTheDocument();
    expect(screen.queryByText("Default Workspace: Developer")).not.toBeInTheDocument();
    expect(screen.getByText("System manage")).toBeInTheDocument();
    expect(screen.getByText("Workspace view")).toBeInTheDocument();
    expect(screen.getByText("Analytics · Viewer")).toBeInTheDocument();
  });

  it("uses the global role for workspaces without explicit roles", async () => {
    vi.mocked(useAuthStore).mockImplementation((selector) =>
      selector({
        user: {
          username: "admin",
          roles: { global: "SUPER_ADMIN" },
          avatar: null,
        },
        logout: vi.fn(),
      } as never),
    );
    renderAvatar();

    await userEvent.click(screen.getByRole("button", { name: "Account: admin" }));

    expect(await screen.findByText("Current role")).toBeInTheDocument();
    expect(screen.getByText("Global role")).toBeInTheDocument();
    expect(screen.getByText("Analytics · Super Admin")).toBeInTheDocument();
  });

  it("renders nothing when there is no user", () => {
    vi.mocked(useAuthStore).mockImplementation((selector) => selector({ user: null, logout: vi.fn() } as never));

    const { container } = renderAvatar();

    expect(container).toBeEmptyDOMElement();
  });
});
