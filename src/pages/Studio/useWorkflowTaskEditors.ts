import type { Node } from "@xyflow/react";
import { type Dispatch, type SetStateAction, useLayoutEffect, useRef, useState } from "react";

import type { JobInfo } from "@/types/entities";

import { withTaskDefinition } from "./DAGEditor.hooks";
import { nodeChangeId, useCurrentTabChanges } from "./studioTabChanges";

export function useWorkflowTaskEditors(nodes: Node[], setNodes: Dispatch<SetStateAction<Node[]>>) {
  const [activeId, setActiveId] = useState<string>();
  const [visited, setVisited] = useState<Node[]>([]);
  const changes = useCurrentTabChanges();
  const savedBeforeRender = useRef(new Map<string, JobInfo>());

  useLayoutEffect(() => {
    savedBeforeRender.current.clear();
  }, [nodes]);

  const open = (id: string) => {
    const node = nodes.find((item) => item.id === id);
    if (!node) return;
    setVisited((current) => (current.some((item) => item.id === id) ? current : [...current, node]));
    setActiveId(id);
  };

  const onSaved = (id: string, job: JobInfo) => {
    savedBeforeRender.current.set(id, job);
    setNodes((current) => current.map((node) => (node.id === id ? withTaskDefinition(node, job) : node)));
  };

  const nodesForSave = () =>
    nodes.map((node) => {
      // Save and Close can reach the graph before React commits the task ID.
      const job = savedBeforeRender.current.get(node.id);
      return job ? withTaskDefinition(node, job) : node;
    });

  const editors = visited
    .filter((node) => node.id === activeId || changes[nodeChangeId(node.id)] != null)
    .map((node) => ({
      node: nodes.find((current) => current.id === node.id) ?? node,
      dirty: changes[nodeChangeId(node.id)]?.dirty ?? false,
    }));

  return {
    activeId,
    editors,
    open,
    onSaved,
    nodesForSave,
    back: () => {
      setActiveId(undefined);
    },
    reveal: setActiveId,
  };
}
