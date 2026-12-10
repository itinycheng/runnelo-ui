import {
  DEPENDENT_RELATIONS,
  DEPENDENT_STRATEGIES,
  EXECUTION_CONDITIONS,
  EXECUTION_STATUSES,
  JOB_TYPES,
  PARAM_TRANSFER_MODES,
  type JobType,
} from "@/constants/enums";
import { isOneOf } from "@/utils/isOneOf";
import { isRecord } from "@/utils/isRecord";

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isDependentItem(value: unknown): boolean {
  return (
    isRecord(value) &&
    isNumber(value["flowId"]) &&
    isNumber(value["jobId"]) &&
    Array.isArray(value["statuses"]) &&
    value["statuses"].every((status: unknown) => isOneOf(EXECUTION_STATUSES, status)) &&
    isOneOf(DEPENDENT_STRATEGIES, value["strategy"]) &&
    isString(value["duration"])
  );
}

function isFlinkConfig(config: Record<string, unknown>): boolean {
  const configs = config["configs"];
  return (
    ["optionArgs", "mainArgs", "mainClass"].every((key) => config[key] == null || isString(config[key])) &&
    ["catalogs", "extJars"].every((key) => {
      const value = config[key];
      return value == null || (Array.isArray(value) && value.every(isNumber));
    }) &&
    (configs == null || (isRecord(configs) && Object.values(configs).every(isString)))
  );
}

function isDependentConfig(config: Record<string, unknown>): boolean {
  const items = config["dependentItems"];
  return (
    isOneOf(DEPENDENT_RELATIONS, config["relation"]) &&
    (items == null || (Array.isArray(items) && items.every(isDependentItem)))
  );
}

function isSubFlowConfig(config: Record<string, unknown>): boolean {
  const names = config["paramNames"];
  return (
    isNumber(config["flowId"]) &&
    isOneOf(PARAM_TRANSFER_MODES, config["paramTransferMode"]) &&
    (names == null || (Array.isArray(names) && names.every(isString)))
  );
}

function isVariantConfig(type: JobType, config: Record<string, unknown>): boolean {
  switch (type) {
    case "FLINK_JAR":
    case "FLINK_SQL":
      return isFlinkConfig(config);
    case "COMMON_JAR":
      return true;
    case "CLICKHOUSE_SQL":
    case "MYSQL_SQL":
    case "HIVE_SQL":
      return isNumber(config["dsId"]);
    case "SHELL":
      return isString(config["timeout"]);
    case "CONDITION":
      return isOneOf(EXECUTION_CONDITIONS, config["condition"]);
    case "DEPENDENT":
      return isDependentConfig(config);
    case "SUB_FLOW":
      return isSubFlowConfig(config);
  }
}

/** Check a dirty form before saving. The payload builder supplies absent retry defaults. */
export function isValidTaskConfig(type: unknown, value: unknown): boolean {
  if (!isOneOf(JOB_TYPES, type) || (value != null && !isRecord(value))) return false;
  const config = value ?? {};
  return (
    (config["retryTimes"] == null || isNumber(config["retryTimes"])) &&
    (config["retryInterval"] == null || isString(config["retryInterval"])) &&
    (config["timeout"] == null || isString(config["timeout"])) &&
    isVariantConfig(type, config)
  );
}
