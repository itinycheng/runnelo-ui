import "./Studio.css";

import { InboxOutlined } from "@ant-design/icons";
import { Alert, Flex, Spin, Typography } from "antd";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";

import SiderPanel from "@/pages/Studio/Sider";
import { useJobStore } from "@/stores/jobStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { JobTreeNode } from "@/types/job";

import { type DefinitionLinkTarget, parseDefinitionLink, resolveDefinitionLink } from "./definitionLink";
import { StudioTabs } from "./StudioTabs";
import { useStudioTabUrl } from "./useStudioTabUrl";

type LinkState = "idle" | "loading" | "invalid" | "failed";

function StudioLinkNotice({ state }: { state: LinkState }) {
  const { t } = useTranslation();
  if (state === "loading") return <Spin size="small" style={{ alignSelf: "center", margin: 12 }} />;
  if (state === "idle") return null;
  return <Alert type="error" showIcon title={t(`studioLink.${state}`)} style={{ margin: 12 }} />;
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
  const location = useLocation();
  const { search } = location;
  const target = useMemo(() => parseDefinitionLink(search), [search]);
  const hasDefinition = new URLSearchParams(search).has("definition");
  const currentId = useWorkspaceStore((state) => state.currentId);
  const selectNode = useJobStore((state) => state.selectNode);
  const [result, setResult] = useState<{
    location: typeof location;
    workspaceId: number;
    status: "idle" | "failed";
  } | null>(null);
  if (result && result.location !== location) setResult(null);

  useEffect(() => {
    if (!hasDefinition || !target || currentId == null) return;

    const lifecycle = new AbortController();
    const isActive = () => !lifecycle.signal.aborted;
    void (async () => {
      try {
        const node = await getDefinitionToOpen(target);
        if (isActive() && node) await selectNode(node);
        if (isActive()) setResult({ location, workspaceId: currentId, status: "idle" });
      } catch {
        if (isActive()) setResult({ location, workspaceId: currentId, status: "failed" });
      }
    })();
    return () => {
      lifecycle.abort();
    };
  }, [hasDefinition, target, currentId, selectNode, location]);

  if (!hasDefinition) return "idle";
  if (!target) return "invalid";
  // The URL written by a tab switch already points to the editor on screen.
  if (matchesDefinition(activeNode, target)) return "idle";
  return result?.location === location && result.workspaceId === currentId ? result.status : "loading";
}

export default function StudioPage() {
  const { selectedNode, openTabs, activeTabKey } = useJobStore();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const { t } = useTranslation();
  const activeNode = openTabs.find((tab) => tab.key === activeTabKey)?.node;
  const linkState = useDefinitionDeepLink(activeNode);
  useStudioTabUrl(activeNode, linkState === "idle");

  return (
    <Flex style={{ height: "100%", overflow: "hidden" }}>
      <div style={{ flexShrink: 0 }}>
        <SiderPanel key={workspaceId} />
      </div>

      <Flex vertical style={{ flex: 1, minWidth: 0, overflow: "hidden" }}>
        <StudioLinkNotice state={linkState} />
        <StudioTabs
          key={workspaceId}
          openTabs={openTabs}
          activeTabKey={activeTabKey}
          emptyState={
            <Flex vertical align="center" justify="center" className="studio-empty-editor">
              <InboxOutlined style={{ fontSize: 32, color: "var(--ant-color-text-quaternary)" }} />
              <Typography.Text type="secondary" style={{ marginTop: 8 }}>
                {selectedNode?.kind === "group" ? t("workflow.selectGroupHint") : t("workflow.selectWorkflowHint")}
              </Typography.Text>
            </Flex>
          }
        />
      </Flex>
    </Flex>
  );
}
