import { describe, expect, it } from "vitest";

import { formatCardDateTime } from "./formatCardDateTime";

describe("formatCardDateTime", () => {
  it("uses one 24-hour format in the declared time zone", () => {
    expect(formatCardDateTime("2026-11-24T09:08:07Z", "UTC")).toBe("2026-11-24 09:08:07");
    expect(formatCardDateTime("2026-11-24T09:08:07Z", "Asia/Shanghai")).toBe("2026-11-24 17:08:07");
  });

  it("keeps invalid timestamps from breaking the card", () => {
    expect(formatCardDateTime("invalid", "UTC")).toBe("—");
  });
});
