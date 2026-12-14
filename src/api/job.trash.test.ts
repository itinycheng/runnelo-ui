import { afterEach, describe, expect, it, vi } from "vitest";

import { http } from "@/utils/request";

import { getDeletedDefinitions } from "./job";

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

describe("getDeletedDefinitions", () => {
  it("asks each definition endpoint only for deleted rows", async () => {
    httpMock.get.mockImplementation((url: string) => Promise.resolve(url.includes("job-folders") ? [] : page([])));

    await getDeletedDefinitions();

    const params = { status: "DELETE", size: 1_000, sort: "-id", page: 1 };
    expect(httpMock.get).toHaveBeenCalledWith("/jobFlow/page", { params });
    expect(httpMock.get).toHaveBeenCalledWith("/jobInfo/page", { params });
  });

  it("includes deleted folders and keeps only rows the backend reports as deleted", async () => {
    httpMock.get.mockImplementation((url: string) =>
      Promise.resolve(
        url === "/job-folders/deleted"
          ? [{ id: 7, name: "old-folder", parentId: 0 }]
          : url === "/jobFlow/page"
            ? page([
                { id: 1, name: "gone", type: "JOB_FLOW", status: "DELETE" },
                { id: 2, name: "live", type: "JOB_FLOW", status: "ONLINE" },
              ])
            : page([
                { id: 3, name: "gone-task", type: "SHELL", status: "DELETE" },
                { id: 4, name: "live-task", type: "SHELL", status: "ONLINE" },
              ]),
      ),
    );

    const deleted = await getDeletedDefinitions();

    expect(deleted.map((node) => node.id).sort()).toEqual(["flow:1", "group:7", "job:3"]);
  });
});
