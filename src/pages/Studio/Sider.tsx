import "./Sider.css";

import {
  ApartmentOutlined,
  DeleteOutlined,
  FolderAddOutlined,
  SearchOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Button, Flex, Tooltip, Typography } from "antd";
import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { hasDefinitionFilters } from "@/api/job";
import PanelResizeHandle from "@/components/PanelResizeHandle/PanelResizeHandle";
import { SIDEBAR_RAIL_WIDTH, SIDEBAR_WIDTH } from "@/constants/layout";
import JobTree from "@/pages/Studio/JobTree";
import { useAuthPermissions } from "@/stores/authStore";
import type { DefinitionSearchFilters } from "@/types/job";
import { hasPermission } from "@/utils/permission";

import DefinitionSearchBar from "./DefinitionSearchBar";
import TrashPanel from "./TrashPanel";

type PanelKey = "tree" | "search" | "errors" | "trash";

const PANELS: { key: PanelKey; icon: React.ReactNode; tooltip: string }[] = [
  { key: "tree", icon: <ApartmentOutlined />, tooltip: "sider.tree" },
  { key: "search", icon: <SearchOutlined />, tooltip: "sider.search" },
  { key: "errors", icon: <WarningOutlined />, tooltip: "sider.errors" },
  { key: "trash", icon: <DeleteOutlined />, tooltip: "sider.trash" },
];

const MIN_PANEL_WIDTH = 180;
const MAX_PANEL_WIDTH = 480;
/** The activity rail plus this panel make up the shared left column width. */
export const DEFAULT_PANEL_WIDTH = SIDEBAR_WIDTH - SIDEBAR_RAIL_WIDTH;

export default function SiderPanel() {
  const [activePanel, setActivePanel] = useState<PanelKey | null>(() =>
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(max-width: 767px)").matches
      ? null
      : "tree",
  );
  const [width, setWidth] = useState(DEFAULT_PANEL_WIDTH);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(max-width: 767px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setActivePanel(null);
    };
    media.addEventListener("change", onChange);
    return () => {
      media.removeEventListener("change", onChange);
    };
  }, []);

  const handlePanelClick = useCallback((key: PanelKey) => {
    setActivePanel((prev) => (prev === key ? null : key));
  }, []);

  return (
    <Flex className="studio-sider" style={{ height: "100%" }}>
      <ActivityBar activePanel={activePanel} onPanelClick={handlePanelClick} />
      {activePanel && <PanelContent activePanel={activePanel} width={width} onResize={setWidth} />}
    </Flex>
  );
}

function ActivityBar({
  activePanel,
  onPanelClick,
}: {
  activePanel: PanelKey | null;
  onPanelClick: (key: PanelKey) => void;
}) {
  const { t } = useTranslation();
  return (
    <Flex
      vertical
      align="center"
      style={{
        width: "var(--app-sidebar-rail-width)",
        flexShrink: 0,
        paddingTop: 4,
        gap: 4,
        borderInlineEnd: "1px solid var(--ant-color-border-secondary)",
      }}
    >
      {PANELS.map((panel) => (
        <Tooltip key={panel.key} title={t(panel.tooltip)} placement="right">
          <Button
            type="text"
            className="studio-activity-button studio-panel-toggle"
            icon={panel.icon}
            aria-label={t(panel.tooltip)}
            aria-pressed={activePanel === panel.key}
            onClick={() => {
              onPanelClick(panel.key);
            }}
          />
        </Tooltip>
      ))}
    </Flex>
  );
}

function PanelContent({
  activePanel,
  width,
  onResize,
}: {
  activePanel: PanelKey;
  width: number;
  onResize: (width: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <Flex vertical className="studio-sider-panel panel-resize-boundary" style={{ width }}>
      {activePanel === "tree" && <TreePanel />}
      {activePanel === "search" && <SearchPanel />}
      {activePanel === "errors" && <ErrorsPanel />}
      {activePanel === "trash" && <TrashPanel />}
      <PanelResizeHandle
        edge="right"
        label={t("sider.resizeExplorer")}
        width={width}
        min={MIN_PANEL_WIDTH}
        max={MAX_PANEL_WIDTH}
        onResize={onResize}
      />
    </Flex>
  );
}

function TreeFilterHeader({
  onCreateFolder,
  onToggleFilter,
  open,
  active,
}: {
  onCreateFolder?: (() => void) | undefined;
  onToggleFilter: () => void;
  open: boolean;
  active: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Flex className="studio-sider-header" align="center" justify="space-between">
      <Typography.Text className="studio-sider-title">{t("sider.jobs")}</Typography.Text>
      <Flex align="center" gap={4}>
        {onCreateFolder && (
          <Tooltip title={t("workflow.addGroup")} placement="left">
            <Button
              type="text"
              size="small"
              icon={<FolderAddOutlined aria-hidden />}
              aria-label={t("workflow.addGroup")}
              onClick={onCreateFolder}
            />
          </Tooltip>
        )}
        <Tooltip title={t("sider.filter")} placement="left">
          <Button
            type="text"
            size="small"
            icon={<SearchOutlined />}
            aria-label={t("sider.filter")}
            aria-pressed={open}
            onClick={onToggleFilter}
            style={{ color: active ? "var(--ant-color-primary)" : "var(--ant-color-text-tertiary)" }}
          />
        </Tooltip>
      </Flex>
    </Flex>
  );
}

function TreePanel() {
  const canCreateFolder = hasPermission(useAuthPermissions(), "TASK_EDIT");
  const [filters, setFilters] = useState<DefinitionSearchFilters>({});
  const [searchOpen, setSearchOpen] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);

  return (
    <Flex vertical style={{ height: "100%" }}>
      <TreeFilterHeader
        open={searchOpen}
        active={hasDefinitionFilters(filters)}
        onToggleFilter={() => {
          if (searchOpen) setFilters({});
          setSearchOpen(!searchOpen);
        }}
        onCreateFolder={
          canCreateFolder
            ? () => {
                setCreatingFolder(true);
              }
            : undefined
        }
      />
      {searchOpen && <DefinitionSearchBar filters={filters} setFilters={setFilters} />}
      <div className="studio-sider-body">
        <JobTree
          filters={filters}
          createFolderOpen={creatingFolder}
          onCloseCreateFolder={() => {
            setCreatingFolder(false);
          }}
        />
      </div>
    </Flex>
  );
}

function SearchPanel() {
  const { t } = useTranslation();
  const [filters, setFilters] = useState<DefinitionSearchFilters>({});

  return (
    <Flex vertical style={{ height: "100%" }}>
      <Flex className="studio-sider-header" align="center">
        <Typography.Text className="studio-sider-title">{t("sider.search")}</Typography.Text>
      </Flex>
      <DefinitionSearchBar filters={filters} setFilters={setFilters} />
      <div className="studio-sider-body">{hasDefinitionFilters(filters) && <JobTree filters={filters} />}</div>
    </Flex>
  );
}

/** Errors panel — placeholder for failed job list */
function ErrorsPanel() {
  const { t } = useTranslation();
  return (
    <Flex
      vertical
      align="center"
      justify="center"
      gap="small"
      style={{ height: "100%", padding: "var(--ant-padding)" }}
    >
      <WarningOutlined style={{ fontSize: 24, color: "var(--ant-color-text-quaternary)" }} />
      <Typography.Text type="secondary" className="app-meta-text">
        {t("sider.noErrors")}
      </Typography.Text>
    </Flex>
  );
}
