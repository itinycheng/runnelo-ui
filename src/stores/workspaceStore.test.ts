import { beforeEach, describe, expect, it } from "vitest";

import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import { STORAGE_KEYS } from "@/constants/storage";

import { useJobStore } from "./jobStore";
import { useWorkspaceStore } from "./workspaceStore";

describe("workspaceStore", () => {
  beforeEach(() => {
    queryClient.clear();
    localStorage.clear();
    useWorkspaceStore.setState({ currentId: 1, workspaces: [], loading: false, loaded: false });
    useJobStore.setState({
      treeData: [{ id: "job:1", name: "job", kind: "task", pid: "legacy:definitions" }],
      selectedNode: { id: "job:1", name: "job", kind: "task", pid: "legacy:definitions" },
      openTabs: [{ key: "job:1", node: { id: "job:1", name: "job", kind: "task", pid: "" } }],
      activeTabKey: "job:1",
    });
  });

  it("switches tenant context without a full-page reload and clears Studio state", () => {
    useWorkspaceStore.getState().setCurrent(2);

    expect(useWorkspaceStore.getState().currentId).toBe(2);
    expect(localStorage.getItem(STORAGE_KEYS.workspaceId)).toBe("2");
    expect(useJobStore.getState().treeData).toEqual([]);
    expect(useJobStore.getState().openTabs).toEqual([]);
    expect(useJobStore.getState().activeTabKey).toBeNull();
  });

  it("evicts departed workspace data without removing fresh data when switching back", async () => {
    const firstWorkspace = queryKeys.dashboard(1);
    const secondWorkspace = queryKeys.dashboard(2);
    const { setCurrent } = useWorkspaceStore.getState();
    queryClient.setQueryData(firstWorkspace, "old data");
    queryClient.setQueryData(secondWorkspace, "other workspace data");

    setCurrent(2);
    setCurrent(1);
    queryClient.setQueryData(firstWorkspace, "fresh data");
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    expect(queryClient.getQueryData(secondWorkspace)).toBeUndefined();
    expect(queryClient.getQueryData(firstWorkspace)).toBe("fresh data");
  });
});
