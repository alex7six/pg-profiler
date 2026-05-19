import { describe, it, expect } from "vitest";
import { colors, typography, spacing, radii, durationColor } from "./tantor";

describe("tantor tokens", () => {
  it("exposes the Tantor palette", () => {
    expect(colors.appBg).toBe("#f6f4ef");
    expect(colors.accent).toBe("#d23a2c");
    expect(colors.success).toBe("#1f8a5b");
  });

  it("provides duration thresholds", () => {
    expect(durationColor(100)).toBe(colors.text);
    expect(durationColor(500)).toBe(colors.warn);
    expect(durationColor(1000)).toBe(colors.danger);
  });

  it("exposes spacing scale", () => {
    expect(spacing.fieldGap).toBe(4);
  });

  it("exposes typography and radii", () => {
    expect(typography).toBeDefined();
    expect(radii).toBeDefined();
  });
});
