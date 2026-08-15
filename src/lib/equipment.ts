export const DUMBBELL_OPTIONS = [2, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32];
export const PLATE_OPTIONS = [1.25, 2.5, 5, 10, 20];

export type BenchType = 'flat' | 'incline' | 'adjustable';

export interface Equipment {
  dumbbells: number[];
  has_ez_bar: boolean;
  bar_weight_kg: number | null;
  plates: number[];
  /** pairs owned per plate size, keyed by size string */
  plate_counts: Record<string, number>;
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
  plate_counts: {},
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
    plate_counts: (() => {
      const src = (e.plate_counts ?? {}) as Record<string, unknown>;
      const out: Record<string, number> = {};
      for (const [k, v] of Object.entries(src)) {
        const n = Math.floor(Number(v));
        if (Number(k) > 0 && n > 0) out[String(Number(k))] = n;
      }
      // default: 1 pair for any selected plate without a count
      if (Array.isArray(e.plates)) for (const p of e.plates) {
        const key = String(Number(p));
        if (Number(p) > 0 && !out[key]) out[key] = 1;
      }
      return out;
    })(),
    other: typeof e.other === 'string' ? e.other : '',
  };
}

export function platePairs(eq: Equipment, size: number): number {
  return eq.plate_counts?.[String(size)] ?? 0;
}

/** Bar + every owned plate pair loaded on. */
export function maxBarLoad(eq: Equipment): number {
  if (!eq.has_ez_bar) return 0;
  const bar = Number(eq.bar_weight_kg) || 0;
  const plates = eq.plates.reduce((s, p) => s + p * 2 * (platePairs(eq, p) || 1), 0);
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
    plate_inventory_pairs: eq.has_ez_bar
      ? eq.plates.map(p => ({ size_kg: p, pairs: platePairs(eq, p) || 1 }))
      : [],
    max_ez_bar_load_kg: maxBarLoad(eq),
    has_bench: eq.has_bench,
    bench_type: eq.has_bench ? eq.bench_type : null,
    has_pullup_bar: eq.has_pullup_bar,
    other_equipment: eq.other || null,
  };
}
