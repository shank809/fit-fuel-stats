import { describe, expect, it } from "vitest";
import { calculateTrainingLoad, getOverallLoadStatus } from "./trainingLoad";
import type { DayVolume, WorkoutSetForLoad } from "./trainingLoad";

const benchSet = (rpe: number | null): WorkoutSetForLoad => ({
  exercise: "Bench Press",
  weight_kg: 10,
  reps: 10,
  sets: 1,
  rpe,
});

const day = (date: string, sets: WorkoutSetForLoad[]): DayVolume => ({ date, sets });

describe("training load", () => {
  it("increases weighted acute load for high-RPE bench sets", () => {
    const ordinary = calculateTrainingLoad(
      [day("2026-10-20", [benchSet(7)])],
      [day("2026-10-20", [benchSet(7)])],
      {},
      "2026-10-22",
    );
    const highRpe = calculateTrainingLoad(
      [day("2026-10-20", [benchSet(10)])],
      [day("2026-10-20", [benchSet(10)])],
      {},
      "2026-10-22",
    );

    const ordinaryChest = ordinary.find((load) => load.muscle === "chest");
    const highRpeChest = highRpe.find((load) => load.muscle === "chest");

    expect(ordinaryChest?.acuteLoad).toBe(50);
    expect(highRpeChest?.acuteLoad).toBe(65);
  });

  it("converts 28-day volume into an average weekly chronic load", () => {
    const loads = calculateTrainingLoad(
      [day("2026-10-20", [benchSet(7)])],
      [
        day("2026-09-25", [benchSet(7)]),
        day("2026-10-02", [benchSet(7)]),
        day("2026-10-09", [benchSet(7)]),
        day("2026-10-16", [benchSet(7)]),
      ],
      {},
      "2026-10-22",
    );

    expect(loads.find((load) => load.muscle === "chest")?.chronicLoad).toBe(50);
  });

  it("reports high load when any muscle is classified as high", () => {
    const loads = calculateTrainingLoad(
      [day("2026-10-20", [benchSet(7)])],
      [],
      {},
      "2026-10-22",
    );

    const result = getOverallLoadStatus(loads);
    expect(result.status).toBe("high");
    expect(result.overloadedMuscles).toContain("chest");
  });

  it("returns a recovered summary when no muscle loads are supplied", () => {
    expect(getOverallLoadStatus([])).toEqual({
      status: "recovered",
      message: "All muscle groups adequately recovered.",
      overloadedMuscles: [],
    });
  });
});
