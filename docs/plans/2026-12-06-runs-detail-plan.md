# Runs detail

- Keep `/runs` as the workspace-wide list. Open an execution at
  `/runs/:runId` and return to the same list filters and page. Preserve
  Dashboard's existing status-filtered entry points.
- Show the run name, status, metadata, and applicable termination action
  in the page header. For a workflow, fill the page with the read-only
  graph and provide a searchable task picker. Selecting a task replaces
  the graph area. Back returns to the previous view and canvas position.
- Use the same log and parameter panel for single runs and workflow
  tasks. Skip graph navigation and repeated headings for single runs.
  A graph node without an execution record shows its known status and
  explains that logs are unavailable.
- Keep the execution timeline alongside the graph in Runs. Show the
  observed submission-to-end interval and label that it includes waiting.
  Use a point for a task with a submission time alone. Studio's run
  history remains the entry point for comparing a definition's runs.
- Reuse the existing workspace-scoped queries and termination operation.
  Rerun needs a decision on definitions and parameters before it becomes
  an action for a historical execution.

Review from a filtered Runs list, through the graph and timeline to a
task's logs, and back to the list. Open a single-task run to check the
direct path. Verify the layout in light and dark mode and exercise
termination with mock data.
