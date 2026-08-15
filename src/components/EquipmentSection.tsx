import { Dumbbell } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import {
  DUMBBELL_OPTIONS, PLATE_OPTIONS, maxBarLoad, platePairs, type Equipment, type BenchType,
} from '@/lib/equipment';

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'px-3 py-1.5 rounded-full text-xs font-medium border transition',
        active ? 'bg-foreground text-background border-foreground' : 'bg-secondary border-transparent text-foreground',
      )}
    >
      {children}
    </button>
  );
}

export default function EquipmentSection({
  value, onChange,
}: { value: Equipment; onChange: (e: Equipment) => void }) {
  const set = (patch: Partial<Equipment>) => onChange({ ...value, ...patch });
  const toggleNum = (key: 'dumbbells' | 'plates', n: number) => {
    const list = value[key].includes(n) ? value[key].filter(x => x !== n) : [...value[key], n].sort((a, b) => a - b);
    if (key === 'plates') {
      const counts = { ...value.plate_counts };
      if (list.includes(n)) counts[String(n)] = counts[String(n)] ?? 1;
      else delete counts[String(n)];
      set({ plates: list, plate_counts: counts });
      return;
    }
    set({ [key]: list } as Partial<Equipment>);
  };

  const setPairs = (size: number, pairs: number) =>
    set({ plate_counts: { ...value.plate_counts, [String(size)]: pairs } });

  const custom = value.dumbbells.filter(n => !DUMBBELL_OPTIONS.includes(n));

  return (
    <section className="bg-card border border-border rounded-2xl p-5 shadow-card mt-4 space-y-5">
      <div>
        <h2 className="font-semibold flex items-center gap-2"><Dumbbell className="h-4 w-4" /> Equipment</h2>
        <p className="text-xs text-muted-foreground mt-1">
          The AI coach only suggests weights you actually own.
        </p>
      </div>

      <div className="space-y-2">
        <Label className="text-xs">Dumbbells available (kg)</Label>
        <div className="flex flex-wrap gap-1.5">
          {DUMBBELL_OPTIONS.map(n => (
            <Chip key={n} active={value.dumbbells.includes(n)} onClick={() => toggleNum('dumbbells', n)}>{n}kg</Chip>
          ))}
        </div>
        <div className="flex items-center gap-2 pt-1">
          <Input
            inputMode="decimal"
            placeholder="Other (e.g. 14)"
            className="h-9"
            onKeyDown={e => {
              if (e.key !== 'Enter') return;
              const n = Number((e.target as HTMLInputElement).value);
              if (n > 0 && !value.dumbbells.includes(n)) set({ dumbbells: [...value.dumbbells, n].sort((a, b) => a - b) });
              (e.target as HTMLInputElement).value = '';
            }}
          />
          <span className="text-[10px] text-muted-foreground whitespace-nowrap">press enter</span>
        </div>
        {custom.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {custom.map(n => (
              <Chip key={n} active onClick={() => toggleNum('dumbbells', n)}>{n}kg ✕</Chip>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs">Do you have an EZ bar or barbell?</Label>
          <Switch checked={value.has_ez_bar} onCheckedChange={v => set({ has_ez_bar: v })} />
        </div>
        {value.has_ez_bar && (
          <div className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <Label className="text-xs">Bar weight (kg)</Label>
              <Input
                inputMode="decimal"
                value={value.bar_weight_kg ?? ''}
                onChange={e => set({ bar_weight_kg: e.target.value === '' ? null : Number(e.target.value) })}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Available plates & quantity (pairs)</Label>
              <div className="space-y-1.5">
                {PLATE_OPTIONS.map(p => {
                  const active = value.plates.includes(p);
                  const pairs = platePairs(value, p) || 1;
                  return (
                    <div key={p} className="flex items-center gap-2">
                      <div className="w-20">
                        <Chip active={active} onClick={() => toggleNum('plates', p)}>{p}kg</Chip>
                      </div>
                      {active && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            className="h-8 w-8 rounded-full bg-secondary text-sm"
                            onClick={() => setPairs(p, Math.max(1, pairs - 1))}
                          >−</button>
                          <span className="text-sm tabular-nums w-16 text-center">{pairs} pair{pairs > 1 ? 's' : ''}</span>
                          <button
                            type="button"
                            className="h-8 w-8 rounded-full bg-secondary text-sm"
                            onClick={() => setPairs(p, pairs + 1)}
                          >+</button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-secondary text-sm">
              Max load: <b className="tabular-nums">{maxBarLoad(value)}kg</b>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs">Do you have a bench?</Label>
          <Switch checked={value.has_bench} onCheckedChange={v => set({ has_bench: v, bench_type: v ? (value.bench_type ?? 'flat') : null })} />
        </div>
        {value.has_bench && (
          <div className="flex flex-wrap gap-1.5">
            {(['flat', 'incline', 'adjustable'] as BenchType[]).map(t => (
              <Chip key={t} active={value.bench_type === t} onClick={() => set({ bench_type: t })}>
                {t[0].toUpperCase() + t.slice(1)}
              </Chip>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <Label className="text-xs">Pull up bar</Label>
        <Switch checked={value.has_pullup_bar} onCheckedChange={v => set({ has_pullup_bar: v })} />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">Other equipment</Label>
        <Input
          placeholder="Bands, kettlebell, cable machine…"
          value={value.other}
          onChange={e => set({ other: e.target.value })}
        />
      </div>
    </section>
  );
}
