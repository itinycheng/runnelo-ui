import { ArrowLeftOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Descriptions, Empty, Flex, Tabs, Tag } from "antd";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import { queryKeys } from "@/api/queryKeys";
import { getJobRunLog } from "@/api/run";
import Loading from "@/components/Loading";
import PageLoadError from "@/components/PageLoadError";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { JobRun } from "@/types/run";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

import { formatRunTime, type RunTask } from "./runDetails";
import { formatDuration } from "./runStatus";
import { RunStatusTag } from "./RunStatusTag";

function TaskLog({ task }: { task: JobRun }) {
  const { t } = useTranslation();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const log = useQuery({
    queryKey: queryKeys.runs.log(workspaceId, task.id),
    queryFn: ({ signal }) => getJobRunLog(task.id, signal),
    enabled: workspaceId != null,
  });
  if (log.data) {
    const content = log.data.content;
    return (
      <>
        {log.isRefetchError && <Alert type="warning" showIcon title={t("runs.logLoadFailed")} />}
        {content ? (
          <pre className="run-detail-log" tabIndex={0} aria-label={t("runs.viewLog")}>
            {content}
          </pre>
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("taskEditor.runLogEmpty")} />
        )}
      </>
    );
  }
  if (log.isError) {
    return (
      <PageLoadError
        title={t("runs.logLoadFailed")}
        description={t("runs.logLoadDescription")}
        retryLabel={t("common.retry")}
        onRetry={() => void log.refetch()}
      />
    );
  }
  return <Loading />;
}

function TaskMeta({ task, standalone }: { task: JobRun; standalone: boolean }) {
  const { t } = useTranslation();
  const ids = [
    { key: "instance", label: t("runs.taskInstanceId"), children: task.id },
    { key: "definition", label: t("runs.jobId"), children: task.jobId },
    { key: "submitted", label: t("runs.submittedAt"), children: formatRunTime(task.startTime) },
  ];
  const items = standalone
    ? ids
    : [
        ...ids,
        { key: "ended", label: t("runs.endTime"), children: formatRunTime(task.endTime) },
        { key: "duration", label: t("runs.duration"), children: formatDuration(task.duration) },
      ];
  return <Descriptions size="small" column={{ xs: 1, sm: 2, lg: 3, xl: 4, xxl: 4 }} items={items} />;
}

function TaskHeading({
  task,
  onBack,
  backLabel,
}: {
  task: RunTask;
  onBack: () => void;
  backLabel?: string | undefined;
}) {
  const { t } = useTranslation();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus({ preventScroll: true }), []);
  return (
    <Flex align="center" wrap gap={8} className="run-detail-task-heading">
      <Button type="text" icon={<ArrowLeftOutlined aria-hidden />} onClick={onBack}>
        {backLabel}
      </Button>
      <h2 ref={titleRef} tabIndex={-1} className="app-section-title">
        {task.name}
      </h2>
      <RunStatusTag status={task.status} />
      <Tag>{t(`enums.JobType.${task.type}`)}</Tag>
    </Flex>
  );
}

interface RunTaskDetailProps {
  task?: JobRun | undefined;
  summary?: RunTask;
  onBack?: () => void;
  backLabel?: string;
}

export function RunTaskDetail({ task, summary, onBack, backLabel }: RunTaskDetailProps) {
  const { t } = useTranslation();
  return (
    <section className="run-detail-panel" aria-label={t("runs.taskDetail")}>
      {summary && onBack && <TaskHeading task={summary} onBack={onBack} backLabel={backLabel} />}
      {task ? (
        <>
          <div className="run-detail-task-meta">
            <TaskMeta task={task} standalone={!onBack} />
          </div>
          <Tabs
            defaultActiveKey="log"
            items={[
              { key: "log", label: t("runs.viewLog"), children: <TaskLog task={task} /> },
              {
                key: "params",
                label: t("runs.params"),
                children: <pre className="run-detail-log">{isNonEmptyString(task.params) ? task.params : "-"}</pre>,
              },
            ]}
          />
        </>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("runs.noTaskRun")} />
      )}
    </section>
  );
}
