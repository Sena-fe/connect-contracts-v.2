# Create contract drafts with Microsoft Copilot Chat

**Workbook and instruction version: 2.6.0**

Contract creation no longer depends on a private Connect Contracts Copilot agent. The latest Excel template contains the complete instructions and current master data, so a user can attach it to any Microsoft Copilot Chat they can access.

## User flow

1. Download the latest `bulk-contract-creation-template.xlsx` from Create contract with AI. If the user is continuing a specific draft, Connect prepares an Excel copy with that draft’s current details filled in.
2. Open Microsoft Copilot Chat and attach the workbook. Ask Copilot to read and follow the complete instructions in the workbook’s `AI Instructions` sheet. Attach a source contract document in Copilot too, when needed.
3. Copilot asks about missing required details, drafts Scope & Deliverables for user review, adapts selected standard clause wording, validates the workbook’s `Master Data`, uses one selected contract language (English, Portuguese or Spanish), completes the Direct Procurement assessment for Directs, and returns a completed `.xlsx` as soon as required and applicable fields are confirmed.
4. Return to Connect Contracts and upload that workbook. The app validates the version and fields, then creates draft contracts or updates the selected draft.

Connect cannot attach a locally downloaded workbook or source contract to Copilot automatically. The user attaches those files in Copilot Chat and uploads the returned workbook back into Connect.

## Version and source of truth

- `src/data/bulk-template-version.json` sets both the workbook and instruction version.
- `src/data/contract-creation-ai-instructions.md` is the canonical complete prompt. The TypeScript module exposes it with the current version, and the workbook generator inserts the same full content into `AI Instructions`.
- `scripts/generate-bulk-contract-template.mjs` creates the downloadable workbook and the plain-text instruction export from that source.
- `public/templates/bulk-contract-creation-template.xlsx` is the downloadable template asset.
- `scripts/generate-bulk-contract-template.mjs` regenerates the workbook from the canonical prompt and master data. Do not hand-edit the generated workbook.
- Template version is in `AI Instructions!B3`. The importer requires an exact match with the current version.
- Confirmed clause-based and standalone obligation suggestions can be entered in the numbered `Obligation N …` columns. Connect carries them with the draft and registers them as tracked obligations after execution; an accountable owner can be selected/confirmed against the platform directory in Connect.
- Version 2.1.0 adds a `Pricing Table` worksheet, `Parent Agreement CWID`, `Scope & Deliverables`, standard clause wording fields, and workbook validation for pricing rows. Pricing rows reference the physical row number of the matching contract on `Contract Creation` and are imported only when that row has `Include Pricing Table = Yes`.
- The AI starts from a plain-language summary, can derive a proposed Scope & Deliverables from confirmed source details, and must ask the user to confirm or edit it. It presents standard clauses as one checklist, adapts their existing Master Data wording and writes the confirmed wording into the matching clause text column. Custom clauses are for terms outside the standard library; the importer rejects a custom clause that duplicates a listed standard clause.
- For SOW, Amendment and Order Form, the AI asks for the Parent Agreement CWID. If unknown, it leaves the field blank and directs the user to select the parent in Connect. Contract name is system-generated and is not provided by the AI.
- Buyer Legal Entity fields are optional in Excel. The AI leaves them blank when unknown so the user can complete them in Connect.
- An enabled Pricing Table with no line items remains valid. Connect shows a reminder before Word download or DAG; the buyer can open the table to fill it or explicitly continue. It is not a blocker.
- Compliance and Risk questions are asked as grouped lists. Contextual questions should be omitted when clearly inapplicable; inferred answers must include a reason and be confirmed by the user.
- Once required and applicable values are confirmed and the preflight checks pass, the assistant returns the `.xlsx` automatically. It should explain how to download a copy from Excel for the web and upload it into Connect Contracts.
- If every country in a zone applies, the AI records the Zone and leaves Country blank. A subcategory must match its Category on the same Master Data mapping row.
- Business Owner and obligation accountable-owner fields use email addresses. The prototype resolves emails matching its demo user directory; unknown addresses stay attached to the draft for confirmation in Connect.
- Obligation date inputs vary by cadence: One-time and Annual use Due Date; Weekly, Monthly and Quarterly use Start Date; Semi-annual uses Due Date plus Second Due Date. Use Excel date cells or unambiguous `YYYY-MM-DD` / `DD/MM/YYYY` dates inside the contract term.
- Drafts imported from the Copilot-assisted Excel flow receive `createdWithCopilot` metadata, a visible Copilot marker and a **Created with Copilot** Contracts quick filter.
- Spend and Payment Terms obligations are tracked commitments; any email or calendar reminders configured for them are notification settings attached to the obligation. The workbook's Master Data includes the `Spend commitment` type.
- When clause wording contains a recurring cadence such as weekly, monthly, quarterly, semi-annual or annual, Connect suggests a linked obligation during Template Generation. It is on by default, can be disabled per clause, and registers after execution only if still enabled. Copilot creates supported obligation rows automatically, tells the user what it created and allows them to ask for removal. A cadence word alone is not a commitment. Before execution, the imported obligation is a draft suggestion attached to the contract.
- Infer the first due date from Effective Date and cadence unless the clause gives a specific deadline. Infer responsible party from who must perform; use a source contact email for Supplier work or the Business Owner/contract owner email for Buyer work. Ask only if an essential owner email is unavailable. Set priority from urgency, risk and impact, otherwise Normal. Connect validates dates against the contract term and resolves platform email addresses.
- “One-off” duplicates One-time, so it is removed from the frequency list. “Milestone” describes a dated deliverable, not a recurrence cadence. Fortnightly is no longer offered for new obligations; existing Fortnightly records remain readable and editable. Weekly, Monthly, Quarterly, Semi-annual and Annual recurring occurrences are created through the contract end date when each occurrence is completed or its evidence is accepted. Semi-annual tracks two due dates per year. Reminder defaults are enabled automatically: Weekly 2 days before, One-time and Monthly 7 days before, and Quarterly/Semi-annual/Annual 45 days and 7 days before. The application stores reminder records; email/calendar delivery is still simulated and there is no live notification scheduler.

## Current contract types and category data

- The current workbook's Master Data is authoritative for Contract Type, Category and Subcategory values. Short-term is now shown as **Short Form**, and **Order Form** is available as a new type.
- Version 2.7.0 removes the undefined Term Structure assessment field, renames the Incoterm label, and aligns the Pelotas 1 assessment controls. Version 2.6.0 added bilingual source/secondary-language drafting (Portuguese or Spanish) and the Pelotas 1 Direct Procurement assessment. The assessment reuses the contract's location, duration, extension, spend, payment and rebate fields, then captures only procurement-specific criteria. It does not import the separate Pelotas 2 Risk Assessment. Direct score boundaries for exactly three years and the overlapping tolerance ranges stay visibly unresolved.
- SOW, Amendment and Order Form use the optional `Parent Agreement CWID` field; a known CWID is imported as the parent link, and an unknown one is selected in Connect after import.
- The obsolete **SD Kit** and **Secondary Packaging** indirect categories were removed from the current category master data. Do not use those values from older workbooks or remembered lists.

Do not restore the old private-agent link, avatar, or access-request button in this flow. Copilot opens at `https://copilot.cloud.microsoft/`.
