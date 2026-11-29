# Login integration handoff

Status on 2026-11-29. Session and workspace bootstrap is implemented and
committed. The LOCAL API flow passed against the real backend. The next
development milestone is the login-page and SSO callback flow. The backend
contract below was checked at `0086e284` in `../flink-platform-backend`.

## Goal

Integrate the existing Runnelo UI login screen with the real backend in LOCAL,
CAS, and OIDC modes. Finish the common session, logout, and workspace bootstrap
behavior in this slice. Studio Job Tree is a follow-up. Develop and test in the
independent `runnelo-ui` repository. The backend consumes reviewed UI commits
through its submodule for Maven and Docker builds.

Read the UI repository's `AGENTS.md`, `LESSONS.md`, `docs/code-standards.md`, and
`docs/architecture/ui-system.md`. Preserve any unrelated working tree changes.

## Milestones and progress

| Milestone | Status | Work and acceptance |
| --- | --- | --- |
| 1. Session and workspace bootstrap | Implemented in `f78dfd2` | LOCAL and SSO credential exchanges share the same bootstrap. Verify the profile and accessible workspace list before publishing the session. Reload validates the saved session. An empty workspace list goes to the no-workspace page. A stale selection is cleared or replaced, and HTTP or envelope `401` clears the matching session. |
| 2. Login page and SSO callback | Next | Surface config and callback failures with one message. Keep demo prefill and hints in mock mode. Handle CAS and OIDC callbacks at the app root, process credentials once, clean the URL, and return to an internal route. Retry with a fresh provider link. |
| 3. Logout and permission-aware navigation | Partly implemented | Existing logout clears local state in `finally` and follows a provider URL after a successful request. Finish the failure path so users return to login even when logout rejects. Real profiles currently get view-only permissions from verified workspace membership. Confirm an additive structured role field with the backend owner before implementing full permission-aware navigation. |
| 4. Live verification and handoff | LOCAL API verified | Finish the LOCAL browser checks and exercise CAS and OIDC with real providers. Record live and mock results for each milestone and run the repository checks. |

The development commands landed in `81f94b0` as
`npm run dev:mock` and `npm run dev:proxy`.

## Resume development

1. Confirm the current milestone and inspect the latest commits and working
   tree. Continue with milestone 2 after the owner's review of milestone 1.
