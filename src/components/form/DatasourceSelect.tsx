import { useCallback } from "react";
import { Select, type SelectProps } from "antd";
import { useTranslation } from "react-i18next";
import { listDatasources } from "@/api/picker";
import type { JobType } from "@/constants/enums";
import { useRemoteOptions } from "./useRemoteOptions";
import PickerLoadError, { CompactPicker } from "./PickerLoadError";
import { datasourceOptions } from "./pickerOptions";

interface Props extends Pick<
  SelectProps<number>,
  "placeholder" | "aria-label" | "aria-required" | "popupMatchSelectWidth"
> {
  id?: string;
  value?: number;
  onChange?: (v: number) => void;
  jobType?: JobType;
  compact?: boolean;
}

export default function DatasourceSelect({
  id,
  value,
  onChange,
  jobType,
  placeholder,
  compact,
  ...selectProps
}: Props) {
  const { t } = useTranslation();
  const fetcher = useCallback(() => listDatasources(jobType), [jobType]);
  const { data, loading, unavailable, refetch } = useRemoteOptions("datasources", fetcher, [jobType]);
  const select = (
    <Select
      {...selectProps}
      id={id}
      allowClear
      loading={loading}
      status={unavailable ? "error" : undefined}
      value={value}
      onChange={onChange}
      placeholder={placeholder ?? t("picker.selectDatasource")}
      options={datasourceOptions(data)}
      optionFilterProp="label"
      showSearch
    />
  );
  if (compact) return <CompactPicker refetch={unavailable ? refetch : undefined}>{select}</CompactPicker>;

  return (
    <>
      {select}
      {unavailable && <PickerLoadError refetch={refetch} />}
    </>
  );
}
