import { Select } from "antd";
import { useTranslation } from "react-i18next";
import { listFlows } from "@/api/picker";
import { useRemoteOptions } from "./useRemoteOptions";
import PickerLoadError from "./PickerLoadError";

interface Props {
  disabled?: boolean;
  id?: string;
  value?: number;
  onChange?: (value?: number) => void;
}

export default function FlowSelect({ id, disabled, value, onChange }: Props) {
  const { t } = useTranslation();
  const { data, loading, unavailable, refetch } = useRemoteOptions("flows", listFlows, []);
  return (
    <>
      <Select
        id={id}
        disabled={disabled}
        showSearch
        allowClear
        loading={loading}
        status={unavailable ? "error" : undefined}
        value={value}
        onChange={onChange}
        placeholder={t("picker.selectFlow")}
        options={data.map((flow) => ({ value: flow.id, label: `${flow.name} (#${flow.id})` }))}
        optionFilterProp="label"
      />
      {unavailable && <PickerLoadError refetch={refetch} message={t("picker.flowsUnavailable")} />}
    </>
  );
}
