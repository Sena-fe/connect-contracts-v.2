# Product context

## Current product

Connect Contracts is the standalone contract lifecycle experience extracted from One Connect Platform. Its current scope includes contract intake, authoring, negotiation, approvals, signatures, repository, clauses, suppliers, renewals, and commercial management. Dedicated obligation tracking is currently excluded from the product UI; legacy session data and internal workflow records may remain for compatibility. The repository is intentionally focused on Contracts and should not grow into the other One Connect apps.

## V2 direction

- Versioning: V1 remains on `main` at the current root URL; V2 is developed independently on branch `v2` and published under `/v2/` so both versions can be tested side by side.
- V2 starts as a copy of the current app. Keep subsequent V2 product changes on the `v2` branch unless the product owner explicitly chooses another approach.
- Product vision: TBD with the product owner.
- Primary users and roles: TBD.
- User problems and jobs to be done: TBD.
- V2 objectives and success measures: TBD.
- Approved V2 features and flows: Contract authoring uses non-linear creation tasks with automatic progress; contract setup, scope/legal/commercial clauses, pre-signature review, and DAG approval/signature are presented as tasks. Legal pre-review and Supplier review share one pre-signature task, while Legal final review remains inside the DAG and signatures wait for required reviews and approvals.
- Contract type includes POC (Proof of Concept). “No contract” is a document-source option alongside Our paper and Supplier paper, rather than a separate Create New workflow.
- Early task previews show a live draft contract assembled from entered information; legal clauses appear as the user configures the clause task.
- Commercial Terms and Scope & Clauses share one task. Commercial terms remain structured fields for downstream tracking. The task navigator stays compact and displays progress while fields are completed.
- Before DAG start, the DAG and Signature task shows editable approver groups alongside the start requirements. At least one Procurement, Finance and Business owner approver is required; Legal has a preselected reviewer that can be replaced by another saved or newly added person. Suggestions are saved by category and zone; deselecting a person from one DAG does not remove the saved suggestion.
- Data, integration, and deployment requirements for V2: TBD.

## Existing prototype constraints

- Demo contract lifecycle records and procurement metadata are session-only in `src/data/contracts.ts`.
- Supplier and clause library experiences use the Supabase integration.
- Prototype actions must not send real emails, execute contracts, or imply that simulated data is persisted.
- Contract authoring, negotiation, approvals, and signatures use snapshots and workflow gates; executed seed records are immutable.

This document records known repository context, not unapproved V2 requirements. Update TBD items only from decisions made by the product owner.
