import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Flex, List, message, Typography } from "antd";
import { useTranslation } from "react-i18next";

import { getDeletedDefinitions } from "@/api/job";
import { queryKeys } from "@/api/queryKeys";
import { TaskIcon } from "@/components/TaskIcon";
import { useJobStore } from "@/stores/jobStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { JobTreeNode } from "@/types/job";

export default function TrashPanel() {
  const { t } = useTranslation();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const queryClient = useQueryClient();
  const [messageApi, contextHolder] = message.useMessage();
  const query = useQuery({
    queryKey: queryKeys.definitions.trash(workspaceId),
    queryFn: getDeletedDefinitions,
    enabled: workspaceId != null,
  });
  const restore = useMutation({
    mutationFn: (node: JobTreeNode) => useJobStore.getState().restoreNode(node),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.definitions.all(workspaceId) });
      void messageApi.success(t("sider.restored"));
    },
  });

  return (
    <div style={{ flex: 1, minHeight: 0, overflow: "auto", padding: "8px 10px" }}>
      {contextHolder}
      {query.isError && <Alert type="error" showIcon title={t("sider.trashLoadFailed")} />}
      {!(query.isError && query.data == null) && (
        <List
          loading={query.isPending}
          dataSource={query.data ?? []}
          locale={{ emptyText: t("sider.trashEmpty") }}
          renderItem={(node) => (
            <List.Item
              key={node.id}
              actions={[
                <Button
                  key="restore"
                  type="link"
                  size="small"
                  onClick={() => {
                    restore.mutate(node);
                  }}
                  loading={restore.isPending}
                >
                  {t("sider.restore")}
                </Button>,
              ]}
            >
              <Flex align="center" gap={8} style={{ minWidth: 0 }}>
                <TaskIcon type={node.jobType ?? node.kind} size={16} />
                <Typography.Text ellipsis={{ tooltip: node.name }}>{node.name}</Typography.Text>
              </Flex>
            </List.Item>
          )}
        />
      )}
    </div>
  );
}
