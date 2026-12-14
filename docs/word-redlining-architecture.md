# Word redlining: product flow and architecture

This document records the approved prototype behavior for editing a contract in Connect, exporting it to Microsoft Word, receiving the buyer-reviewed supplier copy, and moving the resulting version through DAG approval and signature.

## Product decisions

- Word exchange uses editable `.docx` files. PDF is not part of this workflow.
- Downloading a Word file means a copy may be circulating outside Connect. The buyer sees an acknowledgement before the download. Each export is recorded as a versioned comparison baseline.
- Contract Redlining also offers the same Word download. Sending to the supplier first confirms the exact draft, then lets the buyer choose Connect or Word.
- The Connect path keeps negotiation comments and proposals in the shared document.
- The Word path asks the buyer to upload the returned `.docx` and choose which recorded export the supplier reviewed. The system compares the returned file with that exact export. Track Changes is not required.
- Differences are classified as modified, removed, or added clauses, then loaded as supplier proposals in the existing Shared Document workspace. The buyer resolves them there with the existing Agree, Counterproposal, and Assign to actions; unchanged clauses remain in the document and do not create decision items. The upload dialog only collects the file and selected baseline, then navigates directly to Shared Document.
- When a returned clause or DOCX metadata changes structured data, Agree opens a confirmation step even when the value was detected automatically. The buyer can correct it before accepting. The confirmation covers payment days, committed value and currency, effective/end dates, supplier, legal entities, agreement type, contract name, parent agreement, governing law, value basis, payment due date basis, payment run frequency, payment structure and tiers, term type, renewal period and limit, notice period, and pricing table rows. The same decision updates the authoring fields and the document content. Date validation preserves a valid agreement period. No external AI extraction is assumed in this prototype.
- The editable DOCX includes a compact contract-details block for values that have structured authoring fields. The parser maps these details back to those fields and uses the confirmation step before applying changes. Contract Setup data that is not part of the generated agreement (for example category, zone, owner, cost center, supporting evidence and compliance answers) is not inferred from a Word return; it remains unchanged.
- A clause with an open supplier or Legal discussion remains editable. Before the buyer edits a field while the supplier is reviewing, Connect warns that the shared document is an earlier version. Saving the task asks for confirmation, creates a new version, closes the active review round, preserves its comments and decisions in history, and requires the buyer to share the new version to continue. A buyer counterproposal becomes the current clause wording and appears in the next Word export while remaining pending supplier acceptance.
- New clauses require the buyer to assign resolution to Buyer or Legal. Connect suggests a title; if it cannot, the clause is named “Custom clause” until the buyer edits it.
- Legal controlled clauses are compared with the current legal standard and every approved fallback. An exact match to any approved wording does not require a new Legal decision. A deviation or removal requires Legal approval.
- The buyer may share or download a version with legal deviations after acknowledging the warning. Acknowledgement is recorded against that exact version; later legal edits require a new acknowledgement.
- A download creates an external-copy state. The preview remains available as the last Connect version and is labelled as potentially out of date. A warning appears when the buyer next edits contract content. The buyer may suppress that edit warning for this contract; the external-copy state remains visible.
- Legal can review and approve in DAG while supplier redlining is still open. If Legal does not approve, Legal submits comments in the platform review. Legal approval refers to the version reviewed and becomes stale if legal controlled wording changes.
- Supplier redlining, Legal comments, buyer decisions, exports, uploads, acknowledgements, and approval decisions remain in contract history. Prototype behavior is simulated and session-only.

## Lifecycle diagram

```mermaid
flowchart TD
    A[Buyer edits contract in Connect] --> B{Legal clause matches standard
or an approved fallback?}
    B -- Yes --> D[Version may be shared]
    B -- No --> C[Show legal deviation warning
and record buyer acknowledgement]
    C --> D
    D --> E{Review channel}
    E -- Connect --> F[Supplier reviews the shared document]
    E -- Word --> G[Export editable DOCX
and save an immutable version snapshot]
    F --> H[Buyer resolves supplier proposals
in the shared document]
    G --> I[Buyer uploads returned DOCX]
    I --> J[Buyer selects the export
the supplier reviewed]
    J --> K[Compare returned file
against the selected snapshot]
    K --> H[Buyer reviews proposals
and confirms structured fields in Shared Document]
    H --> N[Create candidate Connect version]
    N --> O[Compare legal controlled clauses
with standard and all approved fallbacks]
    O --> P{Any deviation or removal?}
    P -- No --> Q[No new Legal decision]
    P -- Yes --> R[Legal reviewer can act in DAG
while supplier redlining remains open]
    R --> S{Legal approves?}
    S -- Yes --> T[Legal approval recorded
against candidate version]
    S -- No --> U[Legal comments in platform review]
    U --> V[Buyer updates and resubmits version]
    V --> N
    Q --> W[Supplier review resolved]
    T --> W
    W --> X{All required approvals and
final review for this version complete?}
    X -- No --> N
    X -- Yes --> Y[Enable signature]
```

