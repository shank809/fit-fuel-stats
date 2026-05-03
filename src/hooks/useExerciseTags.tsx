import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import type { MuscleGroup } from '@/lib/macros';

export function useExerciseTags() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['exercise_tags', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<Record<string, MuscleGroup>> => {
      const { data, error } = await supabase
        .from('user_exercise_tags')
        .select('exercise_name, muscle_group')
        .eq('user_id', user!.id);
      if (error) throw error;
      const map: Record<string, MuscleGroup> = {};
      for (const r of data ?? []) {
        map[(r.exercise_name as string).toLowerCase()] = r.muscle_group as MuscleGroup;
      }
      return map;
    },
  });
}

export function useTagExercise() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, group }: { name: string; group: MuscleGroup }) => {
      const { error } = await supabase.from('user_exercise_tags').upsert(
        { user_id: user!.id, exercise_name: name.trim().toLowerCase(), muscle_group: group },
        { onConflict: 'user_id,exercise_name' }
      );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exercise_tags'] }),
  });
}
