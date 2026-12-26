import { CloseOutlined } from "@ant-design/icons";
import { Button, Drawer } from "antd";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import PanelResizeHandle from "@/components/PanelResizeHandle/PanelResizeHandle";

const DEFAULT_DRAWER_WIDTH = 360;
const MIN_DRAWER_WIDTH = 280;
const MAX_DRAWER_WIDTH = 640;

interface StudioSideDrawerProps {
  open: boolean;
  title: string;
  contentId?: string;
  onClose: () => void;
  children: ReactNode;
}

function useDrawerAvailableWidth(open: boolean) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = useState(MAX_DRAWER_WIDTH);

  useEffect(() => {
    const drawer = panelRef.current?.closest(".studio-side-drawer");
    if (!open || !drawer || typeof ResizeObserver === "undefined") return;
    // The inline Drawer root fills the editor area regardless of panel width.
    const observer = new ResizeObserver(([entry]) => {
      const measured = Math.floor(entry?.contentRect.width ?? 0);
      if (measured > 0) setAvailableWidth(measured);
    });
    observer.observe(drawer);
    return () => {
      observer.disconnect();
    };
  }, [open]);

  return { panelRef, availableWidth };
}

/** Right-side overlay drawer shared by the Studio settings rail and the task editor. */
export default function StudioSideDrawer({ open, title, contentId, onClose, children }: StudioSideDrawerProps) {
  const { t } = useTranslation();
  const { panelRef, availableWidth } = useDrawerAvailableWidth(open);
  const [width, setWidth] = useState(DEFAULT_DRAWER_WIDTH);
  const maxWidth = Math.min(availableWidth, MAX_DRAWER_WIDTH);
  const minWidth = Math.min(MIN_DRAWER_WIDTH, maxWidth);
  const visibleWidth = Math.min(width, maxWidth);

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
      size={visibleWidth}
      panelRef={panelRef}
      closable={false}
      onClose={onClose}
      getContainer={false}
      mask={false}
      forceRender
      keyboard={false}
      rootClassName="studio-side-drawer"
      rootStyle={{ outline: "none" }}
      classNames={{ wrapper: "panel-resize-boundary" }}
      drawerRender={(panel) => (
        <>
          {open && (
            <PanelResizeHandle
              edge="left"
              label={t("sidePanel.resize")}
              width={visibleWidth}
              min={minWidth}
              max={maxWidth}
              onResize={setWidth}
            />
          )}
          {panel}
        </>
      )}
      styles={{
        body: { padding: "var(--ant-padding-sm, 12px)" },
        header: {
          minHeight: 44,
          paddingBlock: 6,
          paddingInline: "var(--ant-padding-sm, 12px)",
          borderBottom: "1px solid var(--ant-color-border-secondary)",
        },
        wrapper: {
          maxWidth: "100%",
          boxSizing: "border-box",
          borderLeft: "1px solid var(--panel-resize-border-color)",
        },
      }}
    >
      <div id={contentId}>{children}</div>
    </Drawer>
  );
}
