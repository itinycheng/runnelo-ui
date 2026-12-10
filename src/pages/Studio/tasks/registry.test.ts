import { requireDefined } from "@/test/requireDefined";
import { describe, it, expect } from "vitest";
import { TASK_TYPE_REGISTRY, getTaskTypeDef } from "./registry";

describe("task type registry (backend JobType)", () => {
  it("has an entry for every backend JobType", () => {
    for (const t of [
      "FLINK_SQL",
      "FLINK_JAR",
      "COMMON_JAR",
      "CLICKHOUSE_SQL",
      "MYSQL_SQL",
      "HIVE_SQL",
      "SHELL",
      "CONDITION",
      "DEPENDENT",
      "SUB_FLOW",
    ] as const) {
      expect(getTaskTypeDef(t)).toBeDefined();
      expect(TASK_TYPE_REGISTRY[t].type).toBe(t);
    }
  });

  it("marks subject requirement correctly", () => {
    expect(requireDefined(getTaskTypeDef("MYSQL_SQL")).needsSubject).toBe(true);
    expect(requireDefined(getTaskTypeDef("SHELL")).needsSubject).toBe(true);
    expect(requireDefined(getTaskTypeDef("CONDITION")).needsSubject).toBe(false);
    expect(requireDefined(getTaskTypeDef("DEPENDENT")).needsSubject).toBe(false);
    expect(requireDefined(getTaskTypeDef("SUB_FLOW")).needsSubject).toBe(false);
  });
});
