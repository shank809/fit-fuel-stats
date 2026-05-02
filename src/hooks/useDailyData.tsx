import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { todayISO } from '@/lib/macros';

export function useFoodLog(date: string = todayISO()) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['food_log', user?.id, date],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('food_log').select('*')
        .eq('user_id', user!.id).eq('log_date', date)
        .order('logged_at', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useStepsToday(date: string = todayISO()) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['steps', user?.id, date],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('steps_log').select('*')
        .eq('user_id', user!.id).eq('log_date', date).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useWorkoutsToday(date: string = todayISO()) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['workouts', user?.id, date],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workouts').select('*, workout_sets(*)')
        .eq('user_id', user!.id).eq('log_date', date)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function sumMacros(entries: Array<{ calories: number; protein: number; carbs: number; fat: number; servings: number }>) {
  return entries.reduce((acc, e) => ({
    calories: acc.calories + Number(e.calories),
    protein: acc.protein + Number(e.protein),
    carbs: acc.carbs + Number(e.carbs),
    fat: acc.fat + Number(e.fat),
  }), { calories: 0, protein: 0, carbs: 0, fat: 0 });
}
