# FitTrack — Quality Baseline

**Review date:** 2026-10-22  
**Scope:** Read-only inspection of the repository's test setup and recorded CI run. No application code or live backend was changed.

## Current automated checks

| Check | Evidence | Result |
|---|---|---|
| Dependency install | GitHub Actions run 39456543410 | Passed |
| Vitest | Same run | Passed, but the suite is only a smoke test |
| Production build | Same run | Passed |
| ESLint | Same run | Failed: 181 errors and 13 warnings |
| Documentation checks | Same run | Passed |

These results are from the recorded CI run, not a new run performed during this review.

## Test inventory

- The only test file found under `src/test` is `src/test/example.test.ts`.
- It contains one assertion: `expect(true).toBe(true)`.
- `src/test/setup.ts` installs Testing Library's Jest DOM matchers and mocks `window.matchMedia`.
- No feature-specific tests were found in the reviewed test directory.
- Test coverage has not been measured, so no numeric coverage percentage is claimed.

**Interpretation:** a passing Vitest result currently confirms that the test runner can execute a trivial test. It does not provide meaningful regression protection for nutrition calculations, training-load logic, data persistence, authentication, or reporting.

## Lint baseline

The recorded run reports 181 errors and 13 warnings. The full rule-by-rule distribution was not available in the retained run summary, so this document does not guess which rules or files account for most findings.

The repository's `eslint.config.js` uses ESLint recommended rules, TypeScript ESLint recommended rules, and React Hooks recommended rules. It sets `react-refresh/only-export-components` to warning and disables `@typescript-eslint/no-unused-vars`.

**Recommended approach:** retrieve a fresh, complete lint report and group findings by rule and file. Fix issues incrementally, beginning with correctness/security-sensitive code and files touched by a feature. Do not run a repository-wide auto-fix or relax rules merely to make CI green.

## Recommended test priorities

1. **Pure domain calculations:** macros, meal distribution/timing, date ranges, recovery, equipment matching, and training-load calculations.
2. **Training logging:** validation and mapping of workout sets, including the currently incomplete RPE path.
3. **Nutrition logging:** unit conversions, serving quantities, macro totals, recipe scaling, and daily aggregation.
4. **Data access and failure handling:** query errors, empty results, and mutation success/failure paths in critical hooks.
5. **Authentication and permissions:** tests or a controlled non-production verification for user isolation and expected RLS behavior. Unit tests alone cannot prove live RLS policies are correct.

Prefer deterministic tests for pure functions first. For database-backed behavior, use mocks or an isolated non-production test environment; never use production data as a test fixture.

## Backend target configuration note

Repository inspection found `vite.config.ts` defines a fallback Supabase URL and publishable/anon key for project ref `hwalsdxzrianqwdvyjbc`, while allowing `VITE_SUPABASE_URL` and publishable/anon-key environment variables to override those fallbacks at build time.

This means the repository's **default build configuration** points at that project, but does not prove which environment variables Lovable uses for its current deployed build or which backend is active in production. Do not change the fallback or connect another project as part of this quality-baseline task. Confirm the intended target before any deployment or backend work. The publishable/anon key is client-facing by design; protection of user data depends on correct authentication and RLS, and service-role secrets must never be exposed to the client.

## Next actions

- [ ] Capture a complete lint report and categorize the existing findings.
- [ ] Add focused tests for the pure domain modules, starting with calculations that affect displayed targets or training analysis.
- [ ] Add an explicit test for RPE-aware training-load behavior before changing the feature path.
- [ ] Keep live schema verification and any production migration behind separate review and explicit approval gates.
