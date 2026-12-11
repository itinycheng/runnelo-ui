import { skipToken, useQuery } from "@tanstack/react-query";
import { Select } from "antd";
import { useTranslation } from "react-i18next";

import { listTaskVersions } from "@/api/picker";
import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import { CompactPicker } from "@/components/form/PickerLoadError";
import type { JobClassification } from "@/constants/enums";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

interface TaskVersionSelectProps {
  classification?: JobClassification | undefined;
  id?: string;
  value?: string;
  onChange?: (value?: string) => void;
}

export default function TaskVersionSelect({ classification, id, value, onChange }: TaskVersionSelectProps) {
  const { t } = useTranslation();
  const label = t("taskForm.version");
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const {
    data = [],
    isFetching,
    isError,
    refetch,
  } = useQuery(
    {
      queryKey: queryKeys.options(workspaceId, "task-versions", [classification]),
      queryFn: classification ? () => listTaskVersions(classification) : skipToken,
      enabled: workspaceId != null && Boolean(classification),
      staleTime: 60_000,
    },
    queryClient,
  );

  return (
    <CompactPicker refetch={isError ? refetch : undefined} retrying={isFetching}>
      <Select
        {...(id === undefined ? {} : { id: id })}
        aria-label={label}
        placeholder={label}
        popupMatchSelectWidth={false}
        allowClear
        disabled={!classification}
        loading={isFetching}
        {...(isError ? { status: "error" } : {})}
        value={isNonEmptyString(value) ? value : undefined}
        {...(onChange === undefined ? {} : { onChange: onChange })}
        options={data.map((version) => ({ label: version, value: version }))}
      />
    </CompactPicker>
  );
}
