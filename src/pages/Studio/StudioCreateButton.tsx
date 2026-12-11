import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { Button, Flex, Input, Popover, Typography } from "antd";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { TaskIcon } from "@/components/TaskIcon";
import { definitionTypeOptions } from "@/pages/Studio/tasks/registry";
import { useAuthPermissions } from "@/stores/authStore";
import { findNodeById, useJobStore } from "@/stores/jobStore";
import { hasPermission } from "@/utils/permission";

import DefinitionCreateDialog, { type DefinitionCreateRequest } from "./DefinitionCreateDialog";

function creationContext() {
  const { selectedNode, treeData, openTabs, activeTabKey } = useJobStore.getState();
  const group = selectedNode?.kind === "group" ? selectedNode : findNodeById(treeData, selectedNode?.pid ?? "");
  const activeNode = openTabs.find((tab) => tab.key === activeTabKey)?.node;
  return {
    ...(group?.kind === "group" ? { folder: { value: group.id, label: group.name } } : {}),
    ...(activeNode?.kind === "workflow" && activeNode.refId !== undefined ? { flowId: activeNode.refId } : {}),
  };
}

function DefinitionTypeMenu({
  onSelect,
  onClose,
}: {
  onSelect: (type: NonNullable<DefinitionCreateRequest["type"]>) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const keyword = search.trim().toLowerCase().replaceAll("_", " ");
  const matches = definitionTypeOptions(t).filter(({ value, label }) =>
    `${label} ${value.replaceAll("_", " ")}`.toLowerCase().includes(keyword),
  );
  return (
    <Flex
      vertical
      gap={6}
      className="studio-create-menu"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <Input
        autoFocus
        allowClear
        prefix={<SearchOutlined aria-hidden />}
        placeholder={t("studioCreate.searchTypes")}
        aria-label={t("studioCreate.searchTypes")}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
      <Flex vertical className="studio-create-types">
        {matches.map(({ value, label }) => (
          <Button
            key={value}
            size="small"
            type="text"
            aria-label={label}
            onClick={() => {
              onSelect(value);
            }}
          >
            <TaskIcon type={value} />
            {label}
          </Button>
        ))}
        {matches.length === 0 && <Typography.Text type="secondary">{t("studioCreate.noTypes")}</Typography.Text>}
      </Flex>
    </Flex>
  );
}

export default function StudioCreateButton() {
  const { t } = useTranslation();
  const canCreate = hasPermission(useAuthPermissions(), "TASK_EDIT");
  const [open, setOpen] = useState(false);
  const [request, setRequest] = useState<DefinitionCreateRequest>();
  if (!canCreate) return null;
  const label = t("studioCreate.byType");
  return (
    <>
      <Popover
        placement="bottomLeft"
        trigger="click"
        destroyOnHidden
        open={open}
        onOpenChange={setOpen}
        content={
          <DefinitionTypeMenu
            onSelect={(type) => {
              setRequest({ type, ...creationContext() });
              setOpen(false);
            }}
            onClose={() => {
              setOpen(false);
            }}
          />
        }
      >
        <Button
          type="text"
          size="small"
          className="studio-create-trigger"
          icon={<PlusOutlined aria-hidden />}
          aria-label={label}
          aria-expanded={open}
          title={label}
        />
      </Popover>
      {request && (
        <DefinitionCreateDialog
          request={request}
          onClose={() => {
            setRequest(undefined);
          }}
        />
      )}
    </>
  );
}
