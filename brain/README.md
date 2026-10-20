# Project Brain

The Project Brain is a compact, maintained source of context for people and AI agents working on this repository. It is documentation, not a guarantee that every AI product has persistent memory or automatic access to this repository.

## Read first
1. `../AGENTS.md` — safety and working rules for coding agents.
2. `PROJECT_BRAIN_FRAMEWORK.md` — reusable framework that can be copied into other projects.
3. `fittrack/PROJECT_OVERVIEW.md` — what this app is and how it is structured.
4. `fittrack/VERIFIED_STATE.md` — known state, evidence, gaps, and uncertainty.
5. `fittrack/DECISIONS.md` — decisions and constraints that should not be re-litigated without new evidence.
6. `fittrack/ROADMAP.md` — proposed next work, not an automatic authorization to execute it.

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
This first version is an initial baseline assembled from a read-only repository inspection and earlier project audits. The evidence limits and unverified items are recorded in the FitTrack documents. Review the pull request before merging.
