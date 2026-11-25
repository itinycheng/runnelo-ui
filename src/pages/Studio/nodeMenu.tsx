import type { MenuProps } from "antd";
import {
  PlusOutlined,
  PlayCircleOutlined,
  DeleteOutlined,
  CopyOutlined,
  TagsOutlined,
  CloudUploadOutlined,
  CloudDownloadOutlined,
  ClockCircleOutlined,
  PauseCircleOutlined,
  EditOutlined,
  FolderAddOutlined,
  LinkOutlined,
  EyeOutlined,
} from "@ant-design/icons";
import type { TFunction } from "i18next";
import type { JobTreeNode } from "@/types/job";
import type { MouseEvent } from "react";
import { LEGACY_DEFINITIONS_ROOT_ID } from "@/api/job";
import { USE_MOCK_DEFINITION_GROUPS } from "@/config";

type MenuItem = Required<MenuProps>["items"][number];

export function menuPosition(event: MouseEvent): { x: number; y: number } {
  if (event.detail !== 0) return { x: event.clientX, y: event.clientY };
  const bounds = event.currentTarget.getBoundingClientRect();
  return { x: bounds.right, y: bounds.bottom };
}

function groupMenu(node: JobTreeNode, t: TFunction): MenuItem[] {
  if (node.id === LEGACY_DEFINITIONS_ROOT_ID) {
    return [
      { key: "addWorkflow", icon: <PlusOutlined />, label: t("workflow.addWorkflow") },
      { key: "addTask", icon: <PlusOutlined />, label: t("workflow.addTask") },
    ];
  }
  const items: MenuItem[] = [
    { key: "addWorkflow", icon: <PlusOutlined />, label: t("workflow.addWorkflow") },
    { key: "addTask", icon: <PlusOutlined />, label: t("workflow.addTask") },
  ];
  if (node.pid === "")
    items.push({ key: "addSubgroup", icon: <FolderAddOutlined />, label: t("workflow.addSubgroup") });
  items.push(
    { type: "divider" },
    { key: "rename", icon: <EditOutlined />, label: t("workflow.editName") },
    { key: "delete", icon: <DeleteOutlined />, label: t("common.delete"), danger: true },
  );
  return items;
}

function definitionLinkItems(node: JobTreeNode, t: TFunction): MenuItem[] {
  if (node.refId == null) return [];
  const items: MenuItem[] = [{ key: "copyDetailLink", icon: <LinkOutlined />, label: t("definitions.copyDetailLink") }];
  if (USE_MOCK_DEFINITION_GROUPS)
    items.push({ key: "previewShareCard", icon: <EyeOutlined />, label: t("definitions.previewShareCard") });
  return items;
}

/** Lifecycle menu for a definition node (Task or Workflow), driven by its status. */
function definitionMenu(node: JobTreeNode, t: TFunction): MenuItem[] {
  const s = node.lifecycleStatus ?? "OFFLINE";
  if (s === "DELETE") return [];
  if (node.kind === "task") {
    const items: MenuItem[] = definitionLinkItems(node, t);
    if (s === "OFFLINE") items.push({ key: "online", icon: <CloudUploadOutlined />, label: t("definitions.online") });
    if (s === "ONLINE")
      items.push({ key: "offline", icon: <CloudDownloadOutlined />, label: t("definitions.offline") });
    if (s === "SCHEDULING")
      items.push({ key: "stopSchedule", icon: <PauseCircleOutlined />, label: t("definitions.stopSchedule") });
    if (s !== "SCHEDULING")
      items.push(
        { type: "divider" },
        { key: "delete", icon: <DeleteOutlined />, label: t("common.delete"), danger: true },
      );
    return items;
  }
  const items: MenuItem[] = [
    { key: "runOnce", icon: <PlayCircleOutlined />, label: t("definitions.runOnce") },
    { type: "divider" },
  ];
  items.push(...definitionLinkItems(node, t));
  if (s === "OFFLINE") items.push({ key: "online", icon: <CloudUploadOutlined />, label: t("definitions.online") });
  if (s === "ONLINE") {
    items.push(
      { key: "offline", icon: <CloudDownloadOutlined />, label: t("definitions.offline") },
      { key: "startSchedule", icon: <ClockCircleOutlined />, label: t("definitions.startSchedule") },
    );
  }
  if (s === "SCHEDULING") {
    items.push({ key: "stopSchedule", icon: <PauseCircleOutlined />, label: t("definitions.stopSchedule") });
  }
  items.push(
    { type: "divider" },
    { key: "editTags", icon: <TagsOutlined />, label: t("definitions.editTags") },
    { key: "copy", icon: <CopyOutlined />, label: t("definitions.copy") },
  );
  // A scheduling definition must be stopped before it can be deleted.
  if (s !== "SCHEDULING") {
    items.push(
      { type: "divider" },
      { key: "delete", icon: <DeleteOutlined />, label: t("common.delete"), danger: true },
    );
  }
  return items;
}

export function buildNodeMenuItems(node: JobTreeNode, t: TFunction): MenuProps["items"] {
  return node.kind === "group" ? groupMenu(node, t) : definitionMenu(node, t);
}
