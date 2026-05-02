import { Link } from 'react-router-dom';
import PageHeader from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { Plus, Trash2, Dumbbell } from 'lucide-react';
import { toast } from 'sonner';

export default function Workouts() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: workouts = [] } = useQuery({
    queryKey: ['workouts_all', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workouts').select('*, workout_sets(*)')
        .eq('user_id', user!.id).order('log_date', { ascending: false }).limit(60);
      if (error) throw error;
      return data ?? [];
    },
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('workouts').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['workouts_all'] }); qc.invalidateQueries({ queryKey: ['workouts'] }); toast.success('Deleted'); },
  });

  // Group by date
  const byDate = (workouts as any[]).reduce<Record<string, any[]>>((acc, w) => {
    (acc[w.log_date] ||= []).push(w); return acc;
  }, {});

  return (
    <div className="px-5 pb-8">
      <PageHeader title="Workouts" right={
        <Link to="/workouts/new">
          <Button size="sm" className="rounded-full"><Plus className="h-4 w-4 mr-1" /> New</Button>
        </Link>
      } />

      {workouts.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <Dumbbell className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p className="text-sm">No workouts logged yet.</p>
          <Link to="/workouts/new"><Button className="mt-4">Log your first workout</Button></Link>
        </div>
      )}

      <div className="space-y-6 mt-2">
        {Object.entries(byDate).map(([date, ws]) => (
          <div key={date}>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              {new Date(date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
            </h3>
            <div className="space-y-2">
              {ws.map((w: any) => (
                <div key={w.id} className="bg-card border border-border rounded-2xl p-4 shadow-card">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="min-w-0">
                      <div className="font-semibold">{w.name || 'Workout'}</div>
                      {w.duration_min && <div className="text-xs text-muted-foreground">{w.duration_min} min</div>}
                    </div>
                    <button onClick={() => del.mutate(w.id)} className="p-1 text-muted-foreground hover:text-danger">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {w.workout_sets?.length > 0 && (
                    <ExerciseList sets={w.workout_sets} />
                  )}
                  {w.notes && <p className="text-xs text-muted-foreground mt-2 italic">{w.notes}</p>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ExerciseList({ sets }: { sets: any[] }) {
  // Group by exercise
  const grouped = sets.reduce<Record<string, any[]>>((a, s) => {
    (a[s.exercise] ||= []).push(s); return a;
  }, {});
  return (
    <div className="space-y-1.5 mt-1">
      {Object.entries(grouped).map(([ex, ss]) => (
        <div key={ex} className="text-sm">
          <div className="font-medium text-sm">{ex}</div>
          <div className="text-xs text-muted-foreground tabular-nums flex flex-wrap gap-x-2">
            {ss.sort((a, b) => a.set_number - b.set_number).map(s => (
              <span key={s.id}>
                {s.weight_kg ? `${s.weight_kg}kg` : ''}{s.weight_kg && s.reps ? ' × ' : ''}{s.reps ? `${s.reps}` : ''}{s.duration_sec ? `${s.duration_sec}s` : ''}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
