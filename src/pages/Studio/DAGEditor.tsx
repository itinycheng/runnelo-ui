import "@xyflow/react/dist/style.css";
import "./DAGEditor.css";

import {
  type Connection,
  type Edge,
  type Node,
  type ReactFlowInstance,
  useEdgesState,
  useNodesState,
} from "@xyflow/react";
import { Alert, Button, Empty, Flex, message, Typography } from "antd";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { FlowCanvas } from "@/components/FlowCanvas";
import { appendStatusEdge } from "@/components/FlowCanvas/routing";
import { taskDraftKey, useTaskDraftStore } from "@/stores/taskDraftStore";
import { useThemeStore } from "@/stores/themeStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { APP_APPEARANCE } from "@/theme";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

import { useContextMenu, useFlowPersistence, useNodePlacement, withTaskDefinition } from "./DAGEditor.hooks";
import { DAGToolbar } from "./DAGEditor.panels";
import { TaskSidebar } from "./DAGEditor.sidebar";
import { arrangeFlowNodes, type DagLayoutDirection } from "./dagLayout";
import { useWorkflowTaskEditors } from "./useWorkflowTaskEditors";
import WorkflowTaskEditor from "./WorkflowTaskEditor";
import WorkflowTaskPicker from "./WorkflowTaskPicker";

interface DAGEditorProps {
  workflowId: number | undefined;
  workflowName: string;
}

function CanvasNotice({ loadFailed, retry }: { loadFailed: boolean; retry: () => void }) {
  const { t } = useTranslation();
  if (loadFailed)
    return (
      <Alert
        type="error"
        showIcon
        title={t("dag.loadCanvasFailed")}
        action={
          <Button style={{ pointerEvents: "auto" }} onClick={retry}>
            {t("common.retry")}
          </Button>
        }
      />
    );
  return (
    <Empty
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      description={
        <Flex vertical gap={4}>
          <Typography.Text strong>{t("dag.emptyCanvasTitle")}</Typography.Text>
          <Typography.Text type="secondary">{t("dag.emptyCanvasHint")}</Typography.Text>
        </Flex>
      }
    />
  );
}

