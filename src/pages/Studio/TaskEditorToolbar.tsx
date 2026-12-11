import {
  AlignLeftOutlined,
  BulbOutlined,
  HistoryOutlined,
  PlayCircleOutlined,
  SaveOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { Button, Flex, Tooltip } from "antd";
import { useTranslation } from "react-i18next";

import type { JobType } from "@/constants/enums";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

import { ExecutionFields } from "./TaskEditorFields";

export type TaskEditorPanel = "properties" | "history" | "review" | "parameters";

interface TaskEditorToolbarProps {
  taskType?: JobType | undefined;
  hasCode: boolean;
  dirty: boolean;
  action: TaskActionsProps;
  panel: TaskEditorPanel | null;
  panelId: string;
  onFormat?: (() => void) | undefined;
  formatting: boolean;
  onPanel: (panel: TaskEditorPanel) => void;
}

interface TaskActionsProps {
  saving: boolean;
  running: boolean;
  busy: boolean;
  canSave: boolean;
  runDisabledReason?: string | undefined;
  onRun: () => void;
  onSave: () => void;
}

function TaskActions({ action, dirty }: { action: TaskActionsProps; dirty: boolean }) {
  const { t } = useTranslation();
  const runDisabled = action.busy || Boolean(action.runDisabledReason);
  const runHint = isNonEmptyString(action.runDisabledReason)
    ? t(`taskEditor.${action.runDisabledReason}`)
    : t(dirty ? "taskEditor.saveAndRun" : "taskEditor.runHint");
  return (
    <Flex align="center" gap={4}>
      <Tooltip trigger={["hover", "focus"]} title={runHint}>
        <Button
          type={runDisabled ? "default" : "primary"}
          aria-disabled={runDisabled}
          aria-description={runHint}
          loading={action.running}
          icon={<PlayCircleOutlined aria-hidden />}
          onClick={runDisabled ? undefined : action.onRun}
        >
          {t("taskEditor.run")}
        </Button>
      </Tooltip>
      <Tooltip trigger={["hover", "focus"]} title={t("taskEditor.saveHint")}>
        <Button
          aria-disabled={action.busy || !action.canSave}
          icon={<SaveOutlined aria-hidden />}
          loading={action.saving}
          onClick={action.busy || !action.canSave ? undefined : action.onSave}
        >
          {t("common.save")}
        </Button>
      </Tooltip>
    </Flex>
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
            className="studio-panel-toggle"
            icon={<SettingOutlined aria-hidden />}
            aria-label={t("taskEditor.properties")}
            aria-expanded={panel === "properties"}
            aria-controls={panelId}
            onClick={() => {
              onPanel("properties");
            }}
          >
            <span className="task-editor-panel-label">{t("taskEditor.properties")}</span>
          </Button>
        </Tooltip>
      )}
      <Tooltip trigger={["hover", "focus"]} title={t("taskEditor.history")}>
        <Button
          type="text"
          className="studio-panel-toggle"
          icon={<HistoryOutlined aria-hidden />}
          aria-label={t("taskEditor.history")}
          aria-expanded={panel === "history"}
          aria-controls={panelId}
          onClick={() => {
            onPanel("history");
          }}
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
  formatting,
  onPanel,
}: TaskEditorToolbarProps) {
  const { t } = useTranslation();
  return (
    <Flex wrap align="center" gap="6px var(--ant-padding-sm)" className="task-editor-toolbar">
      <Flex wrap align="center" gap="6px var(--ant-padding-xs)" className="task-editor-actions">
        <TaskActions action={action} dirty={dirty} />
        {hasCode && (
          <Flex align="center" gap={2}>
            {onFormat && (
              <Tooltip trigger={["hover", "focus"]} title={t("taskEditor.formatHint")}>
                <Button type="text" icon={<AlignLeftOutlined aria-hidden />} loading={formatting} onClick={onFormat}>
                  {t("taskEditor.formatCode")}
                </Button>
              </Tooltip>
            )}
            <Tooltip trigger={["hover", "focus"]} title={t("taskEditor.reviewHint")}>
              <Button
                type="text"
                icon={<BulbOutlined aria-hidden />}
                aria-expanded={panel === "review"}
                aria-controls={panelId}
                onClick={() => {
                  onPanel("review");
                }}
              >
                {t("taskEditor.review")}
              </Button>
            </Tooltip>
          </Flex>
        )}
      </Flex>
      <ExecutionFields taskType={taskType} />
      <TaskPanelControls hasCode={hasCode} panel={panel} panelId={panelId} onPanel={onPanel} />
    </Flex>
  );
}
