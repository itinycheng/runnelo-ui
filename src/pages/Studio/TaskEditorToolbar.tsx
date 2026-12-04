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
  saving: boolean;
  panel: TaskEditorPanel | null;
  panelId: string;
  onSave: () => void;
  onFormat?: () => void;
  onPanel: (panel: TaskEditorPanel) => void;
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
  saving,
  panel,
  panelId,
  onSave,
  onFormat,
  onPanel,
}: TaskEditorToolbarProps) {
  const { t } = useTranslation();
  const runUnavailable = t("taskEditor.runUnavailable");
  return (
    <Flex wrap align="start" gap={8} className="task-editor-toolbar">
      <Flex wrap align="center" gap={2}>
        <Tooltip
          trigger={["hover", "focus"]}
          title={
            dirty ? (
              <>
                {t("taskEditor.saveAndRun")}
                <br />
                {runUnavailable}
              </>
            ) : (
              runUnavailable
            )
          }
        >
          <Button type="text" aria-disabled="true" icon={<PlayCircleOutlined aria-hidden />}>
            {t("taskEditor.run")}
          </Button>
        </Tooltip>
        <Tooltip trigger={["hover", "focus"]} title={t("taskEditor.saveHint")}>
          <Button type="text" icon={<SaveOutlined aria-hidden />} loading={saving} onClick={onSave}>
            {t("common.save")}
          </Button>
        </Tooltip>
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
            <span className="task-editor-touch-hint">{t("taskEditor.saveBeforeRun")}</span>
          </Typography.Text>
        )}
      </Flex>
      <ExecutionFields taskType={taskType} />
      <TaskPanelControls hasCode={hasCode} panel={panel} panelId={panelId} onPanel={onPanel} />
    </Flex>
  );
}
