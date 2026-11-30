import { describe, expect, it } from "vitest";
import { kovaaksSensForScale, sensForYaw } from "./gameSens";

describe("game sensitivity conversion", () => {
  it("converts cm/360 for Source-family games", () => {
    // 800 DPI at CS2 sens 1.0 is about 51.95 cm/360.
    expect(sensForYaw(51.95, 800, 0.022)).toBeCloseTo(1, 2);
  });

  it("handles Kovaak's native scales", () => {
    expect(kovaaksSensForScale(40, 800, "cm/360")).toBe(40);
    expect(kovaaksSensForScale(25.4, 800, "in/360")).toBeCloseTo(10, 6);
    expect(kovaaksSensForScale(51.95, 800, "Quake/Source")).toBeCloseTo(1, 2);
    expect(kovaaksSensForScale(40, 800, "Splitgate")).toBeNull();
  });

  it("rejects unusable input", () => {
    expect(sensForYaw(0, 800, 0.022)).toBeNull();
    expect(sensForYaw(40, 0, 0.022)).toBeNull();
  });
});