// The editor coordinates several small hooks; splitting the JSX orchestration
// would obscure their shared canvas state without reducing component complexity.
// eslint-disable-next-line max-lines-per-function
export default function DAGEditor({ workflowId: refId, workflowName }: DAGEditorProps) {
  const dark = useThemeStore((s) => s.appearance !== APP_APPEARANCE.LIGHT);
  const [messageApi, contextHolder] = message.useMessage();
  const { t } = useTranslation();

  const workflowId = String(refId ?? "");
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const initialEdges: Edge[] = [];
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [reactFlowInstance, setReactFlowInstance] = useState<ReactFlowInstance | null>(null);
  const [taskListOpen, setTaskListOpen] = useState(true);
  const [layoutDirection, setLayoutDirection] = useState<DagLayoutDirection>("TB");
  const editing = useWorkflowTaskEditors(nodes, setNodes);
  const canvasId = useId();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const flowRef = useRef<HTMLDivElement>(null);

  useEffect(
    () =>
      useTaskDraftStore.subscribe((state, previous) => {
        setNodes((current) => {
          const updated = current.map((node) => {
            if (typeof node.data["jobId"] !== "number") return node;
            const key = taskDraftKey(workspaceId, node.data["jobId"]);
            const saved = state.drafts[key]?.saved;
            if (!saved || saved === previous.drafts[key]?.saved) return node;
            return withTaskDefinition(node, saved);
          });
          return updated.some((node, index) => node !== current[index]) ? updated : current;
        });
      }),
    [workspaceId, setNodes],
  );

  const ctx = useContextMenu({
    flowRef,
    setNodes,
    setEdges,
    messageApi,
    t,
    onOpenNodeEdit: editing.open,
  });
  const placement = useNodePlacement({ reactFlowInstance, setNodes, flowRef });

  // Loads a persisted FlowGraph onto the canvas on mount + serializes/saves on demand.
  const { handleSave, folderPath, isLoading, loadFailed, retry, saving, canSave, isDag, dirty } = useFlowPersistence({
    workflowId,
    workspaceId,
    nodes,
    edges,
    setNodes,
    setEdges,
    messageApi,
    t,
    nodesForSave: editing.nodesForSave,
  });
  const workflowPath = [...folderPath, workflowName].filter(Boolean).join(" / ");
  const hasNodes = nodes.length > 0;
  const addExistingTask = (
    <WorkflowTaskPicker
      key={workflowId}
      workflowId={workflowId}
      isDag={isDag}
      disabled={!reactFlowInstance}
      placed={new Set(nodes.map((node) => node.data["jobId"]))}
      onAdd={placement.addExistingTask}
    />
  );

  // Node bounds become measurable shortly after async restoration.
  useEffect(() => {
    if (isLoading || !hasNodes || !reactFlowInstance) return;
    const timer = window.setTimeout(() => void reactFlowInstance.fitView({ padding: 0.2, maxZoom: 1 }), 80);
    return () => {
      window.clearTimeout(timer);
    };
  }, [hasNodes, isLoading, reactFlowInstance]);

  const onConnect = useCallback(
    (params: Connection) => {
      setEdges((edges) => appendStatusEdge(params, edges));
    },
    [setEdges],
  );
  const autoArrange = useCallback(
    (direction: DagLayoutDirection = layoutDirection) => {
      if (nodes.length < 2) return;
      setLayoutDirection(direction);
      setNodes((current) => arrangeFlowNodes(current, edges, direction));
      window.requestAnimationFrame(() => {
        void reactFlowInstance?.fitView({ padding: 0.2, maxZoom: 1 });
      });
    },
    [edges, layoutDirection, nodes.length, reactFlowInstance, setNodes],
  );

  return (
    <div className="workflow-canvas-stage" onClick={ctx.closeContextMenu}>
      {contextHolder}
      <Flex
        vertical
        inert={Boolean(editing.activeId)}
        style={{
          height: "100%",
          minHeight: 0,
          visibility: isNonEmptyString(editing.activeId) ? "hidden" : "visible",
        }}
      >
        <DAGToolbar
          workflowPath={workflowPath}
          onSave={() => void handleSave()}
          canSave={canSave}
          saving={saving}
          dirty={dirty}
          taskListOpen={taskListOpen}
          onToggleTaskList={() => {
            setTaskListOpen((open) => !open);
          }}
          onAutoArrange={autoArrange}
          canAutoArrange={canSave && nodes.length > 1}
          layoutDirection={layoutDirection}
          addExistingTask={addExistingTask}
        />
        <Flex style={{ flex: 1, minHeight: 0 }}>
          {taskListOpen && <TaskSidebar />}
          <Flex vertical style={{ flex: 1, minWidth: 0, minHeight: 0 }}>
            <FlowCanvas
              key={`${workflowId}-${isLoading ? "loading" : "loaded"}`}
              flowRef={flowRef}
              colorMode={dark ? APP_APPEARANCE.DARK : APP_APPEARANCE.LIGHT}
              connectionDirection={layoutDirection}
              style={{ backgroundColor: "var(--xy-background-color, var(--ant-color-bg-container))" }}
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeContextMenu={ctx.onNodeContextMenu}
              onEdgeContextMenu={ctx.onEdgeContextMenu}
              onPaneClick={ctx.closeContextMenu}
              onNodeDoubleClick={(_e, node) => {
                editing.open(node.id);
              }}
              onInit={setReactFlowInstance}
              onDragOver={placement.onDragOver}
              onDrop={canSave ? placement.onDrop : undefined}
              emptyContent={
                !isLoading && !hasNodes ? <CanvasNotice loadFailed={loadFailed} retry={retry} /> : undefined
              }
              contextMenu={ctx.contextMenu}
              nodeMenuItems={ctx.nodeMenuItems}
              edgeMenuItems={ctx.edgeMenuItems}
              onMenuClick={ctx.handleMenuClick}
            />
          </Flex>
        </Flex>
      </Flex>
      {workflowId &&
        editing.editors.map(({ node, dirty }) => (
          <WorkflowTaskEditor
            key={node.id}
            node={node}
            workflowId={Number(workflowId)}
            workflowPath={workflowPath}
            dirty={dirty}
            canvasId={canvasId}
            active={node.id === editing.activeId}
            onBack={editing.back}
            onCloseSaveFailed={() => {
              editing.reveal(node.id);
            }}
            onSaved={(job) => {
              editing.onSaved(node.id, job);
            }}
          />
        ))}
    </div>
  );
}
