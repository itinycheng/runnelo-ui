import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { getJobFlowTypes } from "@/api/jobFlow";
import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import { useWorkspaceStore } from "@/stores/workspaceStore";

export function useJobFlowTypes() {
  const { t } = useTranslation();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const query = useQuery(
    {
      queryKey: queryKeys.options(workspaceId, "job-flow-types", []),
      queryFn: getJobFlowTypes,
      enabled: workspaceId != null,
    },
    queryClient,
  );
  const options = (query.data ?? []).map((value) => ({
    value,
    label: t(`enums.JobFlowType.${value}`, { defaultValue: value }),
  }));
  return { options, isLoading: query.isLoading, isError: query.isError, refetch: query.refetch };
}
