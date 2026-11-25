import { Alert, Button, Card, ConfigProvider, Flex, Spin, Tag, Tooltip, Typography, message } from "antd";
import { CopyOutlined, ArrowRightOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { ShareCardSummary } from "@/types/shareCard";
import { getShareCardPreview } from "@/api/shareCard";
import { studioDefinitionPath } from "@/pages/Studio/definitionLink";
import { RunStatusTag } from "@/pages/Runs/RunStatusTag";
import { execIsRunning, execStatusSemantic, type RunSemantic } from "@/pages/Runs/runStatus";
import { executionStatusVisualColor } from "@/utils/statusColor";
import { TaskIcon } from "@/components/TaskIcon";
import BrandLogo from "@/components/BrandLogo";
import { LIFECYCLE_LABEL_KEY } from "@/pages/Studio/lifecycle";
import { useThemeStore } from "@/stores/themeStore";
import { appThemes, type ThemePresetKey } from "@/theme";
import { formatCardDateTime } from "./formatCardDateTime";
import { shareCardTheme } from "./shareCardTheme";
import "./ShareCard.css";

const LEGEND: {
  semantic: RunSemantic;
  status: "SUCCESS" | "FAILURE" | "RUNNING" | "WAITING" | "KILLED";
  label: string;
}[] = [
  { semantic: "success", status: "SUCCESS", label: "enums.ExecutionStatus.SUCCESS" },
  { semantic: "failed", status: "FAILURE", label: "enums.ExecutionStatus.FAILURE" },
  { semantic: "running", status: "RUNNING", label: "enums.ExecutionStatus.RUNNING" },
  { semantic: "waiting", status: "WAITING", label: "enums.ExecutionStatus.WAITING" },
  { semantic: "killed", status: "KILLED", label: "enums.ExecutionStatus.KILLED" },
];

function StatusLegend({ runs }: { runs: ShareCardSummary["recentRuns"] }) {
  const { t } = useTranslation();
  const present = new Set(runs.map((run) => execStatusSemantic(run.status)));
  if (present.size === 0) return null;
  return (
    <div className="share-card-legend">
      {LEGEND.filter((item) => present.has(item.semantic)).map((item) => (
        <span key={item.semantic}>
          <i style={{ backgroundColor: executionStatusVisualColor(item.status) }} aria-hidden />
          {t(item.label)}
        </span>
      ))}
    </div>
  );
}

function CardMetadata({ summary }: { summary: ShareCardSummary }) {
  const { t } = useTranslation();
  const status = summary.scheduleStatus;
  const nextRun =
    status !== "SCHEDULING"
      ? t("shareCard.scheduleInactive")
      : summary.nextRunAt
        ? formatCardDateTime(summary.nextRunAt, summary.timeZone)
        : t("shareCard.nextRunUnknown");
  return (
    <div className="share-card-meta">
      <div className="share-card-meta-item">
        <Typography.Text type="secondary">{t("shareCard.scheduleStatus")}</Typography.Text>
        <div>
          <Tag color={status === "SCHEDULING" ? "success" : status === "ONLINE" ? "processing" : "default"}>
            {t(LIFECYCLE_LABEL_KEY[status])}
          </Tag>
        </div>
      </div>
      <div className="share-card-meta-item">
        <Typography.Text type="secondary">{t("shareCard.nextRun")}</Typography.Text>
        <Typography.Text strong>{nextRun}</Typography.Text>
      </div>
      <div className="share-card-meta-item">
        <Typography.Text type="secondary">{t("shareCard.creatorMaintainer")}</Typography.Text>
        <Typography.Text strong>{summary.creatorName ?? t("shareCard.unknownMaintainer")}</Typography.Text>
      </div>
      <div className="share-card-meta-item">
        <Typography.Text type="secondary">{t("shareCard.workspace")}</Typography.Text>
        <Typography.Text strong>
          {summary.workspaceIsDefault ? t("workspace.defaultName") : summary.workspaceName}
        </Typography.Text>
      </div>
    </div>
  );
}

function RunTimeline({ runs, timeZone }: { runs: ShareCardSummary["recentRuns"]; timeZone: string }) {
  const { t } = useTranslation();
  const oldest = runs.at(-1);
  const newest = runs[0];
  const historyDate = (value: string) => formatCardDateTime(value, timeZone);
  if (!oldest || !newest)
    return (
      <Typography.Text type="secondary" className="share-card-no-runs">
        {t("shareCard.noRuns")}
      </Typography.Text>
    );
  return (
    <div className="share-card-history">
      <div className="share-card-timeline" role="group" aria-label={t("shareCard.timelineHint")}>
        {[...runs].reverse().map((run) => (
          <Tooltip
            key={run.startedAt}
            title={`${t(`enums.ExecutionStatus.${run.status}`)} · ${formatCardDateTime(run.startedAt, timeZone)}`}
          >
            <span
              className="share-card-run-dot"
              style={{ backgroundColor: executionStatusVisualColor(run.status) }}
              aria-label={t(`enums.ExecutionStatus.${run.status}`)}
              role="img"
            />
          </Tooltip>
        ))}
      </div>
      <div
        className="share-card-history-range"
        aria-label={t("shareCard.historyRange", {
          from: historyDate(oldest.startedAt),
          to: historyDate(newest.startedAt),
        })}
      >
        <time dateTime={oldest.startedAt}>{historyDate(oldest.startedAt)}</time>
        <time dateTime={newest.startedAt}>{historyDate(newest.startedAt)}</time>
      </div>
    </div>
  );
}

function formatRunDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = String(Math.floor(total / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const remaining = String(total % 60).padStart(2, "0");
  return `${hours}:${minutes}:${remaining}`;
}

function RunSummary({ summary }: { summary: ShareCardSummary }) {
  const { t } = useTranslation();
  const last = summary.lastRun;
  const inFlight = last ? execIsRunning(last.status) : false;
  return (
    <>
      <div className="share-card-last-run">
        <Typography.Text type="secondary">{t("shareCard.lastRun")}</Typography.Text>
        {last ? (
          <Flex align="center" gap={16} wrap className="share-card-last-run-main">
            <RunStatusTag status={last.status} />
            <div className="share-card-last-run-facts">
              <div className="share-card-last-run-fact">
                <Typography.Text type="secondary">
                  {t(inFlight || !last.endedAt ? "shareCard.startedAt" : "shareCard.endedAt")}
                </Typography.Text>
                <Typography.Text strong>
                  {formatCardDateTime(!inFlight && last.endedAt ? last.endedAt : last.startedAt, summary.timeZone)}
                </Typography.Text>
              </div>
              {last.durationSeconds != null && (
                <div className="share-card-last-run-fact">
                  <Typography.Text type="secondary">
                    {t(inFlight ? "shareCard.elapsed" : "shareCard.duration")}
                  </Typography.Text>
                  <Typography.Text strong>{formatRunDuration(last.durationSeconds)}</Typography.Text>
                </div>
              )}
            </div>
          </Flex>
        ) : (
          <Typography.Text>{t("shareCard.neverRun")}</Typography.Text>
        )}
      </div>
      <div className="share-card-runs" aria-label={t("shareCard.recentSample", { count: summary.recentRuns.length })}>
        <div className="share-card-runs-header">
          <Typography.Text strong className="share-card-runs-title">
            {t("shareCard.recentSample", { count: summary.recentRuns.length })}
          </Typography.Text>
          <StatusLegend runs={summary.recentRuns} />
        </div>
        <RunTimeline runs={summary.recentRuns} timeZone={summary.timeZone} />
      </div>
    </>
  );
}

function ShareCard({ summary, preset }: { summary: ShareCardSummary; preset: ThemePresetKey }) {
  const { t } = useTranslation();
  const detailPath = studioDefinitionPath(summary);
  return (
    <Card className="share-card" variant="outlined">
      <div className="share-card-heading">
        <span className="share-card-type-icon">
          <TaskIcon type={summary.kind} size={22} />
        </span>
        <span className="share-card-kind">{t(summary.kind === "task" ? "shareCard.task" : "shareCard.workflow")}</span>
        <h1 className="share-card-title" title={summary.name}>
          {summary.name}
        </h1>
      </div>
      <CardMetadata summary={summary} />
      <RunSummary summary={summary} />
      <Flex justify="space-between" align="center" gap={12} className="share-card-footer">
        <Flex align="center" gap={8} wrap className="share-card-source">
          <span className="share-card-brand-lockup">
            <BrandLogo preset={preset} height={17} />
          </span>
          <span className="share-card-source-divider" aria-hidden>
            ·
          </span>
          <Typography.Text type="secondary" className="share-card-checked">
            {t("shareCard.checkedAt", { time: formatCardDateTime(summary.checkedAt, summary.timeZone) })}
          </Typography.Text>
        </Flex>
        <Link to={detailPath} className="share-card-detail-link">
          {t("shareCard.viewDetails")} <ArrowRightOutlined aria-hidden />
        </Link>
      </Flex>
    </Card>
  );
}

function SharePageHeader({ embedded, disabled, onCopy }: { embedded: boolean; disabled: boolean; onCopy: () => void }) {
  const { t } = useTranslation();
  if (embedded) return null;
  return (
    <Flex justify="space-between" align="center" className="share-card-page-header">
      <Typography.Text strong>Runnelo</Typography.Text>
      <Button icon={<CopyOutlined aria-hidden />} onClick={onCopy} disabled={disabled}>
        {t("shareCard.copyLink")}
      </Button>
    </Flex>
  );
}

function SharePageNote({ embedded }: { embedded: boolean }) {
  const { t } = useTranslation();
  if (embedded) return null;
  return (
    <Typography.Paragraph type="secondary" className="share-card-page-note">
      {t("shareCard.previewNote")}
    </Typography.Paragraph>
  );
}

export default function ShareCardPage() {
  const { t } = useTranslation();
  const { kind, id } = useParams();
  const [search] = useSearchParams();
  const [messageApi, contextHolder] = message.useMessage();
  const refId = Number(id);
  const workspaceId = Number(search.get("workspace"));
  const embedded = search.get("embed") === "1";
  const savedPreset = useThemeStore((state) => state.preset);
  const preset = shareCardTheme(search.get("theme"), embedded, savedPreset);
  const valid =
    (kind === "task" || kind === "workflow") &&
    Number.isSafeInteger(refId) &&
    refId > 0 &&
    Number.isSafeInteger(workspaceId) &&
    workspaceId > 0;
  const query = useQuery({
    queryKey: ["share-card-preview", kind, refId, workspaceId],
    queryFn: () => getShareCardPreview(kind as "task" | "workflow", refId, workspaceId),
    enabled: valid,
    refetchInterval: 30_000,
  });

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      void messageApi.success(t("shareCard.copied"));
    } catch {
      void messageApi.error(t("shareCard.copyFailed"));
    }
  };

  return (
    <ConfigProvider theme={appThemes[preset]}>
      <main className="share-card-page" data-embedded={embedded}>
        {contextHolder}
        <div className="share-card-page-content">
          <SharePageHeader embedded={embedded} disabled={!query.data} onCopy={() => void copyLink()} />
          {!valid && <Alert type="error" showIcon message={t("shareCard.invalid")} />}
          {valid && query.isPending && <Spin className="share-card-loading" />}
          {valid && query.isError && <Alert type="error" showIcon message={t("shareCard.unavailable")} />}
          {query.data && <ShareCard summary={query.data} preset={preset} />}
          <SharePageNote embedded={embedded} />
        </div>
      </main>
    </ConfigProvider>
  );
}
