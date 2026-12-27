import {
  ClockCircleOutlined,
  CloudDownloadOutlined,
  CloudUploadOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  FolderAddOutlined,
  FolderOpenOutlined,
  HistoryOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  ShareAltOutlined,
} from "@ant-design/icons";
import type { MenuProps } from "antd";
import type { TFunction } from "i18next";
import type { MouseEvent } from "react";

import { DEFINITIONS_ROOT_ID } from "@/api/job";
import { isRunnableFlowStatus } from "@/constants/enums";
import type { JobTreeNode } from "@/types/job";

type MenuItem = Required<MenuProps>["items"][number];

export function menuPosition(event: MouseEvent): { x: number; y: number } {
  if (event.detail !== 0) return { x: event.clientX, y: event.clientY };
  const bounds = event.currentTarget.getBoundingClientRect();
  return { x: bounds.right, y: bounds.bottom };
}

function groupMenu(node: JobTreeNode, t: TFunction, canCreate: boolean): MenuItem[] {
  const items: MenuItem[] = canCreate
    ? [{ key: "createDefinition", icon: <PlusOutlined />, label: t("studioCreate.byType") }]
    : [];
  if (node.id === DEFINITIONS_ROOT_ID) return items;
  if (canCreate && node.pid === "")
    items.push({ key: "addSubgroup", icon: <FolderAddOutlined />, label: t("workflow.addSubgroup") });
  items.push(
    { type: "divider" },
    { key: "rename", icon: <EditOutlined />, label: t("workflow.editName") },
    { key: "delete", icon: <DeleteOutlined />, label: t("common.delete"), danger: true },
  );
  return items;
}

function definitionManagementItems(node: JobTreeNode, t: TFunction): MenuItem[] {
  const items: MenuItem[] = [];
  if (node.kind === "workflow") {
    items.push(
      { key: "copy", icon: <CopyOutlined />, label: t("definitions.copy") },
      { key: "move", icon: <FolderOpenOutlined />, label: t("definitions.move") },
    );
  }
  if (node.refId != null) {
    items.push({
      key: "copyShareCard",
      icon: <ShareAltOutlined />,
      label: t("definitions.shareCard"),
    });
  }
  return items;
}

/** Lifecycle menu for a definition node (Task or Workflow), driven by its status. */
function definitionMenu(node: JobTreeNode, t: TFunction): MenuItem[] {
  const s = node.lifecycleStatus ?? "OFFLINE";
  const workflow = node.kind === "workflow";
  const items: MenuItem[] =
    workflow && isRunnableFlowStatus(s)
      ? [{ key: "runOnce", icon: <PlayCircleOutlined />, label: t("definitions.runOnce") }, { type: "divider" }]
      : [];
  if (s === "OFFLINE") items.push({ key: "online", icon: <CloudUploadOutlined />, label: t("definitions.online") });
  if (s === "ONLINE") {
    items.push({ key: "offline", icon: <CloudDownloadOutlined />, label: t("definitions.offline") });
    if (workflow)
      items.push({ key: "startSchedule", icon: <ClockCircleOutlined />, label: t("definitions.startSchedule") });
  }
  if (s === "SCHEDULING") {
    items.push({ key: "stopSchedule", icon: <PauseCircleOutlined />, label: t("definitions.stopSchedule") });
  }
  const managementItems = definitionManagementItems(node, t);
  if (managementItems.length > 0) items.push({ type: "divider" }, ...managementItems);
  // A scheduling definition must be stopped before it can be deleted.
  if (s !== "SCHEDULING") {
    items.push(
      { type: "divider" },
      { key: "delete", icon: <DeleteOutlined />, label: t("common.delete"), danger: true },
    );
  }
  return items;
}

export function buildNodeMenuItems(node: JobTreeNode, t: TFunction, canCreate = true): MenuProps["items"] {
  if (node.kind !== "group" && node.lifecycleStatus === "DELETE") return deletedDefinitionMenu(node, t, canCreate);
  return node.kind === "group" ? groupMenu(node, t, canCreate) : definitionMenu(node, t);
}

function deletedDefinitionMenu(node: JobTreeNode, t: TFunction, canEdit: boolean): MenuItem[] {
  if (!canEdit || node.refId == null) return [];
  const items: MenuItem[] = [{ key: "restore", icon: <HistoryOutlined />, label: t("sider.restore") }];
  if (node.kind === "workflow") {
    items.push({ key: "copy", icon: <CopyOutlined />, label: t("definitions.copy") });
  }
  return items;
}
