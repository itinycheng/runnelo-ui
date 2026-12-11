import { setupServer } from "msw/node";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminHandlers } from "@/mocks/handlers/admin";
import { requireDefined } from "@/test/requireDefined";

import { getDataSources } from "./admin";

const server = setupServer(...adminHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: "bypass" });
});
afterAll(() => {
  server.close();
});

describe("datasource mock — backend-aligned shape", () => {
  it("returns DbType types and structured DatasourceParam", async () => {
    const page = await getDataSources({ page: 1, pageSize: 10 });
    expect(page.data.length).toBeGreaterThan(0);
    const ds = requireDefined(page.data[0]);
    // type is a backend DbType, not the old MySQL/PostgreSQL/... set
    expect(["CLICKHOUSE", "MYSQL", "HIVE"]).toContain(ds.type);
    // params is a structured object, not a JSON string
    expect(typeof ds.params).toBe("object");
    expect(typeof requireDefined(ds.params).url).toBe("string");
    expect(requireDefined(ds.params).properties).toBeTypeOf("object");
  });

  it("filters by type before applying server pagination", async () => {
    const all = await getDataSources({ page: 1, pageSize: 100 });
    const selectedType = requireDefined(all.data[0]).type;
    const expected = all.data.filter((source) => source.type === selectedType);
    const filtered = await getDataSources({ page: 1, pageSize: 1, type: selectedType });
    expect(filtered.total).toBe(expected.length);
    expect(filtered.data.map((source) => source.id)).toEqual([requireDefined(expected[0]).id]);
  });
});
