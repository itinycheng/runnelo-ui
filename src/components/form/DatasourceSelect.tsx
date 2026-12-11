import { Select, type SelectProps } from "antd";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";

import { listDatasources } from "@/api/picker";
import type { JobType } from "@/constants/enums";

import PickerLoadError, { CompactPicker } from "./PickerLoadError";
import { datasourceOptions } from "./pickerOptions";
import { useRemoteOptions } from "./useRemoteOptions";

interface Props extends Pick<
  SelectProps<number>,
  "placeholder" | "aria-label" | "aria-required" | "popupMatchSelectWidth"
> {
  id?: string;
  value?: number | undefined;
  onChange?: (v: number) => void;
  jobType?: JobType | undefined;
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
      {...(id === undefined ? {} : { id: id })}
      allowClear
      loading={loading}
      {...(unavailable ? { status: "error" } : {})}
      {...(value === undefined ? {} : { value: value })}
      {...(onChange === undefined ? {} : { onChange: onChange })}
      placeholder={placeholder ?? t("picker.selectDatasource")}
      options={datasourceOptions(data)}
      showSearch={{ optionFilterProp: "label" }}
    />
  );
  if (compact === true) return <CompactPicker refetch={unavailable ? refetch : undefined}>{select}</CompactPicker>;

  return (
    <>
      {select}
      {unavailable && <PickerLoadError refetch={refetch} />}
    </>
  );
}
