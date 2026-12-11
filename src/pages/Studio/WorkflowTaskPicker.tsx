import { PlusOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Empty, Modal, Select } from "antd";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { listJobsForFlow } from "@/api/job";
import { queryKeys } from "@/api/queryKeys";
import { queryClient } from "@/app/queryClient";
import { useAuthPermissions } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { JobInfo } from "@/types/entities";
import { hasPermission } from "@/utils/permission";

interface PickerProps {
  workflowId: string;
  workspaceId: number;
  placed: ReadonlySet<unknown>;
  onAdd: (job: JobInfo) => void;
}

function PickTaskDialog({ workflowId, workspaceId, placed, onAdd, onClose }: PickerProps & { onClose: () => void }) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<number>();
  const title = t("dag.addExistingTask");
  const query = useQuery(
    {
      queryKey: queryKeys.definitions.flowJobs(workspaceId, workflowId),
      queryFn: ({ signal }) => listJobsForFlow(workflowId, signal),
      staleTime: 0,
    },
    queryClient,
  );
  const available = (query.data ?? []).filter(
    (job) => job.flowId === Number(workflowId) && job.id != null && job.status !== "DELETE" && !placed.has(job.id),
  );
  const task = available.find((job) => job.id === selected);
  return (
    <Modal
      open
      title={title}
      okText={t("common.add")}
      okButtonProps={{ disabled: !task || query.isFetching || query.isError }}
      onCancel={onClose}
      onOk={() => {
        if (!task || query.isFetching || query.isError) return;
        onAdd(task);
        onClose();
      }}
    >
      {query.isError ? (
        <Alert
          type="error"
          title={t("dag.loadExistingTasksFailed")}
          action={
            <Button size="small" onClick={() => void query.refetch()}>
              {t("common.retry")}
            </Button>
          }
        />
      ) : !query.isFetching && available.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("dag.noUnplacedTasks")} />
      ) : (
        <Select
          aria-label={t("dag.selectExistingTask")}
          placeholder={t("dag.selectExistingTask")}
          style={{ width: "100%" }}
          value={task?.id}
          onChange={setSelected}
          loading={query.isFetching}
          notFoundContent={t(query.isFetching ? "common.loading" : "dag.noMatchingTasks")}
          showSearch={{ optionFilterProp: "label" }}
          options={available.map((job) => ({
            value: job.id,
            label: `${job.name} · ${t(`enums.JobType.${job.type}`)} (#${String(job.id)})`,
          }))}
        />
      )}
    </Modal>
  );
}

export default function WorkflowTaskPicker({
  isDag,
  disabled,
  ...props
}: Omit<PickerProps, "workspaceId"> & { isDag: boolean; disabled: boolean }) {
  const { t } = useTranslation();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const canEdit = hasPermission(useAuthPermissions(), "TASK_EDIT");
  const [open, setOpen] = useState(false);
  if (!isDag || workspaceId == null || !canEdit) return null;
  return (
    <>
      <Button
        type="text"
        size="small"
        icon={<PlusOutlined aria-hidden />}
        disabled={disabled}
        onClick={() => {
          setOpen(true);
        }}
      >
        {t("dag.addExistingTask")}
      </Button>
      {open && (
        <PickTaskDialog
          {...props}
          workspaceId={workspaceId}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
