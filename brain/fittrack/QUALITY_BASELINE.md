# FitTrack — Quality Baseline

**Review date:** 2026-10-24  
**Scope:** Repository test/lint review and the recorded GitHub Actions run. No application runtime code or live backend was changed during this step.

## Current automated checks

The latest recorded run for the current Project Brain branch is [GitHub Actions run 39638185929](https://github.com/shank809/fit-fuel-stats/actions/runs/39638185929).

| Check | Result |
|---|---|
| Dependency install | Passed |
| Vitest | Passed |
| Production build | Passed |
| Project Brain documentation checks | Passed |
| ESLint | Failed: 181 errors and 13 warnings |

The successful tests and build are useful evidence that the new tests compile and execute in CI. The lint failure is a pre-existing backlog in application code and must not be hidden by weakening the lint rules.

## Test inventory

- The original `src/test/example.test.ts` contains one smoke assertion: `expect(true).toBe(true)`.
- `src/test/setup.ts` installs Testing Library's Jest DOM matchers and mocks `window.matchMedia`.
- New domain test files added on this branch:
  - `src/lib/macros.test.ts`: BMR, step-calorie scaling, goal adjustments, muscle-group mapping, and dynamic-target fallback behavior.
  - `src/lib/dateRange.test.ts`: inclusive history bounds, calendar boundaries, week start, and day enumeration.
  - `src/lib/trainingLoad.test.ts`: RPE weighting, chronic load averaging, overall status, and empty input.
  - `src/lib/mealDistribution.test.ts` (added 2026-10-24): fasting duration formatting, overnight fasting windows, protein-meal counts, calorie shares, and meal-gap flags.
  - `src/lib/equipment.test.ts` (added 2026-10-24): equipment normalization, maximum bar load, equipment payload mapping, and empty-inventory detection.
- The newly added meal-timing and equipment tests are awaiting a fresh CI result.
- These new tests passed in the recorded CI run above.
- No coverage percentage has been measured.

**Interpretation:** the suite is now more useful than the original smoke test, but it is only an initial domain-logic layer. It does not yet validate UI interactions, database persistence, auth isolation, or live RLS policies.

## Lint baseline

The recorded ESLint output contains 181 errors and 13 warnings. Parsed rule counts from that output:

| Rule | Findings | Notes |
|---|---:|---|
| `@typescript-eslint/no-explicit-any` | 163 | Main backlog; replace broad types with specific types where safe |
| `no-useless-escape` | 11 | Mostly unnecessary escapes in patterns/strings |
| `react-refresh/only-export-components` | 11 warnings | Component/module export organization |
| `no-empty` | 2 | Empty blocks need intentional handling or explanation |
| `@typescript-eslint/no-empty-object-type` | 2 | Empty interfaces equivalent to their base types |
| `prefer-const` | 2 | Variables are not reassigned |
| `react-hooks/exhaustive-deps` | 2 | Hook dependency review required; do not blindly auto-fix |
| `@typescript-eslint/no-require-imports` | 1 | Require import style |
| **Total** | **194** | **181 errors + 13 warnings** |

Files with the most reported findings in that run:

| File | Findings |
|---|---:|
| `src/pages/Food.tsx` | 37 |
| `src/pages/Report.tsx` | 23 |
| `src/pages/Recipes.tsx` | 18 |
| `src/pages/Workouts.tsx` | 16 |
| `src/pages/Dashboard.tsx` | 14 |
| `src/pages/WeeklyReport.tsx` | 14 |

This distribution comes from the saved CI job log; it is not a new lint execution performed in this documentation update. The repository's `eslint.config.js` uses ESLint recommended rules, TypeScript ESLint recommended rules, and React Hooks recommended rules. It sets `react-refresh/only-export-components` to warning and disables `@typescript-eslint/no-unused-vars`.

**Recommended approach:** fix lint issues in small, reviewed groups, prioritizing correctness/security-sensitive code and the files being changed for a feature. Review hook dependency findings manually. Do not run a repository-wide auto-fix or relax rules merely to make CI green.

## Recommended test priorities

1. **Pure domain calculations:** macros, meal distribution/timing, date ranges, recovery, equipment matching, and training-load calculations.
2. **Training logging:** validation and mapping of workout sets, including the currently incomplete RPE path.
3. **Nutrition logging:** unit conversions, serving quantities, macro totals, recipe scaling, and daily aggregation.
4. **Data access and failure handling:** query errors, empty results, and mutation success/failure paths in critical hooks.
5. **Authentication and permissions:** controlled non-production verification for user isolation and expected RLS behavior. Unit tests alone cannot prove live RLS policies are correct.

Prefer deterministic tests for pure functions first. For database-backed behavior, use mocks or an isolated non-production test environment; never use production data as a test fixture.

## Backend target configuration note

Repository inspection found `vite.config.ts` defines a fallback Supabase URL and publishable/anon key for project ref `hwalsdxzrianqwdvyjbc`, while allowing `VITE_SUPABASE_URL` and publishable/anon-key environment variables to override those fallbacks at build time.

This means the repository's **default build configuration** points at that project, but does not prove which environment variables Lovable uses for its current deployed build or which backend is active in production. Do not change the fallback or connect another project as part of this quality-baseline task. Confirm the intended target before any deployment or backend work. The publishable/anon key is client-facing by design; protection of user data depends on correct authentication and RLS, and service-role secrets must never be exposed to the client.

## Next actions

- [x] Capture the recorded CI lint report and categorize findings by rule and file.
- [x] Add focused tests for selected pure domain modules.
- [ ] Expand tests for nutrition calculations and critical persistence/mutation paths.
- [ ] Confirm `mealDistribution.test.ts` passes in the latest CI run.
- [ ] Design the RPE fix end-to-end, with live schema verification and any production migration behind separate review and explicit approval gates.
