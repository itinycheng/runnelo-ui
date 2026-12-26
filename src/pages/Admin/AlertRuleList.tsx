import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { type ProColumns, ProTable } from "@ant-design/pro-components";
import { Button, Form, type FormInstance, Input, Modal, Select, Tag } from "antd";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { createAlertRule, deleteAlertRule, getAlertRules, updateAlertRule } from "@/api/alert";
import { useWorkspacePageQuery } from "@/app/useWorkspacePageQuery";
import { JsonTextArea } from "@/components/form";
import RowActions from "@/components/RowActions";
import { ALERT_TYPES, enumOptions } from "@/constants/enums";
import type { AlertChannelType, AlertRule } from "@/types/alert";
import { enumColor } from "@/utils/statusColor";

import { useAdminCrud } from "./useAdminCrud";

function AlertChannelTag({ type }: { type: AlertChannelType }) {
  const { t } = useTranslation();
  return <Tag color={enumColor(type)}>{t(`enums.AlertType.${type}`)}</Tag>;
}

interface AlertRuleActionsCellProps {
  record: AlertRule;
  onEdit: (record: AlertRule) => void;
  onDelete: (id: number) => void;
}

function AlertRuleActionsCell({ record, onEdit, onDelete }: AlertRuleActionsCellProps) {
  const { t } = useTranslation();
  return (
    <RowActions
      actions={[
        {
          key: "edit",
          tooltip: t("common.edit"),
          icon: <EditOutlined />,
          onClick: () => {
            onEdit(record);
          },
        },
        {
          key: "delete",
          tooltip: t("common.delete"),
          icon: <DeleteOutlined />,
          danger: true,
          confirm: t("alertRule.deleteConfirmDesc", { name: record.name }),
          onClick: () => {
            onDelete(record.id);
          },
        },
      ]}
    />
  );
}

interface AlertRuleFormModalProps {
  open: boolean;
  isEdit: boolean;
  form: FormInstance;
  confirmLoading: boolean;
  onOk: () => void;
  onCancel: () => void;
}

function AlertRuleFormModal({ open, isEdit, form, confirmLoading, onOk, onCancel }: AlertRuleFormModalProps) {
  const { t } = useTranslation();
  const type = Form.useWatch("type", form) as string | undefined;
  return (
    <Modal
      title={isEdit ? t("alertRule.editTitle") : t("alertRule.addTitle")}
      open={open}
      onOk={onOk}
      onCancel={onCancel}
      confirmLoading={confirmLoading}
      destroyOnHidden
      data-testid="alert-rule-modal"
    >
      <Form form={form} layout="vertical" data-testid="alert-rule-form">
        <Form.Item
          name="name"
          label={t("alertRule.nameLabel")}
          rules={[{ required: true, message: t("alertRule.namePlaceholder") }]}
        >
          <Input placeholder={t("alertRule.namePlaceholder")} data-testid="input-name" />
        </Form.Item>
        <Form.Item
          name="type"
          label={t("common.type")}
          rules={[{ required: true, message: t("alertRule.typePlaceholder") }]}
        >
          <Select
            placeholder={t("alertRule.typePlaceholder")}
            options={enumOptions(ALERT_TYPES, "AlertType", t)}
            data-testid="select-type"
          />
        </Form.Item>
        {type === "FEI_SHU" && (
          <>
            <Form.Item
              name={["config", "webhook"]}
              label={t("alertRule.webhookLabel")}
              rules={[{ required: true, message: t("alertRule.webhookPlaceholder") }]}
            >
              <Input placeholder={t("alertRule.webhookPlaceholder")} data-testid="input-webhook" />
            </Form.Item>
            <Form.Item name={["config", "content"]} label={t("alertRule.contentLabel")}>
              <JsonTextArea />
            </Form.Item>
          </>
        )}
        <Form.Item name="description" label={t("common.description")}>
          <Input.TextArea
            placeholder={t("alertRule.descriptionPlaceholder")}
            rows={3}
            data-testid="input-description"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function AlertRuleList() {
  const { t } = useTranslation();
  const crud = useAdminCrud("alert-rules", {
    create: createAlertRule,
    update: updateAlertRule,
    remove: deleteAlertRule,
    editValues: ({ name, type, config, description }: AlertRule) => ({
      name,
      type,
      config: config ?? {},
      description: description ?? "",
    }),
  });
  const page = useWorkspacePageQuery("alert-rules", getAlertRules);

  const columns = useMemo<ProColumns<AlertRule>[]>(
    () => [
      { title: t("common.name"), dataIndex: "name", key: "name", ellipsis: true },
      {
        title: t("common.type"),
        dataIndex: "type",
        key: "type",
        width: 120,
        render: (_, r) => <AlertChannelTag type={r.type} />,
      },
      { title: t("common.description"), dataIndex: "description", key: "description", ellipsis: true },
      { title: t("common.updateTime"), dataIndex: "updateTime", key: "updateTime", width: 180 },
      {
        title: t("common.operation"),
        key: "action",
        width: 150,
        render: (_, record) => (
          <AlertRuleActionsCell record={record} onEdit={crud.handleEdit} onDelete={crud.handleDelete} />
        ),
      },
    ],
    [t, crud.handleEdit, crud.handleDelete],
  );

  return (
    <div data-testid="alert-rule-list">
      <ProTable<AlertRule>
        headerTitle={t("alertRule.title")}
        rowKey="id"
        columns={columns}
        dataSource={page.data}
        loading={page.loading}
        search={false}
        toolBarRender={() => [
          <Button
            key="add"
            type="primary"
            icon={<PlusOutlined />}
            onClick={crud.handleAdd}
            data-testid="add-alert-rule-button"
          >
            {t("alertRule.addButton")}
          </Button>,
        ]}
        pagination={{ ...page.pagination, total: page.total }}
      />
      <AlertRuleFormModal {...crud.modal} />
    </div>
  );
}
