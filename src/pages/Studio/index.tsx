import { Alert, Flex, Spin, Typography } from "antd";
import { InboxOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useJobStore, findNodeById } from "@/stores/jobStore";
import SiderPanel from "@/pages/Studio/Sider";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { useAuthStore } from "@/stores/authStore";
import type { JobTreeNode } from "@/types/job";
import { parseDefinitionLink, resolveDefinitionLink, type DefinitionLinkTarget } from "./definitionLink";
import { useStudioTabUrl } from "./useStudioTabUrl";
import { StudioTabs } from "./StudioTabs";

type LinkState = "idle" | "loading" | "invalid" | "workspace" | "failed";

function StudioLinkNotice({ state }: { state: LinkState }) {
  const { t } = useTranslation();
  if (state === "loading") return <Spin size="small" style={{ alignSelf: "center", margin: 12 }} />;
  if (state === "idle") return null;
  return <Alert type="error" showIcon message={t(`studioLink.${state}`)} style={{ margin: 12 }} />;
}

function matchesDefinition(node: JobTreeNode | undefined, target: DefinitionLinkTarget) {
  return node?.kind === target.kind && node.refId === target.refId;
}

function getDefinitionToOpen(target: DefinitionLinkTarget) {
  const { openTabs, activeTabKey, selectedNode } = useJobStore.getState();
  const existing = openTabs.find((tab) => matchesDefinition(tab.node, target));
  if (!existing) return resolveDefinitionLink(target);
  return existing.key === activeTabKey && existing.node.id === selectedNode?.id ? null : existing.node;
}

function useDefinitionDeepLink(activeNode: JobTreeNode | undefined) {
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
        if (!alive) return;
        workspaceRefresh.current = null;

        const node = await getDefinitionToOpen(target);
        if (alive && node) await selectNode(node);
        if (alive) setResult({ key, status: "idle" });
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
  // The URL written by a tab switch already points to the editor on screen.
  const isCurrentWorkspace = (target.workspaceId ?? currentId) === currentId;
  if (loaded && isCurrentWorkspace && matchesDefinition(activeNode, target)) return "idle";
  return result?.key === key ? result.status : "loading";
}

export default function StudioPage() {
  const { selectedNode, treeData, openTabs, activeTabKey } = useJobStore();
  const { t } = useTranslation();
  const activeNode = openTabs.find((tab) => tab.key === activeTabKey)?.node;
  const linkState = useDefinitionDeepLink(activeNode);
  useStudioTabUrl(activeNode, linkState === "idle");

  const breadcrumbItems = [{ title: t("nav.workflow") }];
  if (selectedNode?.pid) {
    const parent = findNodeById(treeData, selectedNode.pid);
    if (parent) breadcrumbItems.push({ title: parent.name });
  }
  if (selectedNode && selectedNode.kind !== "group") {
    breadcrumbItems.push({ title: selectedNode.name });
  }

  return (
    <Flex style={{ height: "100%", overflow: "hidden" }}>
      <div style={{ flexShrink: 0 }}>
        <SiderPanel />
      </div>

      <Flex vertical style={{ flex: 1, minWidth: 0, overflow: "hidden" }}>
        <StudioLinkNotice state={linkState} />
        {openTabs.length > 0 ? (
          <StudioTabs openTabs={openTabs} activeTabKey={activeTabKey} />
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
