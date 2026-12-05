# Studio and Dashboard visual refinement plan

Work through these milestones in order. Review the running UI and the diff
at each checkpoint before starting the next milestone. Use the existing
[UI system](../architecture/ui-system.md) for the rules already in use.

## 1. Studio alignment and typography

The first pass is ready for review. Explorer and Search align with the tab
strip on a 36 px title row. The task editor and settings controls use the
theme's default 14 px text. The workflow header uses a single bottom divider.
Use the existing tree selection fill and active tab treatment.

Open Studio, expand a folder, open a workflow, and enter a task editor.
Check the title alignment, text size, and selected states. At a narrow
viewport, verify that Explorer starts closed and opens from its labeled
button. On task and workflow tabs, check the settings rail and open
Parameters from a task tab to verify that it appears inside the editor.
Copy a saved definition link and open it to check the workspace and editor.

## 2. Studio dark palette comparison

The comparison is ready for review in Studio under **Switch Theme**,
in the **Dark previews** group.

Apply both palettes to the same Studio layout. For Graphite with Soft Cyan,
use `#15191F` for the canvas, `#20262E` for panels, and `#76C7D3` for the
accent. For Blue-Black with Ice Blue, use `#10141C`, `#191F2A`, and `#56C8FF`
for the same roles. Map these through the existing Ant Design theme and
apply the mode to the code editor and canvas controls.

Use the same populated workflow and task editor to compare both palettes.
Switch while a tab and node are selected. Check text, borders, canvas
controls, focus, and status colors. Keep both choices available until the
owner selects a direction.

## 3. DAG nodes and connections

The canvas is ready for review in Studio and Runs.

Standardize node spacing and ports. Render straight and orthogonal
connections with clear arrows and success or failure conditions. Use saved
node positions and preserve their graph connections when rendering. Check
the read-only Runs graph if shared FlowCanvas code changes.

Review horizontal and vertical branches, a dense graph, a long node name,
keyboard focus, canvas zoom, and the task-type palette. Drag and connect a
node in mock mode, then save and reopen the workflow to check graph persistence.

## 4. Task editor and settings

The editor layout is ready for review from both a canvas node and a
standalone task tab.

Align Save, Run, and the execution fields with the rest of Studio. Keep the
Explorer, tab strip, settings rail, and expandable output in their current
workbench positions.

Review the workflow header below the tabs with the workflow name, canvas
status, Add Existing Task, palette toggle, and Save Canvas. In the node
editor, check that task and placement status follow the task path in the
Back to Canvas row. Standalone tasks use the unsaved marker in their tabs.

Open a node from the canvas, inspect run history and a log, then return to
the canvas. Check the data source on a MySQL SQL task and the timeout on a
Shell task. Open Schedule, Parameters, and Alerts. Review keyboard access
and wrapping at a narrow viewport.

## 5. Dashboard header and metrics

The title and four metric cards are ready for review. The header uses a
brand-accent rule and the cards place a status icon beside each count.
Seven-day mini trends appear when history is available. The run trend spans
two columns, with status distribution and the five most recent runs to its
right. The failure and active-run lists follow below.

Use **Switch Theme** on Dashboard to compare Light and the two dark palettes.
Open a metric to check its Runs filter. Change the range in Task Run Trend and
check that the mini trends keep their seven-day range. Use View all in Recent
Runs to check the unfiltered list. In an environment with counts alone, check
the title, value, and scope on each card.

## Verification at each checkpoint

Use manual review for alignment, typography, colors, and simple control
visibility or opening behavior. Use focused unit tests for regressions in
keyboard interactions, graph persistence, draft and save behavior, and
execution routing when those behaviors change. Remove a straightforward
rendering test when the review path covers the same behavior.

Run format, lint, tests, and the production build for each implementation
milestone. Report the results and give the owner the shortest review path.
