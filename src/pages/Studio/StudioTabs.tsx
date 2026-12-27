import "./StudioTabs.css";

import { CloseOutlined } from "@ant-design/icons";
import { DndContext, MouseSensor, pointerWithin, useSensor, useSensors } from "@dnd-kit/core";
import { horizontalListSortingStrategy, SortableContext, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ConfigProvider, Tabs, type TabsProps, type ThemeConfig } from "antd";
import {
  cloneElement,
  type CSSProperties,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  type RefAttributes,
  useId,
  useMemo,
  useState,
} from "react";
import { useTranslation } from "react-i18next";

import { TaskIcon } from "@/components/TaskIcon";
import { type OpenTab, useJobStore } from "@/stores/jobStore";

import CloseStudioTabDialog from "./CloseStudioTabDialog";
import JobTabWrapper from "./JobTabWrapper";
import StudioCreateButton from "./StudioCreateButton";
import { createTabChangeStore, StudioTabContext, useTabChanges } from "./studioTabChanges";

const tabTheme: ThemeConfig = {
  components: {
    Tabs: {
      titleFontSizeSM: 14,
      horizontalMargin: "0",
      itemActiveColor: "var(--ant-color-text)",
      itemSelectedColor: "var(--ant-color-text)",
    },
  },
};

const closeButtonStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 24,
  height: 24,
  flexShrink: 0,
  marginInlineStart: 2,
  padding: 0,
  color: "var(--ant-color-text-secondary)",
  fontSize: 12,
  background: "transparent",
  border: 0,
  cursor: "pointer",
};

type SortableTabProps = HTMLAttributes<HTMLDivElement> &
  RefAttributes<HTMLDivElement> & { "data-studio-sortable"?: boolean };

function SortableTab({ id, node }: { id: string; node: ReactElement<SortableTabProps> }) {
  const { setNodeRef, listeners, transform, transition } = useSortable({ id });

  return cloneElement(node, {
    ref: setNodeRef,
    "data-studio-sortable": true,
    onMouseDown: (event) => {
      if (event.button === 0) listeners?.["onMouseDown"]?.(event);
    },
    style: {
      ...node.props.style,
      transform: CSS.Translate.toString(transform && { ...transform, y: 0 }),
      transition,
    },
  });
}

type TabBarRenderer = NonNullable<TabsProps["renderTabBar"]>;

function StudioTabBar({
  tabKeys,
  tabBarProps,
  DefaultTabBar,
}: {
  tabKeys: string[];
  tabBarProps: Parameters<TabBarRenderer>[0];
  DefaultTabBar: Parameters<TabBarRenderer>[1];
}) {
  const moveTab = useJobStore((state) => state.moveTab);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 5 } }));
  if (tabKeys.length < 2) return <DefaultTabBar {...tabBarProps} />;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragEnd={({ active, over }) => {
        if (over && active.id !== over.id) moveTab(String(active.id), String(over.id));
      }}
    >
      <SortableContext items={tabKeys} strategy={horizontalListSortingStrategy}>
        <DefaultTabBar {...tabBarProps}>
          {(node) =>
            node.key === null ? (
              node
            ) : (
              <SortableTab key={node.key} id={node.key} node={node as ReactElement<SortableTabProps>} />
            )
          }
        </DefaultTabBar>
      </SortableContext>
    </DndContext>
  );
}

type TabChangeStore = ReturnType<typeof createTabChangeStore>;

