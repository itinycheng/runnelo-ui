import { AppstoreOutlined } from "@ant-design/icons";
import { Flex, Select } from "antd";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";

import { workspaceSwitchPath } from "@/router/routes";
import { useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";

interface WorkspaceSwitcherProps {
  /** Render a "/" breadcrumb separator before the control — used when it sits beside the brand. */
  breadcrumb?: boolean;
}

/** Header dropdown for switching the active workspace (multi-tenant scope). */
export default function WorkspaceSwitcher({ breadcrumb = false }: WorkspaceSwitcherProps) {
  const { t } = useTranslation();
  const { workspaces, currentId } = useWorkspaceStore();
  const roles = useAuthStore((state) => state.user?.roles);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const switchWorkspace = (id: number) => {
    if (id === currentId) return;
    const workspace = workspaces.find((item) => item.id === id);
    if (workspace) void navigate(workspaceSwitchPath(pathname, workspace, roles));
  };

  if (workspaces.length === 0) return null;

  return (
    <Flex align="center" gap={8}>
      {breadcrumb && (
        <span style={{ color: "var(--ant-color-split)", fontSize: 18, fontWeight: 300, userSelect: "none" }}>/</span>
      )}
      <Select
        size="small"
        variant="borderless"
        style={{ width: 180 }}
        aria-label={t("workspace.selectWorkspace")}
        placeholder={t("workspace.selectWorkspace")}
        value={currentId}
        onChange={switchWorkspace}
        prefix={<AppstoreOutlined style={{ color: "var(--ant-color-text-tertiary)" }} />}
        options={workspaces.map((w) => ({
          label: w.isDefault === true ? t("workspace.defaultName") : w.name,
          value: w.id,
        }))}
        data-testid="workspace-switcher"
      />
    </Flex>
  );
}
