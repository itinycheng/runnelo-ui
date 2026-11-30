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

Use Node.js **22.12 or later** and npm:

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

`npm run preview` serves the existing build in `dist`. The bundle keeps the
client-side values from the build command that produced it.

See [.env.example](.env.example) for the list of supported variables.

## How it fits together

The React app uses Ant Design, hash routing, TanStack Query for server state,
and Zustand for client state. `src/api/` exposes UI operations; `src/mocks/`
provides development responses. Some API code still reflects an older backend
and will be replaced when the new contract is known.

For styling rules, read the [UI system](docs/architecture/ui-system.md).

### Future backend integration

`VITE_API_BASE_URL` sets the request base URL; it does not change endpoint
paths, headers, payloads, or response parsing. If the new backend differs,
update `src/api/`, `src/utils/request.ts`, and the mocks.
Staging and production request settings remain provisional until integration.

## Development checks

| Command                    | Purpose                                          |
| -------------------------- | ------------------------------------------------ |
| `npm run lint`             | Check source with ESLint.                        |
| `npm test`                 | Run the Vitest suite once.                       |
| `npm run build:prod`       | Type-check and create the production build.      |
| `npm run format:check`     | Check source formatting without rewriting files. |

GitHub CI runs `npm ci`, lint, tests, and the production build on pull requests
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
