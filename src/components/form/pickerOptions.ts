import type { CatalogOption, DatasourceOption, ResourceOption, WorkerOption } from "@/api/picker";

export interface NumOption {
  value: number;
  label: string;
}

export function workerOptions(workers: WorkerOption[]): NumOption[] {
  return workers.map((w) => ({ value: w.id, label: `${w.name} (${w.ip}) · ${w.role}` }));
}
export function datasourceOptions(items: DatasourceOption[]): NumOption[] {
  return items.map((d) => ({ value: d.id, label: `${d.name} · ${d.type}` }));
}
export function catalogOptions(items: CatalogOption[]): NumOption[] {
  return items.map((c) => ({ value: c.id, label: `${c.name} · ${c.type}` }));
}
export function resourceOptions(items: ResourceOption[]): NumOption[] {
  return items.map((r) => ({ value: r.id, label: r.name }));
}
