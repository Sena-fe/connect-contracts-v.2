# Connect Contracts V2 — QA findings

Updated: 2026-12-07

## Scope and evidence

Reviewed the current V2 checkout at `2026-11-24/gut/connect-contracts/work/connect-contracts-sync-20261201`, repository guidance (`AGENTS.md`, `PRODUCT.md`, `DESIGN.md`), recent Codex conversations on DAG approvals, amendments, supplier review, and task bugs, and the current local working-tree diff.

At first inspection, the checkout had uncommitted edits in six tracked files and one untracked component; those were preserved. At the final status check, `PaymentTiersEditor.tsx` was also modified and the QA docs folder created in this task was untracked; I did not edit application source. Impeccable's installed `harden.md` playbook was read, but its runner could not start because the Windows engine download failed certificate revocation validation, including on retry with elevated access. `bun` is unavailable. The app did start with `npm run dev -- --host 127.0.0.1` after retrying with elevated access, on port 8081. The local browser review covered the Contract setup date boundary with synthetic demo data and the visible header/preview logo. Vite logged missing `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, so supplier and clause-library states that depend on Supabase remain unreviewed. During a later Agent Browser evidence pass, Vite's HMR displayed a parse error in `AuthoringWorkspace.tsx` at line 177823 after a file update; I had not edited that file, so I stopped UI exploration and kept the overlay as environment evidence. The pass did not cover all 41 checklist items. In the isolated CUA session, the demo draft was restored and saved. The separate Agent Browser session was closed after the HMR error. Vercel Agent Browser 0.45.0 and its `agent-browser`, `core`, and `dogfood` skills were installed; OpenAI Playwright and Impeccable were already installed.

## Product rules carried forward

- Contract authoring, negotiation, approvals, and signatures rely on immutable snapshots and explicit gates; executed seed records remain immutable.
- Demo lifecycle records and procurement metadata are session-only. Preserve simulated behavior and never imply persistence.
- Prototype actions must not send real emails, execute contracts, or affect production.
- V2 resolves required DAG roles from the selected reference rule and request inputs. The buyer assigns platform users to those roles before starting DAG; no person-to-band mapping is supplied by the reference data.
- Supplier and clause libraries use Supabase. Never expose service credentials in client code.
- Prior discussions identify dynamic DAG timing as a product concept to deliberate on. Do not encode new partial-approval semantics without product-owner approval.

## Confirmed findings

### QA-001 — Unapproved 50-year contract date limit

- Severity: 2 (minor, pending policy confirmation); confidence: high that the behavior exists, pending product decision on the limit.
- Evidence: In the local `Contract setup` draft, setting an effective date of 2026-12-07 and an end date of 2126-12-07 displayed a red message that dates must be no more than 50 years ahead. The form rejected the 100-year example. The relevant local validation is in `src/data/contracts.ts` lines 683–690.
- Expected: The supplied QA brief says to verify a 100-year contract duration against business policy and flag it as unusual. It does not define a maximum. `PRODUCT.md` also does not define this limit.
- Actual: The current uncommitted implementation marks the date range invalid with a 50-year red validation message. Clicking `Done` still saved the draft; stage completion remains unverified because this demo also lacks required supplier and legal answers.
- Recommendation: Confirm whether 50 years is an approved procurement/legal rule. If it is not, replace the hard block with an atypical-duration warning and preserve the user's ability to continue; if it is approved, record the rule in product context and keep the validation.
- Safe-state check: Restored the demo draft's original dates (2026-12-01–2027-11-30), original name (`Demo · Contract setup`), clicked `Done`, and confirmed “All changes saved”. No external action occurred.
- Screenshot: The rendered 100-year validation state was captured in this review conversation on 2026-12-07; that exact frame could not be exported. A baseline screenshot is saved at `evidence/contract-setup-baseline.png`.

### QA-002 — Broken One Connect logo asset in local UI

- Severity: 1 (cosmetic); confidence: high for the local run.
- Evidence: On both the home page and Contract setup, the header rendered a broken-image indicator alongside the `One Connect` alt text. The same issue appeared in the contract preview. Observed in the local browser at `http://127.0.0.1:8081/`.
- Expected: The brand image loads, or a deliberate text fallback renders without a broken-image indicator.
- Actual: The browser displays its broken-image icon.
- Recommendation: Check the asset URL against the Vite base path and make the local and `/v2/` asset paths resolve. Keep the alt text as the fallback.
- Screenshot: Visible in the local authoring capture at `evidence/contract-setup-baseline.png`.

## Evidence files

- `evidence/contract-setup-baseline.png` — local Contract setup before testing.
- `evidence/contract-setup-session-entry.png` — isolated Agent Browser session entry state.
- `evidence/vite-hmr-parse-error.png` — Vite overlay that interrupted the later evidence pass; not classified as a product defect.

