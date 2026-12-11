import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAuthPermissions, useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { AuthState } from "@/types/auth";

import AuthGuard from "./AuthGuard";

vi.mock("@/stores/authStore", () => ({
  useAuthStore: vi.fn(),
  useAuthPermissions: vi.fn(),
}));

function renderGuard(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route path="/403" element={<div>Forbidden Page</div>} />
        <Route path="/no-workspace" element={<div>No Workspace</div>} />
        <Route
          path="*"
          element={
            <AuthGuard>
              <div>Protected</div>
            </AuthGuard>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

function mockSession(state: Partial<AuthState>) {
  vi.mocked(useAuthStore).mockImplementation((selector) =>
    selector({ token: "t", isAuthenticated: true, ...state } as AuthState),
  );
}

describe("AuthGuard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useWorkspaceStore.setState({ currentId: 1 });
    vi.mocked(useAuthPermissions).mockReturnValue([]);
  });

  it("redirects to /login when there is no token", () => {
    mockSession({ token: null, isAuthenticated: false });

    renderGuard("/dashboard");

    expect(screen.getByText("Login Page")).toBeInTheDocument();
  });

  it("redirects to /403 when the loaded user lacks the route's permission", () => {
    mockSession({});

    renderGuard("/admin/users");

    expect(screen.getByText("Forbidden Page")).toBeInTheDocument();
  });

  it("renders children when effective permissions include the route's permission", () => {
    mockSession({});
    vi.mocked(useAuthPermissions).mockReturnValue(["WORKSPACE_VIEW"]);

    renderGuard("/dashboard");

    expect(screen.getByText("Protected")).toBeInTheDocument();
  });

  it("waits for the saved session to be verified before rendering a protected page", () => {
    const restoreSession = vi.fn(() => new Promise<void>(() => {}));
    mockSession({ isAuthenticated: false, restoreSession });

    renderGuard("/admin/users");

    expect(restoreSession).toHaveBeenCalledOnce();
    expect(screen.getByTestId("loading-fullpage")).toBeInTheDocument();
    expect(screen.queryByText("Protected")).not.toBeInTheDocument();
  });

  it("shows the no-workspace page when a verified session has no selection", () => {
    mockSession({});
    useWorkspaceStore.setState({ currentId: null });

    renderGuard("/dashboard");

    expect(screen.getByText("No Workspace")).toBeInTheDocument();
  });
});
