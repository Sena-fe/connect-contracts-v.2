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
- The current MSA format is the default for all MSA templates, including SaaS-specific templates: cover sheet, Schedule 1 Commercial Terms, optional Schedule 2 Sample SOW or Software Order, party signature blocks, then Schedule 3 General Standard Terms. SaaS retains its template-specific Legal Library wording inside this shared structure.
- Before DAG start, the DAG and Signature task shows editable role/band approvers from the selected rule alongside the start requirements. The buyer can choose people, and suggestions are saved by category and zone; deselecting a person from one DAG does not remove the saved suggestion. Only roles returned by a matching DAG rule are included; no generic approver role is added.
- DAG approval route, country/zone and Collaboration Model reference data, conversion snapshot, and applicability rules are recorded in [the DAG approval logic document](docs/dag-approval-logic.md). This is prototype policy and data, not a live approval or FX integration.
- DAG generation uses only matched roles from the selected reference rules; the former generic USD 1M Finance threshold and personal-data-triggered Privacy / Information Security route are removed. Legacy demo classifications without a matching current rule must be corrected before DAG can start.
- Word redlining and its approved version, comparison, acknowledgement, Legal standard/fallback, and DAG behavior are recorded in [the Word redlining architecture](docs/word-redlining-architecture.md). DOCX exchanges are simulated and session-only in the prototype.
- Contract reminders: active contracts start with the expiration reminder enabled. In contract creation, each clause can opt into a custom reminder with its own date; on an active contract, owners and additional editors manage expiration, clause alerts, commercial dates, and contract-level custom reminders. Business Owner and Legal are not added to commercial reminders by default. The institutional mailbox and Outlook calendar are the intended delivery channels; prototype settings remain session-only and do not send email or create calendar events.
- A returned Word file is compared with the buyer-selected export, then reviewed in the existing Shared Document workspace. Only changed clauses become decision items; unchanged wording stays in the document without asking for a decision.
- Agreeing to Word changes that affect structured values (payment days, committed value, or contract dates) requires the buyer to confirm the field value first; the prototype keeps that field and its clause wording synchronized until automated extraction is available.
- Create New supports importing one or many contract drafts from the two-sheet Excel template. One populated row creates one Draft and never starts DAG. Excel can supply contract type/source, category, zone/country, Collaboration Model, dates, spend, payment terms, compliance answers and Directs risk answers; supplier/parent supplier, legal entities, owners, legal template questions, Project Evidence and remaining setup are completed in Connect. Imported demo drafts remain session-only and can be opened in a separate tab.
- The Excel template can also enable reusable platform clauses, including Rebate, Pricing Table, Price Formula and other supported commercial/compliance clauses. Pricing Table is initialized empty and completed in Connect; Rebate can use its standard wording or optional imported wording. Repeating `Custom Clause N Name` and `Custom Clause N Text` pairs add buyer-defined clauses when the current persona has clause creation access. If access is absent, those custom clause entries are retained with the imported draft and shown as held; they are not attached to its active contract clauses.
- The Excel template includes an `AI Instructions` worksheet. The import workspace opens the Connect Contracts Draft Builder agent in Microsoft Copilot, provides the template and prompt, and accepts the completed workbook in the same flow. The user attaches files to Copilot; the prototype does not transfer files to that service.
- The Connect Contracts Draft Builder is available as a Microsoft Copilot agent and uses the versioned Excel workflow described in [the AI contract creation assistant instructions](docs/ai-contract-creation-agent.md). Users open the agent from the contract creation workspace.
- Data, integration, and deployment requirements for V2: TBD.

## Existing prototype constraints

- Demo contract lifecycle records and procurement metadata are session-only in `src/data/contracts.ts`.
- Supplier and clause library experiences use the Supabase integration.
- Prototype actions must not send real emails, execute contracts, or imply that simulated data is persisted.
- Contract authoring, negotiation, approvals, and signatures use snapshots and workflow gates; executed seed records are immutable.
- Framework agreements use the selected parent supplier/group as the counterparty; a specific supplier is not required in DAG or supplier redlining. Direct Buying still requires a specific supplier.
- Outline Agreements show Owner 1 from the linked legal contract and Owner 2 from the implementation/Ops team. Standalone Outline Agreements use the implementation owner only.

This document records known repository context, not unapproved V2 requirements. Update TBD items only from decisions made by the product owner.
