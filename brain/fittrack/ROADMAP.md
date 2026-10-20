# FitTrack — Roadmap

These are candidate work items, not authorization to execute them. Priority can change as new evidence arrives.

## P0 — Review and establish the baseline
- [ ] Review this Project Brain pull request.
- [ ] Observe the first GitHub Actions run; fix only issues supported by its logs.
- [ ] Confirm the actual default branch and merge only after review.

**Acceptance:** shared instructions and baseline docs are merged, and CI results are visible without changing production.

## P1 — Improve the code map
- [ ] Map app entry points, routes, key components, hooks, services, and database access.
- [ ] Document the actual auth/session model and major data flows from code.
- [ ] Identify existing tests and gaps.

**Acceptance:** a new coding agent can find the relevant implementation without guessing.

## P1 — Reconcile backend and repository state
- [ ] Compare current migrations, generated types, frontend queries, and live schema.
- [ ] Recheck the historical RPE discrepancy and other reported schema notes.
- [ ] Produce a read-only discrepancy report before proposing any live migration.

**Approval gate:** no production migration, RLS/policy change, or data mutation without explicit user approval.

## P2 — Add safe documentation maintenance
- [ ] Define which changes should trigger a Project Brain review.
- [ ] Add lightweight automated checks for required docs and repository quality.
- [ ] Consider a scheduled review reminder/report if the user wants it.

**Acceptance:** automation detects drift or requests review; it does not silently mutate production or merge changes.

## P2 — Make the framework portable
- [ ] Add a concise setup guide for adopting the framework in another repository.
- [ ] Keep generic instructions separate from FitTrack-specific knowledge.
- [ ] Test the bootstrap instructions with at least one additional coding agent.

**Acceptance:** the same framework can be copied into another repository with a small project-specific configuration.
