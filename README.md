# Runnelo UI

**A workspace-aware console for defining, running, and inspecting data jobs.**

Runnelo UI combines workflow editing, run inspection, SQL queries, and
administration. Local development supports browser mocks and a real backend.

## What it covers

- **Studio:** manage workflows and SQL, Shell, Spark, and Flink tasks; edit
  workflow graphs in the DAG editor.
- **Runs:** inspect workflow execution history, details, status, and logs.
- **Query:** write and run SQL, then inspect and export results.
- **Dashboard:** view an operational overview of jobs and runs.
- **Administration:** manage resources, users, workspaces, data sources,
  configuration, and alert rules; inspect audit logs.

The UI supports English and Chinese. Mock responses demonstrate the screens;
they do not define the future backend API.

## Quick start

Use Node.js **26** and its bundled npm. If you use mise, install Node.js and
the project dependencies from the project root.

```bash
mise install
mise exec -- npm ci
```

Without mise shell activation, prefix the npm commands below with
`mise exec --`, as in `mise exec -- npm run dev`.

If Node.js 26 is already active in your shell, install the dependencies
directly.

```bash
npm ci
```

| Command         | Use it for                                                                   |
| --------------- | ---------------------------------------------------------------------------- |
| `npm run dev`   | UI development with MSW. Open the URL printed by Vite.                        |
| `npm run proxy` | Integration with the local Spring Boot backend. Open `http://127.0.0.1:9528/`. |

Start
the [backend and its MySQL database](https://github.com/itinycheng/flink-platform-backend/blob/master/docs/startup.md)
before running `npm run proxy`. Vite forwards `/api` requests to
`http://127.0.0.1:9104` and strips the prefix. To use a different backend
origin, set `VITE_API_PROXY` in `.env.proxy`. For CAS or OIDC, the backend's
`auth.frontend-url` and the provider's registered callback must match the
browser-facing frontend URL.

[.env](.env) sets shared defaults. Each Vite script sets `--mode` explicitly.
Vite applies `.env.[mode]` on top of `.env`, and `VITE_API_MODE` controls how
the UI reaches the API.

| Command | `--mode` | Mode file |
| --- | --- | --- |
| `npm run dev` | `development` | [.env.development](.env.development) |
| `npm run proxy` | `proxy` | [.env.proxy](.env.proxy) |
| `npm run build:dev` | `development` | [.env.development](.env.development) |
| `npm run build:stage` | `staging` | [.env.staging](.env.staging) |
| `npm run build:prod` | `production` | [.env.production](.env.production) |
| `npm run preview` | `production` | [.env.production](.env.production) |

Each build uses the API mode configured in its environment file. For example,
`npm run build:dev && npm run preview` previews a development build with the
settings from `.env.development`, including MSW when `VITE_API_MODE=mock`.

`npm run preview` serves the existing build in `dist`. The bundle keeps the
client-side values from its original build mode. To use Vite's development
proxy settings when previewing a build, pass the matching Vite mode with
`npm run preview -- --mode development`.

See [.env.example](.env.example) for the supported variables. Vite validates
the API mode and request timeout before starting or building. Proxy mode
requires an HTTP or HTTPS backend URL.

## How it fits together

The React app uses Ant Design, hash routing, TanStack Query for server state,
and Zustand for client state. `src/api/` exposes UI operations; `src/mocks/`
provides development responses. Some API code still reflects the legacy
adapter and will be replaced as integration proceeds.

For styling rules, read the [UI system](docs/architecture/ui-system.md).

### Backend integration

Integration targets the
[backend](https://github.com/itinycheng/flink-platform-backend). The
[legacy UI](https://github.com/itinycheng/flink-platform-frontend) stays in
service during the transition, so both UIs call the same backend. Backend
changes must stay backward compatible: add endpoints, fields, or optional
parameters instead of renaming, removing, or changing existing ones.

`VITE_API_BASE_URL` sets the request base URL; it does not change endpoint
paths, headers, payloads, or response parsing. If the backend differs from
the mocks, update `src/api/`, `src/utils/request.ts`, and the mocks together.
Staging and production request settings remain provisional until integration.

## Development checks

| Command                    | Purpose                                          |
| -------------------------- | ------------------------------------------------ |
| `npm run lint`             | Check source with ESLint.                        |
| `npm test`                 | Run the Vitest suite once.                       |
| `npm run build:prod`       | Type-check and create the production build.      |
| `npm run format:check`     | Check source, scripts, and tool configuration formatting. |

GitHub CI runs `npm ci`, formatting checks, lint, tests, and the production build on pull requests
and pushes to `main` or `master`. Run `npm run format:check` locally as part of
the agent workflow; it is not in CI.

## Deployment environment identity

A non-empty `VITE_ENV_LABEL` appears in the header using the active theme.
`VITE_ENV_HEADER=true` shows the line at the top of the page.
`VITE_ENV_WATERMARK=true` repeats the label as a translucent page watermark.
`VITE_ENV_COLOR` applies to the top line and watermark. When the label is empty
and the top line is disabled, the UI reads `GET /ui/environment`.
Restart Vite after edits in development and rebuild for deployments.

## Project documentation

- [AGENTS.md](AGENTS.md) — agent workflow and document placement.
- [Code standards](docs/code-standards.md) — implementation and review rules.
- [LESSONS.md](LESSONS.md) — lessons from review and rework.
- [UI system](docs/architecture/ui-system.md) — visual direction and theme sources.
