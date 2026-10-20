# FitTrack — Code / Migration / Live-Schema Reconciliation

**Review date:** 2026-10-21  
**Scope:** Read-only repository inspection plus a prior user-provided/live-backend audit summary. No database connection or production schema query was run during this review.

## Executive result

The historical RPE discrepancy is **confirmed in the current repository code**, but the live-database side remains **unverified in this pass**. The repository contains an RPE migration and RPE-aware calculation code, while the current generated types and training-load query do not carry RPE through. Do not apply a migration merely because it exists.

## RPE path

| Layer | Current evidence | Result |
|---|---|---|
| Migration | `supabase/migrations/20260603034743_add_rpe_to_workout_sets.sql` adds nullable integer `rpe` with a 1–10 check if the column is absent | Migration file exists; deployment is not established |
| Calculation | `src/lib/trainingLoad.ts` defines `WorkoutSetForLoad.rpe` and `getRPEIntensityFactor()` | Calculation supports an RPE factor |
| Query | `src/hooks/useTrainingLoad.tsx` selects `workout_id, exercise, weight_kg, reps` from `workout_sets` | RPE is not selected |
| Mapping | Same hook constructs each load row with `rpe: null` | The RPE factor receives no real logged RPE through this path |
| Generated types | `src/integrations/supabase/types.ts` `workout_sets.Row/Insert/Update` omit `rpe` | Types do not represent the migration's column |
| Entry UI | `src/pages/NewWorkout.tsx` draft sets contain reps, weight and duration fields; no RPE field was found in the reviewed entry interface | RPE capture is not represented in the draft-set type |
| Live DB | Prior audit reported the live column absent | Historical report only; not rechecked on 2026-10-21 |

### Conclusion

This is a confirmed **repository-level dead end** for RPE data in the current training-load hook: the calculation supports RPE, but the current query/mapping always passes null. The old live-schema discrepancy remains a separate reported finding. These two issues must not be collapsed into the assumption that the live migration definitely has or has not run.

### Safe resolution sequence

1. Inspect the exact current migration history and schema using an approved read-only live database connection.
2. Confirm whether `workout_sets.rpe` exists and its type/constraint, without changing data.
3. Decide whether the product should capture RPE per set. Confirm desired scale and UX before implementation.
4. If the column exists, update generated types and query/mapping/UI as a reviewed code change; if absent, prepare a migration for review.
5. Test against a non-production environment or isolated test database.
6. Request explicit approval before applying any migration to the live Lovable-managed backend.

## Other schema notes

- A prior audit reported `profiles.eating_window_start/end` absent and unused by the code at that time. This has not been freshly rechecked.
- Current `src/hooks/useNvidiaKey.tsx` documents that the NVIDIA key lives in a write-only `user_api_keys` table; the client calls `has_nvidia_api_key` and `set_nvidia_api_key` RPCs. This aligns with the prior audit note that the old `profiles.nvidia_api_key` field is not the current key-storage path.
- `src/integrations/supabase/types.ts` declares the two RPCs `has_nvidia_api_key` and `set_nvidia_api_key`; this is repository typing, not proof that the live functions are currently deployed.
- The earlier audit reported 14 live tables and RLS policies, but that snapshot was not independently re-queried during this review. See `VERIFIED_STATE.md`.

## Do not infer

- A migration file existing does not mean it ran.
- A generated type existing does not mean a live column exists.
- A live column existing does not mean the UI writes values into it.
- A calculation function accepting a field does not mean the query supplies it.
- A prior schema audit is not a current live-schema verification.
