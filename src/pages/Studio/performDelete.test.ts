import type { MessageInstance } from "antd/es/message/interface";
import { describe, expect, it, vi } from "vitest";

import i18n from "@/i18n";
import type { JobTreeNode } from "@/types/job";

import { buildDeleteContent, groupNotEmpty, performDelete } from "./performDelete";

const t = i18n.getFixedT("en");
const node: JobTreeNode = { id: "n1", name: "n1", kind: "task", pid: "" };

function makeMessageApi() {
  return { success: vi.fn(), error: vi.fn() } as unknown as MessageInstance;
}

describe("performDelete", () => {
  it("asks before deleting a folder without promising a cascade", () => {
    const folder: JobTreeNode = { id: "group:1", name: "etl", kind: "group", pid: "", children: [] };

    expect(buildDeleteContent(folder, t)).toBe(t("workflow.confirmDeleteFolder", { name: "etl" }));
  });

  it("blocks deleting a loaded folder that still holds items", () => {
    const child: JobTreeNode = { id: "flow:9", name: "wf", kind: "workflow", pid: "group:1" };
    const folder: JobTreeNode = { id: "group:1", name: "etl", kind: "group", pid: "", children: [child] };

    expect(groupNotEmpty(folder)).toBe(true);
    expect(groupNotEmpty({ ...folder, children: [] })).toBe(false);
    expect(groupNotEmpty({ ...folder, children: undefined })).toBe(false);
  });

  it("shows the success toast (and not the error toast) when deleteNode resolves", async () => {
    const deleteNode = vi.fn().mockResolvedValue(undefined);
    const messageApi = makeMessageApi();

    await performDelete(node, deleteNode, messageApi, t);

    expect(deleteNode).toHaveBeenCalledWith(node);
    expect(messageApi.success).toHaveBeenCalledWith(t("workflow.deleted"));
    expect(messageApi.error).not.toHaveBeenCalled();
  });

  it("shows neither toast when deleteNode rejects (the global interceptor toasts the failure)", async () => {
    const deleteNode = vi.fn().mockRejectedValue(new Error("backend rejected delete"));
    const messageApi = makeMessageApi();

    await performDelete(node, deleteNode, messageApi, t);

    expect(deleteNode).toHaveBeenCalledWith(node);
    expect(messageApi.error).not.toHaveBeenCalled();
    expect(messageApi.success).not.toHaveBeenCalled();
  });
});
