/*
  # Add user_foods table and nvidia_api_key to profiles

  1. New Tables
    - `user_foods`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `name` (text, not null)
      - `brand` (text, nullable)
      - `serving_label` (text, default '1 serving')
      - `calories` (integer, not null)
      - `protein` (real, default 0)
      - `carbs` (real, default 0)
      - `fat` (real, default 0)
      - `times_used` (integer, default 0)
      - `created_at` (timestamptz, default now())
      - `updated_at` (timestamptz, default now())

  2. Modified Tables
    - `profiles`
      - Add `nvidia_api_key` (text, nullable) for AI coaching feature

  3. Security
    - Enable RLS on `user_foods` table
    - Users can only read/write their own foods
*/

-- Add nvidia_api_key to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS nvidia_api_key text;

-- Create user_foods table for personal food library
CREATE TABLE IF NOT EXISTS public.user_foods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  brand text,
  serving_label text DEFAULT '1 serving',
  calories integer NOT NULL,
  protein real DEFAULT 0,
  carbs real DEFAULT 0,
  fat real DEFAULT 0,
  times_used integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_foods ENABLE ROW LEVEL SECURITY;

-- Policies for user_foods
CREATE POLICY "Users can read own foods"
  ON public.user_foods FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own foods"
  ON public.user_foods FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own foods"
  ON public.user_foods FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own foods"
  ON public.user_foods FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_user_foods_user_id ON public.user_foods(user_id);
CREATE INDEX IF NOT EXISTS idx_user_foods_name ON public.user_foods(name);

-- Update meal_presets to remove meal restriction
-- Add a source_meal column to track where preset was originally saved from (for display only)
ALTER TABLE public.meal_presets
  ADD COLUMN IF NOT EXISTS source_meal text;

-- Make meal column nullable so presets can be used across all meals
ALTER TABLE public.meal_presets
  ALTER COLUMN meal DROP NOT NULL;
