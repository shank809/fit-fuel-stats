export const DUMBBELL_OPTIONS = [2, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32];
export const PLATE_OPTIONS = [1.25, 2.5, 5, 10, 20];

export type BenchType = 'flat' | 'incline' | 'adjustable';

export interface Equipment {
  dumbbells: number[];
  has_ez_bar: boolean;
  bar_weight_kg: number | null;
  plates: number[];
  has_bench: boolean;
  bench_type: BenchType | null;
  has_pullup_bar: boolean;
  other: string;
}

export const EMPTY_EQUIPMENT: Equipment = {
  dumbbells: [],
  has_ez_bar: false,
  bar_weight_kg: null,
  plates: [],
  has_bench: false,
  bench_type: null,
  has_pullup_bar: false,
  other: '',
};

export function parseEquipment(raw: unknown): Equipment {
  const e = (raw ?? {}) as Partial<Equipment>;
  return {
    ...EMPTY_EQUIPMENT,
    ...e,
    dumbbells: Array.isArray(e.dumbbells) ? e.dumbbells.map(Number).filter(n => n > 0).sort((a, b) => a - b) : [],
    plates: Array.isArray(e.plates) ? e.plates.map(Number).filter(n => n > 0).sort((a, b) => a - b) : [],
    other: typeof e.other === 'string' ? e.other : '',
  };
}

/** Bar + one pair of every selected plate size. */
export function maxBarLoad(eq: Equipment): number {
  if (!eq.has_ez_bar) return 0;
  const bar = Number(eq.bar_weight_kg) || 0;
  const plates = eq.plates.reduce((s, p) => s + p * 2, 0);
  return Math.round((bar + plates) * 100) / 100;
}

export function isEquipmentEmpty(eq: Equipment): boolean {
  return eq.dumbbells.length === 0 && !eq.has_ez_bar && !eq.has_bench && !eq.has_pullup_bar && !eq.other.trim();
}

export function equipmentPayload(eq: Equipment) {
  return {
    available_dumbbells: eq.dumbbells,
    has_ez_bar: eq.has_ez_bar,
    bar_weight_kg: eq.has_ez_bar ? Number(eq.bar_weight_kg) || 0 : null,
    available_plates: eq.has_ez_bar ? eq.plates : [],
    max_ez_bar_load_kg: maxBarLoad(eq),
    has_bench: eq.has_bench,
    bench_type: eq.has_bench ? eq.bench_type : null,
    has_pullup_bar: eq.has_pullup_bar,
    other_equipment: eq.other || null,
  };
}
