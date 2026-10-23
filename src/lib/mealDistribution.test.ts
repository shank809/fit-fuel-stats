import { describe, expect, it } from "vitest";
import {
  analyzeMealTimingForReport,
  computeOvernightFastingWindow,
  formatFastingDuration,
} from "./mealDistribution";

describe("meal distribution and timing", () => {
  it("formats durations without wrapping at 24 hours", () => {
    expect(formatFastingDuration(14 * 60 * 60 * 1000 + 35 * 60 * 1000)).toBe("14h 35min");
    expect(formatFastingDuration(-1000)).toBe("0h 0min");
  });

  it("calculates the overnight interval from the last previous-day log to the first current-day log", () => {
    expect(
      computeOvernightFastingWindow(
        [{ logged_at: "2026-10-20T20:30:00.000Z" }, { logged_at: "2026-10-20T21:15:00.000Z" }],
        [{ logged_at: "2026-10-21T09:15:00.000Z" }],
      ),
    ).toBe("12h 0min");
  });

  it("returns null when fasting-window timestamps are missing or not in chronological order", () => {
    expect(computeOvernightFastingWindow([], [{ logged_at: "2026-10-21T09:15:00.000Z" }])).toBeNull();
    expect(
      computeOvernightFastingWindow(
        [{ logged_at: "2026-10-21T10:00:00.000Z" }],
        [{ logged_at: "2026-10-21T09:00:00.000Z" }],
      ),
    ).toBeNull();
  });

  it("counts meals reaching 20 g protein and calculates calorie shares", () => {
    const report = analyzeMealTimingForReport([
      { meal: "breakfast", calories: 400, protein: 25, carbs: 45, fat: 10, logged_at: "2026-10-21T07:00:00.000Z" },
      { meal: "lunch", calories: 500, protein: 30, carbs: 55, fat: 12, logged_at: "2026-10-21T12:00:00.000Z" },
      { meal: "dinner", calories: 700, protein: 35, carbs: 70, fat: 20, logged_at: "2026-10-21T18:00:00.000Z" },
    ]);

    expect(report.proteinMealsAtLeast20g).toBe(3);
    expect(report.mealCalorieShares).toEqual({ breakfast: 25, lunch: 31.3, dinner: 43.8 });
    expect(report.dinnerOver45Pct).toBe(false);
    expect(report.proteinGapOver5h).toBe(false);
    expect(report.mealGapOver5h).toBe(false);
  });

  it("flags a dinner share above 45 percent and protein gaps above five hours", () => {
    const report = analyzeMealTimingForReport([
      { meal: "breakfast", calories: 250, protein: 25, carbs: 20, fat: 8, logged_at: "2026-10-21T07:00:00.000Z" },
      { meal: "dinner", calories: 600, protein: 30, carbs: 60, fat: 18, logged_at: "2026-10-21T18:30:00.000Z" },
    ]);

    expect(report.dinnerOver45Pct).toBe(true);
    expect(report.proteinGapOver5h).toBe(true);
    expect(report.mealGapOver5h).toBe(true);
    expect(report.maxGapHoursBetweenProteinMeals).toBe(11.5);
  });

  it("does not invent calorie shares for an empty or zero-calorie day", () => {
    expect(analyzeMealTimingForReport([]).mealCalorieShares).toEqual({});
    const report = analyzeMealTimingForReport([
      { meal: "breakfast", calories: 0, protein: 10, carbs: 0, fat: 0 },
    ]);
    expect(report.dinnerShareOfCalories).toBeNull();
    expect(report.mealCalorieShares).toEqual({});
  });
});
