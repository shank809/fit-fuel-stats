# Project Brain

The Project Brain is a compact, maintained source of context for people and AI agents working on this repository. It is documentation, not a guarantee that every AI product has persistent memory or automatic access to this repository.

## Read first
1. `../AGENTS.md` — safety and working rules for coding agents.
2. `PROJECT_BRAIN_FRAMEWORK.md` — reusable framework that can be copied into other projects.
3. `PORTABILITY_GUIDE.md` — practical steps for adopting the framework in another repository.
4. `fittrack/PROJECT_OVERVIEW.md` — product purpose and domains.
5. `fittrack/ARCHITECTURE.md` — current routes, providers, data access and domain code.
6. `fittrack/VERIFIED_STATE.md` — evidence, checks, gaps and uncertainty.
7. `fittrack/SCHEMA_RECONCILIATION.md` — code/migration/live-schema differences and safety sequence.
8. `fittrack/QUALITY_BASELINE.md` — current automated-test scope, recorded CI results, lint backlog and safe test priorities.
9. `fittrack/DECISIONS.md` — decisions and constraints.
10. `fittrack/ROADMAP.md` — proposed work, not automatic authorization to execute it.

## Evidence labels
- **Verified:** directly checked in code, command output, or a dated audit.
- **Reported:** stated by the user or an earlier audit, but not rechecked in this change.
- **Inferred:** a reasoned interpretation that still needs confirmation.
- **Unknown:** not established yet.

Add a date and evidence source for time-sensitive or externally verified facts. Never describe a historical audit as a live check.

## Maintenance rules
- Update only the sections affected by a meaningful change.
- Keep current facts separate from planned work and historical notes.
- Record important decisions with date, context, decision, consequences, and status.
- Do not store credentials, secrets, personal data, or raw production records here.
- Do not imply that a workflow automatically synchronizes private memories across ChatGPT, Claude, Cursor, Bolt, or Lovable. Agents must be given repository access or the relevant files.
- Treat the live backend as protected. Documentation and local code changes do not authorize production changes.

## Current foundation
This first version is an initial baseline assembled from read-only repository inspection and earlier project audits. Architecture details are based on repository code; live schema and deployment status are not claimed as freshly verified. The quality baseline documents the small existing test suite and the current recorded CI findings. See the FitTrack documents for evidence limits. Review the pull request before merging.
