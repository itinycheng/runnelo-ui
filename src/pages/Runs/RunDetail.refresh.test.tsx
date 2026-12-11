import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { expect, it, vi } from "vitest";

import { queryKeys } from "@/api/queryKeys";
import { getFlowRunDetail, getJobRunLog } from "@/api/run";
import i18n from "@/i18n";
import type { FlowRunDetail } from "@/types/run";

import RunDetail from "./RunDetail";

vi.mock("@/api/run", () => ({
  getFlowRunDetail: vi.fn(),
  getJobRunLog: vi.fn(),
  killFlowRun: vi.fn(),
}));

vi.mock("@/stores/workspaceStore", () => ({
  useWorkspaceStore: (selector: (state: { currentId: number }) => unknown) => selector({ currentId: 1 }),
}));
vi.mock("@/stores/authStore", () => ({ useAuthPermissions: () => ["TASK_VIEW", "TASK_EXEC"] }));

const run: FlowRunDetail = {
  id: "run-1",
  flowId: "flow-1",
  name: "Load orders",
  type: "SHELL",
  status: "RUNNING",
  submitter: "admin",
  startTime: "2026-12-06T10:00:00Z",
  duration: 0,
  graph: { nodes: [], edges: [] },
  nodes: [
    {
      id: "task-1",
      jobId: "definition-1",
      flowRunId: "run-1",
      name: "Load orders",
      type: "SHELL",
      status: "RUNNING",
      startTime: "2026-12-06T10:00:00Z",
      duration: 0,
    },
  ],
};

it("refreshes the run status and open task log without fetching an inactive log", async () => {
  await i18n.changeLanguage("en");
  const user = userEvent.setup();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const inactiveLog = vi.fn(() => Promise.resolve({ id: "task-2", content: "Other task" }));
  await client.query({ queryKey: queryKeys.runs.log(1, "task-2"), queryFn: inactiveLog }).catch(() => undefined);
  vi.mocked(getFlowRunDetail)
    .mockResolvedValueOnce(run)
    .mockResolvedValueOnce({ ...run, status: "SUCCESS" });
  vi.mocked(getJobRunLog)
    .mockResolvedValueOnce({ id: "task-1", content: "Starting" })
    .mockResolvedValueOnce({ id: "task-1", content: "Finished" });

  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <RunDetail runId={run.id} backTo="/runs" />
      </QueryClientProvider>
    </MemoryRouter>,
  );

  expect(await screen.findByText("Starting")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Refresh" }));
  expect(await screen.findByText("Finished")).toBeVisible();
  expect(await screen.findByText("Success")).toBeVisible();
  expect(getFlowRunDetail).toHaveBeenCalledTimes(2);
  expect(getJobRunLog).toHaveBeenCalledTimes(2);
  expect(inactiveLog).toHaveBeenCalledOnce();
});

it("uses the original list history entry when returning from a run", async () => {
  await i18n.changeLanguage("en");
  vi.mocked(getFlowRunDetail).mockResolvedValue(run);
  vi.mocked(getJobRunLog).mockResolvedValue({ id: "task-1", content: "Starting" });
  const user = userEvent.setup();
  const client = new QueryClient();
  function RunsList() {
    const navigate = useNavigate();
    return <button onClick={() => void navigate(-1)}>Browser back</button>;
  }

  render(
    <MemoryRouter
      initialEntries={[
        "/dashboard",
        "/runs?status=RUNNING",
        { pathname: "/runs/run-1", search: "?status=RUNNING", state: { fromRunsList: true } },
      ]}
    >
      <QueryClientProvider client={client}>
        <Routes>
          <Route path="/dashboard" element={<h1>Dashboard</h1>} />
          <Route path="/runs" element={<RunsList />} />
          <Route path="/runs/run-1" element={<RunDetail runId={run.id} backTo="/runs?status=RUNNING" />} />
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>,
  );

  await user.click(screen.getByRole("link", { name: /back to/i }));
  await user.click(screen.getByRole("button", { name: "Browser back" }));
  expect(screen.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});
