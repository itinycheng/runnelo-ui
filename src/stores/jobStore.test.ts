import { beforeEach, describe, expect, it, vi } from "vitest";

import * as jobApi from "@/api/job";
import * as jobFlowApi from "@/api/jobFlow";
import { requireDefined } from "@/test/requireDefined";
import type { JobInfo } from "@/types/entities";

import { findNodeById, useJobStore } from "./jobStore";

vi.mock("@/api/job");
vi.mock("@/api/jobFlow");

it("keeps a restored task offline when its open draft is saved", async () => {
  const node = { id: "job:19", refId: 19, name: "Task", kind: "task", pid: "", lifecycleStatus: "DELETE" } as const;
  const draft: JobInfo = {
    id: 19,
    name: "Edited task",
    type: "SHELL",
    execMode: "BATCH",
    routeUrl: [1],
    status: "DELETE",
  };
  vi.mocked(jobApi.restoreTreeNode).mockResolvedValueOnce(undefined);
  vi.mocked(jobApi.updateJobInfo).mockResolvedValueOnce({ ...draft, status: "OFFLINE" });
  useJobStore.setState({
    treeData: [node],
    openTabs: [{ key: node.id, node }],
    activeTabKey: node.id,
    selectedNode: node,
  });

  const store = useJobStore.getState();
  const restore = store.restoreNode(node);
  await store.saveJobInfo(node.id, draft);
  await restore;

  expect(jobApi.updateJobInfo).toHaveBeenLastCalledWith({ ...draft, status: "OFFLINE" });
  expect(useJobStore.getState().openTabs[0]?.node.lifecycleStatus).toBe("OFFLINE");
});

describe("jobStore jobInfo actions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("keeps task parameters on JobInfo with the real backend adapter", async () => {
    const task = {
      id: 19,
      name: "Task",
      type: "SHELL" as const,
      execMode: "BATCH" as const,
      routeUrl: [1],
      params: { region: "west" },
      config: { type: "SHELL" as const, retryTimes: 0, retryInterval: "5s", timeout: "60s" },
    };
    vi.mocked(jobApi.getJobInfo).mockResolvedValue(task);
    vi.mocked(jobApi.updateJobInfo).mockResolvedValue({ ...task, params: { region: "east" } });
    useJobStore.setState({ treeData: [{ id: "job:19", refId: 19, name: "Task", kind: "task", pid: "g-1" }] });

    const settings = await useJobStore.getState().loadJobFlow("job:19");
    expect(settings?.params).toEqual({ region: "west" });
    await useJobStore.getState().saveJobFlow("job:19", { ...requireDefined(settings), params: { region: "east" } });

    expect(jobApi.updateJobInfo).toHaveBeenCalledWith({ ...task, params: { region: "east" } });
    expect(jobFlowApi.updateJobFlow).not.toHaveBeenCalled();
  });

  it("adds a saved draft to its chosen folder and reuses its original tab on reopen", async () => {
    const draft = {
      name: "n",
      type: "SHELL" as const,
      execMode: "BATCH" as const,
      routeUrl: [1],
    };
    const saved = { ...draft, id: 9 };
    vi.mocked(jobApi.createJobInfo).mockResolvedValue(saved);
    vi.mocked(jobApi.updateJobInfo).mockResolvedValue(saved);
    useJobStore.setState({ treeData: [{ id: "g-1", name: "Group", kind: "group", pid: "" }], openTabs: [] });
    useJobStore.getState().openTab({ id: "draft:1", name: draft.name, kind: "task", jobType: draft.type, pid: "g-1" });
    const [tab] = useJobStore.getState().openTabs;
    expect(findNodeById(useJobStore.getState().treeData, requireDefined(tab).key)).toBeNull();

    await useJobStore.getState().saveJobInfo(requireDefined(tab).key, draft);
    expect(jobApi.createJobInfo).toHaveBeenCalledExactlyOnceWith(draft, "g-1");
    const node = requireDefined(findNodeById(useJobStore.getState().treeData, "job:9"));
    expect(node).toMatchObject({ pid: "g-1", refId: 9, jobType: "SHELL" });
    await useJobStore.getState().selectNode(node);
    expect(useJobStore.getState().openTabs).toHaveLength(1);
    expect(useJobStore.getState().activeTabKey).toBe(requireDefined(tab).key);
    await useJobStore.getState().saveJobInfo(requireDefined(tab).key, saved);
    expect(jobApi.updateJobInfo).toHaveBeenCalledExactlyOnceWith(saved);
  });
});

