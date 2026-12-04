# UI system

This page records Runnelo's UI direction and shared visual sources of truth.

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

## Theme and component tokens

`src/theme.ts` defines Coral, Graphite, and Moss palettes, Ant Design tokens,
and ProLayout tokens. Coral is the default. `src/stores/themeStore.ts`
persists the selection. `src/App.tsx` applies the theme; `MainLayout.tsx`
applies ProLayout tokens. `compactMenuTheme` sets popup menu density.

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

In Studio, the Header, activity rail, explorer, and tab strip share the
layout background. The activity rail has a divider against its neighboring
region. The explorer has its own divider against the editor when open.

The Studio tab strip starts at the editor's left edge and reserves the same
minimum height with or without open tabs. The active definition tab uses quiet
side dividers and covers the strip divider beneath it, except above the
visible workflow node palette. The strip draws the palette's top
edge on the same line. The active tab, task forms, workflow canvas, and node
palette use the editor surface. The canvas retains the dot grid, and the
palette uses a single vertical divider against the canvas. Close buttons
reserve space for stable tab widths. Dragging changes the tab strip order
while opened editor panels stay mounted in their existing order, preserving
drafts and editor state.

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

Task tabs place editing actions and execution fields on a wrapping toolbar.
The version picker loads options for the current task classification. SQL
and Shell use the available editor height without a separate status bar.
Jar tasks show a path field and a compact form. Basic Properties and task
Parameters share the task form and its save action. Schedule, Alerts,
and workflow-level Parameters keep their own save actions, enabled when
their fields change. Task and workflow tabs show these settings in the
right rail. The editor side panel loads Change History for a saved task
with the current workspace's viewing permissions. The legacy adapter
requests audit records for that task ID
and verifies the workspace in each saved snapshot. The panel lists creation
and update entries with their snapshots. AI Review displays its unavailable
state while the review service is unavailable.

The plus button beside the object tabs and the Explorer creation dialog
offer searchable standalone task types from the registry and a workflow
option. Condition, Dependent, and Sub-flow are available for creation in
the workflow canvas. The creation dialog requires a directory and starts
from the current Explorer selection when available. Mock uses the Explorer
group hierarchy. The legacy definitions adapter uses its virtual
Definitions root. A task opens as a local draft and appears in Explorer
after the first save. Its tab key stays stable as the draft gains a
persisted ID. Workflow creation uses the existing workflow API and opens
the new canvas.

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

## Spacing and global rules

`src/constants/layout.ts` owns `PAGE_PADDING` and `SECTION_GAP`. MainLayout
applies page spacing; Studio and Query manage their full-bleed workspaces.
`src/global.css` holds shared typography, table, focus, motion, and scrollbar
rules.

Use component props first. Colocate CSS needed for layout, responsive behavior,
Monaco, XYFlow, or another third-party surface. Keep one-screen rules out of
global CSS.

## UI review

The owner reviews UI behavior and appearance. Handoff names affected screens,
states, interactions, and a short manual verification path.
