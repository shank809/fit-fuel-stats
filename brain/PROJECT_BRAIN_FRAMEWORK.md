# Reusable Project Brain Framework

Use this framework to establish a shared, portable context layer for a software project. Keep the framework generic and put product-specific facts in a separate project folder.

## Recommended structure

```text
AGENTS.md
brain/
  README.md
  PROJECT_BRAIN_FRAMEWORK.md
  <project>/
    PROJECT_OVERVIEW.md
    VERIFIED_STATE.md
    DECISIONS.md
    ROADMAP.md
.github/
  workflows/
```

## What each document owns
- **AGENTS.md:** operating rules, safety boundaries, expected agent workflow.
- **README.md:** reading order, evidence labels, maintenance conventions.
- **PROJECT_OVERVIEW.md:** purpose, users, architecture, important data flows, key files and integrations.
- **VERIFIED_STATE.md:** what is currently true, evidence/source, date checked, uncertainty, known gaps.
- **DECISIONS.md:** decisions and constraints with reasons and consequences.
- **ROADMAP.md:** prioritized candidate work, dependencies, acceptance criteria, and approval gates.

## Evidence and change control
1. Prefer code and fresh test/runtime evidence over stale documentation.
2. Distinguish repository state from deployed/runtime state.
3. Label important statements verified, reported, inferred, or unknown.
4. Never treat a plan or a TODO as authorization to make changes.
5. Gate production data changes, security changes, destructive actions, and material costs on explicit approval.
6. Keep secrets and sensitive user data out of the brain.
7. After material changes, update the relevant docs in the same branch/PR where practical.
8. Make automated checks enforce basic hygiene; do not let automation deploy or mutate production unless that is a separately reviewed, explicit design.

## Cross-agent use
The brain is portable context, not universal agent memory. Each tool needs access to the repository or exported documents. Add a short tool-specific bootstrap instruction only when needed, and keep it pointing back to these shared files rather than duplicating the entire brain.

## Lightweight maintenance checklist
- Is the overview still accurate?
- Do verified facts have evidence and a check date where relevant?
- Are known discrepancies still open, resolved, or superseded?
- Are decisions and roadmap items still current?
- Did the change affect schema, security, integrations, or deployment?
- Did checks actually run, and are their results recorded honestly?