## System boundaries

```mermaid
flowchart LR
    UI[Authoring and Redlining workspace] --> VER[Version registry]
    UI --> DOCX[DOCX export and import]
    DOCX --> SNAP[Immutable export snapshots]
    DOCX --> DIFF[Clause comparison]
    SNAP --> DIFF
    DIFF --> SHARED[Existing Shared Document review]
    SHARED --> CAND[Candidate Connect version]
    CAND --> POLICY[Legal wording policy]
    POLICY --> BASE[Legal standard and fallback set]
    POLICY --> DAG[Legal decision in DAG]
    CAND --> DAG
    CAND --> BUYERS[Rule-selected DAG approvers]
    VER --> HISTORY[Activity and version history]
    DIFF --> HISTORY
    DAG --> HISTORY
    BUYERS --> HISTORY
    HISTORY --> SIGN[Signature readiness]
```

## Version and diff records

Each Word export stores an export ID, contract version, export time, clause count, and a copy of the contract content used to create the file. An upload stores its file name, upload time, selected export ID, parsed sections, and proposed changes. The comparison seeds the existing Shared Document review session; it does not open a separate diff-review modal. Only changed clauses become proposal items.

Each proposed change stores its type, clause name, original text, returned text, buyer decision, resolution owner, and Legal review state. Shared Document actions update the current Connect draft and the Word import record. Accepted wording and buyer counterproposals update the working clause; structured-field changes require buyer confirmation. An unresolved supplier/Legal proposal remains visible while the buyer can edit the draft. The edit warning and save confirmation make clear that the supplier is still reviewing the prior version; confirming saves a new version and requires re-sharing before redlining can continue.

## Conflict, approval, and signature rules

- Every upload is compared with the export selected by the buyer, never implicitly with the latest export.
- Re-exporting does not revoke older files that may already be circulating. The buyer can select the older export when uploading a return.
- A Word field change is applied to the saved draft only after the buyer confirms the proposal in Shared Document. When a value cannot be parsed reliably, the confirmation starts empty for that value and the buyer must enter it; the product never silently guesses.
- Structured Word fields are represented in the DOCX as readable agreement details. This makes the prototype comparison reliable for Connect-generated documents; supplier-authored documents without these details are still compared at clause level and need manual field confirmation where a structured impact is identified.
- Connect edits after an export show a conflict warning. Suppressing the warning does not mark an external copy current or update the export snapshot.
- Legal comparison checks the clause against the approved standard and all approved fallback texts. Matching any one of them is in policy. Governing law remains a contract field and is excluded from template-deviation detection.
- New clauses are explicitly routed to Buyer or Legal by the buyer. Legal-owned additions require Legal review; Buyer-owned additions remain in the commercial review path.
- Legal decisions are tied to the exact candidate version. A later change to a legal controlled clause invalidates that decision and returns it to pending.
- Other DAG approvals retain the established DAG reset rules. Signature requires supplier redlining to be resolved and all required approvals to be complete for the final contract version.
- The prototype does not send external email or execute signatures. It records simulated actions in the local session.

## Prototype scope and limitations

The initial implementation creates and reads DOCX files in the browser using the existing local prototype patterns. The comparison is paragraph and clause based, not a full Microsoft Word tracked-change engine. Exported documents carry Connect heading styles so the returned document can be segmented. If a returned file loses those headings or cannot be parsed, the buyer receives a recoverable message and can upload another editable DOCX.

The flow is session-only. A production implementation will need durable document storage, malware scanning, access controls, retention policy, and server-side version comparison before real supplier documents are exchanged.
