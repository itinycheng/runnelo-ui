import { useQuery } from "@tanstack/react-query";

import { isPickerList } from "@/api/pickerResponse";
import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import { useWorkspaceStore } from "@/stores/workspaceStore";

function selectOptions<T>(data: T[]): T[] {
  // Hot updates can leave an old, unvalidated response in the query cache.
  if (!isPickerList(data)) throw new Error("Invalid cached picker options");
  return data;
}

/** Workspace-scoped, cached options shared by all forms using the same resource. */
export function useRemoteOptions<T>(resource: string, fetcher: () => Promise<T[]>, deps: readonly unknown[]) {
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const {
    data = [],
    isPending,
    isError,
    refetch,
  } = useQuery(
    {
      queryKey: queryKeys.options(workspaceId, resource, deps),
      queryFn: fetcher,
      select: selectOptions,
      enabled: workspaceId != null,
      staleTime: 60_000,
    },
    queryClient,
  );
  return { data, loading: isPending, unavailable: isError && data.length === 0, refetch };
}
