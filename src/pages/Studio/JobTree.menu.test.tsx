import { describe, expect, it } from "vitest";

import i18n from "@/i18n";
import type { JobTreeNode } from "@/types/job";

import { buildNodeMenuItems } from "./nodeMenu";

const t = i18n.getFixedT("en");
const keys = (node: JobTreeNode) =>
  (buildNodeMenuItems(node, t) ?? []).map((i) => (i && "key" in i ? i.key : undefined));

describe("buildNodeMenuItems subgroup gating", () => {
  it("top-level group offers addSubgroup", () => {
    expect(keys({ id: "g", name: "g", kind: "group", pid: "" })).toContain("addSubgroup");
  });
  it("subgroup does NOT offer addSubgroup", () => {
    expect(keys({ id: "s", name: "s", kind: "group", pid: "g" })).not.toContain("addSubgroup");
  });
});

describe("definition detail links", () => {
  it("offers a link for persisted tasks and workflows only", () => {
    expect(keys({ id: "task-1", refId: 1, name: "Task", kind: "task", pid: "g" })).toContain("copyDetailLink");
    expect(keys({ id: "flow-2", refId: 2, name: "Flow", kind: "workflow", pid: "g" })).toContain("copyDetailLink");
    expect(keys({ id: "draft", name: "Draft", kind: "task", pid: "g" })).not.toContain("copyDetailLink");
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

  it("has no tree actions after soft deletion", () => {
    expect(keys({ ...task, lifecycleStatus: "DELETE" })).toEqual([]);
  });
});
