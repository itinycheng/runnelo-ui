import type { Worker, Datasource, CatalogInfo, Resource } from "@/types/entities";

export interface NumOption {
  value: number;
  label: string;
}

export function workerOptions(workers: Worker[]): NumOption[] {
  return workers.flatMap((w) => (w.id == null ? [] : [{ value: w.id, label: `${w.name} (${w.ip}) · ${w.role}` }]));
}
export function datasourceOptions(items: Datasource[]): NumOption[] {
  return items.flatMap((d) => (d.id == null ? [] : [{ value: d.id, label: `${d.name} · ${d.type}` }]));
}
export function catalogOptions(items: CatalogInfo[]): NumOption[] {
  return items.flatMap((c) => (c.id == null ? [] : [{ value: c.id, label: `${c.name} · ${c.type}` }]));
}
export function resourceOptions(items: Resource[]): NumOption[] {
  return items.flatMap((r) => (r.id == null ? [] : [{ value: r.id, label: r.name }]));
}
