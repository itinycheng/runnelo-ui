import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { setupServer } from "msw/node";
import { workflowHandlers } from "@/mocks/handlers/job";
import { jobFlowHandlers } from "@/mocks/handlers/jobFlow";
import { jobTreeStore } from "@/mocks/data/jobTree";
import { deleteTreeNode, getDeletedDefinitions, getJobsByGroup, restoreTreeNode, searchJobs } from "./job";

const server = setupServer(...workflowHandlers, ...jobFlowHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());

describe("searchJobs", () => {
  it("includes definitions after the first legacy page", async () => {
    const tasks = [...jobTreeStore.values()].filter((node) => node.kind === "task");
    const workflows = [...jobTreeStore.values()].filter((node) => node.kind === "workflow");
    const laterNode = (tasks.length > 1_000 ? tasks : workflows)[1_000];
    const listed = await getJobsByGroup("legacy:definitions");

    expect(listed.some((node) => node.kind === laterNode.kind && node.refId === laterNode.refId)).toBe(true);
  });

  it("matches backend JobType values case-sensitively against seeded tree nodes", async () => {
    const results = await searchJobs({ types: ["FLINK_SQL"] });
    const allChildren = results.flatMap((group) => group.children ?? []);
    expect(allChildren.length).toBeGreaterThan(0);
    expect(allChildren.every((child) => child.jobType === "FLINK_SQL")).toBe(true);
  });

  it("returns no matches for a type filter that isn't a real JobType value", async () => {
    const results = await searchJobs({ types: ["flink_sql"] });
    const allChildren = results.flatMap((group) => group.children ?? []);
    expect(allChildren.length).toBe(0);
  });

  it("moves a deleted task out of the tree and search, then restores it from trash", async () => {
    const node = [...jobTreeStore.values()].find((item) => item.kind === "task" && item.lifecycleStatus !== "DELETE")!;
    const id = `job:${node.refId}`;
    try {
      await deleteTreeNode(id);
      expect((await getJobsByGroup("legacy:definitions")).some((item) => item.id === id)).toBe(false);
      expect(
        (await searchJobs({ keyword: node.name }))
          .flatMap((group) => group.children ?? [])
          .some((item) => item.id === id),
      ).toBe(false);
      expect((await getDeletedDefinitions()).some((item) => item.id === id)).toBe(true);
    } finally {
      await restoreTreeNode(id);
    }
    expect((await getJobsByGroup("legacy:definitions")).some((item) => item.id === id)).toBe(true);
    expect((await getDeletedDefinitions()).some((item) => item.id === id)).toBe(false);
  });
});
