import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { type ProColumns, ProTable } from "@ant-design/pro-components";
import { Button, Form, type FormInstance, Input, Modal, Select, Tag } from "antd";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { createParam, deleteParam, getParams, updateParam } from "@/api/admin";
import { useWorkspacePageQuery } from "@/app/useWorkspacePageQuery";
import RowActions from "@/components/RowActions";
import { enumOptions, JOB_PARAM_TYPES } from "@/constants/enums";
import type { CustomParam } from "@/types/admin";
import { enumColor } from "@/utils/statusColor";

import { useAdminCrud } from "./useAdminCrud";

function ParamTypeTag({ type }: { type: CustomParam["type"] }) {
  const { t } = useTranslation();
  return <Tag color={enumColor(type)}>{t(`enums.JobParamType.${type}`)}</Tag>;
}

interface ParamActionsCellProps {
  record: CustomParam;
  onEdit: (record: CustomParam) => void;
  onDelete: (id: string) => void;
}

function ParamActionsCell({ record, onEdit, onDelete }: ParamActionsCellProps) {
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
          confirm: t("param.deleteConfirmDesc", { name: record.paramName }),
          onClick: () => {
            onDelete(record.id);
          },
        },
      ]}
    />
  );
}

interface ParamFormModalProps {
  open: boolean;
  isEdit: boolean;
  form: FormInstance;
  confirmLoading: boolean;
  onOk: () => void;
  onCancel: () => void;
}

function ParamFormModal({ open, isEdit, form, confirmLoading, onOk, onCancel }: ParamFormModalProps) {
  const { t } = useTranslation();
  const type = Form.useWatch("type", form) as string | undefined;
  return (
    <Modal
      title={isEdit ? t("param.editTitle") : t("param.addTitle")}
      open={open}
      onOk={onOk}
      onCancel={onCancel}
      confirmLoading={confirmLoading}
      destroyOnHidden
      data-testid="custom-param-modal"
    >
      <Form form={form} layout="vertical" data-testid="custom-param-form">
        <Form.Item
          name="paramName"
          label={t("param.nameLabel")}
          rules={[{ required: true, message: t("param.namePlaceholder") }]}
        >
          <Input placeholder={t("param.namePlaceholder")} data-testid="input-name" />
        </Form.Item>
        <Form.Item
          name="paramValue"
          label={t("param.valueLabel")}
          rules={[{ required: true, message: t("param.valuePlaceholder") }]}
        >
          <Input.TextArea placeholder={t("param.valuePlaceholder")} rows={2} data-testid="input-value" />
        </Form.Item>
        <Form.Item
          name="type"
          label={t("common.type")}
          rules={[{ required: true, message: t("param.typePlaceholder") }]}
        >
          <Select
            placeholder={t("param.typePlaceholder")}
            options={enumOptions(JOB_PARAM_TYPES, "JobParamType", t)}
            data-testid="select-type"
          />
        </Form.Item>
        {type === "JOB_FLOW" && (
          <Form.Item
            name="flowId"
            label={t("param.flowIdLabel")}
            rules={[{ required: true, message: t("param.flowIdPlaceholder") }]}
          >
            <Input placeholder={t("param.flowIdPlaceholder")} data-testid="input-flow-id" />
          </Form.Item>
        )}
        <Form.Item name="description" label={t("common.description")}>
          <Input.TextArea placeholder={t("param.descriptionPlaceholder")} rows={3} data-testid="input-description" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function CustomParamList() {
  const { t } = useTranslation();
  const crud = useAdminCrud("params", {
    create: createParam,
    update: updateParam,
    remove: deleteParam,
    editValues: ({ paramName, paramValue, type, flowId, description }: CustomParam) => ({
      paramName,
      paramValue,
      type,
      flowId: flowId ?? "",
      description: description ?? "",
    }),
  });
  const page = useWorkspacePageQuery("params", getParams);

  const columns = useMemo<ProColumns<CustomParam>[]>(
    () => [
      { title: t("param.nameLabel"), dataIndex: "paramName", key: "paramName", ellipsis: true },
      { title: t("param.valueLabel"), dataIndex: "paramValue", key: "paramValue", ellipsis: true },
      {
        title: t("common.type"),
        dataIndex: "type",
        key: "type",
        width: 100,
        render: (_, r) => <ParamTypeTag type={r.type} />,
      },
      { title: t("common.description"), dataIndex: "description", key: "description", ellipsis: true },
      {
        title: t("common.operation"),
        key: "action",
        width: 150,
        render: (_, record) => (
          <ParamActionsCell record={record} onEdit={crud.handleEdit} onDelete={crud.handleDelete} />
        ),
      },
    ],
    [t, crud.handleEdit, crud.handleDelete],
  );

  return (
    <div data-testid="custom-param-list">
      <ProTable<CustomParam>
        headerTitle={t("param.title")}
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
            data-testid="add-param-button"
          >
            {t("param.addButton")}
          </Button>,
        ]}
        pagination={{ ...page.pagination, total: page.total }}
      />
      <ParamFormModal {...crud.modal} />
    </div>
  );
}
