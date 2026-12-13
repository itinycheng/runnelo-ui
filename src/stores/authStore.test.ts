import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as authApi from "@/api/auth";
import { getAllWorkspaces } from "@/api/workspace";
import { STORAGE_KEYS } from "@/constants/storage";

import { useAuthPermissions, useAuthStore } from "./authStore";
import { useWorkspaceStore } from "./workspaceStore";

vi.mock("@/api/auth");
vi.mock("@/api/workspace");

const workspace = (id: number) => ({
  id,
  name: `ws-${String(id)}`,
  status: "ENABLE" as const,
  createdAt: "2026-01-01",
});
const user = { username: "user", roles: {} };

describe("authStore", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useAuthStore.getState().clearSession();
    localStorage.clear();
    vi.mocked(authApi.getUserInfo).mockResolvedValue(user);
    vi.mocked(getAllWorkspaces).mockResolvedValue([workspace(1), workspace(2), workspace(3)]);
  });

  it("login stores the token, sets the resolved workspace, and loads the user", async () => {
    vi.mocked(authApi.login).mockResolvedValue({ token: "tok-1", workspaceId: 2 });
    vi.mocked(authApi.getUserInfo).mockResolvedValue({
      username: "admin",
      roles: { global: "SUPER_ADMIN", workspaces: {} },
      status: "NORMAL",
    });

    await useAuthStore.getState().login("admin", "123456");

    expect(authApi.login).toHaveBeenCalledWith({ username: "admin", password: "123456" });
    expect(useAuthStore.getState().token).toBe("tok-1");
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user?.username).toBe("admin");
    expect(useWorkspaceStore.getState().currentId).toBe(2);
    expect(localStorage.getItem(STORAGE_KEYS.token)).toBe("tok-1");
    expect(localStorage.getItem(STORAGE_KEYS.workspaceId)).toBe("2");
  });

  it("leaves the default to the server when a different user signs in", async () => {
    vi.mocked(authApi.login)
      .mockResolvedValueOnce({ token: "tok-1", workspaceId: 1 })
      .mockResolvedValueOnce({ token: "tok-2", workspaceId: null });
    vi.mocked(authApi.getUserInfo)
      .mockResolvedValueOnce(user)
      .mockResolvedValueOnce({ ...user, username: "other" });
    const { login } = useAuthStore.getState();

    await login("user", "password");
    useWorkspaceStore.getState().setCurrent(2);
    await login("other", "password");

    expect(authApi.login).toHaveBeenLastCalledWith({ username: "other", password: "password" });
    expect(useWorkspaceStore.getState().currentId).toBeNull();
  });

  it("clears a previous workspace and stays signed in when the new account has no workspaces", async () => {
    useWorkspaceStore.getState().setCurrent(3);
    vi.mocked(authApi.login).mockResolvedValue({ token: "tok-1", workspaceId: null });
    vi.mocked(getAllWorkspaces).mockResolvedValue([]);

    await useAuthStore.getState().login("admin", "123456");

    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useWorkspaceStore.getState().loaded).toBe(true);
    expect(useWorkspaceStore.getState().currentId).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.workspaceId)).toBeNull();
  });

  it("does not publish a token when the profile returns a locked-account error", async () => {
    vi.mocked(authApi.login).mockResolvedValue({ token: "pending-token", workspaceId: 2 });
    vi.mocked(authApi.getUserInfo).mockRejectedValue(Object.assign(new Error("User is locked"), { code: 10031 }));

    await expect(useAuthStore.getState().login("user", "123456")).rejects.toMatchObject({ code: 10031 });

    expect(authApi.getUserInfo).toHaveBeenCalledWith("pending-token", true);
    expect(getAllWorkspaces).not.toHaveBeenCalled();
    expect(useAuthStore.getState()).toMatchObject({ token: null, user: null, isAuthenticated: false });
    expect(localStorage.getItem(STORAGE_KEYS.token)).toBeNull();
    expect(useWorkspaceStore.getState().currentId).toBeNull();
  });

  it("keeps the session unpublished if the workspace request fails after a successful profile", async () => {
    vi.mocked(authApi.login).mockResolvedValue({ token: "pending-token", workspaceId: 2 });
    vi.mocked(getAllWorkspaces).mockRejectedValue(new Error("Workspace request failed"));

    await expect(useAuthStore.getState().login("user", "123456")).rejects.toThrow("Workspace request failed");

    expect(useAuthStore.getState()).toMatchObject({ token: null, user: null, isAuthenticated: false });
    expect(localStorage.getItem(STORAGE_KEYS.token)).toBeNull();
  });

  it("restores a saved session once and leaves an inaccessible workspace unselected", async () => {
    useAuthStore.setState({ token: "saved-token" });
    useWorkspaceStore.getState().setCurrent(99);
    const { restoreSession } = useAuthStore.getState();

    await Promise.all([restoreSession(), restoreSession()]);

    expect(authApi.getUserInfo).toHaveBeenCalledTimes(1);
    expect(getAllWorkspaces).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState()).toMatchObject({ token: "saved-token", user, isAuthenticated: true });
    expect(useWorkspaceStore.getState().currentId).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.workspaceId)).toBeNull();
  });

  it("restores the active workspace for a saved session", async () => {
    useAuthStore.setState({ token: "saved-token" });
    useWorkspaceStore.getState().setCurrent(2);

    await useAuthStore.getState().restoreSession();

    expect(useWorkspaceStore.getState().currentId).toBe(2);
  });

  it("derives only view permissions from verified membership for legacy profiles", async () => {
    vi.mocked(authApi.login).mockResolvedValue({ token: "legacy-token", workspaceId: 2 });
    vi.mocked(authApi.getUserInfo).mockResolvedValue({ ...user, legacyWorkspaceAccess: true });

    await useAuthStore.getState().login("user", "123456");

    expect(renderHook(useAuthPermissions).result.current).toEqual(["WORKSPACE_VIEW", "TASK_VIEW"]);
  });

  it("completes an SSO callback through the same local session setup", async () => {
    vi.mocked(authApi.login).mockResolvedValue({ token: "sso-token", workspaceId: 3 });
    vi.mocked(authApi.getUserInfo).mockResolvedValue({
      username: "sso-user",
      roles: { workspaces: { 3: "VIEWER" } },
    });

    await useAuthStore.getState().loginSso({ code: "code-1", state: "state-1" });

    expect(authApi.login).toHaveBeenCalledWith({ code: "code-1", state: "state-1" });
    expect(useAuthStore.getState().token).toBe("sso-token");
    expect(useWorkspaceStore.getState().currentId).toBe(3);
  });

  it("loadUserInfo fetches and persists the current user", async () => {
    vi.mocked(authApi.getUserInfo).mockResolvedValue({
      username: "user",
      roles: { workspaces: { 1: "VIEWER" } },
      status: "NORMAL",
    });

    await useAuthStore.getState().loadUserInfo();

    expect(useAuthStore.getState().user?.username).toBe("user");
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.user) ?? "null")).toEqual({
      username: "user",
      roles: { workspaces: { 1: "VIEWER" } },
      status: "NORMAL",
    });
  });

  it("logout calls the API with the current token, then clears the session and workspace", async () => {
    useAuthStore.setState({
      token: "tok-1",
      user: { username: "admin", roles: { global: "SUPER_ADMIN" } },
      isAuthenticated: true,
    });
    localStorage.setItem(STORAGE_KEYS.token, "tok-1");
    localStorage.setItem(STORAGE_KEYS.user, "{}");
    localStorage.setItem(STORAGE_KEYS.workspaceId, "2");
    useWorkspaceStore.setState({
      currentId: 2,
      workspaces: [{ id: 2, name: "ws-2", status: "ENABLE", createdAt: "2026-01-01" }],
    });
    vi.mocked(authApi.logout).mockResolvedValue({ redirectUrl: "" });

    await expect(useAuthStore.getState().logout()).resolves.toBeUndefined();

    expect(authApi.logout).toHaveBeenCalledWith("tok-1");
    expect(authApi.logout).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().token).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(localStorage.getItem(STORAGE_KEYS.token)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.user)).toBeNull();
    // Fix 1: logout must also clear the workspace, otherwise the next user on
    // a shared browser inherits the previous user's stale workspaceId.
    expect(localStorage.getItem(STORAGE_KEYS.workspaceId)).toBeNull();
    expect(useWorkspaceStore.getState().currentId).toBeNull();
    expect(useWorkspaceStore.getState().workspaces).toEqual([]);
  });

  it("returns the identity-provider logout URL", async () => {
    useAuthStore.setState({ token: "tok-1", user: null, isAuthenticated: true });
    vi.mocked(authApi.logout).mockResolvedValue({ redirectUrl: "https://idp.example/logout" });

    await expect(useAuthStore.getState().logout()).resolves.toBe("https://idp.example/logout");
  });

  it("logout still clears the local session and workspace even if the API call rejects", async () => {
    useAuthStore.setState({ token: "tok-1", user: null, isAuthenticated: true });
    localStorage.setItem(STORAGE_KEYS.workspaceId, "2");
    useWorkspaceStore.setState({
      currentId: 2,
      workspaces: [{ id: 2, name: "ws-2", status: "ENABLE", createdAt: "2026-01-01" }],
    });
    vi.mocked(authApi.logout).mockRejectedValue(new Error("network"));

    await expect(useAuthStore.getState().logout()).rejects.toThrow("network");

    expect(useAuthStore.getState().token).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(localStorage.getItem(STORAGE_KEYS.workspaceId)).toBeNull();
    expect(useWorkspaceStore.getState().currentId).toBeNull();
  });
});
