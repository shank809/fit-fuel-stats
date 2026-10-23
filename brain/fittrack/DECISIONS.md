# FitTrack — Decisions and Guardrails

This log records established constraints and working decisions. Add dates and update status when a decision changes.

## D-001 — Preserve the existing Lovable-managed backend
- **Status:** Active
- **Basis:** User's established project constraint and prior backend audits.
- **Decision:** Do not replace, reconnect, duplicate, or materially alter the live backend as a convenience.
- **Consequences:** Treat production schema/data/security changes as separately approved work. A local migration file is not proof of deployment.

## D-002 — Keep the Project Brain in version control
- **Status:** Proposed in this PR; pending review/merge
- **Decision:** Store reusable agent instructions and FitTrack-specific project context in Markdown files in this repository.
- **Consequences:** Any connected coding agent with repository access can read the same baseline. This does not synchronize private memory across products.

## D-003 — Branch and review documentation/automation changes
- **Status:** Active for this work
- **Decision:** Build the initial Project Brain on a separate branch and offer it for review via pull request.
- **Consequences:** Existing `main` remains unchanged unless the user later approves merging.

## D-004 — Keep production-affecting actions approval-gated
- **Status:** Active
- **Decision:** Production data/schema changes, security-policy changes, credential operations, destructive changes, and material external costs require explicit approval.
- **Consequences:** Agents may inspect and prepare proposals, but must stop before executing gated actions.
