# Code standards

Apply these rules to the requested change. Avoid abstractions, files, and
tests for hypothetical requirements.

## Scope and boundaries

- Define the user-visible result. Trace changes through the component, state,
  API, and displayed result. Check other callers of shared logic.
- Keep each change focused. Report unrelated findings separately.
- Keep pages and stores independent of transport DTOs. Development uses MSW;
  the new backend contract is unavailable. Do not invent or extend endpoints
  as a presumed production contract. Update the API layer and mocks when the
  contract arrives.
- Keep mocked API behavior in `src/api/` and `src/mocks/`, not page-local
  fixtures. A passing mock flow does not verify a backend integration.
- Keep server state in TanStack Query and client/session state in Zustand.
  Preserve workspace scoping in queries and state changes.
- Read Vite variables in application code through `src/config/index.ts` and
  storage keys through `src/constants/storage.ts`.

## Module layout

Use `simple-import-sort` for imports. Use relative paths within a directory
and `@/` across directories. Avoid `../` and nested-directory relative paths.
Vite/Vitest configuration modules and dynamic route imports are exceptions
because they rely on Node loading and route-level lazy loading. Group related
declarations together and keep private types near their consumers.

## Language and UI copy

- Write new or changed source comments, documentation, test descriptions, and
  developer-facing text in English. Other languages belong in i18n locale files.
- Put user-facing UI copy in i18n and update relevant locales together.
  Avoid hardcoded copy in components.

## Tests and verification

- Add or extend unit tests for important business rules, complex state
  transitions, and behaviors that are hard to reproduce or verify through the
  UI. Check existing coverage first and extend a suitable test when possible.
- For a logic bug, reproduce the failing behavior where practical. A useful
  regression test fails without the fix and passes with it.
- Use manual verification for straightforward rendering, copy, layout, and
  interactions. Give the owner a short path through the affected screens and
  states. Add UI automation only for critical behavior or at the owner's request.
- Test rules, not branches or wiring: one `it` per behavior (`it.each` for
  input matrices), assert observable outcomes, and do not assert that a
  function forwards to another or that Ant Design renders its own markup.
- Do not assert seeded mock data under `src/mocks/`. Check the adapter's
  validation, mapping, or fallback, not which names, ids, or counts the seed
  contains; a test that fails only when the seed changes tests the mock.
- Delete a test that duplicates another, repeats a framework guarantee, or
  covers an interaction UI review will exercise. Name removed tests in the
  handoff.
- Run affected checks, then the [local gate](../AGENTS.md#development-workflow)
  on the final tree. Report results and any relevant check not run.

## Components and styles

Follow the [UI direction](architecture/ui-system.md#product-direction) for
changed screens.

Use the first level that expresses the needed behavior clearly:

1. Ant Design and Pro components and props.
2. Shared tokens in `src/theme.ts` and spacing in `src/constants/layout.ts`.
3. `src/global.css` for application-wide rules.
4. Colocated CSS for layout, responsive behavior, or third-party surfaces
   that components and tokens cannot express clearly.

Avoid repeated Ant Design overrides and hardcoded shared colors or spacing.
Use inline styles for state-dependent values; move repeated visual rules to
shared tokens or components. Review enforces the remaining limits; there is
no style linter:

- Reuse before restyling: check whether an existing prop, size, or status
  already expresses the difference.
- Colors come from `var(--ant-*)` tokens or a named module under
  `src/constants/`, not literals in component code or colocated CSS.
- Overriding an Ant Design component's internals is the last resort; add a
  comment naming the prop or token that could not express it.
- Use spacing tokens (`var(--ant-padding-*)`, `PAGE_PADDING`, `SECTION_GAP`)
  instead of literals. Keep colocated CSS for layout, responsive behavior,
  and third-party surfaces.
