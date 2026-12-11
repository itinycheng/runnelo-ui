import { Select } from "antd";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";

import { listCatalogs, listResourceFiles, listWorkers } from "@/api/picker";

import PickerLoadError from "./PickerLoadError";
import { catalogOptions, type NumOption, resourceOptions, workerOptions } from "./pickerOptions";
import { useRemoteOptions } from "./useRemoteOptions";

interface SelectionProps {
  value?: number[] | undefined;
  onChange?: ((value: number[]) => void) | undefined;
}

function useMultiSelectOptions<T>(
  { data, loading, unavailable, refetch }: ReturnType<typeof useRemoteOptions<T>>,
  formatOptions: (items: T[]) => NumOption[],
  placeholder: string,
) {
  const { t } = useTranslation();
  return {
    loading,
    options: formatOptions(data),
    placeholder: t(placeholder),
    retry: unavailable ? refetch : undefined,
  };
}

function MultiSelect({
  retry,
  id,
  value,
  onChange,
  ...props
}: SelectionProps & ReturnType<typeof useMultiSelectOptions> & { id?: string | undefined }) {
  return (
    <>
      <Select
        {...props}
        {...(id === undefined ? {} : { id })}
        {...(value === undefined ? {} : { value })}
        {...(onChange === undefined ? {} : { onChange })}
        mode="multiple"
        {...(retry ? { status: "error" } : {})}
        showSearch={{ optionFilterProp: "label" }}
      />
      {retry && <PickerLoadError refetch={retry} />}
    </>
  );
}

export function CatalogSelect({ value, onChange }: SelectionProps) {
  const query = useRemoteOptions("catalogs", listCatalogs, []);
  const picker = useMultiSelectOptions(query, catalogOptions, "picker.selectCatalog");
  return <MultiSelect {...picker} value={value} onChange={onChange} />;
}

export function WorkerSelect({ id, value, onChange }: SelectionProps & { id?: string }) {
  const query = useRemoteOptions("workers", listWorkers, []);
  const picker = useMultiSelectOptions(query, workerOptions, "picker.selectWorker");
  return <MultiSelect {...picker} id={id} value={value} onChange={onChange} />;
}

export function ResourceSelect({ value, onChange, ext = "jar" }: SelectionProps & { ext?: string }) {
  const fetcher = useCallback(() => listResourceFiles(ext), [ext]);
  const query = useRemoteOptions("resources", fetcher, [ext]);
  const picker = useMultiSelectOptions(query, resourceOptions, "picker.selectResource");
  return <MultiSelect {...picker} value={value} onChange={onChange} />;
}
