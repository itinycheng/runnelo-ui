import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Alert, Button, Empty, Flex, message, Typography } from "antd";
import {
  useNodesState,
  useEdgesState,
  type Connection,
  type Edge,
  type Node,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useTranslation } from "react-i18next";
import { useThemeStore } from "@/stores/themeStore";
import { FlowCanvas } from "@/components/FlowCanvas";
import { appendStatusEdge } from "@/components/FlowCanvas/routing";
import { type DAGEditorProps } from "./DAGEditor.constants";
import { taskDraftKey, useTaskDraftStore } from "@/stores/taskDraftStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { useContextMenu, useNodePlacement, useFlowPersistence, withTaskDefinition } from "./DAGEditor.hooks";
import { DAGToolbar } from "./DAGEditor.panels";
import { TaskSidebar } from "./DAGEditor.sidebar";
import WorkflowTaskEditor from "./WorkflowTaskEditor";
import WorkflowTaskPicker from "./WorkflowTaskPicker";
import { useWorkflowTaskEditors } from "./useWorkflowTaskEditors";
import "./DAGEditor.css";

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
export default function DAGEditor({ embedded = false, workflowId: embeddedWorkflowId, workflowName }: DAGEditorProps) {
  const { id: routeId } = useParams<{ id: string }>();
  const dark = useThemeStore((s) => s.studioAppearance !== "light");
  const [messageApi, contextHolder] = message.useMessage();
  const { t } = useTranslation();

  const workflowId = String((embedded ? embeddedWorkflowId : routeId) ?? "");
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [reactFlowInstance, setReactFlowInstance] = useState<ReactFlowInstance | null>(null);
  const [taskListOpen, setTaskListOpen] = useState(true);
  const editing = useWorkflowTaskEditors(nodes, setNodes);
  const canvasId = useId();
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const flowRef = useRef<HTMLDivElement>(null);

  useEffect(
    () =>
      useTaskDraftStore.subscribe((state, previous) => {
        setNodes((current) => {
          let changed = false;
          const updated = current.map((node) => {
            if (typeof node.data.jobId !== "number") return node;
            const key = taskDraftKey(workspaceId, node.data.jobId);
            const saved = state.drafts[key]?.saved;
            if (!saved || saved === previous.drafts[key]?.saved) return node;
            changed = true;
            return withTaskDefinition(node, saved);
          });
          return changed ? updated : current;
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
      placed={new Set(nodes.map((node) => node.data.jobId))}
      onAdd={placement.addExistingTask}
    />
  );

  // Node bounds become measurable shortly after async restoration.
  useEffect(() => {
    if (isLoading || !hasNodes || !reactFlowInstance) return;
    const timer = window.setTimeout(() => void reactFlowInstance.fitView({ padding: 0.2, maxZoom: 1 }), 80);
    return () => window.clearTimeout(timer);
  }, [hasNodes, isLoading, reactFlowInstance]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((edges) => appendStatusEdge(params, edges)),
    [setEdges],
  );

  return (
    <div className="workflow-canvas-stage" onClick={ctx.closeContextMenu}>
      {contextHolder}
      <Flex
        vertical
        inert={Boolean(editing.activeId)}
        style={{ height: "100%", minHeight: 0, visibility: editing.activeId ? "hidden" : "visible" }}
      >
        <DAGToolbar
          embedded={embedded}
          workflowPath={workflowPath}
          onSave={() => void handleSave()}
          canSave={canSave}
          saving={saving}
          dirty={dirty}
          taskListOpen={taskListOpen}
          onToggleTaskList={() => setTaskListOpen((open) => !open)}
          addExistingTask={addExistingTask}
        />
        <Flex style={{ flex: 1, minHeight: 0 }}>
          {taskListOpen && <TaskSidebar />}
          <Flex vertical style={{ flex: 1, minWidth: 0, minHeight: 0 }}>
            <FlowCanvas
              key={`${workflowId}-${isLoading ? "loading" : "loaded"}`}
              flowRef={flowRef}
              colorMode={dark ? "dark" : "light"}
              style={{ backgroundColor: "var(--xy-background-color, var(--ant-color-bg-container))" }}
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeContextMenu={ctx.onNodeContextMenu}
              onEdgeContextMenu={ctx.onEdgeContextMenu}
              onPaneClick={ctx.closeContextMenu}
              onNodeDoubleClick={(_e, node) => editing.open(node.id)}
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
            onCloseSaveFailed={() => editing.reveal(node.id)}
            onSaved={(job) => editing.onSaved(node.id, job)}
          />
        ))}
    </div>
  );
}
