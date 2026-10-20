# FitTrack — Verified State and Open Discrepancies

**Baseline date:** 2026-10-20  
**Important:** “Verified” below refers to the source and time stated, not a live production check performed by this PR.

## Repository inspection
- **Verified during read-only inspection:** `README.md` was a Lovable starter placeholder rather than project documentation.
- **Verified during read-only inspection:** `package.json` identifies a Vite/React/TypeScript application and defines build, lint, and Vitest test scripts.
- **Verified during read-only inspection:** `supabase/config.toml` contains project ID `hwalsdxzrianqwdvyjbc`.
- **Verified during read-only inspection:** no root `AGENTS.md`, `docs/README.md`, or `.github/workflows/` directory was found at the inspected paths.
- **Not checked in this PR:** whether the current application builds, lints, or passes tests. The workflow added in this branch is intended to run those checks in GitHub Actions.

## Prior live-backend audit (reported; not re-run for this PR)
An earlier read-only audit reported 14 live tables: `profiles`, `foods`, `food_log`, `user_foods`, `meal_presets`, `recipes`, `workouts`, `workout_sets`, `steps_log`, `bodyweight_log`, `daily_checkin`, `exercises`, `user_exercise_tags`, and `user_api_keys`. That audit also reported RLS enabled with policies on all tables, plus functions/triggers. Re-check before relying on this as current production state.

## Known discrepancy: workout-set RPE (reported by earlier code/schema audit)
- Migration file: `supabase/migrations/20260603034743_add_rpe_to_workout_sets.sql`.
- Earlier live schema audit reported `workout_sets.rpe` was absent, despite the migration file existing.
- Earlier code audit reported `src/lib/trainingLoad.ts` contains an RPE factor, while `src/hooks/useTrainingLoad.tsx` supplies `rpe: null` and does not select the column.
- Earlier audit reported workout entry and AI workout coaching did not collect/save RPE, and generated database types did not include it.
- **Interpretation:** the RPE pathway appeared incomplete at the time of that audit. This is a reported historical finding, not re-verified against the current branch or live database.
- **Safety:** do not apply this or any other migration to the live backend as part of documentation setup. Inspect current code, migration history, and live schema separately and get explicit approval before production changes.

## Other reported schema note
- An earlier audit reported `profiles.eating_window_start/end` were absent, with no code references found at that time.
- An earlier audit reported `profiles.nvidia_api_key` was absent because provider keys had moved to `user_api_keys`.
- Both are historical audit notes and must be rechecked before relevant changes.

## What this PR does not establish
- It does not prove the current live schema matches repository migrations.
- It does not run or deploy database migrations.
- It does not inspect or expose secrets.
- It does not establish that a GitHub workflow passed; results must be observed after GitHub runs it.
- It does not change application behavior or production data.
