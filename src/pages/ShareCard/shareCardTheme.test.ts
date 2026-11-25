import { describe, expect, it } from "vitest";
import { shareCardTheme } from "./shareCardTheme";

describe("shareCardTheme", () => {
  it("keeps standalone pages on the viewer's Runnelo preset", () => {
    expect(shareCardTheme(null, false, "moss")).toBe("moss");
  });

  it("uses a stable embedded default and accepts a named Runnelo preset", () => {
    expect(shareCardTheme(null, true, "moss")).toBe("coral");
    expect(shareCardTheme("graphite", true, "coral")).toBe("graphite");
    expect(shareCardTheme("unknown", true, "moss")).toBe("coral");
  });
});
