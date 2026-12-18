# Personal workspace client implementation plan

React starts at `a1f0ff8` in this repository. The reviewed backend is
`/Users/tiger/IdeaProjects/flink-platform-backend` at `a5ebc5b8`, with
`fa346440` beneath it. Read its
[design](../../../flink-platform-backend/docs/design/workspace-multi-space.md)
and [implementation sequence](../../../flink-platform-backend/docs/design/workspace-personal-implementation.md).
Use local backend source as the contract if the branch advances or commits are amended.
Backend Maven tests passed with 201 Web tests. Browser integration and real Worker submission
and recovery remain open.

## Backend contract

- `POST /login` accepts the existing optional numeric `workspaceId` hint. It returns
  `{ token, workspaceId }`. A selectable hint wins, then the first result from
  `GET /workspace/list`, or null for an empty list. The selection list is ordered Personal
  first and then Shared by ID. It excludes deleted workspaces under the current backend policy.
- `GET /workspace/list` and `GET /user/info` are authenticated bootstrap endpoints that
  accept no Workspace header. Workspace records expose numeric IDs and `type` of
  `PERSONAL` or `SHARED`. Older backends can omit the type. Use `/workspace/list` for
  selection. `/workspace/page` is an administration listing and can include other users'
  Personal workspaces for a system administrator.
- `/user/info` returns stored roles. Account creation and first SSO provisioning write
  `DEVELOPER` for the new Personal workspace. Returning existing accounts are not provisioned
  on login. Existing-account initialization remains a rollout decision. User administration
  responses may include Personal entries in the stored role map. Preserve those grants when
  submitting Shared role edits.
- Scoped business calls send `X-Workspace-Id`. `GET /workspace/workers` supplies the list
  configured on the selected Workspace. `SUPER_ADMIN` can use existing `POST /workspace/update`
  to set a Personal workspace's `config.workers`. Personal is created with no Worker list.
  Task submission and recovery use the existing backend paths. Automatic Worker assignment
  and stricter backend target and ownership checks are tracked in the backend TODO.
- For real integration, use an isolated upgraded database and an account provisioned with
  Personal and Shared access. Apply the backend Personal DDL before booting the upgraded
  backend against an existing schema. The untracked backfill SQL is an older draft and does
  not grant roles. Leave it out of the integration setup.

## Delivery

Complete client compatibility and React workspace URLs in one session. Focused commits are
allowed. Present the complete result for owner review after verification.

## React client compatibility

Keep current page layouts and existing selectors. Trace
`src/types/workspace.ts`, `src/api/workspace.ts`, `src/stores/authStore.ts`,
`src/stores/workspaceStore.ts`, `src/pages/Admin/UserList.tsx`, and
`src/api/picker.ts`. Carry Workspace type through the existing adapter. In role editing,
show Shared choices and assignments and preserve stored Personal grants. Verify filtering
both the rendered entries and submitted payload. Keep older untyped Workspace responses
compatible. Use the scoped Worker API in the task picker and align the applicable MSW contract.
Verify a Workspace owner can use the existing selector and see their configured Workers.

The legacy Vue repo is `/Users/tiger/IdeaProjects/flink-platform-frontend`. Leave its source
unchanged and verify compatibility. Its selector uses the stored Workspace hint and numeric
ID. Its task form already calls `/workspace/workers`. Its existing role editor uses the same
workspace list and stored roles, so Personal can still appear there. Shared-only role editing
in this delivery applies to React.

## React workspace URLs

Implement React `#/w/:workspaceId/...` using the
existing Hash Router. Start with `src/router/index.tsx`, `src/router/paths.ts`,
`src/router/AuthGuard.tsx`, `src/layouts/MainLayout.tsx`, the WorkspaceSwitcher,
`src/utils/request.ts`, and `src/api/queryKeys.ts`. Trace URL builders in Studio, Runs,
Dashboard, and Admin. The validated URL drives the scoped header and query keys. An explicit
unavailable or forbidden Workspace opens an error state. Convert old unscoped links through
current eligible selection and preserve SSO return paths and Studio deep links. Verify refresh,
back navigation, rapid switching, and two tabs with different Workspace IDs. Keep shared
localStorage Workspace selection out of the React request path after cutover.

Task sharing, task copy, Reactive Query redesign, and backend scheduler or permission
refactors are separate work. Keep legacy Vue Shared Reactive Query working. Personal Query
support is outside this release.

## Verification

Run `npm run format:check`, `npm run lint`, `npm test`, and `npm run build:prod` for
React changes. Report isolated backend, MSW, and legacy Vue compatibility checks separately.
Hand off the complete React result and verification for one owner review.
