import { describe, expect, it } from "vitest";

import { getRoutePermission, workspaceSwitchPath } from "./routes";

describe("getRoutePermission", () => {
  it("longest-prefix matches admin sub-pages over the /admin fallback", () => {
    expect(getRoutePermission("/admin/users")).toBe("WORKSPACE_MANAGE");
    expect(getRoutePermission("/Admin/Users/42")).toBe("WORKSPACE_MANAGE");
    expect(getRoutePermission("/admin/sys-configs")).toBe("WORKSPACE_MANAGE");
    expect(getRoutePermission("/admin/workspaces")).toBe("WORKSPACE_VIEW");
    expect(getRoutePermission("/admin/workers")).toBe("WORKSPACE_VIEW");
    expect(getRoutePermission("/admin/resources")).toBe("TASK_VIEW");
    expect(getRoutePermission("/admin")).toBe("WORKSPACE_VIEW");
  });

  it("maps top-level pages", () => {
    expect(getRoutePermission("/dashboard")).toBe("WORKSPACE_VIEW");
    expect(getRoutePermission("/audit-logs")).toBe("WORKSPACE_VIEW");
    expect(getRoutePermission("/studio")).toBe("TASK_VIEW");
    expect(getRoutePermission("/studio/list")).toBe("TASK_VIEW");
    expect(getRoutePermission("/share-card/workflow/19")).toBe("TASK_VIEW");
    expect(getRoutePermission("/query")).toBe("TASK_VIEW");
    expect(getRoutePermission("/RUNS/run-1")).toBe("TASK_VIEW");
    expect(getRoutePermission("/monitor")).toBe("TASK_VIEW");
  });

  it("returns undefined for unmapped paths", () => {
    expect(getRoutePermission("/unknown")).toBeUndefined();
    expect(getRoutePermission("/")).toBeUndefined();
    // Legacy redirect aliases were removed; the canonical paths live under /studio.
    expect(getRoutePermission("/jobs")).toBeUndefined();
    expect(getRoutePermission("/workflow")).toBeUndefined();
  });
});

describe("workspaceSwitchPath", () => {
  const roles = { workspaces: { 1: "ADMIN", 2: "VIEWER", 3: "VIEWER" } } as const;

  it.each([
    ["/w/1/STUDIO/", { id: 2 }, "/w/2/studio"],
    ["/w/1/runs/run-1", { id: 2 }, "/w/2/runs"],
    ["/w/1/admin/users", { id: 2 }, "/w/2/dashboard"],
    ["/w/1/query", { id: 2, type: "SHARED" }, "/w/2/query"],
    ["/w/1/query", { id: 3, type: "PERSONAL" }, "/w/3/dashboard"],
    ["/no-workspace", { id: 2 }, "/w/2/dashboard"],
  ] as const)("resolves %s for destination workspace %j", (path, workspace, expected) => {
    expect(workspaceSwitchPath(path, workspace, roles)).toBe(expected);
  });
});
