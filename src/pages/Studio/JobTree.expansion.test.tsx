import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { getJobGroups, getJobsByGroup, hasDefinitionFilters, restoreTreeNode, searchJobs } from "@/api/job";
import { useAuthStore } from "@/stores/authStore";
import { useJobStore } from "@/stores/jobStore";
import type { JobTreeNode } from "@/types/job";

import JobTree from "./JobTree";

vi.mock("@/api/job");

beforeEach(() => {
  vi.resetAllMocks();
  // Let Ant Design keep its transition rows mounted between clicks in jsdom.
  vi.stubGlobal("AnimationEvent", Event);
  vi.stubGlobal("TransitionEvent", Event);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("opens a deleted workflow and restores it from the filtered Explorer", async () => {
  const flow: JobTreeNode = {
    id: "flow:19",
    refId: 19,
    name: "Deleted flow",
    kind: "workflow",
    pid: "root",
    lifecycleStatus: "DELETE",
  };
  const group: JobTreeNode = { id: "root", name: "Definitions", kind: "group", pid: "", children: [flow] };
  vi.mocked(hasDefinitionFilters).mockReturnValue(true);
  vi.mocked(searchJobs).mockResolvedValueOnce([group]).mockResolvedValueOnce([]);
  vi.mocked(restoreTreeNode).mockResolvedValue(undefined);
  useAuthStore.setState({ user: { username: "editor", roles: { global: "DEVELOPER" }, avatar: null } });
  useJobStore.setState({ treeData: [], selectedNode: null, openTabs: [], activeTabKey: null });

  render(<JobTree filters={{ status: "DELETE" }} />);
  fireEvent.click(await screen.findByText(flow.name));
  expect(useJobStore.getState().activeTabKey).toBe(flow.id);

  fireEvent.click(screen.getByLabelText("Actions: Deleted flow"));
  fireEvent.click(await screen.findByText("Restore"));
  await waitFor(() => expect(screen.queryByText(flow.name)).not.toBeInTheDocument());
  expect(restoreTreeNode).toHaveBeenCalledWith(flow.id);
  expect(useJobStore.getState().openTabs[0]?.node.lifecycleStatus).toBe("OFFLINE");
});

it("renders each visible row once when a nested folder is toggled during a quick reopen", async () => {
  const task: JobTreeNode = { id: "task", name: "Daily report", kind: "task", pid: "reports" };
  const folder: JobTreeNode = {
    id: "reports",
    name: "Reports",
    kind: "group",
    pid: "root",
    children: [task],
  };
  const root: JobTreeNode = { id: "root", name: "Definitions", kind: "group", pid: "", children: [folder] };
  vi.mocked(getJobGroups).mockResolvedValue([root, { id: "archive", name: "Archive", kind: "group", pid: "" }]);
  vi.mocked(getJobsByGroup).mockImplementation((id) => Promise.resolve(id === root.id ? [folder] : [task]));

  render(<JobTree />);
  await screen.findByText(root.name);
  vi.useFakeTimers();
  const clickFolder = (name: string) => fireEvent.click(screen.getByText(name));
  const settle = async () => {
    await act(() => vi.advanceTimersByTimeAsync(100));
    await act(() => vi.advanceTimersByTimeAsync(600));
  };

  clickFolder(root.name);
  await settle();
  clickFolder(folder.name);
  await settle();
  clickFolder(root.name);
  await settle();
  expect(screen.queryByText(folder.name)).toBeNull();

  clickFolder(root.name);
  expect(screen.getByText(task.name)).toBeInTheDocument();
  clickFolder(folder.name);

  expect(screen.getAllByText(root.name)).toHaveLength(1);
  expect(screen.getAllByText(folder.name)).toHaveLength(1);
  expect(screen.queryByText(task.name)).toBeNull();
});
