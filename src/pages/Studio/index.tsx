import { Alert, ConfigProvider, Flex, Spin, Tabs, Typography, type ThemeConfig } from "antd";
import { InboxOutlined, CloseOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useJobStore, findNodeById } from "@/stores/jobStore";
import SiderPanel from "@/pages/Studio/Sider";
import JobTabWrapper from "@/pages/Studio/JobTabWrapper";
import { TaskIcon } from "@/components/TaskIcon";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { useAuthStore } from "@/stores/authStore";
import { parseDefinitionLink, resolveDefinitionLink } from "./definitionLink";
import { useStudioTabUrl } from "./useStudioTabUrl";
import "./StudioTabs.css";

const tabTheme: ThemeConfig = {
  components: {
    Tabs: {
      horizontalMargin: "0",
      cardBg: "var(--ant-color-bg-layout)",
      cardHeight: 35,
      cardPadding: "4px 12px",
      cardGutter: -1,
    },
  },
};

const closeButtonStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 24,
  height: 24,
  marginLeft: 4,
  padding: 0,
  color: "inherit",
  background: "transparent",
  border: 0,
  cursor: "pointer",
};

function getTabIcon(jobType: string | undefined): React.ReactNode {
  return <TaskIcon type={jobType} size={16} style={{ marginRight: 4 }} />;
}

type LinkState = "idle" | "loading" | "invalid" | "workspace" | "failed";

function StudioLinkNotice({ state }: { state: LinkState }) {
  const { t } = useTranslation();
  if (state === "loading") return <Spin size="small" style={{ alignSelf: "center", margin: 12 }} />;
  if (state === "idle") return null;
  return <Alert type="error" showIcon message={t(`studioLink.${state}`)} style={{ margin: 12 }} />;
}

function useDefinitionDeepLink() {
  const { search } = useLocation();
  const target = useMemo(() => parseDefinitionLink(search), [search]);
  const hasDefinition = new URLSearchParams(search).has("definition");
  const { loaded, workspaces, currentId, setCurrent } = useWorkspaceStore();
  const loadUserInfo = useAuthStore((state) => state.loadUserInfo);
  const selectNode = useJobStore((state) => state.selectNode);
  const workspaceRefresh = useRef<Promise<boolean> | null>(null);
  const [result, setResult] = useState<{ key: string; status: "idle" | "failed" } | null>(null);
  const key = `${currentId}:${search}`;

  useEffect(() => {
    if (!hasDefinition || !target || !loaded || currentId == null) return;
    if (target.workspaceId != null && !workspaces.some((workspace) => workspace.id === target.workspaceId)) return;
    if (target.workspaceId != null && target.workspaceId !== currentId) {
      setCurrent(target.workspaceId);
      workspaceRefresh.current = loadUserInfo().then(
        () => true,
        () => false,
      );
      return;
    }

    let alive = true;
    void (async () => {
      try {
        if ((await workspaceRefresh.current) === false) throw new Error("Workspace access could not be refreshed");
        workspaceRefresh.current = null;
        const existing = useJobStore
          .getState()
          .openTabs.find((tab) => tab.node.kind === target.kind && tab.node.refId === target.refId);
        const node = existing?.node ?? (await resolveDefinitionLink(target));
        if (alive) {
          await selectNode(node);
          setResult({ key, status: "idle" });
        }
      } catch {
        if (alive) setResult({ key, status: "failed" });
      }
    })();
    return () => {
      alive = false;
    };
  }, [hasDefinition, target, loaded, workspaces, currentId, setCurrent, loadUserInfo, selectNode, key]);

  if (!hasDefinition) return "idle";
  if (!target) return "invalid";
  if (loaded && target.workspaceId != null && !workspaces.some((workspace) => workspace.id === target.workspaceId))
    return "workspace";
  return result?.key === key ? result.status : "loading";
}

export default function StudioPage() {
  const { selectedNode, treeData, openTabs, activeTabKey, closeTab, setActiveTab } = useJobStore();
  const { t } = useTranslation();
  const linkState = useDefinitionDeepLink();
  useStudioTabUrl(openTabs, activeTabKey, linkState === "idle");

  const breadcrumbItems = [{ title: t("nav.workflow") }];
  if (selectedNode?.pid) {
    const parent = findNodeById(treeData, selectedNode.pid);
    if (parent) breadcrumbItems.push({ title: parent.name });
  }
  if (selectedNode && selectedNode.kind !== "group") {
    breadcrumbItems.push({ title: selectedNode.name });
  }

  const tabItems = openTabs.map((tab) => ({
    key: tab.key,
    label: (
      <span style={{ display: "inline-flex", alignItems: "center", paddingInline: 4 }}>
        {getTabIcon(tab.node.jobType ?? tab.node.kind)}
        <span
          style={{
            maxWidth: 120,
            overflow: "hidden",
            textOverflow: "ellipsis",
            display: "inline-block",
            verticalAlign: "middle",
          }}
        >
          {tab.node.name}
        </span>
        <button
          type="button"
          aria-label={`${t("common.close")} ${tab.node.name}`}
          style={closeButtonStyle}
          onClick={(e) => {
            e.stopPropagation();
            closeTab(tab.key);
          }}
        >
          <CloseOutlined aria-hidden />
        </button>
      </span>
    ),
    children: <JobTabWrapper node={tab.node} />,
  }));

  return (
    <Flex style={{ height: "100%", overflow: "hidden" }}>
      <div style={{ flexShrink: 0 }}>
        <SiderPanel />
      </div>

      <Flex vertical style={{ flex: 1, minWidth: 0, overflow: "hidden" }}>
        <StudioLinkNotice state={linkState} />
        {tabItems.length > 0 ? (
          <ConfigProvider theme={tabTheme}>
            <Tabs
              type="card"
              rootClassName="job-tabs-wrapper"
              activeKey={activeTabKey ?? undefined}
              onChange={setActiveTab}
              items={tabItems}
              size="small"
              style={{ flex: 1, minHeight: 0 }}
              styles={{
                header: { background: "var(--ant-color-bg-layout)" },
                content: { flex: 1, height: "100%" },
              }}
            />
          </ConfigProvider>
        ) : (
          <Flex vertical align="center" justify="center" style={{ flex: 1 }}>
            <InboxOutlined style={{ fontSize: 32, color: "var(--ant-color-text-quaternary)" }} />
            <Typography.Text type="secondary" style={{ marginTop: 8 }}>
              {selectedNode?.kind === "group" ? t("workflow.selectGroupHint") : t("workflow.selectWorkflowHint")}
            </Typography.Text>
          </Flex>
        )}
      </Flex>
    </Flex>
  );
}
