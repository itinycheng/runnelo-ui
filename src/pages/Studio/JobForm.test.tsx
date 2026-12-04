import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/app/queryClient";
import { resolveTaskRunTarget, submitTaskRun } from "@/api/taskRun";
import { getJobRunLog, getTaskRuns } from "@/api/run";
import type * as taskRunApi from "@/api/taskRun";
import type * as authStore from "@/stores/authStore";
import JobForm from "./JobForm";
import { typeChangeFields } from "./JobForm.typeChange";
import { useJobStore } from "@/stores/jobStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { useTaskDraftStore } from "@/stores/taskDraftStore";
import { createTabChangeStore, StudioTabContext } from "./studioTabChanges";
import type { JobInfo } from "@/types/entities";

vi.mock("@/stores/authStore", async (importOriginal) => ({
  ...(await importOriginal<typeof authStore>()),
  useAuthPermissions: () => ["TASK_VIEW", "TASK_EDIT", "TASK_EXEC"],
}));

vi.mock("@/api/taskRun", async (importOriginal) => ({
  ...(await importOriginal<typeof taskRunApi>()),
  resolveTaskRunTarget: vi.fn().mockResolvedValue({ flowId: 3, startJobId: 1 }),
  submitTaskRun: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/api/run", () => ({
  getTaskRuns: vi.fn().mockResolvedValue({
    data: [{ id: "87", jobId: "10", status: "SUCCESS" }],
    total: 1,
    page: 1,
    pageSize: 10,
  }),
  getJobRunLog: vi.fn().mockResolvedValue({ id: "87", content: "Output of run 87" }),
}));

vi.mock("@/api/picker", () => ({
  listWorkers: vi.fn().mockResolvedValue([{ id: 1, name: "w", ip: "10.0.0.1", port: "80", status: "ACTIVE" }]),
  listDatasources: vi.fn().mockResolvedValue([{ id: 1, name: "ds", type: "MYSQL", params: { url: "" } }]),
  listCatalogs: vi.fn().mockResolvedValue([]),
  listResourceFiles: vi.fn().mockResolvedValue([]),
  listFlows: vi.fn().mockResolvedValue([{ id: 3, name: "flow-a" }]),
  listTaskVersions: vi.fn().mockResolvedValue(["FULL_VERSION"]),
}));

vi.mock("@/components/CodeEditor", () => ({
  default: ({ value, onChange }: { value?: string; onChange?: (value: string) => void }) => (
    <textarea aria-label="code-editor" value={value ?? ""} onChange={(event) => onChange?.(event.target.value)} />
  ),
}));

beforeEach(() => {
  useWorkspaceStore.setState({ currentId: 1 });
  useTaskDraftStore.setState({ drafts: {} });
  useJobStore.setState({
    loadJobInfo: vi.fn().mockResolvedValue({
      id: 10,
      flowId: 3,
      name: "job-a",
      type: "MYSQL_SQL",
      execMode: "BATCH",
      deployMode: "RUN_LOCAL",
      routeUrl: [1],
      subject: "SELECT 1",
      status: "ONLINE",
      config: { type: "MYSQL_SQL", retryTimes: 0, retryInterval: "5s", dsId: 1 },
    } as never),
    saveJobInfo: vi.fn().mockImplementation(async (_nodeId: string, info: object) => info),
  } as never);
});

describe("JobForm loading", () => {
  it("loads the JobInfo and shows its name", async () => {
    render(<JobForm nodeId="10" />);
    await waitFor(() => expect(useJobStore.getState().loadJobInfo).toHaveBeenCalledWith("10"));
    expect(await openProperties()).toHaveValue("job-a");
  });
});

async function openProperties() {
  fireEvent.click(await screen.findByRole("button", { name: "Basic Properties" }));
  return screen.findByRole("textbox", { name: "Name" });
}

