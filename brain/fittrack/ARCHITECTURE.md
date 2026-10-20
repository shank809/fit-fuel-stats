# FitTrack — Architecture Map

**Repository snapshot reviewed:** `main`, 2026-10-21. This is a code-level map, not a live deployment or database audit.

## Runtime entry and providers

- `src/main.tsx` mounts `App` and imports global CSS.
- `src/App.tsx` wraps routes with TanStack React Query, tooltip/toast providers, React Router, `AuthProvider`, and `DateProvider`.
- React Query defaults: 30-second query stale time and no refetch on window focus.
- `src/hooks/useAuth.tsx` subscribes to Supabase auth state and calls `getSession()`.
- `src/components/RequireAuth.tsx` shows a loading state, redirects unauthenticated users to `/auth`, and gates the app layout.
- `src/components/AppLayout.tsx` supplies the main navigation and nested route outlet.
- `src/contexts/DateContext.tsx` keeps a selected date in React state and browser `localStorage`; the provider is mounted above all app routes. This is browser-local preference state, not server-side state.

## Route map

| Route | Page | Primary responsibility |
|---|---|---|
| `/auth` | `src/pages/Auth.tsx` | Authentication UI |
| `/` | `Dashboard.tsx` | Daily overview, macro targets, food/workout/step summaries, recovery and AI coaching |
| `/food` | `Food.tsx` | Food search and logging, meals, food timing and user foods |
| `/workouts` | `Workouts.tsx` | Workout history/log view plus calendar, training-load and coach views |
| `/workouts/new` | `NewWorkout.tsx` | Create/edit workout sessions and sets |
| `/steps` | `Steps.tsx` | Daily steps and history |
| `/report` | `Report.tsx` | Daily/report analysis |
| `/history` | `History.tsx` | Historical data |
| `/weekly-report` | `WeeklyReport.tsx` | Weekly summaries |
| `/training-load` | `TrainingLoad.tsx` | Muscle-level acute/chronic load display |
| `/recipes` | `Recipes.tsx` | Recipe suggestions and meal planning |
| `/settings` | `Settings.tsx` | Profile, targets, equipment, provider-key setup |
| `*` | `NotFound.tsx` | Unknown routes |

## Data access and caching

- Typed Supabase client: `src/integrations/supabase/client.ts`; it reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` and uses custom preview auth storage from `previewAuthStorage`.
- Generated database typing: `src/integrations/supabase/types.ts`.
- Most client reads/writes use Supabase JS directly, with TanStack Query hooks for loading/caching/mutations and query invalidation.
- Shared data hooks include `useDailyData.tsx`, `useProfile.tsx`, `useDailyCheckin.tsx`, `useRecovery.tsx`, `useExerciseTags.tsx`, `useWorkoutAnalysis.tsx`, and `useTrainingLoad.tsx`.
- Never assume a TypeScript type proves that a column exists in the live database. Compare the type file, query/select strings, migrations, and live schema separately.

## Domain logic

- `src/lib/macros.ts`: BMR/TDEE, step and workout calorie estimates, exercise-to-muscle-group matching, goal adjustment, and macro targets.
- `src/lib/trainingLoad.ts`: exercise-to-muscle distribution and acute/chronic load calculations, including an RPE intensity factor.
- `src/lib/recovery.ts`: recovery score logic.
- `src/lib/mealTiming.ts` and `mealDistribution.ts`: logged-time handling and meal/faster-window calculations.
- `src/lib/dateRange.ts`: date-range helpers.
- `src/lib/exerciseDb.ts` and `equipment.ts`: exercise metadata and equipment parsing.

## Server-side AI functions

The repository contains two Supabase Edge Function folders:
- `supabase/functions/nvidia-coaching/index.ts`: AI coaching/workout generation via an NVIDIA-compatible API flow. Read its full implementation before changing provider behavior or prompts.
- `supabase/functions/estimate-food/index.ts`: structured food-nutrition estimate flow using a server-side Lovable API key and model/tool response.

Do not expose environment secrets, print key values, or move provider credentials into client code. Current function deployment status and runtime secrets have not been verified here.

## Key cross-feature data flow

1. Auth session supplies the user identity.
2. Pages/hooks query user-scoped rows from the backend.
3. Profile + selected-day activity feed macro calculations; workout/food/steps records feed reports and recovery calculations.
4. Workout set rows feed workout analysis and training-load calculations.
5. AI features send data to server-side functions; user NVIDIA key management is implemented through `user_api_keys` RPC helpers, and the client hook only checks key existence or saves/clears a key rather than reading it back.

## Known architecture risks to keep visible

- The training-load implementation accepts RPE, but the current hook selects no RPE column and maps every set to `rpe: null`. See `SCHEMA_RECONCILIATION.md`.
- `src/integrations/supabase/types.ts` does not currently declare `workout_sets.rpe` despite the RPE migration file.
- `src/contexts/DateContext.tsx` uses localStorage directly; tests/SSR contexts would need a browser-storage guard if that runtime changes.
- GitHub Actions currently exposes existing lint errors; see `VERIFIED_STATE.md`. Tests/build must be observed separately.
- No current live database schema, deployed Edge Function state, or production environment configuration was queried for this document.
