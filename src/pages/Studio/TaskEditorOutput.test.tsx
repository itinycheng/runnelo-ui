import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import TaskEditorOutput, { MIN_OUTPUT_HEIGHT } from "./TaskEditorOutput";

describe("TaskEditorOutput resizing", () => {
  it("resizes the open panel with the keyboard", () => {
    render(<TaskEditorOutput workspaceId={null} showResults={false} />);
    fireEvent.click(screen.getByRole("tab", { name: "Run Logs" }));

    const resizer = screen.getByRole("separator", { name: "Resize output panel" });
    fireEvent.keyDown(resizer, { key: "ArrowUp" });

    expect(resizer).toHaveAttribute("aria-valuenow", String(MIN_OUTPUT_HEIGHT + 10));
  });
});
