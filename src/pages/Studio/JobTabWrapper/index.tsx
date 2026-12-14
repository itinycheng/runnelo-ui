import { Alert, Button, Flex } from "antd";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { USE_MOCK_DEFINITION_GROUPS } from "@/config";
import DAGEditor from "@/pages/Studio/DAGEditor";
import JobForm from "@/pages/Studio/JobForm";
import StudioSideDrawer from "@/pages/Studio/StudioSideDrawer";
import type { JobInfo } from "@/types/entities";
import type { JobTreeNode } from "@/types/job";

import AlertsPanel from "./AlertsPanel";
import ParamsPanel from "./ParamsPanel";
import SchedulePanel from "./SchedulePanel";
import type { SettingsSection } from "./useSettingsDraft";

type PanelKey = SettingsSection;

interface PanelDef {
  key: PanelKey;
  titleKey: string;
}

const PANELS: PanelDef[] = [
  { key: "schedule", titleKey: "sidePanel.schedule" },
  { key: "params", titleKey: "sidePanel.params" },
  { key: "alerts", titleKey: "sidePanel.alerts" },
];

const BAR_WIDTH = 24;

interface PanelBarItemProps {
  label: string;
  isActive: boolean;
  disabled: boolean;
  onClick: () => void;
}

function PanelBarItem({ label, isActive, disabled, onClick }: PanelBarItemProps) {
  return (
    <Button
      type="text"
      className="studio-panel-toggle"
      aria-pressed={isActive}
      disabled={disabled}
      onClick={onClick}
      style={{
        writingMode: "vertical-rl",
        textOrientation: "mixed",
        width: BAR_WIDTH,
        height: "auto",
        padding: "8px 4px",
        letterSpacing: 1,
        whiteSpace: "nowrap",
        borderRadius: "var(--ant-border-radius-sm)",
        fontWeight: 400,
        userSelect: "none",
      }}
    >
      {label}
    </Button>
  );
}

const panelComponents = { schedule: SchedulePanel, params: ParamsPanel, alerts: AlertsPanel };

function PanelRail({
  refId,
  activePanel,
  onToggle,
}: {
  refId: JobTreeNode["refId"];
  activePanel: PanelKey | null;
  onToggle: (key: PanelKey) => void;
}) {
  const { t } = useTranslation();
  return (
    <Flex
      vertical
      align="center"
      style={{
        width: BAR_WIDTH,
        flexShrink: 0,
        borderLeft: "1px solid var(--ant-color-border-secondary)",
        background: "var(--ant-color-bg-layout)",
        paddingTop: 8,
        gap: 0,
      }}
    >
      {PANELS.map((panel) => (
        <PanelBarItem
          key={panel.key}
          label={t(panel.titleKey)}
          isActive={activePanel === panel.key}
          disabled={refId == null && panel.key !== "params"}
          onClick={() => {
            onToggle(panel.key);
          }}
        />
      ))}
    </Flex>
  );
}

function SettingsDrawer({
  node,
  panel,
  onSelect,
}: {
  node: JobTreeNode;
  panel: PanelKey | null;
  onSelect: (panel: PanelKey | null) => void;
}) {
  const { t } = useTranslation();
  const [visited, setVisited] = useState<PanelKey[]>([]);
  const canEditSettings = node.kind === "workflow" || USE_MOCK_DEFINITION_GROUPS;
  if (canEditSettings && panel && !visited.includes(panel)) setVisited([...visited, panel]);
  return (
    <StudioSideDrawer
      open={panel !== null}
      title={panel ? t(`sidePanel.${panel}`) : ""}
      onClose={() => {
        onSelect(null);
      }}
    >
      {canEditSettings
        ? visited.map((key) => {
            const Panel = panelComponents[key];
            return (
              <div key={key} hidden={panel !== key}>
                <Panel
                  nodeId={node.id}
                  onSaveFailed={() => {
                    onSelect(key);
                  }}
                />
              </div>
            );
          })
        : panel && <Alert type="info" showIcon title={t("sidePanel.taskSettingsUnavailable")} />}
    </StudioSideDrawer>
  );
}

export default function JobTabWrapper({
  node,
  tabKey = node.id,
  initialTask,
}: {
  node: JobTreeNode;
  tabKey?: string;
  initialTask?: JobInfo | undefined;
}) {
  const [activePanel, setActivePanel] = useState<PanelKey | null>(null);
  const isWorkflow = node.kind === "workflow";
  const hasDefinitionSettings = node.kind !== "group";
  const taskParameters = node.kind === "task" && activePanel === "params";
  const settingsPanelOpen = activePanel !== null && !taskParameters;

  const toggle = (key: PanelKey) => {
    setActivePanel((prev) => (prev === key ? null : key));
  };

  return (
    <Flex style={{ height: "100%", overflow: "hidden" }}>
      <div
        style={{
          flex: 1,
          minWidth: 0,
          position: "relative",
          overflow: "hidden",
        }}
      >
        {isWorkflow ? (
          <DAGEditor workflowId={node.refId} workflowName={node.name} />
        ) : (
          <JobForm
            nodeId={tabKey}
            initialDraft={initialTask}
            parametersOpen={taskParameters}
            onCloseParameters={() => {
              setActivePanel((panel) => (panel === "params" ? null : panel));
            }}
            settingsPanelOpen={settingsPanelOpen}
            onTaskPanelOpen={() => {
              setActivePanel(null);
            }}
          />
        )}
        {hasDefinitionSettings && node.refId != null && (
          <SettingsDrawer
            key={node.id}
            node={node}
            panel={taskParameters ? null : activePanel}
            onSelect={setActivePanel}
          />
        )}
      </div>

      {hasDefinitionSettings && <PanelRail refId={node.refId} activePanel={activePanel} onToggle={toggle} />}
    </Flex>
  );
}
