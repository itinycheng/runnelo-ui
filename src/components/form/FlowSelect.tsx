import { Select } from "antd";
import { useTranslation } from "react-i18next";

import { listFlows } from "@/api/picker";

import PickerLoadError from "./PickerLoadError";
import { useRemoteOptions } from "./useRemoteOptions";

interface Props {
  disabled?: boolean | undefined;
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
        {...(id === undefined ? {} : { id: id })}
        {...(disabled === undefined ? {} : { disabled: disabled })}
        allowClear
        loading={loading}
        {...(unavailable ? { status: "error" } : {})}
        {...(value === undefined ? {} : { value: value })}
        {...(onChange === undefined ? {} : { onChange: onChange })}
        placeholder={t("picker.selectFlow")}
        options={data.map((flow) => ({ value: flow.id, label: `${flow.name} (#${String(flow.id)})` }))}
        showSearch={{ optionFilterProp: "label" }}
      />
      {unavailable && <PickerLoadError refetch={refetch} message={t("picker.flowsUnavailable")} />}
    </>
  );
}
