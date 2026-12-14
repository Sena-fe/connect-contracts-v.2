# Legal Template Editor

This folder is the source of truth for the Legal Template Editor agent in Microsoft Copilot. Legal users access this agent through Copilot; the Legal Workspace has no ChatGPT option.

## Copilot

[Open the Legal Template Editor agent in Copilot](https://m365.cloud.microsoft/chat/?titleId=T_8aa4684b-e201-7213-3ba7-ec0636e4623a&source=embedded-builder)

## Files

- `SKILL.md` — canonical behavior, workbook rules, and clause research standards. Copy its current instructions into the Copilot agent when the skill changes.
- `copilot-instructions-v2.2.0.md` — the ready-to-paste Copilot instructions for workbook version 2.2.0.
- `prompts.md` — three suggested prompts with titles and exact messages for Copilot.
- `avatar.md` — visual direction and source prompt; `assets/` contains both original avatar variants. The v2 image is the preferred Copilot profile and Legal Workspace button image.

## Sync checklist

When changing the agent, update `SKILL.md` first, then copy its matching instructions into Copilot. Update `prompts.md` and Copilot conversation starters together. If the workbook version or schema changes, update the version gate and validation rules in the workbook, `SKILL.md`, and Copilot instructions. Keep the Copilot URL and v2 avatar in this README and the Legal Workspace button in sync.

The required Legal Templates workbook version is **2.2.0**, read from `Templates!J1`. Templates may be scoped to Buyer Legal Entities. Proposed clause wording researched from public sources must be clearly marked as a draft for Legal review and must include source links.
