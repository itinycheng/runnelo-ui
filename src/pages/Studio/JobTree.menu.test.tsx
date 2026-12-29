import { describe, expect, it } from "vitest";

import { DEFINITIONS_ROOT_ID } from "@/api/job";
import i18n from "@/i18n";
import type { JobTreeNode } from "@/types/job";

import { buildNodeMenuItems } from "./nodeMenu";

const t = i18n.getFixedT("en");
const keys = (node: JobTreeNode) =>
  (buildNodeMenuItems(node, t) ?? []).map((i) => (i && "key" in i ? i.key : undefined));

describe("buildNodeMenuItems subgroup gating", () => {
  it("offers one creation action in the definitions root only to editors", () => {
    const root = { id: DEFINITIONS_ROOT_ID, name: "Definitions", kind: "group" as const, pid: "" };
    expect(keys(root)).toEqual(["create"]);
    expect(buildNodeMenuItems(root, t, false)).toEqual([]);
  });

  it("top-level group offers addSubgroup", () => {
    expect(keys({ id: "g", name: "g", kind: "group", pid: "" })).toContain("addSubgroup");
  });
  it("subgroup does NOT offer addSubgroup", () => {
    expect(keys({ id: "s", name: "s", kind: "group", pid: "g" })).not.toContain("addSubgroup");
  });
});

describe("workflow menu", () => {
  const workflow = { id: "flow:2", refId: 2, name: "Flow", kind: "workflow" as const, pid: "g" };

  it("groups execution controls, workflow actions, and deletion in order", () => {
    expect(keys({ ...workflow, lifecycleStatus: "ONLINE" })).toEqual([
      "runOnce",
      undefined,
      "offline",
      "startSchedule",
      undefined,
      "copy",
      "move",
      "copyShareCard",
      undefined,
      "delete",
    ]);
  });

  it("keeps stop scheduling available and hides delete while scheduling", () => {
    const actions = keys({ ...workflow, lifecycleStatus: "SCHEDULING" });
    expect(actions.slice(0, 3)).toEqual(["runOnce", undefined, "stopSchedule"]);
    expect(actions).not.toContain("delete");
  });

  it("starts with Online for an offline flow", () => {
    const actions = keys({ ...workflow, lifecycleStatus: "OFFLINE" });
    expect(actions[0]).toBe("online");
    expect(actions).not.toContain("runOnce");
  });

  it("offers restore and copy for deleted workflows with edit permission", () => {
    const deleted = { ...workflow, lifecycleStatus: "DELETE" as const };
    expect(keys(deleted)).toEqual(["restore", "copy"]);
    expect(buildNodeMenuItems(deleted, t, false)).toEqual([]);
  });
});

describe("task lifecycle menu", () => {
  const task = { id: "job:3", refId: 3, name: "Task", kind: "task" as const, pid: "g" };

  it("offers only valid transitions for each visible state", () => {
    expect(keys({ ...task, lifecycleStatus: "OFFLINE" })).toContain("online");
    expect(keys({ ...task, lifecycleStatus: "ONLINE" })).toContain("offline");
    expect(keys({ ...task, lifecycleStatus: "SCHEDULING" })).toContain("stopSchedule");
    expect(keys({ ...task, lifecycleStatus: "SCHEDULING" })).not.toContain("delete");
  });

  it("offers restore after soft deletion", () => {
    expect(keys({ ...task, lifecycleStatus: "DELETE" })).toEqual(["restore"]);
  });
});
