import { useQuery } from "@tanstack/react-query";
import { Button, Flex, TreeSelect } from "antd";
import { type AriaAttributes, useState } from "react";
import { useTranslation } from "react-i18next";

import { getJobGroups, getJobsByGroup, LEGACY_DEFINITIONS_ROOT_ID } from "@/api/job";
import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { JobTreeNode } from "@/types/job";

export interface FolderOption {
  value: string;
  label: string;
}

interface FolderTreeNode {
  title: string;
  value: string;
  isLeaf: boolean;
  children?: FolderTreeNode[];
}

function folderTree(groups: JobTreeNode[], loaded: Record<string, JobTreeNode[]>): FolderTreeNode[] {
  return groups
    .filter((node) => node.kind === "group")
    .map((node) => {
      const children = loaded[node.id];
      return {
        title: node.name,
        value: node.id,
        isLeaf: node.id === LEGACY_DEFINITIONS_ROOT_ID || children?.length === 0,
        ...(children === undefined ? {} : { children: folderTree(children, loaded) }),
      };
    });
}

export default function DefinitionFolderSelect({
  value,
  onChange,
  id,
  ...aria
}: Pick<AriaAttributes, "aria-required" | "aria-invalid" | "aria-describedby"> & {
  value?: FolderOption;
  onChange?: (value: FolderOption) => void;
  id?: string;
}) {
  const { t } = useTranslation();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const [loaded, setLoaded] = useState<Record<string, JobTreeNode[]>>({});
  const {
    data: roots,
    isFetching,
    isError,
    refetch,
  } = useQuery(
    { queryKey: queryKeys.definitions.root(workspaceId), queryFn: getJobGroups, enabled: workspaceId != null },
    queryClient,
  );
  const loadChildren = async ({ value: groupId }: { value?: string | number }) => {
    if (typeof groupId !== "string" || groupId in loaded) return;
    const children = await queryClient.query({
      queryKey: queryKeys.definitions.children(workspaceId, groupId),
      queryFn: () => getJobsByGroup(groupId),
    });
    setLoaded((current) => ({ ...current, [groupId]: children.filter((child) => child.kind === "group") }));
  };
  return (
    <Flex vertical gap={4}>
      <TreeSelect
        {...aria}
        {...(id === undefined ? {} : { id: id })}
        {...(value === undefined ? {} : { value: value })}
        {...(onChange === undefined ? {} : { onChange: onChange })}
        labelInValue
        showSearch={false}
        placeholder={t("studioCreate.chooseFolder")}
        loading={isFetching}
        treeData={folderTree(roots ?? [], loaded)}
        loadData={loadChildren}
      />
      {isError && (
        <Button type="link" onClick={() => void refetch()}>
          {t("common.retry")}
        </Button>
      )}
    </Flex>
  );
}
