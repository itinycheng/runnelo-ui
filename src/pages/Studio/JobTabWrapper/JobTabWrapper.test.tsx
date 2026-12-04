import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import JobTabWrapper from "./index";

vi.mock("@/pages/Studio/JobForm", () => ({
  default: ({ parametersOpen }: { parametersOpen?: boolean }) => (
    <div>{parametersOpen ? "Task parameters" : "Task form"}</div>
  ),
}));
vi.mock("@/pages/Studio/DAGEditor", () => ({ default: () => <div>Workflow editor</div> }));

describe("JobTabWrapper", () => {
  it("keeps the settings rail on task and workflow tabs and opens task parameters in the editor", () => {
    const { rerender } = render(
      <JobTabWrapper node={{ id: "job:19", refId: 19, name: "Task", kind: "task", pid: "g-1" }} />,
    );

    expect(screen.getByText("Task form")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Schedule" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Alerts" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Parameters" }));
    expect(screen.getByText("Task parameters")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Parameters" }));

    rerender(<JobTabWrapper node={{ id: "flow:7", refId: 7, name: "Workflow", kind: "workflow", pid: "g-1" }} />);
    expect(screen.getByText("Workflow editor")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Schedule" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Parameters" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Alerts" })).toBeInTheDocument();
  });
});
