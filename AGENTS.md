# Agent Instructions

This file is the repository's shared starting point for AI coding agents. Read it before inspecting or changing code.

## Source of truth
1. Treat the current code and verified runtime evidence as stronger evidence than old notes.
2. Read `brain/README.md` and the relevant FitTrack documents before proposing material changes.
3. If documentation conflicts with code or live-system evidence, do not silently choose one: record the conflict and identify which source is current.
4. Mark claims as **verified**, **reported but not independently verified**, **inferred**, or **unknown** where that distinction matters.

## Safe working rules
- Default to read-only inspection and report findings before changing anything with meaningful risk.
- Do not modify production data, apply migrations to the live Lovable Cloud backend, change authentication/RLS/security policies, rotate keys, or create/connect another backend without explicit user approval.
- Never print, copy into documentation, commit, or expose API keys, tokens, credentials, private user data, or environment-file contents.
- Do not commit directly to `main`. Work on a clearly named branch and prepare a reviewable pull request unless the user explicitly directs otherwise.
- Avoid broad rewrites. Make the smallest coherent change, preserve existing behavior, and explain important trade-offs.
- Do not claim a command, test, deployment, migration, or manual verification succeeded unless its result was actually observed.
- If a required operation is destructive, costly, externally visible, or affects production, stop and request approval first.

## Implementation workflow
1. Read the relevant docs and inspect the existing implementation.
2. State the intended change and any uncertainty before high-risk work.
3. Make a focused change on a branch.
4. Run appropriate lint, tests, and build checks when available; report skipped checks and failures honestly.
5. Update the Project Brain when architecture, verified state, decisions, risks, or roadmap materially change.
6. Summarize changed files, evidence, checks, remaining risks, and any approval still needed.

## Project-specific guardrails
- FitTrack uses a Lovable-managed cloud backend. Preserve the existing project and data; do not create a replacement backend as a convenience.
- Keep the app's code, generated database types, migrations, and live schema distinctions explicit. A migration file existing in the repository does not prove it has been applied.
- See `brain/fittrack/VERIFIED_STATE.md` for known discrepancies and evidence limits.
