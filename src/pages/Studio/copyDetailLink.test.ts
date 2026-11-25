import { describe, expect, it, vi } from "vitest";
import type { MessageInstance } from "antd/es/message/interface";
import i18n from "@/i18n";
import { copyDetailLink } from "./copyDetailLink";

const t = i18n.getFixedT("en");

describe("copyDetailLink", () => {
  it("copies a workspace-scoped Studio URL for a persisted task", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    const messageApi = { success: vi.fn(), error: vi.fn() } as unknown as MessageInstance;

    await copyDetailLink({ id: "task-19", refId: 19, name: "Task", kind: "task", pid: "g" }, 2, messageApi, t);

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("#/studio?definition=job%3A19&workspace=2"));
    expect(messageApi.success).toHaveBeenCalled();
  });
});
