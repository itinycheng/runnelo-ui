import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { type ProColumns, ProTable } from "@ant-design/pro-components";
import { Button, Form, type FormInstance, Input, Modal, Select, Tag } from "antd";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { createCatalog, deleteCatalog, getCatalogs, updateCatalog } from "@/api/admin";
import { useWorkspacePageQuery } from "@/app/useWorkspacePageQuery";
import CodeEditor from "@/components/CodeEditor";
import RowActions from "@/components/RowActions";
import { CATALOG_TYPES, enumOptions } from "@/constants/enums";
import type { Catalog } from "@/types/admin";
import { enumColor } from "@/utils/statusColor";

import { useAdminCrud } from "./useAdminCrud";

interface CatalogTypeTagProps {
  type: Catalog["type"];
}

function CatalogTypeTag({ type }: CatalogTypeTagProps) {
  return <Tag color={enumColor(type)}>{type}</Tag>;
}

interface CatalogActionsCellProps {
  record: Catalog;
  onEdit: (record: Catalog) => void;
  onDelete: (id: string) => void;
}

function CatalogActionsCell({ record, onEdit, onDelete }: CatalogActionsCellProps) {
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
          confirm: t("catalog.deleteConfirmDesc", { name: record.name }),
          onClick: () => {
            onDelete(record.id);
          },
        },
      ]}
    />
  );
}

interface CatalogFormModalProps {
  open: boolean;
  isEdit: boolean;
  form: FormInstance;
  confirmLoading: boolean;
  onOk: () => void;
  onCancel: () => void;
}

/**
 * Adapter so CodeEditor works as an Ant Design custom form control. Form.Item
 * injects `value` (possibly undefined) and `onChange`; CodeEditor requires a
 * string `value`, so we coerce here.
 */
function CreateSqlField({
  value,
  onChange,
  placeholder,
}: {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <CodeEditor value={value ?? ""} onChange={(next) => onChange?.(next)} language="sql" placeholder={placeholder} />
  );
}

function CatalogFormModal({ open, isEdit, form, confirmLoading, onOk, onCancel }: CatalogFormModalProps) {
  const { t } = useTranslation();
  return (
    <Modal
      title={isEdit ? t("catalog.editTitle") : t("catalog.addTitle")}
      open={open}
      width={720}
      onOk={onOk}
      onCancel={onCancel}
      confirmLoading={confirmLoading}
      destroyOnHidden
      data-testid="catalog-modal"
    >
      <Form form={form} layout="vertical" data-testid="catalog-form">
        <Form.Item
          name="name"
          label={t("common.name")}
          rules={[{ required: true, message: t("catalog.namePlaceholder") }]}
        >
          <Input placeholder={t("catalog.namePlaceholder")} data-testid="input-name" />
        </Form.Item>
        <Form.Item
          name="type"
          label={t("common.type")}
          rules={[{ required: true, message: t("catalog.typePlaceholder") }]}
        >
          <Select
            placeholder={t("catalog.typePlaceholder")}
            options={enumOptions(CATALOG_TYPES, "CatalogType", t)}
            data-testid="select-type"
          />
        </Form.Item>
        <Form.Item
          name="createSql"
          label={t("catalog.ddlLabel")}
          rules={[{ required: true, message: t("catalog.ddlPlaceholder") }]}
        >
          <CreateSqlField placeholder={t("catalog.ddlPlaceholder")} />
        </Form.Item>
        <Form.Item name="description" label={t("common.description")}>
          <Input.TextArea placeholder={t("catalog.descriptionPlaceholder")} rows={3} data-testid="input-description" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function CatalogList() {
  const { t } = useTranslation();
  const crud = useAdminCrud("catalogs", {
    create: createCatalog,
    update: updateCatalog,
    remove: deleteCatalog,
    editValues: ({ name, type, createSql, description }: Catalog) => ({
      name,
      type,
      createSql,
      description: description ?? "",
    }),
  });
  const page = useWorkspacePageQuery("catalogs", getCatalogs);

  const columns = useMemo<ProColumns<Catalog>[]>(
    () => [
      { title: t("common.name"), dataIndex: "name", key: "name", ellipsis: true },
      {
        title: t("common.type"),
        dataIndex: "type",
        key: "type",
        width: 100,
        render: (_, r) => <CatalogTypeTag type={r.type} />,
      },
      { title: t("common.description"), dataIndex: "description", key: "description", ellipsis: true },
      { title: t("common.updateTime"), dataIndex: "updateTime", key: "updateTime", width: 200 },
      {
        title: t("common.operation"),
        key: "action",
        width: 150,
        render: (_, record) => (
          <CatalogActionsCell record={record} onEdit={crud.handleEdit} onDelete={crud.handleDelete} />
        ),
      },
    ],
    [t, crud.handleEdit, crud.handleDelete],
  );

  return (
    <div data-testid="catalog-list">
      <ProTable<Catalog>
        headerTitle="Catalog"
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
            data-testid="add-catalog-button"
          >
            {t("catalog.add")}
          </Button>,
        ]}
        pagination={{ ...page.pagination, total: page.total }}
      />
      <CatalogFormModal {...crud.modal} />
    </div>
  );
}
