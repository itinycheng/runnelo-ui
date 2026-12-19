import { afterEach, describe, expect, it, vi } from "vitest";

import { http } from "@/utils/request";

import { createJobGroup, deleteJobGroup, getJobGroups, getJobsByGroup, moveTreeNode, renameJobGroup } from "./job";
import { createJobFlow } from "./jobFlow";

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
  it("falls back to the flat legacy listing when the deployment lacks folder endpoints", async () => {
    httpMock.get.mockImplementation((url: string) =>
      url.startsWith("/job-folders") ? Promise.reject(new Error("404")) : Promise.resolve(page([])),
    );

    await expect(getJobGroups()).resolves.toEqual([expect.objectContaining({ id: "legacy:definitions" })]);
    await expect(getJobsByGroup("legacy:definitions")).resolves.toEqual([]);

    expect(httpMock.get).toHaveBeenCalledWith("/jobFlow/page", expect.anything());
    expect(httpMock.get).toHaveBeenCalledWith("/jobInfo/page", expect.anything());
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

  it("sends the target folder when creating a workflow", async () => {
    httpMock.post.mockResolvedValue(5);

    await createJobFlow({ name: "wf", type: "JOB_FLOW" }, "group:9");

    expect(httpMock.post).toHaveBeenCalledWith("/jobFlow/create", {
      name: "wf",
      type: "JOB_FLOW",
      folderId: 9,
    });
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
