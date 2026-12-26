import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ConfigProvider } from "antd";
import enUS from "antd/locale/en_US";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as adminApi from "@/api/admin";
import { useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { ManagedUser } from "@/types/admin";

import UserList from "./UserList";
import { buildWorkspaceRoles } from "./workspaceRoles";

vi.mock("@/api/admin");

const USER: ManagedUser = {
  id: "1",
  username: "alice",
  email: "a@x.com",
  roles: { workspaces: { 1: "OPERATOR", 2: "DEVELOPER", 99: "VIEWER" } },
  status: "NORMAL",
  createTime: "",
};

beforeEach(() => {
  useAuthStore.setState({ user: { username: "admin", avatar: null, roles: { global: "SUPER_ADMIN" } } });
  useWorkspaceStore.setState({
    currentId: 1,
    workspaces: [
      { id: 1, name: "Legacy Shared", status: "ENABLE", createTime: "" },
      { id: 2, name: "Personal", type: "PERSONAL", status: "ENABLE", createTime: "" },
      { id: 3, name: "Another Shared", type: "SHARED", status: "ENABLE", createTime: "" },
    ],
  });
  vi.mocked(adminApi.getUsers).mockResolvedValue({ data: [USER], total: 1, page: 1, pageSize: 10 });
  vi.mocked(adminApi.updateUser).mockResolvedValue(1);
  vi.mocked(adminApi.updateUserRoles).mockResolvedValue(1);
});

describe("UserList", () => {
  it("shows Shared assignments and choices and revokes only the removed Shared grant", async () => {
    render(
      <ConfigProvider locale={enUS}>
        <UserList />
      </ConfigProvider>,
    );

    await screen.findByText("alice");
    fireEvent.click(screen.getByLabelText("Edit"));
    await screen.findByTestId("user-form");
    expect(screen.getAllByLabelText("minus-circle")).toHaveLength(1);
    expect(screen.getByText("Legacy Shared")).toBeInTheDocument();

    const [workspaceSelect] = screen.getAllByRole("combobox").filter((field) => field.id.includes("workspaceId"));
    if (!workspaceSelect) throw new Error("Workspace picker missing");
    fireEvent.mouseDown(workspaceSelect);
    expect(await screen.findAllByText("Another Shared")).not.toHaveLength(0);
    expect(screen.queryByText("Personal")).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("minus-circle"));
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    await waitFor(() => {
      expect(adminApi.updateUserRoles).toHaveBeenCalledWith("1", { workspaces: { 1: null } });
    });
  });

  it("drops submitted entries outside the Shared choices", () => {
    expect(
      buildWorkspaceRoles(
        [
          { workspaceId: 1, role: "ADMIN" },
          { workspaceId: 2, role: "OPERATOR" },
          { workspaceId: 99, role: "VIEWER" },
        ],
        new Set([1]),
      ),
    ).toEqual({ 1: "ADMIN" });
  });
});
