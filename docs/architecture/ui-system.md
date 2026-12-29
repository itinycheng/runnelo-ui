# UI system

This page records Runnelo's UI direction and shared visual sources of truth.

Keep cross-screen rules here. A single screen's behavior stays short and moves
to the code or git history once the section reads like a changelog.

## Sign-in and workspace selection

Runnelo saves the session token in `runnelo.auth.token`. Sign-in and session
restoration fetch the user profile and selectable workspaces without a workspace
header. If the browser only has the legacy client's token, Runnelo prompts for
sign-in.

Workspace pages use `#/w/:workspaceId/...`. The router checks the ID against
`/workspace/list` before mounting the page. Requests use that Tab's validated
ID in `X-Workspace-Id`, and workspace query keys use the same ID. The header
picker navigates to the selected workspace. Refresh and browser history restore
the workspace in the URL. Forbidden workspace links keep their URL and show an
error. Older links without a workspace prefix use the eligible login selection,
the Tab's last selection, or the first selectable workspace. Older Studio detail
links use their workspace query parameter when present.

Task forms list the selected workspace's configured Workers. In Admin → Users,
the role editor shows Shared assignments the operator can edit. It sends changes
to those workspace IDs, which the backend merges into the stored roles.
Untyped workspace records from older backends are treated as Shared.

## Product direction

Runnelo is a task scheduling UI. Keep pages clean, orderly, and practical for
engineering work:

- Make task state, dependencies, errors, and primary actions easy to scan.
- Use consistent spacing, alignment, and headings. Keep tables, forms, logs,
  and DAGs compact enough for work and spacious enough to read.
- Use neutral surfaces. Reserve accent color for focus and selection, and
  semantic color for status. Avoid decorative gradients, heavy shadows, and
  competing colors.
- Separate navigation, the active editor or canvas, and details clearly.

Apply these criteria to the screens a task changes.

The Header offers Dashboard, Studio, Runs, and Admin based on the user's
permissions. The mobile navigation uses the same menu. Query and Audit Log
are available through their permission-guarded direct routes.

The Runs list uses the shared content inset within a continuous surface below
the Header. Status groups align to the left. Start Time opens a popover with
the date-time range field. A selected range appears on the toolbar with a clear
button. The Start Time, name, and type filters share the
right side with refresh and column settings. On narrow screens, these
controls wrap and keep their right alignment, and the table columns scroll together.
Each row shows its exact execution status.

Opening Admin lands on Overview, which shows counts, a Worker preview, and
configuration totals from the page APIs the user has permission to access.
In ProLayout's sidebar, Overview sits above the permission-aware groups.
The sidebar shares the Header's layout surface and can collapse to icons.
Admin pages use the container surface as the page background. The Overview
cards and Workers table body use the layout surface. On narrow
screens the shared navigation drawer links to Admin from the other sections
and lists Overview and the Admin groups inside Admin.

Data Sources shows the selected type and its paginated total above the table.
The type filter sits beside the table when the content area can fit both and
moves above it at narrower widths. The connection test action records its
outcome and time on the corresponding row for the current page session.

## Theme and component tokens

`src/theme.ts` defines the Light and Dark palettes with Ant Design and
ProLayout tokens. `src/App.tsx` applies the Ant Design theme, and
`MainLayout.tsx` applies ProLayout tokens. `compactMenuTheme` sets popup menu
density. Dark uses Graphite with Soft Cyan. The Ice Blue palette remains
available in `darkPalettes` for `appThemes.dark`.

The header theme button switches between Light and Dark. The page crossfades
where View Transitions are supported and switches immediately when reduced
motion is preferred. `src/stores/themeStore.ts` persists `light` or `dark` in
`runnelo.theme`. The selected appearance applies across routes, including
Login, share cards, ProLayout, the Studio canvas, and Monaco. Light Monaco
uses the editor surface background with Monaco's light syntax highlighting.
Dark Monaco uses the Studio canvas background with Monaco's dark syntax
highlighting.

The Runnelo wordmark uses the palette's brand color on Login and share cards.
The dark Header uses the theme's text color for the wordmark.

Change shared colors, sizes, surfaces, and interaction states in their tokens.
Components should use theme tokens or CSS variables rather than copy palette
values.

Use `colorSplit` for prominent dividers such as the Header boundary.
`colorBorderSecondary` provides the quieter line used by dense surfaces such
as Studio panel borders and table rows. Give each shared edge one visible
divider.

The horizontal Header menu uses a theme-specific selection line. Scoped
Header styles supplement the active bar disabled by ProLayout and preserve
its color when the browser automatically darkens the surrounding page.

## Icon sizing

