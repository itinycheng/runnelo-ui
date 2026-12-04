import {
  AlignLeftOutlined,
  BulbOutlined,
  HistoryOutlined,
  PlayCircleOutlined,
  SaveOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { Button, Flex, Tooltip, Typography } from "antd";
import { useTranslation } from "react-i18next";
import type { JobType } from "@/constants/enums";
import { ExecutionFields } from "./TaskEditorFields";

export type TaskEditorPanel = "properties" | "history" | "review" | "parameters";

interface TaskEditorToolbarProps {
  taskType?: JobType;
  hasCode: boolean;
  dirty: boolean;
  action: TaskActionsProps;
  panel: TaskEditorPanel | null;
  panelId: string;
  onFormat?: () => void;
  onPanel: (panel: TaskEditorPanel) => void;
}

interface TaskActionsProps {
  saving: boolean;
  running: boolean;
  busy: boolean;
  canSave: boolean;
  runDisabledReason?: string;
  onRun: () => void;
  onSave: () => void;
}

function TaskActions({ action, dirty }: { action: TaskActionsProps; dirty: boolean }) {
  const { t } = useTranslation();
  const runDisabled = action.busy || Boolean(action.runDisabledReason);
  const runHint = action.runDisabledReason
    ? t(`taskEditor.${action.runDisabledReason}`)
    : t(dirty ? "taskEditor.saveAndRun" : "taskEditor.runHint");
  return (
    <>
      <Tooltip trigger={["hover", "focus"]} title={runHint}>
        <Button
          type="text"
          aria-disabled={runDisabled}
          loading={action.running}
          icon={<PlayCircleOutlined aria-hidden />}
          onClick={runDisabled ? undefined : action.onRun}
        >
          {t("taskEditor.run")}
        </Button>
      </Tooltip>
      <Tooltip trigger={["hover", "focus"]} title={t("taskEditor.saveHint")}>
        <Button
          type="text"
          aria-disabled={action.busy || !action.canSave}
          icon={<SaveOutlined aria-hidden />}
          loading={action.saving}
          onClick={action.busy || !action.canSave ? undefined : action.onSave}
        >
          {t("common.save")}
        </Button>
      </Tooltip>
    </>
  );
}

function TaskPanelControls({
  hasCode,
  panel,
  panelId,
  onPanel,
}: Pick<TaskEditorToolbarProps, "hasCode" | "panel" | "panelId" | "onPanel">) {
  const { t } = useTranslation();
  return (
    <Flex wrap gap={2} className="task-editor-panel-controls">
      {hasCode && (
        <Tooltip trigger={["hover", "focus"]} title={t("taskEditor.properties")}>
          <Button
            type="text"
            icon={<SettingOutlined aria-hidden />}
            aria-label={t("taskEditor.properties")}
            aria-expanded={panel === "properties"}
            aria-controls={panelId}
            onClick={() => onPanel("properties")}
          >
            <span className="task-editor-panel-label">{t("taskEditor.properties")}</span>
          </Button>
        </Tooltip>
      )}
      <Tooltip trigger={["hover", "focus"]} title={t("taskEditor.history")}>
        <Button
          type="text"
          icon={<HistoryOutlined aria-hidden />}
          aria-label={t("taskEditor.history")}
          aria-expanded={panel === "history"}
          aria-controls={panelId}
          onClick={() => onPanel("history")}
        >
          <span className="task-editor-panel-label">{t("taskEditor.history")}</span>
        </Button>
      </Tooltip>
    </Flex>
  );
}

export function TaskEditorToolbar({
  taskType,
  hasCode,
  dirty,
  action,
  panel,
  panelId,
  onFormat,
  onPanel,
}: TaskEditorToolbarProps) {
  const { t } = useTranslation();
  return (
    <Flex wrap align="start" gap={8} className="task-editor-toolbar">
      <Flex wrap align="center" gap={2}>
        <TaskActions action={action} dirty={dirty} />
        {onFormat && (
          <Tooltip trigger={["hover", "focus"]} title={t("taskEditor.formatHint")}>
            <Button type="text" icon={<AlignLeftOutlined aria-hidden />} onClick={onFormat}>
              {t("query.formatSql")}
            </Button>
          </Tooltip>
        )}
        {hasCode && (
          <Tooltip trigger={["hover", "focus"]} title={t("taskEditor.reviewHint")}>
            <Button
              type="text"
              icon={<BulbOutlined aria-hidden />}
              aria-expanded={panel === "review"}
              aria-controls={panelId}
              onClick={() => onPanel("review")}
            >
              {t("taskEditor.review")}
            </Button>
          </Tooltip>
        )}
        {dirty && (
          <Typography.Text type="secondary" className="task-editor-dirty" role="status">
            <span className="task-editor-dirty-label">{t("taskEditor.unsaved")}</span>
            {!action.runDisabledReason && (
              <span className="task-editor-touch-hint">{t("taskEditor.saveBeforeRun")}</span>
            )}
          </Typography.Text>
        )}
      </Flex>
      <ExecutionFields taskType={taskType} />
      <TaskPanelControls hasCode={hasCode} panel={panel} panelId={panelId} onPanel={onPanel} />
    </Flex>
  );
}
