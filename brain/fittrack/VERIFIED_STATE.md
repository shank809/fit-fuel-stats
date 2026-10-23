# FitTrack — Verified State and Open Discrepancies

**Repository review date:** 2026-10-21  
**Important:** A repository check is not a live production check. Live schema and deployed function state have not been queried during this review.

## Repository and workflow evidence

- **Verified:** `package.json` defines Vite build, ESLint, and Vitest test scripts.
- **Verified:** `supabase/config.toml` contains project ID `hwalsdxzrianqwdvyjbc`.
- **Verified:** the reviewed `main` branch's `README.md` was a Lovable starter placeholder.
- **Verified:** the first Project Brain branch adds shared instructions and a CI workflow; no app source, migrations, secrets, or production data were changed by that initial documentation commit.
- **Observed GitHub Actions run (run 39456543410, commit `540ca6d`):** dependency installation succeeded; lint failed with **181 errors and 13 warnings** across existing app files; Vitest tests passed; production build passed. The documentation-check job also passed. The overall workflow correctly remains failed because lint failed.
- **Interpretation:** the existing application quality baseline has a substantial lint backlog, but the test suite and production build passed in this run. Do not mass-auto-fix unrelated lint issues as part of documentation setup.

## Current repository RPE path — verified by source inspection

- Migration file: `supabase/migrations/20260603034743_add_rpe_to_workout_sets.sql` adds nullable integer `rpe` with a 1–10 constraint if absent.
- `src/lib/trainingLoad.ts` defines an RPE factor and `WorkoutSetForLoad.rpe`.
- `src/hooks/useTrainingLoad.tsx` selects only `workout_id, exercise, weight_kg, reps` from `workout_sets`, then maps each row to `rpe: null`.
- `src/integrations/supabase/types.ts` omits `rpe` from `workout_sets.Row`, `Insert`, and `Update`.
- The reviewed `NewWorkout.tsx` draft-set type contains reps, weight, and duration but no RPE field.
- **Conclusion:** RPE-aware code exists, but the current repository path does not feed actual RPE values into the training-load calculation. This repository-level finding is confirmed. Whether the live database has the column remains unknown in this review.

## Prior live-backend audit (reported, not re-run)

An earlier read-only audit reported 14 live tables: `profiles`, `foods`, `food_log`, `user_foods`, `meal_presets`, `recipes`, `workouts`, `workout_sets`, `steps_log`, `bodyweight_log`, `daily_checkin`, `exercises`, `user_exercise_tags`, and `user_api_keys`. That audit also reported RLS enabled with policies on all tables, plus functions/triggers. Treat this as a historical snapshot, not current production verification.

## Other historical notes (not rechecked live)

- An earlier audit reported `profiles.eating_window_start/end` absent and not referenced by code at that time.
- Current repository code's `useNvidiaKey.tsx` uses `has_nvidia_api_key` and `set_nvidia_api_key` RPCs, and describes the `user_api_keys` table as write-only from the client. Generated types declare both RPCs. This is repository evidence, not confirmation that the live RPCs are deployed.
- `supabase/functions/nvidia-coaching/index.ts` and `supabase/functions/estimate-food/index.ts` exist in the repository. Their deployed status and configured runtime secrets are unknown.

## Safety limits

- No live schema query, migration, Edge Function deployment, or production mutation was performed.
- A migration file existing does not mean it ran.
- Generated types do not prove the live schema.
- Never apply a migration or change RLS/security policy to the live Lovable-managed backend without explicit approval.
