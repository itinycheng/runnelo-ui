import {
  CATALOG_TYPES,
  DB_TYPES,
  JOB_TYPE_DBTYPE,
  type JobClassification,
  type JobType,
  RESOURCE_TYPES,
  WORKER_STATUSES,
} from "@/constants/enums";
import type { CatalogInfo, Datasource, Resource, Worker } from "@/types/entities";
import { isOneOf } from "@/utils/isOneOf";
import { http } from "@/utils/request";

import { hasPickerIdentity, type PickerIdentity } from "./pickerResponse";

export type WorkerOption = PickerIdentity & Pick<Worker, "ip" | "role">;
export type DatasourceOption = PickerIdentity & Pick<Datasource, "type">;
export type CatalogOption = PickerIdentity & Pick<CatalogInfo, "type">;
export type ResourceOption = PickerIdentity & Pick<Resource, "type">;
export type FlowOption = PickerIdentity;

async function getPickerList<T extends PickerIdentity>(
  path: string,
  isOption: (item: unknown) => item is T,
  params?: Record<string, string | undefined>,
): Promise<T[]> {
  const data = await http.get<unknown>(path, params ? { params } : undefined);
  if (!Array.isArray(data) || !data.every(isOption)) {
    throw new Error(`Invalid response from ${path}`);
  }
  return data;
}

function isWorkerOption(item: unknown): item is WorkerOption {
  return (
    hasPickerIdentity(item) &&
    "ip" in item &&
    typeof item.ip === "string" &&
    "role" in item &&
    isOneOf(WORKER_STATUSES, item.role)
  );
}

function isDatasourceOption(item: unknown): item is DatasourceOption {
  return hasPickerIdentity(item) && "type" in item && isOneOf(DB_TYPES, item.type);
}

function isCatalogOption(item: unknown): item is CatalogOption {
  return hasPickerIdentity(item) && "type" in item && isOneOf(CATALOG_TYPES, item.type);
}

function isResourceOption(item: unknown): item is ResourceOption {
  return hasPickerIdentity(item) && "type" in item && isOneOf(RESOURCE_TYPES, item.type);
}

/** Workers available as job route targets (excludes deleted). */
export function listWorkers(): Promise<WorkerOption[]> {
  return getPickerList("/workspace/workers", isWorkerOption);
}

/** Datasources; when `jobType` is given the backend filters to that type's dbType. */
export function listDatasources(jobType?: JobType): Promise<DatasourceOption[]> {
  const dbType = jobType ? JOB_TYPE_DBTYPE[jobType] : undefined;
  return getPickerList("/datasource/list", isDatasourceOption, dbType ? { dbType } : undefined);
}

/** Flink catalogs in the current workspace. */
export function listCatalogs(): Promise<CatalogOption[]> {
  return getPickerList("/catalog/list", isCatalogOption);
}

/** FILE resources, optionally filtered by a filename suffix (e.g. "jar"). */
export function listResourceFiles(ext?: string): Promise<ResourceOption[]> {
  return getPickerList("/resource/list", isResourceOption, { type: "FILE", ext });
}

/** Lightweight workflow options used by task forms. */
export function listFlows(): Promise<FlowOption[]> {
  return getPickerList("/jobFlow/idNameMapList", hasPickerIdentity, { status: "OFFLINE,ONLINE,SCHEDULING" });
}

/** Versions supported by the runtime for the selected task classification. */
export async function listTaskVersions(type: JobClassification): Promise<string[]> {
  const versions = await http.get<unknown>("/attr/versions", { params: { type } });
  if (!Array.isArray(versions) || !versions.every((version) => typeof version === "string")) {
    throw new Error("Invalid response from /attr/versions");
  }
  return [...new Set(versions)];
}
