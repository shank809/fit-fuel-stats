import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Star, Plus, Loader as Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/hooks/useAuth';
import { useProfile } from '@/hooks/useProfile';
import { parseEquipment } from '@/lib/equipment';
import { MUSCLE_LABEL, type MuscleGroup } from '@/lib/macros';
import {
  allowedEquipment, bodyPartLabel, toMuscleGroup, MUSCLE_TAG_CLASS,
  EQUIPMENT_CHOICES, type ExerciseRow,
} from '@/lib/exerciseDb';
import { toast } from 'sonner';

interface Props {
  value: string;
  onChange: (name: string) => void;
  /** Called when an exercise is picked from the library / created as custom. */
  onPick: (name: string, group: MuscleGroup) => void;
  className?: string;
  placeholder?: string;
}

export default function ExerciseAutocomplete({ value, onChange, onPick, className, placeholder }: Props) {
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(value);
  const [customOpen, setCustomOpen] = useState(false);
  const [customEquip, setCustomEquip] = useState<string>('body weight');
  const [customGroup, setCustomGroup] = useState<MuscleGroup>('general');
  const [saving, setSaving] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setQ(value); }, [value]);

  // debounce
  const [term, setTerm] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 150);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const allow = useMemo(() => allowedEquipment(parseEquipment(profile?.equipment)), [profile?.equipment]);

  // Exercise names the user has logged before
  const { data: logged = new Set<string>() } = useQuery({
    queryKey: ['logged_exercise_names', user?.id],
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from('workout_sets').select('exercise').eq('user_id', user!.id).limit(1000);
      if (error) throw error;
      return new Set((data ?? []).map(r => (r.exercise as string).toLowerCase()));
    },
  });

  const { data: results = [], isFetching } = useQuery({
    queryKey: ['exercise_search', term.toLowerCase(), allow?.join(',') ?? 'all'],
    enabled: term.length >= 2,
    staleTime: 60 * 1000,
    queryFn: async (): Promise<ExerciseRow[]> => {
      const escaped = term.replace(/[%_,]/g, ' ');
      let query = supabase
        .from('exercises')
        .select('id,name,body_part,equipment,target_muscle,secondary_muscles,instructions_en,is_custom')
        .ilike('name', `%${escaped}%`)
        .limit(40);
      if (allow) {
        query = query.or(`equipment.in.(${allow.map(e => `"${e}"`).join(',')}),is_custom.eq.true`);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as ExerciseRow[];
    },
  });

  const ranked = useMemo(() => {
    const t = term.toLowerCase();
    return [...results]
      .sort((a, b) => score(b) - score(a))
      .slice(0, 8);
    function score(r: ExerciseRow) {
      let s = 0;
      const n = r.name.toLowerCase();
      if (logged.has(n)) s += 100;
      if (n.startsWith(t)) s += 40;
      else if (n.includes(` ${t}`)) s += 20;
      if (r.is_custom) s += 10;
      s -= Math.min(n.length, 40) / 40;
      return s;
    }
  }, [results, logged, term]);

  const exactMatch = ranked.some(r => r.name.toLowerCase() === term.toLowerCase());
  const showDropdown = open && term.length >= 2;

  function pick(r: ExerciseRow) {
    const group = r.is_custom
      ? (toMuscleGroup(r.body_part, r.target_muscle))
      : toMuscleGroup(r.body_part, r.target_muscle);
    onChange(r.name);
    onPick(r.name, group);
    setOpen(false);
  }

  async function saveCustom() {
    const name = term.trim();
    if (!name || !user) return;
    setSaving(true);
    const { error } = await supabase.from('exercises').insert({
      id: `custom-${crypto.randomUUID()}`,
      name,
      body_part: MUSCLE_LABEL[customGroup],
      equipment: customEquip,
      target_muscle: MUSCLE_LABEL[customGroup],
      secondary_muscles: [],
      is_custom: true,
      user_id: user.id,
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Custom exercise added');
    setCustomOpen(false);
    onChange(name);
    onPick(name, customGroup);
    setOpen(false);
  }

  return (
    <div ref={boxRef} className="relative flex-1">
      <Input
        value={q}
        placeholder={placeholder ?? 'Exercise name'}
        className={className}
        onChange={e => { setQ(e.target.value); onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        autoComplete="off"
      />

      {showDropdown && (
        <div className="absolute z-50 left-0 right-0 mt-1 bg-card border border-border rounded-xl shadow-lg overflow-hidden">
          {isFetching && ranked.length === 0 && (
            <div className="flex items-center gap-2 px-3 py-3 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching…
            </div>
          )}
          <ul className="max-h-72 overflow-y-auto divide-y divide-border">
            {ranked.map(r => {
              const group = toMuscleGroup(r.body_part, r.target_muscle);
              const seen = logged.has(r.name.toLowerCase());
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => pick(r)}
                    className="w-full text-left px-3 py-2.5 hover:bg-secondary transition-colors"
                  >
                    <div className="flex items-center gap-1.5">
                      {seen && <Star className="h-3.5 w-3.5 text-warning fill-warning shrink-0" />}
                      <span className="font-medium text-sm capitalize truncate">{r.name}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium ${MUSCLE_TAG_CLASS[group]}`}>
                        {r.target_muscle ? r.target_muscle : bodyPartLabel(r.body_part)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">{r.equipment ?? '—'}</span>
                      {r.is_custom && <span className="text-[10px] text-muted-foreground">· Custom</span>}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
          {!exactMatch && term.length >= 2 && !isFetching && (
            <button
              type="button"
              onClick={() => setCustomOpen(true)}
              className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-primary hover:bg-secondary border-t border-border"
            >
              <Plus className="h-3.5 w-3.5" /> Add “{term}” as custom exercise
            </button>
          )}
        </div>
      )}

      <Dialog open={customOpen} onOpenChange={setCustomOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-base">Add “{term}”</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <p className="text-xs text-muted-foreground mb-1">Equipment</p>
              <Select value={customEquip} onValueChange={setCustomEquip}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EQUIPMENT_CHOICES.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Muscle group</p>
              <Select value={customGroup} onValueChange={v => setCustomGroup(v as MuscleGroup)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(MUSCLE_LABEL).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={saveCustom} disabled={saving} className="w-full">
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Save exercise
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
