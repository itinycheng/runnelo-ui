import "./Sider.css";

import {
  ApartmentOutlined,
  DeleteOutlined,
  FilterOutlined,
  FolderAddOutlined,
  SearchOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Badge, Button, Flex, Input, Popover, Tag, Tooltip, Typography } from "antd";
import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { SIDEBAR_RAIL_WIDTH, SIDEBAR_WIDTH } from "@/constants/layout";
import JobTree from "@/pages/Studio/JobTree";
import { useAuthPermissions } from "@/stores/authStore";
import { hasPermission } from "@/utils/permission";

import TrashPanel from "./TrashPanel";

const JOB_TYPE_FILTERS = [
  { labelKey: "enums.JobType.FLINK_SQL", value: "FLINK_SQL" },
  { labelKey: "enums.JobType.FLINK_JAR", value: "FLINK_JAR" },
  { labelKey: "enums.JobType.COMMON_JAR", value: "COMMON_JAR" },
  { labelKey: "enums.JobType.CLICKHOUSE_SQL", value: "CLICKHOUSE_SQL" },
  { labelKey: "enums.JobType.MYSQL_SQL", value: "MYSQL_SQL" },
  { labelKey: "enums.JobType.HIVE_SQL", value: "HIVE_SQL" },
  { labelKey: "enums.JobType.SHELL", value: "SHELL" },
  { labelKey: "enums.JobType.CONDITION", value: "CONDITION" },
  { labelKey: "enums.JobType.DEPENDENT", value: "DEPENDENT" },
  { labelKey: "enums.JobType.SUB_FLOW", value: "SUB_FLOW" },
  { labelKey: "workflow.title", value: "workflow" },
];

const STATUS_FILTERS = [
  { labelKey: "jobStatus.success", value: "success" },
  { labelKey: "jobStatus.failed", value: "failed" },
  { labelKey: "jobStatus.running", value: "running" },
  { labelKey: "jobStatus.pending", value: "pending" },
  { labelKey: "jobStatus.stopped", value: "stopped" },
  { labelKey: "jobStatus.scheduling", value: "scheduling" },
];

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

/** Panel width with a drag-to-resize handler (resets to default on refresh). */
function usePanelWidth() {
  const [width, setWidth] = useState(DEFAULT_PANEL_WIDTH);

  const resizeWithKey = useCallback((e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 20 : 10;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      setWidth((current) =>
        Math.min(MAX_PANEL_WIDTH, Math.max(MIN_PANEL_WIDTH, current + (e.key === "ArrowRight" ? step : -step))),
      );
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setWidth(e.key === "Home" ? MIN_PANEL_WIDTH : MAX_PANEL_WIDTH);
    }
  }, []);

  const startResize = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = width;
      const onMove = (ev: MouseEvent) => {
        const next = Math.min(MAX_PANEL_WIDTH, Math.max(MIN_PANEL_WIDTH, startWidth + ev.clientX - startX));
        setWidth(next);
      };
      const onUp = () => {
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("mouseup", onUp);
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      };
      document.addEventListener("mousemove", onMove);
      document.addEventListener("mouseup", onUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    },
    [width],
  );

  return { width, startResize, resizeWithKey };
}