describe("JobForm saving", () => {
  it("skips clean and reverted saves, then submits changed code with the existing identity", async () => {
    render(<JobForm nodeId="10" />);
    const nameInput = await openProperties();
    const saveButton = screen.getByRole("button", { name: /^save$/i });
    const saveJobInfo = vi.mocked(useJobStore.getState().saveJobInfo);
    fireEvent.click(saveButton);
    expect(await screen.findByText("No changes to save")).toBeInTheDocument();
    expect(saveJobInfo).not.toHaveBeenCalled();

    fireEvent.change(nameInput, { target: { value: "job-a-edited" } });
    fireEvent.change(nameInput, { target: { value: "job-a" } });
    fireEvent.click(saveButton);
    expect(saveJobInfo).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole("textbox", { name: "code-editor" }), { target: { value: "select 2" } });
    fireEvent.click(screen.getByRole("button", { name: "Format" }));
    expect(screen.getByRole("textbox", { name: "code-editor" })).toHaveValue("SELECT\n  2");
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Version" }), { key: "ArrowDown", keyCode: 40 });
    fireEvent.click(await screen.findByText("FULL_VERSION", { selector: ".ant-select-item-option-content" }));
    fireEvent.click(saveButton);
    await waitFor(() => expect(saveJobInfo).toHaveBeenCalledTimes(1));
    expect(saveJobInfo).toHaveBeenCalledWith(
      "10",
      expect.objectContaining({ id: 10, status: "ONLINE", subject: "SELECT\n  2", version: "FULL_VERSION" }),
    );
  });

  it("keeps later edits dirty after an in-flight save succeeds", async () => {
    const saveJobInfo = vi.mocked(useJobStore.getState().saveJobInfo);
    let finishSave!: (task: JobInfo) => void;
    saveJobInfo.mockReturnValueOnce(
      new Promise((resolve) => {
        finishSave = resolve;
      }),
    );
    render(<JobForm nodeId="10" />);
    const name = await openProperties();
    const save = screen.getByRole("button", { name: /^save$/i });
    fireEvent.change(name, { target: { value: "first edit" } });
    fireEvent.click(save);
    await waitFor(() => expect(saveJobInfo).toHaveBeenCalledTimes(1));
    fireEvent.change(name, { target: { value: "second edit" } });
    await act(async () => finishSave(saveJobInfo.mock.calls[0][1]));

    expect(name).toHaveValue("second edit");
    fireEvent.click(save);
    await waitFor(() => expect(saveJobInfo).toHaveBeenCalledTimes(2));
    expect(saveJobInfo).toHaveBeenLastCalledWith("10", expect.objectContaining({ name: "second edit" }));
  });
});

it("runs clean tasks directly, saves dirty tasks once, and opens logs by the selected run ID", async () => {
  const submit = vi.mocked(submitTaskRun);
  const save = vi.mocked(useJobStore.getState().saveJobInfo);
  render(
    <QueryClientProvider client={queryClient}>
      <JobForm nodeId="10" />
    </QueryClientProvider>,
  );
  const run = await screen.findByRole("button", { name: "Run" });
  fireEvent.click(run);
  const historyRow = await screen.findByRole("button", { name: "Run #87" });
  expect(save).not.toHaveBeenCalled();
  expect(submit).toHaveBeenCalledExactlyOnceWith({ flowId: 3, startJobId: 1 });
  expect(getTaskRuns).toHaveBeenCalledWith(10, 1, expect.any(AbortSignal));
  expect(getJobRunLog).not.toHaveBeenCalled();
  fireEvent.click(historyRow);
  expect(await screen.findByText("Output of run 87")).toBeInTheDocument();
  expect(getJobRunLog).toHaveBeenCalledWith("87", expect.any(AbortSignal));

  fireEvent.change(screen.getByRole("textbox", { name: "code-editor" }), { target: { value: "SELECT 2" } });
  save.mockRejectedValueOnce(new Error("save failed"));
  fireEvent.click(run);
  await screen.findByText("Could not save the task. Run was not submitted.");
  expect(submit).toHaveBeenCalledTimes(1);

  submit.mockRejectedValueOnce(new Error("run failed"));
  fireEvent.click(run);
  await screen.findByText("Could not confirm the run submission. Check Run History before retrying.");
  expect(save).toHaveBeenCalledTimes(2);
  expect(save.mock.invocationCallOrder[1]).toBeLessThan(submit.mock.invocationCallOrder[1]);
  fireEvent.click(run);
  await waitFor(() => expect(submit).toHaveBeenCalledTimes(3));
  expect(save).toHaveBeenCalledTimes(2);
  expect(resolveTaskRunTarget).toHaveBeenLastCalledWith(expect.objectContaining({ subject: "SELECT 2" }), undefined);
});

