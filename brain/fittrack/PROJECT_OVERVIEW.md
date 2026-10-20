# FitTrack — Project Overview

**Status:** Initial documentation baseline. Some details below come from earlier project audits and are not a fresh runtime verification.

## Purpose
FitTrack is a personal fitness and nutrition tracking application intended to combine food logging, workout tracking, body metrics, daily activity, and AI-assisted coaching/planning.

## Technology and repository
- **Repository:** `shank809/fit-fuel-stats`
- **Frontend:** Vite, React, and TypeScript (**verified** from `package.json` during read-only inspection).
- **Quality scripts:** `npm run build`, `npm run lint`, and `npm test` are defined (**verified** from `package.json` during read-only inspection).
- **Backend:** Lovable-managed cloud backend using Supabase-compatible client/schema conventions (**reported by prior audits**).
- **AI integration:** NVIDIA NIM coaching/planning has been part of the project direction (**reported**; current code paths and provider configuration should be checked before changes).

## Main domain areas
The prior schema audit reported these tables:
- Identity/profile: `profiles`
- Food and meals: `foods`, `food_log`, `user_foods`, `meal_presets`, `recipes`
- Training: `workouts`, `workout_sets`, `exercises`, `user_exercise_tags`
- Activity and body metrics: `steps_log`, `bodyweight_log`, `daily_checkin`
- User provider credentials: `user_api_keys`

This list is an audit snapshot, not a claim that the current live schema has been freshly queried for this PR.

## Architectural guardrails
- Preserve the existing Lovable-managed backend and logged data.
- Keep frontend types, migrations, generated types, and live schema in agreement; verify each separately.
- Treat user API keys and other credentials as sensitive. Never include values in logs, documentation, screenshots, or commits.
- AI-generated training/nutrition guidance should be presented with appropriate uncertainty and should not silently override user-entered data.
- Changes to load calculations, nutrition targets, or coaching behavior should be grounded in the existing product rules and reviewed for regression.

## Useful starting points
- `src/lib/trainingLoad.ts` — training-load logic was identified in an earlier code review.
- `src/hooks/useTrainingLoad.tsx` — training-load data access was identified in an earlier code review.
- `supabase/migrations/` — migration files; presence does not prove deployment.
- `package.json` — scripts and dependency entry point.

## Unknowns to verify before significant implementation
- Current route/component map and the exact data flow for each major feature.
- Current deployed schema and whether historical discrepancies have since been resolved.
- Current test coverage and which quality checks pass in a clean environment.
- Current AI provider flow and how user keys are stored, retrieved, and protected.