describe("jobStore group/leaf backend wiring", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reuses an open tab when a deep link and tree node reference the same definition", async () => {
    const linked = { id: "job:19", refId: 19, name: "Task", kind: "task" as const, pid: "" };
    const treeNode = { ...linked, id: "task-placement-19", pid: "g-1" };
    useJobStore.setState({ openTabs: [{ key: linked.id, node: linked }], activeTabKey: linked.id });

    await useJobStore.getState().selectNode(treeNode);

    expect(useJobStore.getState().openTabs).toHaveLength(1);
    expect(useJobStore.getState().activeTabKey).toBe(linked.id);
  });

  it("closes a linked tab when its tree placement is deleted", () => {
    const linked = { id: "job:19", refId: 19, name: "Task", kind: "task" as const, pid: "" };
    const placement = { ...linked, id: "task-placement-19", pid: "g-1" };
    useJobStore.setState({
      treeData: [{ id: "g-1", name: "Group", kind: "group", pid: "", children: [placement] }],
      openTabs: [{ key: linked.id, node: linked }],
      activeTabKey: linked.id,
      selectedNode: linked,
    });

    useJobStore.getState().removeNode(placement.id);

    expect(useJobStore.getState().openTabs).toEqual([]);
    expect(useJobStore.getState().selectedNode).toBeNull();
  });

  it("adds a new root folder beside the existing root folders", async () => {
    vi.mocked(jobApi.createJobGroup).mockResolvedValue("g-new");
    useJobStore.setState({ treeData: [{ id: "g-existing", name: "Existing", kind: "group", pid: "" }] });
    await useJobStore.getState().createGroup("G", "");
    expect(jobApi.createJobGroup).toHaveBeenCalledWith({ name: "G", pid: "" });
    expect(useJobStore.getState().treeData.map(({ id, pid }) => [id, pid])).toEqual([
      ["g-existing", ""],
      ["g-new", ""],
    ]);
  });

  it("opens a newly created workflow offline", async () => {
    vi.mocked(jobFlowApi.createJobFlow).mockResolvedValue(17);
    useJobStore.setState({
      treeData: [{ id: "legacy:definitions", name: "Definitions", kind: "group", pid: "", children: [] }],
      openTabs: [],
      activeTabKey: null,
      selectedNode: null,
    });

    await useJobStore.getState().createWorkflow("daily-etl", "legacy:definitions", "JOB_FLOW");

    expect(jobFlowApi.createJobFlow).toHaveBeenCalledWith(
      {
        name: "daily-etl",
        type: "JOB_FLOW",
        config: { parallelism: 1 },
        timeout: { enable: false },
      },
      "legacy:definitions",
    );
    const node = useJobStore.getState().selectedNode;
    expect(node).toMatchObject({
      id: "flow:17",
      refId: 17,
      name: "daily-etl",
      kind: "workflow",
      lifecycleStatus: "OFFLINE",
    });
    expect(useJobStore.getState().activeTabKey).toBe("flow:17");
  });

  it("deleteNode routes groups to deleteJobGroup and leaves to deleteTreeNode", async () => {
    vi.mocked(jobApi.deleteJobGroup).mockResolvedValue(true);
    vi.mocked(jobApi.deleteTreeNode).mockResolvedValue(true);
    useJobStore.setState({
      treeData: [
        { id: "g1", name: "g", kind: "group", pid: "", children: [{ id: "l1", name: "l", kind: "task", pid: "g1" }] },
      ],
      openTabs: [],
      activeTabKey: null,
      selectedNode: null,
    });
    await useJobStore.getState().deleteNode({ id: "l1", name: "l", kind: "task", pid: "g1" });
    expect(jobApi.deleteTreeNode).toHaveBeenCalledWith("l1");
    await useJobStore.getState().deleteNode({ id: "g1", name: "g", kind: "group", pid: "" });
    expect(jobApi.deleteJobGroup).toHaveBeenCalledWith("g1");
  });

  it("renameNode routes group nodes to renameJobGroup and updates the tree", async () => {
    vi.mocked(jobApi.renameJobGroup).mockResolvedValue("g1");
    useJobStore.setState({
      treeData: [{ id: "g1", name: "g", kind: "group", pid: "", children: [] }],
      openTabs: [],
      activeTabKey: null,
      selectedNode: null,
    });
    await useJobStore.getState().renameNode({ id: "g1", name: "g", kind: "group", pid: "" }, "g-renamed");
    expect(jobApi.renameJobGroup).toHaveBeenCalledWith({ id: "g1", name: "g-renamed" });
    expect(jobApi.renameTreeNode).not.toHaveBeenCalled();
    expect(useJobStore.getState().treeData.find((n) => n.id === "g1")?.name).toBe("g-renamed");
  });

  it("renameNode routes leaf nodes to renameTreeNode and updates the tree", async () => {
    vi.mocked(jobApi.renameTreeNode).mockResolvedValue("l1");
    useJobStore.setState({
      treeData: [{ id: "l1", name: "l", kind: "task", pid: "" }],
      openTabs: [],
      activeTabKey: null,
      selectedNode: null,
    });
    await useJobStore.getState().renameNode({ id: "l1", name: "l", kind: "task", pid: "" }, "l-renamed");
    expect(jobApi.renameTreeNode).toHaveBeenCalledWith({ id: "l1", name: "l-renamed" });
    expect(jobApi.renameJobGroup).not.toHaveBeenCalled();
    expect(useJobStore.getState().treeData.find((n) => n.id === "l1")?.name).toBe("l-renamed");
  });

  it("createGroup leaves the tree unmutated when the backend call rejects", async () => {
    vi.mocked(jobApi.createJobGroup).mockRejectedValue(new Error("x"));
    useJobStore.setState({ treeData: [] });
    await expect(useJobStore.getState().createGroup("G", "")).rejects.toThrow();
    expect(useJobStore.getState().treeData).toEqual([]);
  });
});