export default function SiderPanel() {
  const { t } = useTranslation();
  const [activePanel, setActivePanel] = useState<PanelKey | null>(() =>
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(max-width: 767px)").matches
      ? null
      : "tree",
  );
  const { width, startResize, resizeWithKey } = usePanelWidth();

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
      {activePanel && (
        <>
          <PanelContent activePanel={activePanel} width={width} />
          <div
            className="sider-resizer"
            role="separator"
            tabIndex={0}
            aria-label={t("sider.resizeExplorer")}
            aria-orientation="vertical"
            aria-valuemin={MIN_PANEL_WIDTH}
            aria-valuemax={MAX_PANEL_WIDTH}
            aria-valuenow={width}
            onMouseDown={startResize}
            onKeyDown={resizeWithKey}
          />
        </>
      )}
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

function PanelContent({ activePanel, width }: { activePanel: PanelKey; width: number }) {
  return (
    <Flex
      vertical
      className="studio-sider-panel"
      style={{
        width,
        flexShrink: 0,
        overflow: "hidden",
        borderRight: "1px solid var(--ant-color-border-secondary)",
      }}
    >
      {activePanel === "tree" && <TreePanel />}
      {activePanel === "search" && <SearchPanel />}
      {activePanel === "errors" && <ErrorsPanel />}
      {activePanel === "trash" && <TrashPanel />}
    </Flex>
  );
}

interface FilterState {
  keyword: string;
  types: string[];
  statuses: string[];
}

/** Type + status checkable tags shown inside the filter popover. */
function FilterPopoverContent({
  types,
  statuses,
  onToggleType,
  onToggleStatus,
  onClear,
}: {
  types: string[];
  statuses: string[];
  onToggleType: (value: string) => void;
  onToggleStatus: (value: string) => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const section = (
    title: string,
    items: { value: string; label: string }[],
    selected: string[],
    onToggle: (value: string) => void,
  ) => (
    <div>
      <Typography.Text type="secondary" className="app-meta-text">
        {title}
      </Typography.Text>
      <Flex wrap gap={4} style={{ marginTop: 6 }}>
        {items.map((item) => (
          <Tag.CheckableTag
            key={item.value}
            checked={selected.includes(item.value)}
            onChange={() => {
              onToggle(item.value);
            }}
            style={{ cursor: "pointer", margin: 0 }}
          >
            {item.label}
          </Tag.CheckableTag>
        ))}
      </Flex>
    </div>
  );

  return (
    <Flex vertical gap={10} style={{ width: 208 }}>
      {section(
        t("sider.filterType"),
        JOB_TYPE_FILTERS.map((item) => ({ value: item.value, label: t(item.labelKey) })),
        types,
        onToggleType,
      )}
      {section(
        t("sider.filterStatus"),
        STATUS_FILTERS.map((s) => ({ value: s.value, label: t(s.labelKey) })),
        statuses,
        onToggleStatus,
      )}
      {types.length + statuses.length > 0 && (
        <Button
          type="link"
          size="small"
          style={{ padding: 0, height: "auto", alignSelf: "flex-start" }}
          onClick={onClear}
        >
          {t("sider.clearFilter")}
        </Button>
      )}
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

/** Explorer header with a collapsible inline filter (keyword + type/status popover). */
function TreeFilterBar({
  onChange,
  onCreateFolder,
}: {
  onChange: (filter: FilterState) => void;
  onCreateFolder?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [types, setTypes] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<string[]>([]);
  const activeFilterCount = types.length + statuses.length;

  useEffect(() => {
    onChange({ keyword, types, statuses });
  }, [keyword, types, statuses, onChange]);

  // Collapsing the filter also clears it, so a hidden filter never silently narrows the tree.
  const toggleOpen = useCallback(() => {
    setOpen((prev) => {
      if (prev) {
        setKeyword("");
        setTypes([]);
        setStatuses([]);
      }
      return !prev;
    });
  }, []);

  const toggle = (value: string, setList: React.Dispatch<React.SetStateAction<string[]>>) => {
    setList((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  };

  const active = open && (keyword.trim() !== "" || activeFilterCount > 0);

  return (
    <>
      <TreeFilterHeader onCreateFolder={onCreateFolder} onToggleFilter={toggleOpen} open={open} active={active} />
      {open && (
        <Flex className="studio-sider-filter" gap={4}>
          <Input
            placeholder={t("workflow.searchPlaceholder")}
            prefix={<SearchOutlined />}
            allowClear
            size="small"
            autoFocus
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
            }}
          />
          <Popover
            trigger="click"
            placement="bottomRight"
            content={
              <FilterPopoverContent
                types={types}
                statuses={statuses}
                onToggleType={(v) => {
                  toggle(v, setTypes);
                }}
                onToggleStatus={(v) => {
                  toggle(v, setStatuses);
                }}
                onClear={() => {
                  setTypes([]);
                  setStatuses([]);
                }}
              />
            }
          >
            <Badge count={activeFilterCount} size="small" offset={[-2, 2]}>
              <Button size="small" icon={<FilterOutlined />} type={activeFilterCount > 0 ? "primary" : "default"} />
            </Badge>
          </Popover>
        </Flex>
      )}
    </>
  );
}

/** Tree panel — job tree with add group button and a collapsible inline filter */
function TreePanel() {
  const canCreateFolder = hasPermission(useAuthPermissions(), "TASK_EDIT");
  const [filter, setFilter] = useState<FilterState>({ keyword: "", types: [], statuses: [] });
  const [creatingFolder, setCreatingFolder] = useState(false);

  return (
    <Flex vertical style={{ height: "100%" }}>
      <TreeFilterBar
        onChange={setFilter}
        onCreateFolder={
          canCreateFolder
            ? () => {
                setCreatingFolder(true);
              }
            : undefined
        }
      />
      <div className="studio-sider-body">
        <JobTree
          searchKeyword={filter.keyword}
          typeFilter={filter.types}
          statusFilter={filter.statuses}
          createFolderOpen={creatingFolder}
          onCloseCreateFolder={() => {
            setCreatingFolder(false);
          }}
        />
      </div>
    </Flex>
  );
}

/** Search panel — keyword + type filter + results */
function SearchPanel() {
  const { t } = useTranslation();
  const [searchKeyword, setSearchKeyword] = useState("");
  const [typeFilter, setTypeFilter] = useState<string[]>([]);

  const toggleTypeFilter = useCallback((value: string) => {
    setTypeFilter((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  }, []);

  return (
    <Flex vertical style={{ height: "100%" }}>
      <Flex className="studio-sider-header" align="center">
        <Typography.Text className="studio-sider-title">{t("sider.search")}</Typography.Text>
      </Flex>
      <Flex className="studio-sider-filter" vertical gap="small">
        <Input
          placeholder={t("workflow.searchPlaceholder")}
          prefix={<SearchOutlined />}
          allowClear
          size="small"
          value={searchKeyword}
          onChange={(e) => {
            setSearchKeyword(e.target.value);
          }}
          autoFocus
        />
        <Flex wrap gap={4}>
          {JOB_TYPE_FILTERS.map((item) => (
            <Tag.CheckableTag
              key={item.value}
              checked={typeFilter.includes(item.value)}
              onChange={() => {
                toggleTypeFilter(item.value);
              }}
              style={{ cursor: "pointer", margin: 0 }}
            >
              {t(item.labelKey)}
            </Tag.CheckableTag>
          ))}
        </Flex>
      </Flex>
      <div className="studio-sider-body">
        {searchKeyword.trim() || typeFilter.length > 0 ? (
          <JobTree searchKeyword={searchKeyword} typeFilter={typeFilter} />
        ) : (
          <Flex vertical align="center" justify="center" gap="small" style={{ height: "100%", opacity: 0.4 }}>
            <SearchOutlined style={{ fontSize: 24 }} />
            <Typography.Text type="secondary" className="app-meta-text">
              {t("workflow.searchPlaceholder")}
            </Typography.Text>
          </Flex>
        )}
      </div>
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
