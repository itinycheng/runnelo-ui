import { CloseOutlined } from "@ant-design/icons";
import { Button, Drawer } from "antd";
import { type ReactNode, useEffect } from "react";
import { useTranslation } from "react-i18next";

interface StudioSideDrawerProps {
  open: boolean;
  title: string;
  contentId?: string;
  onClose: () => void;
  children: ReactNode;
}

/** Right-side overlay drawer shared by the Studio settings rail and the task editor. */
export default function StudioSideDrawer({ open, title, contentId, onClose, children }: StudioSideDrawerProps) {
  const { t } = useTranslation();

  // `forceRender` keeps closed drawers in the design's Esc stack, so a hidden drawer would
  // swallow Escape before the open one sees it. Handle Escape only for the open drawer.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || event.defaultPrevented) return;
      event.stopPropagation();
      onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, open]);

  return (
    <Drawer
      title={title}
      extra={
        <Button type="text" icon={<CloseOutlined aria-hidden />} aria-label={t("common.close")} onClick={onClose} />
      }
      placement="right"
      open={open}
      closable={false}
      onClose={onClose}
      getContainer={false}
      mask={false}
      forceRender
      keyboard={false}
      rootStyle={{ outline: "none" }}
      styles={{
        body: { padding: "var(--ant-padding-sm, 12px)" },
        header: {
          minHeight: 44,
          paddingBlock: 6,
          paddingInline: "var(--ant-padding-sm, 12px)",
          borderBottom: "1px solid var(--ant-color-border-secondary)",
        },
        wrapper: {
          width: "min(360px, 100%)",
          borderInlineStart: "1px solid var(--ant-color-border-secondary)",
        },
      }}
    >
      <div id={contentId}>{children}</div>
    </Drawer>
  );
}
