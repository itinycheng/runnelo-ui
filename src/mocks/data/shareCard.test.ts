import { describe, expect, it } from "vitest";
import { jobTreeStore } from "./jobTree";
import { mockShareCard } from "./shareCard";

describe("mockShareCard scheduling summary", () => {
  it("includes maintainer and workspace, with a next run only while scheduling", () => {
    const scheduled = [...jobTreeStore.values()].find(
      (node) => node.kind === "task" && node.lifecycleStatus === "SCHEDULING",
    )!;
    const offline = [...jobTreeStore.values()].find(
      (node) => node.kind === "task" && node.lifecycleStatus === "OFFLINE",
    )!;
    const scheduledCard = mockShareCard("task", scheduled.refId!, 1)!;
    const offlineCard = mockShareCard("task", offline.refId!, 1)!;

    expect(scheduledCard).toMatchObject({ creatorName: "admin", workspaceName: "Default Workspace" });
    expect(new Date(scheduledCard.nextRunAt!).getTime()).toBeGreaterThan(Date.now());
    expect(scheduledCard.recentRuns).toHaveLength(12);
    expect(scheduledCard.lastRun?.endedAt).not.toBeNull();
    expect(scheduledCard.lastRun?.durationSeconds).toBeGreaterThanOrEqual(0);
    expect(new Date(scheduledCard.recentRuns[0].startedAt).getTime()).toBeGreaterThan(
      new Date(scheduledCard.recentRuns.at(-1)!.startedAt).getTime(),
    );
    expect(offlineCard.nextRunAt).toBeNull();
  });

  it("keeps preview history and next run aligned for minute, hourly, and weekly schedules", () => {
    for (const [remainder, intervalMs] of [
      [0, 5 * 60_000],
      [1, 60 * 60_000],
      [2, 7 * 24 * 60 * 60_000],
    ] as const) {
      const node = [...jobTreeStore.values()].find(
        (item) => item.kind === "task" && item.lifecycleStatus === "SCHEDULING" && item.refId! % 3 === remainder,
      )!;
      const card = mockShareCard("task", node.refId!, 1)!;
      expect(new Date(card.nextRunAt!).getTime() - new Date(card.recentRuns[0].startedAt).getTime()).toBe(intervalMs);
    }
  });

  it("leaves completion time empty for a running task", () => {
    const running = [...jobTreeStore.values()].find(
      (node) => node.kind === "task" && node.status === "running" && node.lifecycleStatus !== "DELETE",
    )!;
    const card = mockShareCard("task", running.refId!, 1)!;

    expect(card.lastRun?.status).toBe("RUNNING");
    expect(card.lastRun?.endedAt).toBeNull();
    expect(card.lastRun?.durationSeconds).toBeGreaterThanOrEqual(0);
  });
});
