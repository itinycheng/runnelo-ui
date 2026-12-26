import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAuthPermissions, useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { AuthState } from "@/types/auth";

import AuthGuard from "./AuthGuard";
import { LegacyWorkspaceRoute, WorkspaceRoute } from "./WorkspaceRoute";

vi.mock("@/stores/authStore", () => ({
  useAuthStore: vi.fn(),
  useAuthPermissions: vi.fn(),
}));

function LocationProbe() {
  const { pathname, search } = useLocation();
  return <output data-testid="location">{pathname + search}</output>;
}

function renderGuard(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LocationProbe />
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route path="/403" element={<div>Forbidden Page</div>} />
        <Route path="/no-workspace" element={<div>No Workspace</div>} />
        <Route
          path="/w/:workspaceId/*"
          element={
            <AuthGuard>
              <WorkspaceRoute>
                <div>Protected</div>
              </WorkspaceRoute>
            </AuthGuard>
          }
        />
        <Route
          path="*"
          element={
            <AuthGuard>
              <LegacyWorkspaceRoute />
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
    useWorkspaceStore.getState().reset();
    useWorkspaceStore.setState({
      workspaces: [
        { id: 1, name: "Shared", type: "SHARED", createTime: "", status: "ENABLE" },
        { id: 2, name: "Personal", type: "PERSONAL", createTime: "", status: "ENABLE" },
      ],
    });
    vi.mocked(useAuthPermissions).mockReturnValue([]);
  });

  it("redirects to /login when there is no token", () => {
    mockSession({ token: null, isAuthenticated: false });

    renderGuard("/dashboard");

    expect(screen.getByText("Login Page")).toBeInTheDocument();
  });

  it("redirects to /403 when the loaded user lacks the route's permission", () => {
    mockSession({});

    renderGuard("/w/1/admin/users");

    expect(screen.getByText("403")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/w/1/admin/users");
  });

  it("renders children when effective permissions include the route's permission", () => {
    mockSession({});
    vi.mocked(useAuthPermissions).mockReturnValue(["WORKSPACE_VIEW"]);

    renderGuard("/dashboard");

    expect(screen.getByText("Protected")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/w/1/dashboard");
  });

  it("waits for the saved session to be verified before rendering a protected page", () => {
    const restoreSession = vi.fn(() => new Promise<void>(() => {}));
    mockSession({ isAuthenticated: false, restoreSession });

    renderGuard("/w/1/admin/users");

    expect(restoreSession).toHaveBeenCalledOnce();
    expect(screen.getByTestId("loading-fullpage")).toBeInTheDocument();
    expect(screen.queryByText("Protected")).not.toBeInTheDocument();
  });

  it("shows the no-workspace page when a verified session has no selection", () => {
    mockSession({});
    useWorkspaceStore.setState({ workspaces: [] });

    renderGuard("/dashboard");

    expect(screen.getByText("No Workspace")).toBeInTheDocument();
  });
  it("uses an eligible workspace from a legacy Studio link before mounting the page", () => {
    mockSession({});
    vi.mocked(useAuthPermissions).mockReturnValue(["TASK_VIEW"]);

    renderGuard("/studio?definition=job%3A42&workspace=2");

    expect(screen.getByText("Protected")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/w/2/studio?definition=job%3A42");
    expect(useWorkspaceStore.getState().currentId).toBe(2);
  });

  it.each(["/w/99/studio", "/w/bad/studio", "/w/2/query"])("does not mount a scoped page for %s", (path) => {
    mockSession({});
    vi.mocked(useAuthPermissions).mockReturnValue(["TASK_VIEW"]);

    renderGuard(path);

    expect(screen.getByText("403")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent(path);
    expect(screen.queryByText("Protected")).not.toBeInTheDocument();
  });
});
