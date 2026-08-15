import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

/**
 * The NVIDIA API key is stored in a write-only table (`user_api_keys`).
 * The client can only ask whether a key exists and save/clear it — never read it.
 */
export function useHasNvidiaKey() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['has_nvidia_key', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.rpc('has_nvidia_api_key');
      if (error) throw error;
      return !!data;
    },
  });
}

export function useSaveNvidiaKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (key: string) => {
      const { error } = await supabase.rpc('set_nvidia_api_key', { _key: key });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['has_nvidia_key'] }),
  });
}
