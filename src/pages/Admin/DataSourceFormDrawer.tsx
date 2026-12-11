import { Button, Drawer, Flex, Form, type FormInstance, Input, Select } from "antd";
import { useTranslation } from "react-i18next";

import { KeyValueEditor } from "@/components/form";
import { DB_TYPES, enumOptions } from "@/constants/enums";

interface DataSourceFormDrawerProps {
  open: boolean;
  isEdit: boolean;
  form: FormInstance;
  confirmLoading: boolean;
  onOk: () => void;
  onCancel: () => void;
}

export default function DataSourceFormDrawer({
  open,
  isEdit,
  form,
  confirmLoading,
  onOk,
  onCancel,
}: DataSourceFormDrawerProps) {
  const { t } = useTranslation();
  return (
    <Drawer
      title={isEdit ? t("datasource.editTitle") : t("datasource.addTitle")}
      open={open}
      onClose={onCancel}
      closable={!confirmLoading}
      keyboard={!confirmLoading}
      mask={{ closable: !confirmLoading }}
      size={520}
      footer={
        <Flex justify="end" gap={8}>
          <Button disabled={confirmLoading} onClick={onCancel}>
            {t("common.cancel")}
          </Button>
          <Button type="primary" loading={confirmLoading} onClick={onOk}>
            {t("common.save")}
          </Button>
        </Flex>
      }
      destroyOnHidden
      data-testid="datasource-drawer"
    >
      <Form form={form} layout="vertical" data-testid="datasource-form">
        <Form.Item
          name="name"
          label={t("common.name")}
          rules={[{ required: true, message: t("datasource.namePlaceholder") }]}
        >
          <Input placeholder={t("datasource.namePlaceholder")} data-testid="input-name" />
        </Form.Item>
        <Form.Item
          name="type"
          label={t("common.type")}
          rules={[{ required: true, message: t("datasource.typePlaceholder") }]}
        >
          <Select
            placeholder={t("datasource.typePlaceholder")}
            options={enumOptions(DB_TYPES, "DbType", t)}
            data-testid="select-type"
          />
        </Form.Item>
        <Form.Item
          name={["params", "url"]}
          label={t("datasource.url")}
          rules={[{ required: true, message: t("datasource.urlPlaceholder") }]}
        >
          <Input placeholder={t("datasource.urlPlaceholder")} data-testid="input-url" />
        </Form.Item>
        <Form.Item name={["params", "username"]} label={t("datasource.username")}>
          <Input placeholder={t("datasource.usernamePlaceholder")} data-testid="input-username" />
        </Form.Item>
        <Form.Item name={["params", "password"]} label={t("datasource.password")}>
          <Input.Password placeholder={t("datasource.passwordPlaceholder")} data-testid="input-password" />
        </Form.Item>
        <Form.Item name={["params", "properties"]} label={t("datasource.properties")}>
          <KeyValueEditor />
        </Form.Item>
        <Form.Item name="description" label={t("common.description")}>
          <Input.TextArea
            placeholder={t("datasource.descriptionPlaceholder")}
            rows={3}
            data-testid="input-description"
          />
        </Form.Item>
      </Form>
    </Drawer>
  );
}
