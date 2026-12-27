import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ConfigProvider } from "antd";
import enUS from "antd/locale/en_US";
import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";

import { createTag, getParams, getTags, updateParam, updateTag } from "@/api/admin";
import { useWorkspaceStore } from "@/stores/workspaceStore";

import CustomParamList from "./CustomParamList";
import TagList from "./TagList";

vi.mock("@/api/admin");

beforeEach(() => {
  useWorkspaceStore.setState({ currentId: 1 });
});

function renderList(list: ReactNode) {
  render(<ConfigProvider locale={enUS}>{list}</ConfigProvider>);
}

function clickButton(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

it("clears a cancelled tag edit before creating a new tag", async () => {
  vi.mocked(getTags).mockResolvedValue({
    data: [{ id: "t1", name: "Batch", type: "JOB_FLOW", status: "ENABLE", createTime: "", updateTime: "" }],
    page: 1,
    pageSize: 10,
    total: 1,
  });
  vi.mocked(createTag).mockResolvedValue(1);
  renderList(<TagList />);
  await screen.findByText("Batch");

  clickButton("Edit");
  expect(await screen.findByTestId("input-name")).toHaveValue("Batch");
  clickButton("Cancel");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  fireEvent.click(screen.getByTestId("add-tag-button"));
  const name = await screen.findByTestId("input-name");
  expect(name).toHaveValue("");
  fireEvent.change(name, { target: { value: "Daily" } });
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "Type" }));
  fireEvent.click(await screen.findByTitle("Flow"));
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "Status" }));
  fireEvent.click(await screen.findByTitle("Enabled"));

  clickButton("OK");
  await waitFor(() => {
    expect(createTag).toHaveBeenCalledWith({ name: "Daily", type: "JOB_FLOW", status: "ENABLE" });
  });
  expect(updateTag).not.toHaveBeenCalled();
  await waitFor(() => {
    expect(getTags).toHaveBeenCalledTimes(2);
  });
});

it("keeps workflow parameter values through validation and a failed save so they can be retried", async () => {
  vi.mocked(getParams).mockResolvedValue({
    data: [{ id: "p1", paramName: "Retention", paramValue: "7", type: "JOB_FLOW", flowId: "17" }],
    page: 1,
    pageSize: 10,
    total: 1,
  });
  vi.mocked(updateParam).mockRejectedValueOnce(new Error("Save failed")).mockResolvedValueOnce(1);
  renderList(<CustomParamList />);
  await screen.findByText("Retention");

  clickButton("Edit");
  const flowId = await screen.findByTestId("input-flow-id");
  expect(flowId).toHaveValue("17");
  fireEvent.change(flowId, { target: { value: "" } });
  clickButton("OK");
  await screen.findByText("Enter the flow ID for this parameter");
  expect(updateParam).not.toHaveBeenCalled();

  fireEvent.change(flowId, { target: { value: "23" } });
  clickButton("OK");
  await waitFor(() => {
    expect(updateParam).toHaveBeenCalledWith("p1", expect.objectContaining({ flowId: "23" }));
  });
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(flowId).toHaveValue("23");
  expect(getParams).toHaveBeenCalledTimes(1);

  fireEvent.click(await screen.findByRole("button", { name: "OK" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(updateParam).toHaveBeenCalledTimes(2);
  await waitFor(() => {
    expect(getParams).toHaveBeenCalledTimes(2);
  });
});

it("keeps the current dialog open and submits only once while a save is pending", async () => {
  vi.mocked(getTags).mockResolvedValue({
    data: [{ id: "t1", name: "Batch", type: "JOB_FLOW", status: "ENABLE", createTime: "", updateTime: "" }],
    page: 1,
    pageSize: 10,
    total: 1,
  });
  let finishSave!: (id: number) => void;
  vi.mocked(updateTag).mockImplementationOnce(() => new Promise((resolve) => (finishSave = resolve)));
  renderList(<TagList />);
  await screen.findByText("Batch");
  clickButton("Edit");
  await screen.findByTestId("input-name");

  const save = screen.getByRole("button", { name: "OK" });
  fireEvent.click(save);
  fireEvent.click(save);
  await waitFor(() => {
    expect(updateTag).toHaveBeenCalledOnce();
  });
  clickButton("Cancel");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  finishSave(1);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(updateTag).toHaveBeenCalledOnce();
});
