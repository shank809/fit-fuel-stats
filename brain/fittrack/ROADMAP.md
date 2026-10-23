# FitTrack — Roadmap

These are candidate work items, not authorization to execute them.

## P0 — Review the Project Brain baseline
- [ ] Review this pull request and its updated CI results.
- [ ] Merge only after review; `main` remains unchanged until then.

**Acceptance:** shared instructions and the code map are reviewed, and test/build/lint results are visible independently.

## P1 — Improve the quality baseline
- [x] Inspect the current Vitest test directory and record the scope of the existing suite.
- [x] Record the previously observed CI results and lint backlog.
- [x] Document the default Supabase build target and the limits of what that proves.
- [ ] Capture a fresh, complete lint report and categorize findings by rule and file.
- [x] Add deterministic tests for high-value pure domain calculations before changing feature behavior (macro targets, date ranges, training load, meal timing/fasting helpers, and equipment inventory calculations).

See [QUALITY_BASELINE.md](./QUALITY_BASELINE.md) for evidence and recommended priorities.

**Acceptance:** test limitations and lint debt are explicit, and the next fixes are selected by risk rather than by bulk auto-fix.

## P1 — Reconcile backend and repository state
- [ ] Use an approved read-only method to reconfirm the live `workout_sets.rpe` column and constraints.
- [ ] Recheck live schema, RLS policies and required RPCs against migrations/types.
- [ ] Produce a read-only discrepancy report before proposing any production change.
- [ ] Confirm which environment variables/configuration the deployed Lovable app uses before any deployment or backend work.

**Approval gate:** no production migration, RLS/policy change, backend connection change, or data mutation without explicit user approval.

## P1 — Decide the RPE feature scope
- [ ] Confirm whether per-set RPE should be entered manually, defaulted, or omitted.
- [ ] Design the smallest coherent implementation across set UI, persistence, generated types, and training-load query.
- [ ] Add tests and validate against a non-production schema first.

**Acceptance:** RPE behavior is consistent end-to-end, with any live migration separately reviewed and approved.

## P2 — Safe documentation maintenance
- [ ] Keep architecture, evidence, decisions and roadmap updated alongside material code changes.
- [ ] Consider a scheduled review reminder/report if wanted.
- [ ] Keep CI as a checker only; no automatic deployment, merge, or live DB mutation.

## P2 — Make the framework portable
- [ ] Add a concise setup guide for adopting the framework in another repository.
- [ ] Keep generic instructions separate from FitTrack-specific knowledge.
- [ ] Validate bootstrap instructions with a second coding agent.

**Acceptance:** the same framework can be copied into another repository with a small project-specific configuration.
