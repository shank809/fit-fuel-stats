import { describe, expect, it } from "vitest";
import {
  addDaysISO,
  enumerateDaysDescending,
  enumerateWeekDaysAscending,
  getHistoryRangeBounds,
  startOfWeekMondayISO,
  weekRangeFromOffset,
} from "./dateRange";

describe("date range helpers", () => {
  it("uses inclusive bounds for the 7-day history preset", () => {
    expect(getHistoryRangeBounds("7d", "2026-10-22")).toEqual({
      from: "2026-10-16",
      to: "2026-10-22",
    });
  });

  it("adds and subtracts calendar days across a month boundary", () => {
    expect(addDaysISO("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDaysISO("2026-02-28", 1)).toBe("2026-03-01");
  });

  it("finds the Monday of the anchor week, including a Sunday anchor", () => {
    expect(startOfWeekMondayISO("2026-10-22")).toBe("2026-10-19");
    expect(startOfWeekMondayISO("2026-10-25")).toBe("2026-10-19");
  });

  it("enumerates a Monday-to-Sunday week in ascending order", () => {
    expect(enumerateWeekDaysAscending("2026-10-19")).toEqual([
      "2026-10-19",
      "2026-10-20",
      "2026-10-21",
      "2026-10-22",
      "2026-10-23",
      "2026-10-24",
      "2026-10-25",
    ]);
  });

  it("enumerates days descending with both endpoints included", () => {
    expect(enumerateDaysDescending("2026-10-20", "2026-10-22")).toEqual([
      "2026-10-22",
      "2026-10-21",
      "2026-10-20",
    ]);
  });

  it("calculates the previous Monday-to-Sunday week from an anchor", () => {
    expect(weekRangeFromOffset(-1, "2026-10-22")).toEqual({
      start: "2026-10-12",
      end: "2026-10-18",
    });
  });
});
