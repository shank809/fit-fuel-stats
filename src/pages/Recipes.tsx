import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useProfile } from '@/hooks/useProfile';
import { useFoodLog, useStepsToday, useWorkoutsToday, sumMacros } from '@/hooks/useDailyData';
import { useExerciseTags } from '@/hooks/useExerciseTags';
import { todayISO, computeDynamicTargets } from '@/lib/macros';
import PageHeader from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Plus, Clock, ChefHat, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

type RecipeIngredient = {
  name: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

type Recipe = {
  id: string;
  user_id: string | null;
  name: string;
  meal: string;
  prep_time_min: number;
  servings: number;
  ingredients: RecipeIngredient[];
  method: string[];
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  categories: string[];
  is_seed: boolean;
};

// Daily caps per category (grams or count)
const CAPS: Record<string, number> = {
  soy: 250,
  eggs: 3, // count
  dairy: 400,
  nuts: 30,
  legumes: 300,
};

// Estimate today's intake per category from food log names (heuristic)
function categoryUsageFromLog(foods: any[]): Record<string, number> {
  const usage: Record<string, number> = { soy: 0, eggs: 0, dairy: 0, nuts: 0, legumes: 0 };
  for (const f of foods) {
    const n = String(f.name || '').toLowerCase();
    const grams = (Number(f.servings) || 1) * 100; // rough
    if (/egg/.test(n)) usage.eggs += Math.max(1, Number(f.servings) || 1);
    if (/(tofu|tempeh|soy|edamame)/.test(n)) usage.soy += grams;
    if (/(milk|paneer|yogurt|curd|cheese|feta|ghee)/.test(n)) usage.dairy += grams;
    if (/(almond|walnut|cashew|peanut|pistachio|nut)/.test(n)) usage.nuts += grams;
    if (/(dal|lentil|chickpea|chana|rajma|kidney bean|moong|toor|legume)/.test(n)) usage.legumes += grams;
  }
  return usage;
}

function recipeCategoryGramsForServings(r: Recipe, servings: number) {
  // sum grams of ingredients matching each category
  const out: Record<string, number> = { soy: 0, eggs: 0, dairy: 0, nuts: 0, legumes: 0 };
  for (const ing of r.ingredients) {
    const n = ing.name.toLowerCase();
    const g = (ing.grams || 0) * servings;
    if (/egg/.test(n)) out.eggs += Math.max(1, Math.round(g / 50)); // ~50g per egg
    if (/(tofu|tempeh|soy|edamame)/.test(n)) out.soy += g;
    if (/(milk|paneer|yogurt|curd|cheese|feta|ghee)/.test(n)) out.dairy += g;
    if (/(almond|walnut|cashew|peanut|pistachio|nut)/.test(n)) out.nuts += g;
    if (/(dal|lentil|chickpea|chana|rajma|kidney|moong|toor)/.test(n)) out.legumes += g;
  }
  return out;
}

export default function Recipes() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const today = todayISO();
  const { data: profile } = useProfile();
  const { data: foods = [] } = useFoodLog(today);
  const { data: steps } = useStepsToday(today);
  const { data: workouts = [] } = useWorkoutsToday(today);
  const { data: tags = {} } = useExerciseTags();

  const [tab, setTab] = useState<'suggest' | 'browse' | 'mine'>('suggest');
  const [mealFilter, setMealFilter] = useState<string>('all');
  const [openRecipe, setOpenRecipe] = useState<Recipe | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const allSets = useMemo(
    () => (workouts as any[]).flatMap((w) => (w.workout_sets || []).map((s: any) => ({ exercise: s.exercise, reps: s.reps, weight_kg: s.weight_kg }))),
    [workouts]
  );
  const breakdown = useMemo(
    () => (profile ? computeDynamicTargets(profile, steps?.steps || 0, allSets, tags) : null),
    [profile, steps, allSets, tags]
  );
  const targets = breakdown?.targets;
  const consumed = sumMacros(foods as any[]);
  const remaining = targets
    ? {
        calories: Math.max(0, targets.calories - consumed.calories),
        protein: Math.max(0, targets.protein - consumed.protein),
        carbs: Math.max(0, targets.carbs - consumed.carbs),
        fat: Math.max(0, targets.fat - consumed.fat),
      }
    : null;
  const usage = useMemo(() => categoryUsageFromLog(foods as any[]), [foods]);

  const { data: recipes = [] } = useQuery({
    queryKey: ['recipes', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('recipes')
        .select('*')
        .order('is_seed', { ascending: true })
        .order('name');
      if (error) throw error;
      return (data || []) as unknown as Recipe[];
    },
  });

  // Smart suggestions
  const suggestions = useMemo(() => {
    if (!remaining || !targets) return [];
    const scored = recipes
      .filter((r) => mealFilter === 'all' || r.meal === mealFilter)
      .map((r) => {
        // Find scaling 0.5–1 that fits remaining budget
        const candidates = [1, 0.75, 0.5];
        let best: { servings: number; reason: string } | null = null;
        for (const s of candidates) {
          const cal = r.calories * s;
          const p = r.protein * s;
          const c = r.carbs * s;
          const f = r.fat * s;
          if (cal > remaining.calories + 30) continue;
          if (f > remaining.fat + 5) continue;
          // Category caps
          const catG = recipeCategoryGramsForServings(r, s);
          let blocked = false;
          for (const k of Object.keys(CAPS)) {
            if ((usage[k] || 0) + (catG[k] || 0) > CAPS[k]) { blocked = true; break; }
          }
          if (blocked) continue;

          // Score: how much it closes biggest gap
          const gapBefore = Math.max(remaining.protein, remaining.carbs * 0.4);
          const closes = Math.min(p, remaining.protein) + Math.min(c, remaining.carbs) * 0.3;
          const reasonBits: string[] = [];
          if (p >= 15) reasonBits.push(`adds ${Math.round(p)}g protein`);
          if (c >= 20) reasonBits.push(`${Math.round(c)}g carbs`);
          if (f <= remaining.fat * 0.6) reasonBits.push('fits your fat budget');
          const reason = reasonBits.length
            ? `${reasonBits.join(' · ')}`
            : `${Math.round(cal)} kcal — fits remaining budget`;
          best = { servings: s, reason };
          (r as any)._score = closes;
          (r as any)._scaleServings = s;
          (r as any)._reason = reason;
          break;
        }
        return best ? r : null;
      })
      .filter(Boolean) as Recipe[];
    return scored.sort((a: any, b: any) => b._score - a._score).slice(0, 5);
  }, [recipes, remaining, targets, usage, mealFilter]);

  const filteredAll = useMemo(
    () => recipes.filter((r) => mealFilter === 'all' || r.meal === mealFilter),
    [recipes, mealFilter]
  );

  const myRecipes = useMemo(() => recipes.filter((r) => !r.is_seed), [recipes]);

  const deleteRecipe = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('recipes').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['recipes'] });
      toast.success('Recipe deleted');
    },
  });

  return (
    <div className="px-4 pt-6">
      <PageHeader title="Recipes" subtitle="Smart picks based on what you've logged today" />

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)} className="mt-4">
        <TabsList className="grid grid-cols-3 w-full">
          <TabsTrigger value="suggest"><Sparkles className="h-3.5 w-3.5 mr-1" /> Suggest</TabsTrigger>
          <TabsTrigger value="browse">Browse</TabsTrigger>
          <TabsTrigger value="mine">Mine</TabsTrigger>
        </TabsList>

        <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-none -mx-1 px-1">
          {(['all', 'breakfast', 'lunch', 'dinner', 'snack'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMealFilter(m)}
              className={`shrink-0 text-xs px-3 py-1.5 rounded-full border capitalize ${
                mealFilter === m ? 'bg-foreground text-background border-foreground' : 'border-border'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <TabsContent value="suggest" className="mt-4 space-y-2">
          {!targets && <p className="text-sm text-muted-foreground">Set your profile to get suggestions.</p>}
          {targets && remaining && (
            <Card className="p-3 bg-muted/30">
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Remaining today</div>
              <div className="text-sm font-medium mt-0.5 tabular-nums">
                {Math.round(remaining.calories)} kcal · P{Math.round(remaining.protein)} C{Math.round(remaining.carbs)} F{Math.round(remaining.fat)}
              </div>
            </Card>
          )}
          {suggestions.length === 0 && targets && (
            <p className="text-sm text-muted-foreground">No recipes fit your remaining budget right now. Try Browse to see all.</p>
          )}
          {suggestions.map((r) => (
            <RecipeCard key={r.id} recipe={r} servingsHint={(r as any)._scaleServings} reason={(r as any)._reason} onClick={() => setOpenRecipe(r)} />
          ))}
        </TabsContent>

        <TabsContent value="browse" className="mt-4 space-y-2">
          {filteredAll.map((r) => (
            <RecipeCard key={r.id} recipe={r} onClick={() => setOpenRecipe(r)} />
          ))}
        </TabsContent>

        <TabsContent value="mine" className="mt-4 space-y-2">
          <Button onClick={() => setCreateOpen(true)} className="w-full" variant="outline">
            <Plus className="h-4 w-4" /> Create recipe
          </Button>
          {myRecipes.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-6">No personal recipes yet.</p>
          )}
          {myRecipes.map((r) => (
            <RecipeCard
              key={r.id}
              recipe={r}
              onClick={() => setOpenRecipe(r)}
              onDelete={() => {
                if (confirm('Delete this recipe?')) deleteRecipe.mutate(r.id);
              }}
            />
          ))}
        </TabsContent>
      </Tabs>

      {openRecipe && (
        <RecipeDetail
          recipe={openRecipe}
          initialServings={(openRecipe as any)._scaleServings || 1}
          onClose={() => setOpenRecipe(null)}
        />
      )}

      {createOpen && <CreateRecipeDialog onClose={() => setCreateOpen(false)} />}

      <div className="h-8" />
    </div>
  );
}

function RecipeCard({
  recipe,
  servingsHint,
  reason,
  onClick,
  onDelete,
}: {
  recipe: Recipe;
  servingsHint?: number;
  reason?: string;
  onClick: () => void;
  onDelete?: () => void;
}) {
  const s = servingsHint || 1;
  return (
    <Card onClick={onClick} className="p-3 active:scale-[0.99] transition cursor-pointer">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="font-medium text-sm flex items-center gap-1.5">
            <ChefHat className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <span className="truncate">{recipe.name}</span>
            {servingsHint && servingsHint !== 1 && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent text-accent-foreground">{s}× serving</span>
            )}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-2 capitalize">
            <span>{recipe.meal}</span>
            <span className="flex items-center gap-0.5"><Clock className="h-3 w-3" /> {recipe.prep_time_min}m</span>
          </div>
          <div className="text-[11px] tabular-nums mt-1 text-muted-foreground">
            {Math.round(recipe.calories * s)} kcal · P{Math.round(recipe.protein * s)} C{Math.round(recipe.carbs * s)} F{Math.round(recipe.fat * s)}
          </div>
          {reason && <div className="text-[11px] text-foreground/80 mt-1 italic">{reason}</div>}
        </div>
        {onDelete && (
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="text-muted-foreground hover:text-destructive p-1"
            aria-label="Delete"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </Card>
  );
}

function RecipeDetail({ recipe, initialServings, onClose }: { recipe: Recipe; initialServings: number; onClose: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [servings, setServings] = useState(initialServings);
  const [meal, setMeal] = useState(recipe.meal);

  const scaled = {
    calories: recipe.calories * servings,
    protein: recipe.protein * servings,
    carbs: recipe.carbs * servings,
    fat: recipe.fat * servings,
  };

  const logRecipe = useMutation({
    mutationFn: async () => {
      const rows = recipe.ingredients.map((ing) => ({
        user_id: user!.id,
        meal,
        log_date: todayISO(),
        name: `${ing.name} (${recipe.name})`,
        servings,
        calories: Math.round(ing.calories * servings),
        protein: Math.round(ing.protein * servings * 10) / 10,
        carbs: Math.round(ing.carbs * servings * 10) / 10,
        fat: Math.round(ing.fat * servings * 10) / 10,
        logged_at: new Date().toISOString(),
      }));
      const { error } = await supabase.from('food_log').insert(rows);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['food_log'] });
      toast.success(`Logged ${recipe.name} to ${meal}`);
      onClose();
    },
    onError: (e: any) => toast.error(e.message || 'Failed to log'),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{recipe.name}</DialogTitle>
        </DialogHeader>

        <div className="text-xs text-muted-foreground capitalize flex items-center gap-3">
          <span>{recipe.meal}</span>
          <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {recipe.prep_time_min} min</span>
        </div>

        <div className="grid grid-cols-2 gap-2 items-end">
          <div>
            <Label className="text-xs">Servings</Label>
            <div className="flex items-center gap-2 mt-1">
              <Button size="sm" variant="outline" onClick={() => setServings(Math.max(0.25, +(servings - 0.25).toFixed(2)))}>−</Button>
              <Input
                type="number"
                step="0.25"
                min="0.25"
                value={servings}
                onChange={(e) => setServings(Math.max(0.25, Number(e.target.value) || 0.25))}
                className="text-center"
              />
              <Button size="sm" variant="outline" onClick={() => setServings(+(servings + 0.25).toFixed(2))}>+</Button>
            </div>
          </div>
          <div>
            <Label className="text-xs">Meal slot</Label>
            <select value={meal} onChange={(e) => setMeal(e.target.value)} className="w-full h-10 mt-1 rounded-md border border-input bg-background px-3 text-sm capitalize">
              {['breakfast','lunch','dinner','snacks'].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>

        <Card className="p-3 bg-muted/30">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Per {servings} serving{servings !== 1 ? 's' : ''}</div>
          <div className="text-sm font-medium mt-0.5 tabular-nums">
            {Math.round(scaled.calories)} kcal · P{Math.round(scaled.protein)} C{Math.round(scaled.carbs)} F{Math.round(scaled.fat)}
          </div>
        </Card>

        <div>
          <h3 className="text-sm font-semibold mb-1.5">Ingredients</h3>
          <ul className="space-y-1 text-sm">
            {recipe.ingredients.map((ing, i) => (
              <li key={i} className="flex items-baseline justify-between gap-2 border-b border-border/50 py-1">
                <span>{ing.name}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{Math.round(ing.grams * servings)}g · {Math.round(ing.calories * servings)} kcal</span>
              </li>
            ))}
          </ul>
        </div>

        {recipe.method?.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold mb-1.5">Method</h3>
            <ol className="space-y-1.5 text-sm list-decimal pl-5">
              {recipe.method.map((step, i) => <li key={i}>{step}</li>)}
            </ol>
          </div>
        )}

        <Button onClick={() => logRecipe.mutate()} disabled={logRecipe.isPending} className="w-full">
          <Plus className="h-4 w-4" /> Log to {meal}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function CreateRecipeDialog({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [meal, setMeal] = useState('lunch');
  const [prep, setPrep] = useState(15);
  const [items, setItems] = useState<RecipeIngredient[]>([
    { name: '', grams: 100, calories: 0, protein: 0, carbs: 0, fat: 0 },
  ]);

  const totals = items.reduce(
    (a, i) => ({
      calories: a.calories + Number(i.calories || 0),
      protein: a.protein + Number(i.protein || 0),
      carbs: a.carbs + Number(i.carbs || 0),
      fat: a.fat + Number(i.fat || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const save = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error('Name required');
      const valid = items.filter((i) => i.name.trim());
      if (!valid.length) throw new Error('Add at least one ingredient');
      const { error } = await supabase.from('recipes').insert({
        user_id: user!.id,
        name: name.trim(),
        meal,
        prep_time_min: prep,
        servings: 1,
        ingredients: valid as any,
        method: [],
        calories: Math.round(totals.calories),
        protein: Math.round(totals.protein * 10) / 10,
        carbs: Math.round(totals.carbs * 10) / 10,
        fat: Math.round(totals.fat * 10) / 10,
        categories: [],
        is_seed: false,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['recipes'] });
      toast.success('Recipe saved');
      onClose();
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>New recipe</DialogTitle></DialogHeader>
        <div className="space-y-2">
          <Input placeholder="Recipe name" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <select value={meal} onChange={(e) => setMeal(e.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm capitalize">
              {['breakfast','lunch','dinner','snack'].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <Input type="number" placeholder="Prep min" value={prep} onChange={(e) => setPrep(Number(e.target.value) || 0)} />
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold uppercase text-muted-foreground mb-1">Ingredients (per 1 serving)</div>
          <div className="space-y-2">
            {items.map((it, i) => (
              <div key={i} className="grid grid-cols-12 gap-1">
                <Input className="col-span-5" placeholder="Name" value={it.name} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
                <Input className="col-span-2" type="number" placeholder="g" value={it.grams} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, grams: Number(e.target.value) || 0 } : x))} />
                <Input className="col-span-2" type="number" placeholder="kcal" value={it.calories} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, calories: Number(e.target.value) || 0 } : x))} />
                <Input className="col-span-1" type="number" placeholder="P" value={it.protein} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, protein: Number(e.target.value) || 0 } : x))} />
                <Input className="col-span-1" type="number" placeholder="C" value={it.carbs} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, carbs: Number(e.target.value) || 0 } : x))} />
                <Input className="col-span-1" type="number" placeholder="F" value={it.fat} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, fat: Number(e.target.value) || 0 } : x))} />
              </div>
            ))}
          </div>
          <Button variant="ghost" size="sm" onClick={() => setItems([...items, { name: '', grams: 100, calories: 0, protein: 0, carbs: 0, fat: 0 }])} className="mt-2">
            <Plus className="h-3 w-3" /> Add ingredient
          </Button>
        </div>

        <div className="text-xs text-muted-foreground tabular-nums">
          Total: {Math.round(totals.calories)} kcal · P{Math.round(totals.protein)} C{Math.round(totals.carbs)} F{Math.round(totals.fat)}
        </div>

        <Button onClick={() => save.mutate()} disabled={save.isPending} className="w-full">Save recipe</Button>
      </DialogContent>
    </Dialog>
  );
}
