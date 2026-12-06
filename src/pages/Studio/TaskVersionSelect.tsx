import { Select } from "antd";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { listTaskVersions } from "@/api/picker";
import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import { CompactPicker } from "@/components/form/PickerLoadError";
import type { JobClassification } from "@/constants/enums";
import { useWorkspaceStore } from "@/stores/workspaceStore";

interface TaskVersionSelectProps {
  classification?: JobClassification;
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
      queryFn: classification ? () => listTaskVersions(classification) : undefined,
      enabled: workspaceId != null && Boolean(classification),
      staleTime: 60_000,
    },
    queryClient,
  );

  return (
    <CompactPicker refetch={isError ? refetch : undefined} retrying={isFetching}>
      <Select
        id={id}
        aria-label={label}
        placeholder={label}
        popupMatchSelectWidth={false}
        allowClear
        disabled={!classification}
        loading={isFetching}
        status={isError ? "error" : undefined}
        value={value || undefined}
        onChange={onChange}
        options={data.map((version) => ({ label: version, value: version }))}
      />
    </CompactPicker>
  );
}
