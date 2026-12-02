import { useCallback } from "react";
import { Select } from "antd";
import { useTranslation } from "react-i18next";
import { listResourceFiles } from "@/api/picker";
import { useRemoteOptions } from "./useRemoteOptions";
import PickerLoadError from "./PickerLoadError";
import { resourceOptions } from "./pickerOptions";

interface Props {
  value?: number[];
  onChange?: (v: number[]) => void;
  ext?: string;
}

export default function ResourceSelect({ value, onChange, ext = "jar" }: Props) {
  const { t } = useTranslation();
  const fetcher = useCallback(() => listResourceFiles(ext), [ext]);
  const { data, loading, unavailable, refetch } = useRemoteOptions("resources", fetcher, [ext]);
  return (
    <>
      <Select
        mode="multiple"
        loading={loading}
        status={unavailable ? "error" : undefined}
        value={value}
        onChange={onChange}
        placeholder={t("picker.selectResource")}
        options={resourceOptions(data)}
        optionFilterProp="label"
      />
      {unavailable && <PickerLoadError refetch={refetch} />}
    </>
  );
}
