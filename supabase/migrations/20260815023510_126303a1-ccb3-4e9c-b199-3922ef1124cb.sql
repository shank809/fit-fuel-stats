-- 1. Dedicated, tightly-scoped table for provider API keys
CREATE TABLE IF NOT EXISTS public.user_api_keys (
  user_id uuid NOT NULL PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nvidia_api_key text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- 2. Grants: clients may write/remove their own row but NEVER read the secret back
GRANT INSERT, UPDATE, DELETE ON public.user_api_keys TO authenticated;
GRANT ALL ON public.user_api_keys TO service_role;

-- 3. RLS
ALTER TABLE public.user_api_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own api key insert" ON public.user_api_keys
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own api key update" ON public.user_api_keys
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own api key delete" ON public.user_api_keys
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
-- intentionally no SELECT policy: the plaintext key is never readable by clients

CREATE TRIGGER user_api_keys_touch
  BEFORE UPDATE ON public.user_api_keys
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 4. Migrate existing keys, then drop the column from profiles
INSERT INTO public.user_api_keys (user_id, nvidia_api_key)
SELECT id, nvidia_api_key FROM public.profiles
WHERE nvidia_api_key IS NOT NULL AND nvidia_api_key <> ''
ON CONFLICT (user_id) DO UPDATE SET nvidia_api_key = EXCLUDED.nvidia_api_key;

ALTER TABLE public.profiles DROP COLUMN IF EXISTS nvidia_api_key;

-- 5. Write-only helper: save/replace the caller's key
CREATE OR REPLACE FUNCTION public.set_nvidia_api_key(_key text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF _key IS NULL OR btrim(_key) = '' THEN
    DELETE FROM public.user_api_keys WHERE user_id = auth.uid();
    RETURN;
  END IF;

  IF length(btrim(_key)) > 400 THEN
    RAISE EXCEPTION 'Invalid API key';
  END IF;

  INSERT INTO public.user_api_keys (user_id, nvidia_api_key)
  VALUES (auth.uid(), btrim(_key))
  ON CONFLICT (user_id) DO UPDATE
    SET nvidia_api_key = EXCLUDED.nvidia_api_key, updated_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.set_nvidia_api_key(text) FROM public;
GRANT EXECUTE ON FUNCTION public.set_nvidia_api_key(text) TO authenticated;

-- 6. Existence check only — never returns the secret
CREATE OR REPLACE FUNCTION public.has_nvidia_api_key()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_api_keys
    WHERE user_id = auth.uid()
      AND nvidia_api_key IS NOT NULL
      AND btrim(nvidia_api_key) <> ''
  );
$$;

REVOKE ALL ON FUNCTION public.has_nvidia_api_key() FROM public;
GRANT EXECUTE ON FUNCTION public.has_nvidia_api_key() TO authenticated;