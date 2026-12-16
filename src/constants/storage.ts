/**
 * Browser storage keys used across the app. Centralized so the request interceptor
 * and the stores that own each value can't drift apart (they used to hardcode
 * the same string literals in separate files).
 */
export const STORAGE_KEYS = {
  /** Session token sent through the legacy X-Token header. */
  token: "runnelo.auth.token",
  /** Active workspace id sent as X-Workspace-Id on workspace-scoped requests. */
  workspaceId: "runnelo.workspaceId",
  /** Active UI language (en | zh). */
  lang: "runnelo.lang",
  theme: "runnelo.theme",
  /** Recent query-console statements. */
  queryHistory: "runnelo.query.history",
  /** Internal route restored after an external SSO round trip. */
  authReturnTo: "runnelo.auth.returnTo",
  /** Soft-deleted seeded definitions in the local MSW preview. */
  mockDeletedDefinitions: "runnelo.mock.deletedDefinitions",
} as const;