2. Start the backend and MySQL using the
   [backend startup guide](https://github.com/itinycheng/flink-platform-backend/blob/master/docs/startup.md).
   Verify the relevant API contract for the selected auth mode. Keep
   credentials and machine-specific configuration outside Git.
3. Trace the behavior from the login page or browser URL through the router,
   session store, and API. Explain the relevant TypeScript and project
   conventions while implementing. Give the owner one short path through the
   running app to observe the change.
4. Make one commit for the verified milestone, update this handoff, and pause
   for the owner's review.

## Backend contract

The controllers return `ResultInfo` with `{ code, desc, data }`. Success has
`code: 0`. Authentication errors can arrive as nonzero envelope codes on an
HTTP 200 response.

| Request | Verified behavior |
| --- | --- |
| `GET /login/config` | Returns `authType` and `ssoLoginUrl`. LOCAL has no SSO URL. CAS and OIDC supply the provider URL to follow. |
| `POST /login` | LOCAL sends `{ username, password }`. CAS sends `{ ticket }`. OIDC sends `{ code, state }`. All return `{ token, workspaceId }` with a potentially null workspace ID. |
| `GET /user/info` | Requires `X-Token`. A workspace header is optional on this endpoint. Its `name` is the username, while `roles` is currently the same fixed string array for every user. |
| `GET /workspace/list` | Requires authentication. Returns the user's accessible workspaces based on persisted roles and can be called before a workspace is selected. |
| `POST /logout` | Send `{ token }`. The backend removes the session and returns a nullable `redirectUrl`. CAS supplies a logout URL. OIDC supplies one when discovery exposes an end-session endpoint. |

Use the session token in `X-Token` and the selected workspace in `X-Workspace-Id`
on workspace-scoped requests. Relevant envelope codes are `401` (invalid or
expired session), `10013` (bad LOCAL credentials), `10031` (locked user),
`10032` (invalid or missing workspace), and `10033` (SSO authentication failure).
The backend currently checks account locks on protected requests. A successful
token exchange can therefore be followed by a rejected `/user/info` call.

Backend source locations under `flink-platform-web/src/main/java/com/flink/platform/web/`:

- `controller/LoginController.java`, `controller/UserController.java`, and
  `controller/WorkspaceController.java` cover the HTTP contract.
- `config/auth/{Local,Cas,Oidc,Session}AuthProvider.java` and
  `config/interceptor/{Login,Permission}Interceptor.java` cover provider URLs,
  session expiry, and permissions. Auth settings are under `auth` in
  `flink-platform-web/src/main/resources/application-{dev,docker}.yml`.

## Frontend implementation notes

- Reuse `src/pages/Login/index.tsx`, `sso.ts`, `loginError.ts`, and `src/api/auth.ts`.
  Mode discovery, redirect, callback parsing, and LOCAL submission already exist.
- The app uses `HashRouter`. CAS returns `ticket` and OIDC returns `code` and
  `state` in the URL query before the hash. Verify the flow from the configured
  frontend callback URL, including a return to the app root without `#/login`.
  Capture an OIDC provider error as a failed callback. Backend OIDC state is
  single-use and expires after five minutes. CAS uses the exact same service URL
  for redirect and ticket validation.
- The completed bootstrap lives in `src/stores/authStore.ts` and
  `src/stores/workspaceStore.ts`. `src/router/AuthGuard.tsx` waits for that
  bootstrap before mounting protected pages. `src/utils/request.ts` unwraps
  response envelopes and handles expiry for the token that made the request.
- A candidate role contract is a new field carrying `{ global, workspaces }`
  alongside the legacy `roles` array. The backend remains authoritative for
  authorization. A newly provisioned SSO user may have no workspace roles.
- The LOCAL mock uses envelope code `10013` for incorrect credentials. Mock
  profiles already use structured roles.

## Run and verify locally

- `npm run dev:proxy` starts the frontend at `http://127.0.0.1:9528/` and
  forwards `/api` to the backend at `http://127.0.0.1:9104`. Set
  `VITE_API_PROXY` in the Git-ignored `.env.proxy.local` to override the target.
- `npm run dev:mock` uses MSW for UI development and deterministic regressions.

Set backend `auth.type` to `local`, `cas`, or `oidc` for each run. For SSO,
`auth.frontend-url` must match the actual browser-facing Vite or embedded UI URL
and the provider's registered callback or service URL. OIDC also needs backend
discovery and client configuration. Keep provider credentials outside Git.

### Verified on 2026-11-29

- Through Vite and the real Spring Boot backend with an isolated MySQL database,
  LOCAL mode discovery, bad credentials (`10013`), valid login, unscoped
  profile and workspace list reads, a scoped dashboard read, logout, and a
  post-logout request with the old token (`401`) all passed.
- Format, lint, all 266 tests, and the build passed. The build emitted a
  chunk-size warning. The focused tests cover locked-profile and workspace
  request failures, no workspace, reload bootstrap, and stale-token handling.

### Remaining live checks

- LOCAL browser walkthrough. Open `/#/dashboard`, keep the Network tab open,
  and try an incorrect password followed by a valid login. Inspect the
  response `code` and then the `/login` → `/user/info` → `/workspace/list`
  sequence. Check reload, workspace selection or no workspace, and logout.
- CAS provider redirect, ticket callback, protected-route return, and logout.
- OIDC provider redirect, code and state callback, expired or rejected state,
  provider error callback, and logout with and without an end-session endpoint.

Reuse existing Vitest coverage for key regressions and cases that are hard to
reproduce in the UI. For code changes, run `npm run format:check`,
`npm run lint`, `npm test`, and `npm run build`. Record live API, browser, and
provider checks with each milestone.
