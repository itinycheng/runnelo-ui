/**
 * Local (self-hosted) Monaco bootstrap.
 *
 * Registers the bundled `monaco-editor` package with `@monaco-editor/react`'s
 * loader so nothing is fetched from a CDN at runtime, and points
 * `MonacoEnvironment` at the base editor worker bundled by Vite.
 *
 * The supported basic languages only need the base editor worker — no
 * TS/JSON/CSS/HTML language workers.
 *
 * Imported once for its side effects by the shared CodeEditor component.
 */
import "monaco-editor/editor/contrib/multicursor/browser/multicursor";
import "monaco-editor/editor/contrib/snippet/browser/snippetController2";
import "monaco-editor/editor/contrib/suggest/browser/suggestController";
import "monaco-editor/editor/contrib/wordHighlighter/browser/wordHighlighter";
import "monaco-editor/languages/definitions/java/register";
import "monaco-editor/languages/definitions/python/register";
import "monaco-editor/languages/definitions/sql/register";
import "monaco-editor/languages/definitions/shell/register";

import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor/editor/editor.api";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";

import { APP_APPEARANCE, appThemes } from "@/theme";

self.MonacoEnvironment = {
  getWorker() {
    return new EditorWorker();
  },
};

function scrollbarColors(palette: (typeof appThemes)[keyof typeof appThemes]["palette"]) {
  return {
    "scrollbarSlider.background": palette.inkQuaternary,
    "scrollbarSlider.hoverBackground": palette.inkTertiary,
    "scrollbarSlider.activeBackground": palette.inkTertiary,
  };
}

const lightPalette = appThemes[APP_APPEARANCE.LIGHT].palette;
monaco.editor.defineTheme(APP_APPEARANCE.LIGHT, {
  base: "vs",
  inherit: true,
  rules: [],
  colors: {
    ...scrollbarColors(lightPalette),
    // Match the editor container surface so the editor and canvas share one color.
    "editor.background": lightPalette.surface,
    "editor.lineHighlightBackground": lightPalette.surfaceSubtle,
  },
});

const darkPalette = appThemes[APP_APPEARANCE.DARK].palette;
monaco.editor.defineTheme(APP_APPEARANCE.DARK, {
  base: "vs-dark",
  inherit: true,
  rules: [],
  colors: {
    ...scrollbarColors(darkPalette),
    "editor.background": darkPalette.canvas,
    "editor.lineHighlightBackground": darkPalette.surfaceSubtle,
  },
});

loader.config({ monaco });
