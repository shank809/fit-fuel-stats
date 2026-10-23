# Adopting Project Brain in another repository

This guide bootstraps the framework without copying FitTrack-specific assumptions into a new project.

## 1. Copy the generic foundation

Copy these files into the target repository:

- `AGENTS.md`
- `brain/README.md`
- `brain/PROJECT_BRAIN_FRAMEWORK.md`

Create a project-specific folder under `brain/<project-slug>/` with:

- `PROJECT_OVERVIEW.md`
- `ARCHITECTURE.md`
- `VERIFIED_STATE.md`
- `DECISIONS.md`
- `ROADMAP.md`

Add `SCHEMA_RECONCILIATION.md` only when the project has a database or other stateful external schema that needs explicit reconciliation. Add `QUALITY_BASELINE.md` when tests, builds, lint, security checks, or known quality debt need to be tracked.

## 2. Populate from evidence, not assumptions

1. Inspect the repository structure, package scripts, app entry points, routes, domain modules, integrations, and tests.
2. Separate facts found in code from user-reported details and deployed/runtime facts.
3. Mark live environment, external service, permission, and production schema state as unknown unless freshly verified through an approved read-only source.
4. Record important constraints and approval gates before proposing risky work.
5. Build a prioritized roadmap with acceptance criteria and explicit dependencies.

Do not copy FitTrack facts, project IDs, schema assumptions, credentials, or roadmap items into another project.

## 3. Connect the framework to the agent workflow

- Instruct coding agents to read `AGENTS.md` and `brain/README.md` before making changes.
- Keep tool-specific prompts short and point them to the shared repository files.
- Update the relevant brain document in the same branch or pull request as material code changes.
- Treat the repository as shared context, not as automatic access to every AI product's private memory or connected apps.

## 4. Add lightweight CI

Start with checks that do not need secrets or production access:

- Verify required brain documents exist and are non-empty.
- Run the project's existing tests and production build.
- Run lint or static analysis without weakening rules to hide existing debt.
- Keep docs checks separate from application checks so failures are diagnosable.

Only add scheduled reports, issue creation, connector sync, or other write-capable automation after deciding what data is authoritative, what permissions are required, how failures are reported, and which actions must remain manual.

## 5. Acceptance checklist

- [ ] No project-specific FitTrack content remains in the generic framework files.
- [ ] The project overview and architecture link to actual files in the target repository.
- [ ] Verified state includes evidence dates and clearly labels unknowns.
- [ ] Roadmap items have acceptance criteria and are not treated as authorization.
- [ ] CI checks the documentation and application independently.
- [ ] No production deployment, data mutation, or secret exposure is introduced by the bootstrap.
- [ ] A second agent can follow the read order and identify the next safe task without additional oral context.