Studio's activity rail and the collapsed Admin navigation are 56 px wide.
The workflow task palette is 48 px wide. All three use 40 px square item
targets from `src/constants/layout.ts`. Use 18 px glyphs for icon-only
navigation and 28 px task glyphs in the palette so their shapes are easy
to distinguish before dragging. Keep compact task glyphs at 16 px in tabs
and menus, 18 px in the definition tree, and 20 px on canvas nodes. Use
the shared `TaskIcon` registry for task shapes and colors and Ant Design
outlined icons for navigation and generic actions.

## Studio

English UI labels use Flow for an orchestration definition.

In Studio, the Header, activity rail, explorer, and tab strip share the
layout background. The activity rail has a divider against its neighboring
region. The explorer has its own divider against the editor when open.
Explorer and Search align their title rows with the 36px tab strip.
The activity rail, settings rail, and panel toggles use the theme's selection
colors. Selected rail icons inherit the selection foreground. The definition
tree uses a soft tint for selection and a neutral fill for hover. Both fills
start after the branch guides and expand arrow. Top-level folder names use
medium weight. Each ancestor folder contributes one vertical guide and a
compact indent. Leaf rows start with their type icon.
Task and workflow icons use their type colors. The trailing icon shows the
definition's scheduling status. Explorer and Search use one field for workflow
names and exact IDs. Digits search by ID, and text searches by name. The filter
popover shows workflow types and lifecycle statuses as toggle buttons. Deleted
results appear when explicitly filtered by status. Open a deleted definition
to edit its details and use Restore in its menu or in Trash to return it to
offline status. Deleted workflows can also be copied.
The address bar links to the active saved definition. Explorer groups
workflow actions into Run Now, status actions, and the duplicate, move, and
Copy card link actions. Run Now appears for flows that are online or scheduling.
Delete appears last for offline and online workflows.
The copied card link includes the workspace ID. Recipients with task-view
access can open it to see a summary from the definition and run-history APIs.

The Studio tab strip starts at the editor's left edge and reserves the same
minimum height with or without open tabs. The active definition tab uses quiet
side dividers and covers the strip divider beneath it. The active tab, task
forms, workflow header, and node palette use the editor surface. The canvas
retains the dot grid, and the palette uses a single vertical divider against
the canvas. The workflow header sits below the tabs with a single bottom
divider. It shows the workflow's folder path and name with the canvas status
beside Add Existing Task, Save Canvas, and the palette toggle. Mock mode uses
the definition groups. In the legacy adapter, Explorer shows backend
top-level folders beside Definitions, which groups root workflows and tasks.
Tasks stay flat because the legacy job table has no folder column. Users
with task edit permission can create a folder from the Explorer header and
choose the top level or an existing top-level folder as its parent. A
folder's New Subfolder action preselects it in the same dialog.
Close buttons reserve space for stable tab widths. Dragging changes the tab strip order while
opened editor panels stay mounted in their existing order, preserving drafts
and editor state.

Studio and the read-only Runs graph share fixed-height nodes and orthogonal
edges. Long labels use ellipsis with the full name available on hover.
Connections reroute between facing sides as nodes move. The canvas chooses
the axis with more space between the node borders. The graph API saves node
positions, dependencies, and conditions. The canvas derives the ports again
when it opens a saved graph. Studio blocks new duplicate dependencies between
the same ordered pair of tasks.

Studio marks tabs with unsaved task, canvas, or settings changes. Closing
a dirty tab lists each pending scope and offers saving, discarding, or
returning to the tab. A workflow saves task definitions before saving
node placement, then saves each changed settings panel. Failed saves
leave the remaining drafts open. Discarding a shared task draft restores
its last saved values in each open editor. Switching tabs or settings
panels preserves mounted drafts.

The Studio task form compares its editable payload with the last loaded or
successfully submitted task. Saving an unchanged task skips the update. A
successful first save assigns the task's persisted ID while keeping the tab
key stable, so the open editor retains changes made during the request.

Task tabs group Run and Save, editing actions, execution fields, and panel
controls in that order. Run uses the primary button when available. Execution
fields show placeholders when empty and move together below the actions when
the editor is narrow. Format formats the current SQL or Shell draft.
Basic and Changes use icons with accessible names at smaller widths.
Standalone tasks show their unsaved marker beside the tab name.
Workflow node editors show task and placement status beside the task path
in the Back to Canvas row. The version picker loads options for the current
task classification. If version or datasource options fail to load in the
toolbar, the field shows an error border, a tooltip, and a retry icon in the
same row. Required-field errors in the toolbar also use the field border and
a tooltip, keeping the toolbar height stable. SQL and Shell use 14 px code
text with a 20 px line height and fill the available editor height without a
separate status bar. Run Logs, Query Results, and Run History share a bottom
panel whose height can be dragged from its top edge or adjusted with the
arrow, Home, and End keys on the separator. The panel keeps its height when
collapsed and reopened.
Jar tasks show a path field and a compact form. Basic Properties and task
Parameters share the task form and its save action. Schedule, Alerts,
and workflow-level Parameters keep their own save actions, enabled when
their fields change. Task and workflow tabs show these settings in the
right rail. The rail and the task editor's Basic, Changes, and AI Review
panels open in the same shared right-side drawer over the editor, one at a
time. Drag the drawer's left edge to resize it, or use Left, Right, Home,
and End on the focused separator. The drawer keeps its width when reopened
and fits within the editor area. The drawer, Explorer, and output panel
highlight their existing divider when the resize handle is active.
Escape closes the open panel, and the drawer keeps its form content
mounted while closed so required fields inside it still validate on save.
The editor side panel loads Change History for a saved task
with the current workspace's viewing permissions. The legacy adapter
requests audit records for that task ID
and verifies the workspace in each saved snapshot. The panel lists creation
and update entries with their snapshots. AI Review displays its unavailable
state while the review service is unavailable.