it("shares a task draft between Explorer and workflow hosts", async () => {
  const changes = createTabChangeStore();
  render(
    <>
      <StudioTabContext.Provider value={{ store: changes, key: "explorer" }}>
        <JobForm nodeId="10" />
      </StudioTabContext.Provider>
      <JobForm nodeId="job:10" fixedWorkflow />
    </>,
  );
  const [explorer, workflow] = await screen.findAllByRole("textbox", { name: "code-editor" });
  fireEvent.change(explorer, { target: { value: "SELECT 'shared'" } });
  expect(workflow).toHaveValue("SELECT 'shared'");
  fireEvent.change(workflow, { target: { value: "SELECT 'from workflow'" } });
  expect(explorer).toHaveValue("SELECT 'from workflow'");
  fireEvent.click(screen.getAllByRole("button", { name: /^save$/i })[1]);
  await screen.findByText("Saved successfully");
  fireEvent.click(screen.getAllByRole("button", { name: /^save$/i })[0]);
  expect(await screen.findByText("No changes to save")).toBeInTheDocument();
  expect(useJobStore.getState().saveJobInfo).toHaveBeenCalledTimes(1);
  fireEvent.change(explorer, { target: { value: "SELECT 'discarded'" } });
  expect(workflow).toHaveValue("SELECT 'discarded'");
  act(() => changes.getState().explorer.task.discard?.());
  expect(explorer).toHaveValue("SELECT 'from workflow'");
  expect(workflow).toHaveValue("SELECT 'from workflow'");
});

