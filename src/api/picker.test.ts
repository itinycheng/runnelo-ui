import { http } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { jobFlowHandlers } from "@/mocks/handlers/jobFlow";
import { pickerHandlers } from "@/mocks/handlers/picker";
import { resourceHandlers } from "@/mocks/handlers/resource";
import { ok } from "@/mocks/lib/response";
import { requireDefined } from "@/test/requireDefined";

import { listCatalogs, listDatasources, listFlows, listResourceFiles, listWorkers } from "./picker";

// `/resource/list` is served by the unified resource mock; register both.
const server = setupServer(...pickerHandlers, ...resourceHandlers, ...jobFlowHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

describe("picker API + mocks", () => {
  it("listWorkers returns backend-shaped workers", async () => {
    const workers = await listWorkers();
    expect(Array.isArray(workers)).toBe(true);
    expect(workers.length).toBeGreaterThan(0);
    const w = requireDefined(workers[0]);
    expect(typeof w.id).toBe("number");
    expect(typeof w.name).toBe("string");
    expect(typeof w.ip).toBe("string");
    expect(w.role).not.toBe("DELETED"); // list excludes deleted
    // Assert no DELETED workers in result
    expect(workers.some((w) => w.role === "DELETED")).toBe(false);
    // Assert DELETED worker fixture (id 99) is filtered out
    expect(workers.some((w) => w.id === 99)).toBe(false);
    // Assert returned length is less than total fixture count (6 total, 5 returned)
    expect(workers.length).toBeLessThan(6);
  });

  it("listDatasources filters by the JobType's dbType", async () => {
    const mysql = await listDatasources("MYSQL_SQL");
    expect(mysql.every((d) => d.type === "MYSQL")).toBe(true);
    const all = await listDatasources();
    expect(all.length).toBeGreaterThanOrEqual(mysql.length);
  });

  it("listCatalogs returns catalogs", async () => {
    const cats = await listCatalogs();
    expect(cats.length).toBeGreaterThan(0);
    expect(typeof requireDefined(cats[0]).id).toBe("number");
  });

  it("listResourceFiles filters FILE resources by name suffix", async () => {
    const jars = await listResourceFiles("jar");
    expect(jars.length).toBeGreaterThan(0);
    expect(jars.every((r) => r.type === "FILE" && r.name.endsWith("jar"))).toBe(true);
  });

  it("listFlows returns selectable non-deleted workflows", async () => {
    const flows = await listFlows();
    expect(flows.length).toBeGreaterThan(0);
    const flow = requireDefined(flows[0]);
    expect(flow.id).toBeTypeOf("number");
    expect(flow.name).toBeTypeOf("string");
  });

  it.each([
    ["/worker/list", listWorkers, null],
    ["/datasource/list", listDatasources, { records: [] }],
    ["/catalog/list", listCatalogs, [null]],
    ["/resource/list", listResourceFiles, [{ name: "missing-id.jar" }]],
    ["/worker/list", listWorkers, [{ id: 1, name: "worker", ip: "127.0.0.1" }]],
    ["/datasource/list", listDatasources, [{ id: 1, name: "data", type: "POSTGRES" }]],
    ["/catalog/list", listCatalogs, [{ id: 1, name: "catalog", type: false }]],
    ["/resource/list", listResourceFiles, [{ id: 1, name: "job.jar", type: 1 }]],
    ["/jobFlow/idNameMapList", listFlows, { 1: "Nightly workflow" }],
  ] as const)("%s rejects invalid options", async (path, load, payload) => {
    server.use(http.get(`/api${path}`, () => ok(payload)));
    await expect(load()).rejects.toThrow(`Invalid response from ${path}`);
  });
});