## Hypotheses to verify in the app

These are review targets, not confirmed defects:

| Area | Scenario | Expected behavior to confirm | Severity |
|---|---|---|---|
| Authoring dates | End date before start date; invalid or far-future dates | Contextual field feedback and draft preservation. A hard maximum remains unapproved pending QA-001. | 2 |
| Commercial terms | Negative/zero/very large payment values; empty and whitespace-only input | Invalid values are blocked or explained under approved policy; do not infer the zero-value semantics. | 2 |
| Reviewer identities | 300-character names, long email, emoji/accents, duplicate contacts | Layout remains usable; duplicate policy is explicit or raised as a product question. | 2 |
| Review comments | Attempt to expose an internal-only comment to supplier view | Visibility follows role and audience; no internal content leaks. | 0 |
| Approvals | Buyer edits content after DAG approval; Legal or supplier changes an already reviewed clause | Snapshot/version and approval status remain coherent; reapproval policy requires product decision if undocumented. | 0 |
| Concurrent editing | Supplier and Legal edit the same draft | Changes are not silently overwritten; conflict behavior and versioning are visible. | 1 |
| Send/retry | Double click, simulated failure, or retry during supplier invitation | No duplicate side effects; draft and entered data remain available. Real communication must remain disabled in this prototype. | 1 |
| Layout | Narrow viewport, 200% zoom, empty and long-data tables | Controls remain reachable, labels readable, overflow handled, and empty states actionable. | 2 |

Severity scale (Nielsen): 0 no problem, 1 cosmetic, 2 minor, 3 major, 4 catastrophic/blocking.

## Pending

- Continue one flow at a time with synthetic records and export screenshots/video through Agent Browser when useful.
- Re-run Impeccable Hardening after resolving the engine download certificate issue.
- Continue the remaining checklist scenarios; do not infer coverage from this single boundary review.
- Review the dirty working-tree edits with their author before using them as the basis for new fixes.

## Amendment evolution and linked OLA synchronization — source review (2026-12-18)

This is a source-only review of the requested workflow; no UI execution or amendment mutation was performed.

### Confirmed source behavior and gap

- Severity: 3 (major workflow/data-consistency gap); confidence: high for the inspected code.
- `src/lib/contract-changes.ts` stores `before` and proposed `terms` snapshots. Applying the change requires both Legal and Procurement approvals, signature for an amendment, and an effective date no later than `DEMO_AS_OF`.
- `src/data/contracts.ts` overlays an applied amendment's terms onto the original repository contract and increments its version. The original can therefore show its current terms after application, while the saved change keeps its before/after data.
- No linked OLA update is performed in `applyContractChange` or `RequestContext.activateContractChange`. `OutlineAgreement.amendmentSync` is only a `'Required'` flag; it does not identify changed values, store a before/after OLA snapshot, or represent an approval decision.
- The contract detail Activity tab renders `ContractAuditWorkspace`; no dedicated spend/term evolution view was observed in that tab. The Contracts table's sub-agreement rows do not yet show amendment deltas.
- A separate `RepositoryAmendment` state path exists in `src/data/contracts.ts`; its current transition records review status and activity but does not represent signed execution or apply terms. It should not be treated as the same state machine as `ContractChange` without consolidation.

### Product questions before implementation

- The user's desired timing is clear for applying an amendment after approval and signature; whether a signed amendment with a future effective date should update current terms immediately or remain scheduled until that date is not defined in the product rules.
- If several OLAs are linked, it is not defined how an increase in contract value is allocated among them. Copying the amended contract total to every OLA could overstate aggregate purchasing authority.
- The user asked for approval before automatically updating affected OLA fields, but the exact approver and whether this reuses the existing OLA DAG/SAP update flow are not yet specified.

### Proposed safe flow for owner review

1. Keep the original contract's currently effective values unchanged while an amendment is Draft, In review, Approved-but-not-signed, or signed with a future effective date.
2. After required approval and signature (and at the effective date), apply the new contract terms as a new version. Retain an immutable snapshot per amendment and calculate spend delta and duration delta from the prior version.
3. Show an evolution timeline in Contract Activity and show each amendment's spend/time delta in the sub-agreement row. Present spend as original amount + net amendments = current amount, so the original total is never counted twice.
4. For each linked OLA, create a pending update containing only fields changed by the signed amendment (end date, approved value change, payment terms). Show a before/after diff for the contract owner to approve, retain OLA history, and route approved updates through the existing OLA/SAP update path. Do not copy the entire contract total to multiple OLAs without an explicit allocation rule.
5. In the prototype, show an in-product pending-update state only; do not send external email.

No checklist item was marked complete: this review did not exercise the workflow in the UI.
