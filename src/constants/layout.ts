/**
 * Shared layout spacing — the single source of truth for page chrome so every
 * screen lines up. Applied centrally in MainLayout (Studio is exempt: it's a
 * full-bleed IDE surface). Pages should not re-declare their own outer padding.
 */

/** Outer padding around every routed page (except Studio). */
export const PAGE_PADDING = 16;

/** Vertical gap between stacked content blocks/sections within a page. */
export const SECTION_GAP = 12;

/**
 * Width of the whole left column — navigation rail, explorer, or schema
 * sidebar. Pages with an icon rail include it in this width so content starts
 * at the same x position everywhere.
 */
export const SIDEBAR_WIDTH = 320;

/** Width of an icon-only rail: Studio's activity bar and collapsed sidebars. */
export const SIDEBAR_RAIL_WIDTH = 56;

/** Square hit target for icon-rail items, centered in the rail. */
export const SIDEBAR_ITEM_SIZE = 40;

/** Inset that centers a rail item inside the rail. */
export const SIDEBAR_ITEM_INSET = (SIDEBAR_RAIL_WIDTH - SIDEBAR_ITEM_SIZE) / 2;

/** Icon size inside rail items. */
export const SIDEBAR_ICON_SIZE = 18;

/** Height of a sidebar's title/header row. */
export const SIDEBAR_HEADER_HEIGHT = 36;

/** Inner padding shared by sidebar panels and the sider menu. */
export const SIDEBAR_PADDING = 8;