The plus button beside the object tabs and the Explorer folder menu open
the same New Task dialog. Its searchable type selector shows the backend's
`JobFlowType` values, including Flow. The dialog requires a name and a folder.
It defaults to the folder selected in Explorer or the folder that opened the
menu. Creation sends the type, name, and folder to the workflow API. The
server validates the type. A rejected request leaves the dialog open.
New workflows open offline in the canvas.

Mock uses the Explorer group hierarchy. The legacy definitions adapter uses
its virtual Definitions root and the backend folder endpoints, falling back
to the flat listing when a deployment has no `/job-folders` API.

The workflow canvas palette offers Flink, SQL, Sub-flow, Shell, Depend On,
and Condition. Dragging Flink starts a Flink SQL draft. Basic Properties
offers the Flink Jar type. Dragging SQL starts a MySQL SQL draft.

Double-clicking a workflow node or choosing its Edit Node action opens the
same task editor inside the workflow tab. The canvas stays mounted so Back
to Canvas restores its viewport and graph draft. Editors for the same task
share a workspace-scoped draft. Save updates the task definition. Save
Canvas writes graph structure only and skips an unchanged graph. New nodes
need a saved task ID before their placement can be saved. The canvas's Add
Existing Task picker shows saved tasks assigned to the current workflow
that are absent from the graph draft. Adding a task creates a vertex in
the draft, and Save Canvas persists its placement. Workflow settings send
their respective fields without writing the graph.

Run skips the task update when the draft is clean. A changed draft is saved
once before submission. The editor locks both actions across tabs for the
same workspace and task until submission finishes. For a saved workflow
node, the legacy scheduler receives the persisted vertex ID. For a legacy
task list, it receives the task definition ID. The workflow must be online
or scheduling.

The scheduler acknowledges a workflow ID and creates run records
asynchronously. Studio opens task-filtered Run History after submission and
shows the submitted execution settings separately. Selecting a history row
loads logs by that execution's ID. The legacy scheduler provides logs and
history but has no structured query results.

## Dashboard

The Dashboard header uses the brand accent alongside a greeting with the
signed-in username. It shows Good morning from 05:00 to 11:59 in the browser's
local time and Hello at other times. Its four metrics link to the relevant
Runs view. Task Run Trend shows completed runs by end date and status.
Clicking a series opens Runs filtered to that exact status. The success and
failure cards use the last seven days of the selected trend range for their
small charts. The total and running cards include unfinished runs, so they
show counts only. On desktop, Task Run Trend spans two metric
columns. Status Breakdown and Recent Runs each span one. Recent Runs shows
the five latest entries from the workspace's Runs list across all statuses.
It shares the compact table layout with Recent Failures and Running Now,
which sit below these panels.

## Spacing and global rules

`src/constants/layout.ts` owns `PAGE_PADDING` and `SECTION_GAP`. MainLayout
gives each route a continuous surface below the Header and applies the shared
inset to the pages it scrolls. Dashboard and the workbenches use the layout
surface. Other pages use the container surface. Studio and Query manage their
own spacing and scrolling.
`src/global.css` holds shared typography, table, focus, motion, and scrollbar
rules. Native scrollbars use the browser's thin size with a neutral thumb
from the active palette and a transparent track. Monaco uses rounded 6 px
scrollbars. Ant Design virtual lists show 6 px thumbs within 8 px drag
targets. Monaco and virtual lists use their own visibility timing.

Text weights stay on three steps: 400 for body copy and options, 500
for interactive emphasis, and 600 for headings, table headers, and metric
numbers. CSS and inline styles read 600 from the `fontWeightStrong` token
(`var(--ant-font-weight-strong)`). Select options keep 400 when selected,
set by the Select token `optionSelectedFontWeight`.

Use component props first. Colocate CSS needed for layout, responsive behavior,
Monaco, XYFlow, or another third-party surface. Keep one-screen rules out of
global CSS.

## UI review

The owner reviews UI behavior and appearance. Handoff names affected screens,
states, interactions, and a short manual verification path.
