import { useQuery, useMutation } from '@tanstack/react-query';
import { useAuth } from './useAuth';
import { supabase } from '@/integrations/supabase/client';
import type { DailyCheckin } from './useRecovery';

export function useDailyCheckin(date: string) {
  const { user } = useAuth();

  const { data: checkin, isLoading, refetch } = useQuery({
    queryKey: ['daily_checkin', user?.id, date],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from('daily_checkin')
        .select('*')
        .eq('user_id', user.id)
        .eq('checkin_date', date)
        .maybeSingle();

      if (error) throw error;
      return data as DailyCheckin | null;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (values: Omit<DailyCheckin, 'id' | 'user_id' | 'created_at' | 'updated_at'>) => {
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('daily_checkin')
        .upsert({
          user_id: user.id,
          checkin_date: date,
          ...values,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id,checkin_date',
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      refetch();
    },
  });

  return {
    checkin,
    isLoading,
    saveCheckin: saveMutation.mutate,
    isSaving: saveMutation.isPending,
    error: saveMutation.error,
  };
}
