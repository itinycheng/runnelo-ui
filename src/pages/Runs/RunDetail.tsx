import "./RunDetail.css";

import { ArrowLeftOutlined } from "@ant-design/icons";
import { useIsFetching, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Descriptions, Flex, Tag } from "antd";
import { lazy, Suspense, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link, type To, useLocation, useNavigate } from "react-router-dom";

import { queryKeys } from "@/api/queryKeys";
import { getFlowRunDetail } from "@/api/run";
import Loading from "@/components/Loading";
import PageLoadError from "@/components/PageLoadError";
import { SECTION_GAP } from "@/constants/layout";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { FlowRunDetail } from "@/types/run";

import { formatRunTags } from "./runDetails";
import { formatRunTime, isSingleTaskRun } from "./runDetails";
import { RunKillButton } from "./RunKillButton";
import { formatDuration, isFlowType } from "./runStatus";
import { RunStatusTag } from "./RunStatusTag";
import { RunTaskDetail } from "./RunTaskDetail";
import { useKillFlowRun } from "./useKillFlowRun";

const WorkflowRunDetail = lazy(() => import("./WorkflowRunDetail"));

function RunOverview({
  run,
  refreshing,
  onRefresh,
}: {
  run: FlowRunDetail;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  const kill = useKillFlowRun();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus({ preventScroll: true }), []);
  const runType = isSingleTaskRun(run) ? (run.nodes[0]?.type ?? run.type) : run.type;
  const typeGroup = isFlowType(runType) ? "JobFlowType" : "JobType";

  return (
    <header className="run-detail-header">
      <Flex align="center" justify="space-between" wrap gap={8}>
        <Flex align="center" wrap gap={8}>
          <h1 ref={titleRef} tabIndex={-1} className="app-page-title">
            {run.name}
          </h1>
          <RunStatusTag status={run.status} />
          <Tag>{t(`enums.${typeGroup}.${runType}`)}</Tag>
        </Flex>
        <Flex align="center" gap={8} wrap>
          <Button loading={refreshing} onClick={onRefresh}>
            {t("common.refresh")}
          </Button>
          <RunKillButton run={run} onKill={kill.mutate} loading={kill.isPending} />
        </Flex>
      </Flex>
      <Descriptions
        size="small"
        column={{ xs: 1, sm: 2, lg: 3, xl: 4, xxl: 4 }}
        items={[
          { key: "id", label: t("runs.instanceId"), children: run.id },
          { key: "definition", label: t("runs.flowId"), children: run.flowId },
          { key: "owner", label: t("runs.owner"), children: run.submitter },
          { key: "duration", label: t("runs.duration"), children: formatDuration(run.duration) },
          { key: "startTime", label: t("runs.startTime"), children: formatRunTime(run.startTime) },
          { key: "endTime", label: t("runs.endTime"), children: formatRunTime(run.endTime) },
          { key: "tags", label: t("runs.tags"), children: formatRunTags(run.tags) },
        ]}
      />
    </header>
  );
}

function RunContent({ run }: { run: FlowRunDetail }) {
  if (isSingleTaskRun(run)) return <RunTaskDetail task={run.nodes[0]} />;
  return (
    <Suspense fallback={<Loading />}>
      <WorkflowRunDetail run={run} />
    </Suspense>
  );
}

export default function RunDetail({ runId, backTo }: { runId: string; backTo: To }) {
  const { t } = useTranslation();
  const state: unknown = useLocation().state;
  const navigate = useNavigate();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const queryClient = useQueryClient();
  const activeLogs = { queryKey: queryKeys.runs.log(workspaceId), type: "active" } as const;
  const refreshingLogs = useIsFetching(activeLogs) > 0;
  const detail = useQuery({
    queryKey: queryKeys.runs.detail(workspaceId, runId),
    queryFn: () => getFlowRunDetail(runId, { suppressErrorToast: true }),
    enabled: workspaceId != null,
  });

  function refresh() {
    void detail.refetch({ cancelRefetch: false });
    void queryClient.refetchQueries(activeLogs, { cancelRefetch: false });
  }

  return (
    <Flex vertical gap={SECTION_GAP} className="run-detail">
      <Link
        className="run-detail-back"
        to={backTo}
        replace
        onClick={(event) => {
          if (
            !(state !== null && typeof state === "object" && "fromRunsList" in state && state.fromRunsList === true) ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          )
            return;
          event.preventDefault();
          void navigate(-1);
        }}
      >
        <ArrowLeftOutlined aria-hidden /> {t("runs.backToList")}
      </Link>
      {detail.data ? (
        <>
          <RunOverview run={detail.data} refreshing={detail.isRefetching || refreshingLogs} onRefresh={refresh} />
          {detail.isRefetchError && <Alert type="warning" showIcon title={t("runs.detailLoadError")} />}
          <RunContent run={detail.data} />
        </>
      ) : detail.isError ? (
        <PageLoadError
          title={t("runs.detailLoadError")}
          description={t("runs.listLoadErrorDescription")}
          retryLabel={t("common.retry")}
          onRetry={() => void detail.refetch()}
        />
      ) : (
        <Loading />
      )}
    </Flex>
  );
}
