ALTER TABLE public.user_foods ADD COLUMN IF NOT EXISTS is_favourite boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS user_foods_user_name_key ON public.user_foods (user_id, name);