function StudioTabLabel({
  tab,
  store,
  onClose,
}: {
  tab: OpenTab;
  store: TabChangeStore;
  onClose: (key: string) => void;
}) {
  const { t } = useTranslation();
  const dirty = Object.values(useTabChanges(store, tab.key)).some((change) => change.dirty);

  return (
    <span className="studio-tab-label">
      <TaskIcon type={tab.node.jobType ?? tab.node.kind} size={16} style={{ marginRight: 4 }} />
      <span className="studio-tab-name" title={tab.node.name}>
        {tab.node.name}
      </span>
      {dirty && (
        <span
          className="studio-tab-dirty"
          role="img"
          aria-label={t("taskEditor.unsaved")}
          title={t("taskEditor.unsaved")}
        />
      )}
      <button
        type="button"
        className="studio-tab-close"
        aria-label={`${t("common.close")} ${tab.node.name}`}
        style={closeButtonStyle}
        onMouseDown={(event) => {
          event.stopPropagation();
        }}
        onClick={(e) => {
          e.stopPropagation();
          onClose(tab.key);
        }}
      >
        <CloseOutlined aria-hidden />
      </button>
    </span>
  );
}

function StudioTabPanel({
  tab,
  active,
  id,
  store,
}: {
  tab: OpenTab;
  active: boolean;
  id: string;
  store: TabChangeStore;
}) {
  const [visited, setVisited] = useState(active);
  if (active && !visited) setVisited(true);
  const context = useMemo(() => ({ store, key: tab.key }), [store, tab.key]);

  return (
    <div
      className="studio-tab-panel"
      role="tabpanel"
      id={`${id}-panel-${tab.key}`}
      aria-labelledby={`${id}-tab-${tab.key}`}
      tabIndex={active ? 0 : -1}
      hidden={!active}
    >
      <StudioTabContext.Provider value={context}>
        {visited && <JobTabWrapper node={tab.node} tabKey={tab.key} initialTask={tab.initialTask} />}
      </StudioTabContext.Provider>
    </div>
  );
}

export function StudioTabs({
  openTabs,
  activeTabKey,
  emptyState,
}: {
  openTabs: OpenTab[];
  activeTabKey: string | null;
  emptyState?: ReactNode;
}) {
  const id = useId();
  const setActiveTab = useJobStore((state) => state.setActiveTab);
  const [store] = useState(createTabChangeStore);
  const [closingKey, setClosingKey] = useState<string>();
  const closingTab = openTabs.find((tab) => tab.key === closingKey);
  const onClose = (key: string) => {
    if (Object.keys(store.getState()[key] ?? {}).length > 0) setClosingKey(key);
    else useJobStore.getState().closeTab(key);
  };
  const tabItems = openTabs.map((tab) => ({
    key: tab.key,
    label: <StudioTabLabel tab={tab} store={store} onClose={onClose} />,
  }));
  // Keep panel order stable so moving a tab never restarts editor effects.
  const panelTabs = [...openTabs].sort((left, right) => left.key.localeCompare(right.key));

  return (
    <div className="job-tabs-wrapper">
      <ConfigProvider theme={tabTheme}>
        <Tabs
          type="line"
          tabBarGutter={4}
          classNames={{ header: "studio-tab-header" }}
          rootClassName="studio-tab-strip"
          {...(activeTabKey === null ? {} : { activeKey: activeTabKey })}
          onChange={setActiveTab}
          items={tabItems}
          tabBarExtraContent={<StudioCreateButton />}
          renderTabBar={(props, DefaultTabBar) => (
            <StudioTabBar
              tabKeys={tabItems.map((tab) => tab.key)}
              tabBarProps={{ ...props, id }}
              DefaultTabBar={DefaultTabBar}
            />
          )}
          size="small"
          styles={{
            header: { background: "var(--ant-color-bg-layout)", paddingInlineEnd: 12 },
            item: { paddingBlock: 5, paddingInline: "var(--ant-padding-xs)" },
            indicator: { display: "none" },
          }}
        />
      </ConfigProvider>
      {panelTabs.length === 0 && emptyState}
      {panelTabs.map((tab) => (
        <StudioTabPanel key={tab.key} tab={tab} active={tab.key === activeTabKey} id={id} store={store} />
      ))}
      {closingTab && (
        <CloseStudioTabDialog
          key={closingTab.key}
          store={store}
          tab={closingTab}
          onCancel={() => {
            setClosingKey(undefined);
          }}
        />
      )}
    </div>
  );
}
