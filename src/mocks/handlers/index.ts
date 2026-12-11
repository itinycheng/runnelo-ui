import type { RequestHandler } from "msw";

import { adminHandlers } from "./admin";
import { alertRuleHandlers } from "./alert";
import { auditHandlers } from "./audit";
import { authHandlers } from "./auth";
import { dashboardHandlers } from "./dashboard";
import { environmentHandlers } from "./environment";
import { workflowHandlers } from "./job";
import { jobFlowHandlers } from "./jobFlow";
import { pickerHandlers } from "./picker";
import { queryHandlers } from "./query";
import { resourceHandlers } from "./resource";
import { runHandlers } from "./run";
import { shareCardHandlers } from "./shareCard";
import { workspaceHandlers } from "./workspace";

export const handlers: RequestHandler[] = [
  ...authHandlers,
  ...environmentHandlers,
  ...shareCardHandlers,
  ...dashboardHandlers,
  ...workflowHandlers,
  ...resourceHandlers,
  ...adminHandlers,
  ...auditHandlers,
  ...runHandlers,
  ...alertRuleHandlers,
  ...queryHandlers,
  ...workspaceHandlers,
  ...pickerHandlers,
  ...jobFlowHandlers,
];
