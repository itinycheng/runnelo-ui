import { setupServer } from "msw/node";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { jobTreeStore } from "@/mocks/data/jobTree";
import { workflowHandlers } from "@/mocks/handlers/job";
import { jobFlowHandlers } from "@/mocks/handlers/jobFlow";
import { jobFolderHandlers } from "@/mocks/handlers/jobFolders";
import { requireDefined } from "@/test/requireDefined";

import { deleteTreeNode, getDeletedDefinitions, getJobsByGroup, restoreTreeNode, searchJobs } from "./job";

const server = setupServer(...workflowHandlers, ...jobFolderHandlers, ...jobFlowHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});
afterAll(() => {
  server.close();
});

describe("searchJobs", () => {
  it("requests latest runs only when filtering by run status", async () => {
    const includeJobRuns: Array<string | null> = [];
    const trackJobPages = ({ request }: { request: Request }) => {
      const url = new URL(request.url);
      if (url.pathname.endsWith("/jobInfo/page")) includeJobRuns.push(url.searchParams.get("includeJobRuns"));
    };
    server.events.on("request:start", trackJobPages);
    try {
      await getJobsByGroup("legacy:definitions");
      await searchJobs({ types: ["FLINK_SQL"] });
      expect(new Set(includeJobRuns)).toEqual(new Set([null]));

      includeJobRuns.length = 0;
      const results = await searchJobs({ statuses: ["success"] });
      expect(new Set(includeJobRuns)).toEqual(new Set(["true"]));
      const matching = results.flatMap((group) => group.children ?? []);
      expect(matching.length).toBeGreaterThan(0);
      expect(matching.every((node) => node.status === "success")).toBe(true);
    } finally {
      server.events.removeListener("request:start", trackJobPages);
    }
  });

  it("includes definitions after the first legacy page", async () => {
    const tasks = [...jobTreeStore.values()].filter((node) => node.kind === "task");
    const workflows = [...jobTreeStore.values()].filter((node) => node.kind === "workflow");
    const laterNode = requireDefined((tasks.length > 1_000 ? tasks : workflows)[1_000]);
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
    const node = requireDefined(
      [...jobTreeStore.values()].find((item) => item.kind === "task" && item.lifecycleStatus !== "DELETE"),
    );
    const id = `job:${String(node.refId)}`;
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
