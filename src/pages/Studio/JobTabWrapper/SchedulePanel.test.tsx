import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { useAuthStore } from "@/stores/authStore";
import { useJobStore } from "@/stores/jobStore";

import SchedulePanel from "./SchedulePanel";

it("loads the schedule and saves only schedule fields after an edit", async () => {
  const schedule = { cronExpr: "0 0 * * *", priority: 3, config: { parallelism: 3 }, timeout: { enable: false } };
  const loadJobFlow = vi.fn().mockResolvedValue({ id: 5, name: "f", type: "JOB_FLOW", ...schedule });
  const saveJobFlow = vi.fn().mockResolvedValue(undefined);
  useAuthStore.setState({
    user: { username: "editor", roles: { global: "DEVELOPER" }, avatar: null },
  });
  useJobStore.setState({ loadJobFlow, saveJobFlow });

  render(<SchedulePanel nodeId="5" />);
  expect(await screen.findByDisplayValue(schedule.cronExpr)).toBeInTheDocument();
  expect(loadJobFlow).toHaveBeenCalledWith("5");

  const save = screen.getByRole("button", { name: "Save Schedule" });
  expect(save).toBeDisabled();
  fireEvent.change(screen.getByRole("spinbutton", { name: "Priority" }), { target: { value: "4" } });
  fireEvent.click(save);
  await waitFor(() => {
    expect(saveJobFlow).toHaveBeenCalledExactlyOnceWith("5", { ...schedule, priority: 4 });
  });
});
