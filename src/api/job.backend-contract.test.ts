import { afterEach, describe, expect, it, vi } from "vitest";

import { requireDefined } from "@/test/requireDefined";
import { http } from "@/utils/request";

import { createJobGroup, deleteJobGroup, getJobsByGroup, moveTreeNode, renameJobGroup, searchJobs } from "./job";
import { createJobFlow, getJobFlowTypes } from "./jobFlow";

// Mock mode swaps these calls for `/jobTree/*`; this suite pins the real backend contract.
vi.mock("@/config", () => ({
  USE_MOCK_DEFINITION_GROUPS: false,
  API: { baseURL: "/api", timeout: 30_000 },
  ENABLE_MOCK: false,
}));
vi.mock("@/utils/request", () => ({
  http: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const httpMock = vi.mocked(http);

function page<T>(records: T[]) {
  return { records, total: records.length, size: 1_000, current: 1, pages: 1 };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("definition backend contract", () => {
  it("loads workflows without a folder into the virtual legacy group", async () => {
    httpMock.get.mockImplementation((url: string) =>
      url === "/jobFlow/page"
        ? Promise.resolve(
            page([
              { id: 42, name: "unfiled", type: "JOB_FLOW", folderId: null, status: "ONLINE" },
              { id: 43, name: "in-folder", type: "JOB_FLOW", folderId: 7, status: "ONLINE" },
            ]),
          )
        : Promise.resolve([]),
    );

    await expect(getJobsByGroup("legacy:definitions")).resolves.toEqual([
      expect.objectContaining({ id: "flow:42", name: "unfiled" }),
    ]);
  });

  it("loads a folder's children and pins workflow nodes to the folder", async () => {
    httpMock.get.mockImplementation((url: string) =>
      Promise.resolve(
        url === "/job-folders/7/children"
          ? {
              folders: [{ id: 8, name: "Sub", parentId: 7 }],
              flows: [{ id: 42, name: "wf", type: "JOB_FLOW" }],
            }
          : { folders: [{ id: 7, name: "Parent", parentId: 0 }], flows: [] },
      ),
    );

    const children = await getJobsByGroup("group:7");

    expect(children.map((node) => [node.id, node.pid])).toEqual([
      ["group:8", "group:7"],
      ["flow:42", "group:7"],
    ]);
  });

  it("creates, renames, and deletes folders through /job-folders", async () => {
    httpMock.post.mockResolvedValue(11);
    httpMock.put.mockResolvedValue(11);
    httpMock.delete.mockResolvedValue(11);

    await expect(createJobGroup({ name: "Top level", pid: "" })).resolves.toBe("group:11");
    expect(httpMock.post).toHaveBeenCalledWith("/job-folders", { name: "Top level", parentId: 0 });

    await expect(createJobGroup({ name: "A", pid: "group:3" })).resolves.toBe("group:11");
    expect(httpMock.post).toHaveBeenCalledWith("/job-folders", { name: "A", parentId: 3 });

    await expect(renameJobGroup({ id: "group:11", name: "B" })).resolves.toBe("group:11");
    expect(httpMock.put).toHaveBeenCalledWith("/job-folders/11", { name: "B" });

    await expect(deleteJobGroup("group:11")).resolves.toBe(true);
    expect(httpMock.delete).toHaveBeenCalledWith("/job-folders/11");
  });

  it("accepts a new workflow type from the enum endpoint and preserves it on creation", async () => {
    httpMock.get.mockResolvedValueOnce([{ name: "JOB_FLOW" }, { name: "FUTURE_FLOW" }]);
    httpMock.post.mockResolvedValue(5);

    const types = await getJobFlowTypes();
    expect(types).toEqual(["JOB_FLOW", "FUTURE_FLOW"]);
    expect(httpMock.get).toHaveBeenCalledWith(
      "/attr/enums",
      expect.objectContaining({ params: { className: "JobFlowType" } }),
    );
    await createJobFlow({ name: "wf", type: requireDefined(types[1]) }, "group:9");

    expect(httpMock.post).toHaveBeenCalledWith("/jobFlow/create", {
      name: "wf",
      type: "FUTURE_FLOW",
      folderId: 9,
    });
  });

  it("rejects a workflow enum response with missing names", async () => {
    httpMock.get.mockResolvedValueOnce([{ name: "JOB_FLOW" }, {}]);

    await expect(getJobFlowTypes()).rejects.toThrow("Invalid job flow types");
  });

  it("moves a workflow through /jobFlow/move and leaves tasks in place", async () => {
    httpMock.post.mockResolvedValue(42);

    await expect(moveTreeNode("flow:42", "group:9")).resolves.toBe(true);
    expect(httpMock.post).toHaveBeenCalledWith("/jobFlow/move/42", { folderId: 9 });

    await expect(moveTreeNode("job:42", "group:9")).resolves.toBe(false);
    await expect(moveTreeNode("flow:42", "draft:1")).resolves.toBe(false);
    expect(httpMock.post).toHaveBeenCalledTimes(1);
  });
});

it.each([
  [" 00042 ", { id: "42" }],
  ["9007199254740993", { id: "9007199254740993" }],
  [" workflow-42 ", { name: "workflow-42" }],
])("searches for %s using the right workflow field", async (keyword, field) => {
  httpMock.get.mockResolvedValueOnce(page([{ id: 42, name: "workflow-42", type: "JOB_FLOW", status: "ONLINE" }]));

  await expect(searchJobs({ keyword, type: "JOB_FLOW", status: "ONLINE" })).resolves.toEqual([
    expect.objectContaining({
      kind: "group",
      children: [expect.objectContaining({ id: "flow:42", name: "workflow-42" })],
    }),
  ]);
  expect(httpMock.get).toHaveBeenCalledExactlyOnceWith("/jobFlow/page", {
    params: { ...field, type: "JOB_FLOW", status: "ONLINE", size: 1_000, page: 1, sort: "-id" },
  });
});
