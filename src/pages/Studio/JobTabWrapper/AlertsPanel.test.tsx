import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { useAuthStore } from "@/stores/authStore";
import { useJobStore } from "@/stores/jobStore";

import AlertsPanel from "./AlertsPanel";

vi.mock("@/api/alert", () => ({
  getAllAlertRules: vi.fn().mockResolvedValue([{ id: 1, name: "a", type: "EMAIL", createdAt: "", updatedAt: "" }]),
}));

it("loads the alerts and saves only alert bindings after a removal", async () => {
  const loadJobFlow = vi.fn().mockResolvedValue({
    id: 5,
    name: "f",
    type: "JOB_FLOW",
    alerts: [{ alertId: 1, statuses: ["SUCCESS"] }],
  });
  const saveJobFlow = vi.fn().mockResolvedValue(undefined);
  useAuthStore.setState({
    user: { username: "editor", roles: { global: "DEVELOPER" }, avatar: null },
  });
  useJobStore.setState({ loadJobFlow, saveJobFlow });

  render(<AlertsPanel nodeId="5" />);
  expect(await screen.findByText("a(EMAIL)")).toBeInTheDocument();
  expect(loadJobFlow).toHaveBeenCalledWith("5");

  const save = screen.getByRole("button", { name: "Save Alerts" });
  expect(save).toBeDisabled();
  fireEvent.click(screen.getByRole("img", { name: "minus-circle" }));
  fireEvent.click(save);
  await waitFor(() => {
    expect(saveJobFlow).toHaveBeenCalledExactlyOnceWith("5", { alerts: [] });
  });
});
