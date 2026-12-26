import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { TaskSidebar } from "./DAGEditor.sidebar";

it("offers six palette actions and drags their backend task types", () => {
  render(<TaskSidebar />);

  const expected = [
    ["Flink", "FLINK_SQL"],
    ["MySQL", "MYSQL_SQL"],
    ["Sub-flow", "SUB_FLOW"],
    ["Shell", "SHELL"],
    ["Depend On", "DEPENDENT"],
    ["Condition", "CONDITION"],
  ] as const;
  expect(screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(
    expected.map(([name]) => name),
  );

  for (const [name, type] of expected) {
    const setData = vi.fn();
    fireEvent.dragStart(screen.getByRole("button", { name }), { dataTransfer: { setData } });
    expect(setData).toHaveBeenCalledWith("application/reactflow-type", type);
  }
});
