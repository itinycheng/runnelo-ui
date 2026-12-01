import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { expect, it, vi } from "vitest";
import { useJobStore } from "@/stores/jobStore";
import type { JobTreeNode } from "@/types/job";
import { StudioTabs } from "./StudioTabs";

const editorCleanup = vi.hoisted(() => vi.fn());

vi.mock("./JobTabWrapper", () => ({
  default: function DefinitionEditor({ node }: { node: JobTreeNode }) {
    useEffect(() => () => editorCleanup(node.id), [node.id]);
    return <input defaultValue={node.name} />;
  },
}));

function ConnectedTabs() {
  const { openTabs, activeTabKey } = useJobStore();
  return <StudioTabs openTabs={openTabs} activeTabKey={activeTabKey} />;
}

it("reorders tabs without restarting editors and closes using the new order", async () => {
  const nodes = ["job:1", "job:2", "job:3"].map((id) => ({ id, name: id, kind: "task" as const, pid: "" }));
  useJobStore.setState({
    openTabs: nodes.map((node) => ({ key: node.id, node })),
    activeTabKey: nodes[0].id,
    selectedNode: nodes[0],
  });
  const { container } = render(<ConnectedTabs />, { reactStrictMode: true });
  const tabs = () => Array.from(container.querySelectorAll('[role="tab"]'));
  const [activeTab, middleTab, lastTab] = tabs();
  const panel = document.getElementById(activeTab.getAttribute("aria-controls")!)!;
  expect(panel).toHaveAttribute("aria-labelledby", activeTab.id);
  const draft = panel.querySelector("input")!;
  fireEvent.change(draft, { target: { value: "Unsaved draft" } });
  editorCleanup.mockClear();
  const [source, , target] = tabs().map((tab, index) => {
    const card = tab.parentElement!;
    vi.spyOn(card, "getBoundingClientRect").mockReturnValue(new DOMRect(index * 100, 0, 100, 30));
    return card;
  });

  fireEvent.mouseDown(source, { button: 0, clientX: 50, clientY: 15 });
  fireEvent.mouseMove(document, { clientX: 60, clientY: 15 });
  await waitFor(() => expect(source.style.transform).toBeTruthy());
  fireEvent.mouseMove(document, { clientX: 250, clientY: 15 });
  await waitFor(() => expect(target.style.transform).toBeTruthy());
  fireEvent.mouseUp(document, { clientX: 250, clientY: 15 });

  expect(tabs().map((tab) => tab.id)).toEqual([middleTab.id, lastTab.id, activeTab.id]);
  expect(activeTab).toHaveAttribute("aria-selected", "true");
  expect(editorCleanup).not.toHaveBeenCalled();
  expect(panel.querySelector("input")).toBe(draft);
  expect(draft).toHaveValue("Unsaved draft");
  act(() => useJobStore.getState().closeTab(nodes[0].id));
  expect(editorCleanup).toHaveBeenCalledWith(nodes[0].id);
  expect(panel).not.toBeInTheDocument();
  expect(tabs().map((tab) => tab.id)).toEqual([middleTab.id, lastTab.id]);
  expect(lastTab).toHaveAttribute("aria-selected", "true");
});
