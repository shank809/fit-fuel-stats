import { describe, expect, it } from "vitest";
import {
  bmr,
  computeDynamicTargets,
  goalAdjustment,
  resolveMuscleGroup,
  stepsCalories,
} from "./macros";

describe("macro and activity calculations", () => {
  it("calculates Mifflin-St Jeor BMR for a male profile", () => {
    expect(bmr({ sex: "male", age: 30, height_cm: 170, weight_kg: 68 })).toBe(1598);
  });

  it("returns zero BMR when required profile inputs are missing", () => {
    expect(bmr({ age: 30, height_cm: 170 })).toBe(0);
  });

  it("scales step calories by body weight", () => {
    expect(stepsCalories(15000, 70)).toBe(600);
    expect(stepsCalories(15000, 35)).toBe(300);
    expect(stepsCalories(0, 70)).toBe(0);
  });

  it("applies the configured goal adjustments", () => {
    expect(goalAdjustment("cut")).toBe(-400);
    expect(goalAdjustment("maintain")).toBe(0);
    expect(goalAdjustment("bulk")).toBe(250);
  });

  it("prefers a supplied custom muscle tag over keyword matching", () => {
    expect(resolveMuscleGroup("Bicep Curl", { "bicep curl": "back" })).toBe("back");
    expect(resolveMuscleGroup("Bicep Curl")).toBe("biceps");
    expect(resolveMuscleGroup("Unmapped movement")).toBeNull();
  });

  it("uses fallback TDEE when there is no logged activity", () => {
    const result = computeDynamicTargets({
      sex: "male",
      age: 30,
      height_cm: 170,
      weight_kg: 68,
      activity_level: "moderate",
      goal: "maintain",
    }, 0, []);

    expect(result.isFallback).toBe(true);
    expect(result.stepsKcal).toBe(0);
    expect(result.targets.calories).toBe(result.tdee);
  });

  it("uses logged steps instead of fallback activity when steps are present", () => {
    const result = computeDynamicTargets({
      sex: "male",
      age: 30,
      height_cm: 170,
      weight_kg: 70,
      activity_level: "moderate",
      goal: "maintain",
    }, 15000, []);

    expect(result.isFallback).toBe(false);
    expect(result.stepsKcal).toBe(600);
    expect(result.tdee).toBe(result.bmr + result.stepsKcal);
  });
});
