import { describe, expect, it, vi } from "vitest";
import { getJobInfo } from "@/api/job";
import { getJobFlow } from "@/api/jobFlow";
import {
  parseDefinitionLink,
  resolveDefinitionLink,
  studioDefinitionPath,
  studioDefinitionUrl,
} from "./definitionLink";

vi.mock("@/api/job", () => ({ getJobInfo: vi.fn() }));
vi.mock("@/api/jobFlow", () => ({ getJobFlow: vi.fn() }));

describe("Studio definition links", () => {
  it("round trips a workspace-scoped task or workflow link", () => {
    const task = { kind: "task" as const, refId: 123, workspaceId: 7 };
    const flow = { kind: "workflow" as const, refId: 45 };
    expect(parseDefinitionLink(studioDefinitionPath(task).split("?")[1])).toEqual(task);
    expect(parseDefinitionLink(studioDefinitionPath(flow).split("?")[1])).toEqual(flow);
    expect(parseDefinitionLink("definition=job%3A0")).toBeNull();
    expect(parseDefinitionLink("definition=job%3A12&workspace=-1")).toBeNull();
    expect(parseDefinitionLink("definition=group%3A12")).toBeNull();
    expect(studioDefinitionUrl(task, "https://runnelo.example/app/#/studio")).toBe(
      "https://runnelo.example/app/#/studio?definition=job%3A123&workspace=7",
    );
  });

  it("loads a task through the existing authenticated API", async () => {
    vi.mocked(getJobInfo).mockResolvedValue({
      id: 123,
      name: "Daily labels",
      type: "SHELL",
      execMode: "BATCH",
      routeUrl: [1],
    });
    await expect(resolveDefinitionLink({ kind: "task", refId: 123 })).resolves.toMatchObject({
      id: "job:123",
      refId: 123,
      name: "Daily labels",
      kind: "task",
    });
    expect(getJobInfo).toHaveBeenCalledWith(123);
  });

  it("does not reopen a deleted definition from a saved detail link", async () => {
    vi.mocked(getJobInfo).mockResolvedValue({
      id: 123,
      name: "Deleted task",
      type: "SHELL",
      execMode: "BATCH",
      routeUrl: [1],
      status: "DELETE",
    });
    await expect(resolveDefinitionLink({ kind: "task", refId: 123 })).rejects.toThrow("Deleted task");
  });

  it("loads a workflow through the existing authenticated API", async () => {
    vi.mocked(getJobFlow).mockResolvedValue({ id: 45, name: "Daily flow", type: "JOB_FLOW" });
    await expect(resolveDefinitionLink({ kind: "workflow", refId: 45 })).resolves.toMatchObject({
      id: "flow:45",
      refId: 45,
      name: "Daily flow",
      kind: "workflow",
    });
    expect(getJobFlow).toHaveBeenCalledWith(45);
  });
});
