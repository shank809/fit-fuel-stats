import { describe, expect, it } from "vitest";
import {
  EMPTY_EQUIPMENT,
  equipmentPayload,
  isEquipmentEmpty,
  maxBarLoad,
  parseEquipment,
} from "./equipment";

describe("equipment inventory helpers", () => {
  it("normalizes equipment arrays and defaults selected plates to one pair", () => {
    expect(parseEquipment({
      dumbbells: ["8", -2, "bad", 5],
      plates: ["2.5", 1.25, 0],
      other: 12,
    })).toMatchObject({
      dumbbells: [5, 8],
      plates: [1.25, 2.5],
      plate_counts: { "1.25": 1, "2.5": 1 },
      other: "",
    });
  });

  it("returns the bar plus both sides of every owned plate pair", () => {
    const equipment = parseEquipment({
      has_ez_bar: true,
      bar_weight_kg: 5,
      plates: [2.5, 5],
      plate_counts: { "2.5": 2, "5": 1 },
    });
    expect(maxBarLoad(equipment)).toBe(30);
  });

  it("does not report bar load when no EZ bar is owned", () => {
    expect(maxBarLoad(parseEquipment({
      has_ez_bar: false,
      bar_weight_kg: 5,
      plates: [10],
    }))).toBe(0);
  });

  it("builds a payload that omits bar-only inventory when there is no EZ bar", () => {
    const payload = equipmentPayload(parseEquipment({
      dumbbells: [8],
      has_ez_bar: false,
      plates: [5],
      has_bench: true,
      bench_type: "flat",
    }));
    expect(payload).toMatchObject({
      available_dumbbells: [8],
      has_ez_bar: false,
      bar_weight_kg: null,
      available_plates: [],
      plate_inventory_pairs: [],
      max_ez_bar_load_kg: 0,
      has_bench: true,
      bench_type: "flat",
    });
  });

  it("recognizes the empty default equipment inventory", () => {
    expect(isEquipmentEmpty(EMPTY_EQUIPMENT)).toBe(true);
    expect(isEquipmentEmpty(parseEquipment({ other: "resistance bands" }))).toBe(false);
  });
});
