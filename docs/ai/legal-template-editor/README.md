# Legal Template Editor

This folder is the source of truth for the Legal Template Editor Copilot Chat instructions. Users can work in a regular Microsoft Copilot Chat; they do not need access to a published custom agent. The latest workbook carries the complete instruction set on its `AI Instructions` sheet.

## Copilot

[Open Microsoft Copilot Chat](https://copilot.cloud.microsoft/)

## Files

- `SKILL.md` — canonical behavior, workbook rules, and clause research standards.
- `copilot-instructions-v2.6.0.md` — the complete instructions embedded in the workbook for workbook version 2.6.0.
- `prompts.md` — three suggested prompts with titles and exact messages for Copilot.
- `avatar.md` — retained design notes for the former custom-agent avatar. The Legal Workspace now uses the standard Copilot logo because it opens Copilot Chat.

## Sync checklist

When changing the workflow, update `SKILL.md` first, then regenerate `copilot-instructions-v*.md` from it. Update `prompts.md` and the `AI Instructions` sheet together. If the workbook version or schema changes, update the version gate and validation rules in the workbook, `SKILL.md`, and Copilot instructions. Keep the Copilot Chat URL in this README and the Legal Workspace button in sync.

The required Legal Templates workbook version is **2.6.0**, read from `Templates!N1`. Each Clause Library row declares one `Clause Section` (`Commercial Terms`, `SOW`, or `General Standard Terms`) that controls its default placement in generated contracts. Templates may be scoped to spend ranges and Agreement coverage (Framework or Direct Buying), in addition to Buyer Legal Entities and existing scope fields. Spend bounds are inclusive USD normalized total Contract Spend. Proposed clause wording researched from public sources must be clearly marked as a draft for Legal review and must include source links.