describe("JobForm errors and validation", () => {
  it("offers a retry when an existing task fails to load", async () => {
    const loadJobInfo = vi.mocked(useJobStore.getState().loadJobInfo);
    loadJobInfo.mockRejectedValueOnce(new Error("Load failed"));
    render(<JobForm nodeId="10" />);
    expect(await screen.findByText("Could not load the task")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^save$/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await openProperties()).toHaveValue("job-a");
  });

  it("validates required routeUrl before saving", async () => {
    (useJobStore.getState().loadJobInfo as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 11,
      flowId: 3,
      name: "job-b",
      type: "SHELL",
      execMode: "BATCH",
      deployMode: "RUN_LOCAL",
      routeUrl: [],
      subject: "echo hi",
      config: { type: "SHELL", retryTimes: 0, retryInterval: "5s", timeout: "60s" },
    });
    render(<JobForm nodeId="11" />);
    const name = await openProperties();
    fireEvent.change(name, { target: { value: "edited job" } });
    fireEvent.click(screen.getByRole("button", { name: "Basic Properties" }));
    fireEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(await screen.findByText("Please select at least one worker")).toBeInTheDocument();
    expect(useJobStore.getState().saveJobInfo).not.toHaveBeenCalled();
  });

  it("resets config and execMode when the user switches type, dropping stale cross-type fields", async () => {
    (useJobStore.getState().loadJobInfo as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 12,
      flowId: 3,
      name: "job-c",
      type: "MYSQL_SQL",
      execMode: "STREAMING",
      deployMode: "RUN_LOCAL",
      routeUrl: [1],
      subject: "SELECT 1",
      config: { type: "MYSQL_SQL", retryTimes: 0, retryInterval: "5s", dsId: 5 },
    });
    render(<JobForm nodeId="12" />);
    await openProperties();

    // Switch `type` from MYSQL_SQL to CONDITION via the real Select control.
    // CONDITION has `needsSubject: false`, so — unlike SHELL — Save doesn't
    // require filling in the (Monaco-backed, hard-to-drive-in-jsdom) subject
    // field, letting this test prove the reset all the way through a real
    // save instead of just asserting on `validateFields()` rejecting it.
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /^type$/i }));
    fireEvent.click(await screen.findByText("Condition"));
    // Wait for the ConfigFields swap (SqlConfigFields -> ConditionConfigFields)
    // to actually commit before saving, otherwise the stale, now-unmounted-
    // but-not-yet-rerendered `dsId` field (with its required rule) can still
    // be the one `validateFields()` sees, hiding the bug this test guards.
    // Both the selected option text and `taskForm.condition`'s field label
    // render as "Condition" once the switch lands, so a plain `findByText`
    // would be ambiguous — wait on the field's element id instead.
    const condition = await screen.findByRole("combobox", { name: /^condition$/i });

    // `config.condition` is itself required by `ConditionConfigFields`, so it
    // must be filled in for `validateFields()` to let Save through.
    fireEvent.mouseDown(condition);
    fireEvent.click(await screen.findByText("All matched"));

    fireEvent.click(screen.getByRole("button", { name: /save/i }));
    await waitFor(() => expect(useJobStore.getState().saveJobInfo).toHaveBeenCalled());

    const saveJobInfo = useJobStore.getState().saveJobInfo as ReturnType<typeof vi.fn>;
    const savedInfo = saveJobInfo.mock.calls[0][1] as { config: Record<string, unknown>; execMode: string };
    expect(savedInfo.config).not.toHaveProperty("dsId");
    expect(savedInfo.config.type).toBe("CONDITION");
    expect(savedInfo.execMode).toBe("BATCH");
  });
});

describe("typeChangeFields", () => {
  it("drops the old type's config entirely and resets retry defaults", () => {
    const fields = typeChangeFields("SHELL");
    const config = fields.find((f) => f.name === "config")?.value as Record<string, unknown>;
    expect(config).toEqual({ type: "SHELL", retryTimes: 0, retryInterval: "5s", timeout: "60s" });
    expect(config).not.toHaveProperty("dsId");
  });

  it("clears execMode to BATCH for non-Flink types, preserves it for Flink types", () => {
    expect(typeChangeFields("SHELL", "STREAMING").find((f) => f.name === "execMode")?.value).toBe("BATCH");
    expect(typeChangeFields("FLINK_SQL", "STREAMING").find((f) => f.name === "execMode")?.value).toBe("STREAMING");
  });

  it("uses a valid deployment default for local and Flink task types", () => {
    expect(typeChangeFields("SHELL").find((f) => f.name === "deployMode")?.value).toBe("RUN_LOCAL");
    expect(typeChangeFields("FLINK_SQL").find((f) => f.name === "deployMode")?.value).toBe("FLINK_YARN_PER");
    expect(
      typeChangeFields("FLINK_JAR", "BATCH", "FLINK_YARN_SESSION").find((f) => f.name === "deployMode")?.value,
    ).toBe("FLINK_YARN_SESSION");
  });

  it("always clears subject on a type change, even between two subject-bearing types", () => {
    expect(typeChangeFields("CONDITION").find((f) => f.name === "subject")?.value).toBeUndefined();
    expect(typeChangeFields("SHELL").find((f) => f.name === "subject")?.value).toBeUndefined();
    expect(typeChangeFields("MYSQL_SQL").find((f) => f.name === "subject")?.value).toBeUndefined();
  });
});
