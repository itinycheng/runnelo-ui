import { describe, expect, it } from "vitest";

import { isValidTaskConfig } from "./validateTaskConfig";

describe("task configuration at save time", () => {
  it.each([
    ["COMMON_JAR", undefined],
    ["MYSQL_SQL", { dsId: 1, retryTimes: null }],
    ["FLINK_SQL", { catalogs: [1], configs: { "parallelism.default": "2" }, legacyOption: true }],
    ["SHELL", { timeout: "60s" }],
    ["CONDITION", { condition: "ANY_DONE" }],
    ["DEPENDENT", { relation: "AND" }],
    ["SUB_FLOW", { flowId: 2, paramTransferMode: "CUSTOM", paramNames: ["region"] }],
  ])("accepts a supported %s form configuration", (type, config) => {
    expect(isValidTaskConfig(type, config)).toBe(true);
  });

  it.each([
    ["OTHER", {}],
    ["COMMON_JAR", []],
    ["MYSQL_SQL", { dsId: "1" }],
    ["FLINK_JAR", { configs: { parallelism: 2 } }],
    ["CLICKHOUSE_SQL", { dsId: 2, retryTimes: "1" }],
    ["SHELL", { timeout: 60 }],
    ["CONDITION", { condition: "ALL" }],
    [
      "DEPENDENT",
      {
        relation: "AND",
        dependentItems: [
          { flowId: 1, jobId: 2, statuses: ["UNKNOWN"], strategy: "LAST_EXECUTION_AS_EXPECTED", duration: "1h" },
        ],
      },
    ],
    ["SUB_FLOW", { flowId: 2, paramTransferMode: "CUSTOM", paramNames: "region" }],
  ])("rejects an invalid %s form configuration", (type, config) => {
    expect(isValidTaskConfig(type, config)).toBe(false);
  });
});
