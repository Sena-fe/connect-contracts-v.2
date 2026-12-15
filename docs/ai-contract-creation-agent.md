# Create contract drafts with Microsoft Copilot Chat

**Workbook and instruction version: 1.7.0**

Contract creation no longer depends on a private Connect Contracts Copilot agent. The latest Excel template contains the complete instructions and current master data, so a user can attach it to any Microsoft Copilot Chat they can access.

## User flow

1. Download the latest `bulk-contract-creation-template.xlsx` from Create contract with AI. If the user is continuing a specific draft, Connect prepares an Excel copy with that draft’s current details filled in.
2. Open Microsoft Copilot Chat and attach the workbook. Ask Copilot to read and follow the complete instructions in the workbook’s `AI Instructions` sheet. Attach a source contract document in Copilot too, when needed.
3. Copilot asks about missing required details, validates values against the workbook’s `Master Data`, and returns a completed `.xlsx` only after the user asks it to generate the file.
4. Return to Connect Contracts and upload that workbook. The app validates the version and fields, then creates draft contracts or updates the selected draft.

Connect cannot attach a locally downloaded workbook or source contract to Copilot automatically. The user attaches those files in Copilot Chat and uploads the returned workbook back into Connect.

## Version and source of truth

- `src/data/bulk-template-version.json` sets both the workbook and instruction version.
- `src/data/contract-creation-ai-instructions.md` is the canonical complete prompt. The TypeScript module exposes it with the current version, and the workbook generator inserts the same full content into `AI Instructions`.
- `scripts/generate-bulk-contract-template.mjs` creates the downloadable workbook and the plain-text instruction export from that source.
- `public/templates/bulk-contract-creation-template.xlsx` is the downloadable template asset.
- Template version is in `AI Instructions!B3`. The importer requires an exact match with the current version.

## Current contract types and category data

- The current workbook's Master Data is authoritative for Contract Type, Category and Subcategory values. Short-term is now shown as **Short Form**, and **Order Form** is available as a new type.
- An Order Form requires a Parent Agreement selected in Connect after import; Parent Agreement is not a workbook field.
- The obsolete **SD Kit** and **Secondary Packaging** indirect categories were removed from the current category master data. Do not use those values from older workbooks or remembered lists.

Do not restore the old private-agent link, avatar, or access-request button in this flow. Copilot opens at `https://copilot.cloud.microsoft/`.
