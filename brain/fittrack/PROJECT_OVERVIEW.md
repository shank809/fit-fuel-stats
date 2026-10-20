# FitTrack — Project Overview

**Status:** Initial Project Brain baseline. Repository details were checked against source on 2026-10-21; live backend facts below remain historical reports unless explicitly stated otherwise.

## Purpose
FitTrack is a personal fitness and nutrition tracking web app combining food logging, workout tracking, steps, body metrics, dynamic macro targets, recovery/check-ins, reports, and AI-assisted coaching.

## Technology and repository
- **Repository:** `shank809/fit-fuel-stats`
- **Frontend:** Vite, React 18, TypeScript, React Router, TanStack Query, Tailwind/shadcn UI.
- **Quality scripts:** `npm run lint`, `npm test`, and `npm run build`.
- **Backend client:** Supabase JS client using `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- **Backend hosting:** reported as Lovable-managed cloud. Preserve the existing project and logged data.
- **AI functions in repo:** NVIDIA coaching and food estimation Edge Function folders exist. Deployment status is unknown.
- **Repository code map:** see `ARCHITECTURE.md`.
- **Schema/migration discrepancies:** see `SCHEMA_RECONCILIATION.md`.

## Main domain areas
The prior live schema audit reported tables for profiles, foods, food logs, user foods, meal presets, recipes, workouts, workout sets, steps, bodyweight, daily check-ins, exercise metadata/tags, and user API keys. This is a historical audit snapshot, not current live verification.

## Core code paths
- `src/lib/macros.ts`: BMR/TDEE, step/workout calorie estimates, goal adjustments and macro target calculation.
- `src/lib/trainingLoad.ts`: muscle distribution and acute/chronic training-load calculation.
- `src/lib/recovery.ts`: recovery-score logic.
- `src/hooks/useDailyData.tsx`: food, step and workout reads.
- `src/hooks/useProfile.tsx`: profile read and effective target selection.
- `src/hooks/useNvidiaKey.tsx`: key-existence and key-save RPCs; the client does not fetch the key value.
- `supabase/migrations/`: repository migration files; presence does not prove deployment.

## Guardrails
- Do not replace or reconnect a second backend as a convenience.
- Keep UI, types, migrations and live schema distinctions explicit.
- Never expose provider keys or environment values.
- AI guidance must not silently overwrite user-entered records.
- Treat changes to training load, nutrition targets and coaching prompts as behavior changes requiring focused review and tests.
- No production migration or RLS/security change without explicit user approval.
