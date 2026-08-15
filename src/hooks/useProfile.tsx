import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { computeTargets, MacroTargets } from '@/lib/macros';

export interface Profile {
  id: string;
  email: string | null;
  display_name: string | null;
  sex: 'male' | 'female' | 'other' | null;
  age: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  activity_level: string | null;
  goal: string | null;
  calorie_target: number | null;
  protein_target: number | null;
  carbs_target: number | null;
  fat_target: number | null;
  rest_calorie_target: number | null;
  rest_protein_target: number | null;
  rest_carbs_target: number | null;
  rest_fat_target: number | null;
  step_goal: number | null;
  auto_targets: boolean | null;
  // API keys live in the write-only `user_api_keys` table — see useNvidiaKey.
  dietary_preference?: 'omnivore' | 'vegetarian' | 'vegan' | 'pescatarian' | null;
  equipment?: unknown;
}

export function useProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['profile', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<Profile | null> => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', user!.id).maybeSingle();
      if (error) throw error;
      return data as Profile | null;
    },
  });
}

export function getEffectiveTargets(profile: Profile | null | undefined, isTrainingDay: boolean): MacroTargets {
  if (!profile) return { calories: 2000, protein: 120, carbs: 220, fat: 70 };
  if (profile.auto_targets || !profile.calorie_target) {
    const t = computeTargets(profile);
    return isTrainingDay ? t.training : t.rest;
  }
  if (isTrainingDay || !profile.rest_calorie_target) {
    return {
      calories: profile.calorie_target ?? 2000,
      protein: profile.protein_target ?? 120,
      carbs: profile.carbs_target ?? 220,
      fat: profile.fat_target ?? 70,
    };
  }
  return {
    calories: profile.rest_calorie_target,
    protein: profile.rest_protein_target ?? profile.protein_target ?? 120,
    carbs: profile.rest_carbs_target ?? profile.carbs_target ?? 220,
    fat: profile.rest_fat_target ?? profile.fat_target ?? 70,
  };
}
