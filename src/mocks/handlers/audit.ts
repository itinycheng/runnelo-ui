import { faker } from "@faker-js/faker";
import { delay, http, type RequestHandler } from "msw";

import { ipage, parsePageSize } from "@/mocks/lib/page";
import { ok } from "@/mocks/lib/response";
import type { AuditLog } from "@/types/admin";
import type { JobInfo } from "@/types/entities";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

function generateAuditLogs(count: number): AuditLog[] {
  const actions = ["CREATE", "UPDATE", "DELETE", "LOGIN", "LOGOUT", "RUN", "ONLINE", "OFFLINE"];
  const modules = ["user", "resource", "workflow", "task", "datasource", "config", "tag"];
  return Array.from({ length: count }, () => {
    const action = faker.helpers.arrayElement(actions);
    const withDiff = action === "UPDATE";
    return {
      id: `audit-${faker.string.nanoid(8)}`,
      operator: faker.internet.username(),
      action,
      module: faker.helpers.arrayElement(modules),
      target: faker.helpers.arrayElement([faker.word.noun(), faker.string.nanoid(6)]),
      result: faker.helpers.weightedArrayElement([
        { value: "success" as const, weight: 8 },
        { value: "failed" as const, weight: 2 },
      ]),
      ip: faker.internet.ipv4(),
      detail: withDiff
        ? JSON.stringify({ before: { name: faker.word.noun() }, after: { name: faker.word.noun() } }, null, 2)
        : "",
      operateTime: faker.date.recent({ days: 30 }).toISOString(),
    };
  });
}

const mockAuditLogs: AuditLog[] = generateAuditLogs(200);
let nextTaskAuditId = 0;

export function recordMockTaskChange(workspaceId: string | null, task: JobInfo, action: "INSERT" | "UPDATE") {
  mockAuditLogs.unshift({
    id: `job-audit-${String(++nextTaskAuditId)}`,
    operator: "1",
    action,
    module: "job",
    target: String(task.id),
    result: "success",
    detail: JSON.stringify({ ...task, workspaceId }),
    operateTime: new Date().toISOString(),
  });
}

function matchesAuditFilters(
  log: AuditLog,
  f: { operator: string; action: string; module: string; result: string; startTime: string; endTime: string },
): boolean {
  const operatorMatch = !f.operator || log.operator.toLowerCase().includes(f.operator);
  const actionMatch = !f.action || log.action === f.action;
  const moduleMatch = !f.module || log.module === f.module;
  const resultMatch = !f.result || log.result === f.result;
  const startTimeMatch = !f.startTime || log.operateTime >= f.startTime;
  const endTimeMatch = !f.endTime || log.operateTime <= f.endTime;

  return operatorMatch && actionMatch && moduleMatch && resultMatch && startTimeMatch && endTimeMatch;
}

export const auditHandlers: RequestHandler[] = [
  // GET /api/audit-logs — mirrors the deployed backend contract.
  http.get("/api/audit-logs", async ({ request }) => {
    await delay(200);
    const url = new URL(request.url);
    const { page, size } = parsePageSize(url);
    const operator = url.searchParams.get("operatorId")?.toLowerCase() ?? "";
    const action = url.searchParams.get("operation") ?? "";
    const moduleName = url.searchParams.get("entityType")?.toLowerCase() ?? "";
    const target = url.searchParams.get("entityId");
    const result = "";
    const startTime = url.searchParams.get("startTime") ?? "";
    const endTime = url.searchParams.get("endTime") ?? "";

    const filtered = mockAuditLogs
      .filter((log) => !isNonEmptyString(target) || log.target === target)
      .filter((log) =>
        matchesAuditFilters(log, {
          operator,
          action,
          module: moduleName,
          result,
          startTime,
          endTime,
        }),
      )
      .sort((a, b) => b.operateTime.localeCompare(a.operateTime));

    return ok(
      ipage(
        filtered.map((log) => ({
          id: log.id,
          entityId: log.target,
          entityType: log.module.toUpperCase(),
          operation: log.action,
          snapshot: log.detail,
          operatorId: log.operator,
          operateTime: log.operateTime,
        })),
        page,
        size,
      ),
    );
  }),
];
