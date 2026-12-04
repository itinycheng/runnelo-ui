import { http } from "@/utils/request";
import type { Worker, Datasource, CatalogInfo, Resource } from "@/types/entities";
import { JOB_TYPE_DBTYPE, type JobClassification, type JobType } from "@/constants/enums";
import { isPickerList, type PickerIdentity } from "./pickerResponse";

export type FlowOption = PickerIdentity;

async function getPickerList<T>(path: string, params?: Record<string, string | undefined>): Promise<T[]> {
  const data = await http.get<unknown>(path, params ? { params } : undefined);
  if (!isPickerList(data)) {
    throw new Error(`Invalid response from ${path}`);
  }
  return data as T[];
}

/** Workers available as job route targets (excludes deleted). */
export function listWorkers(): Promise<Worker[]> {
  return getPickerList("/worker/list");
}

/** Datasources; when `jobType` is given the backend filters to that type's dbType. */
export function listDatasources(jobType?: JobType): Promise<Datasource[]> {
  const dbType = jobType ? JOB_TYPE_DBTYPE[jobType] : undefined;
  return getPickerList("/datasource/list", dbType ? { dbType } : undefined);
}

/** Flink catalogs in the current workspace. */
export function listCatalogs(): Promise<CatalogInfo[]> {
  return getPickerList("/catalog/list");
}

/** FILE resources, optionally filtered by a filename suffix (e.g. "jar"). */
export function listResourceFiles(ext?: string): Promise<Resource[]> {
  return getPickerList("/resource/list", { type: "FILE", ext });
}

/** Lightweight workflow options used by task forms. */
export function listFlows(): Promise<FlowOption[]> {
  return getPickerList("/jobFlow/idNameMapList", { status: "OFFLINE,ONLINE,SCHEDULING" });
}

/** Versions supported by the runtime for the selected task classification. */
export async function listTaskVersions(type: JobClassification): Promise<string[]> {
  const versions = await http.get<unknown>("/attr/versions", { params: { type } });
  if (!Array.isArray(versions) || !versions.every((version) => typeof version === "string")) {
    throw new Error("Invalid response from /attr/versions");
  }
  return [...new Set(versions)];
}
