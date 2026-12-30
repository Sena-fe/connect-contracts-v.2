# Suggested prompts

Use these example requests in a regular Microsoft Copilot Chat after attaching the latest workbook. Copilot must first read the complete prompt in the workbook's `AI Instructions` sheet.

## Update a Legal template

I attached the latest Connect Contracts Legal Templates workbook. Read and follow the complete Copilot Chat prompt in its AI Instructions sheet. Verify `Templates!N1` is `2.6.0` before editing. Help me make this change: [describe contract type, category, zone/country, Collaboration Model, Buyer Legal Entity, Agreement coverage (Framework or Direct Buying), inclusive minimum and maximum USD spend limits, ordered Clause IDs, Clause Section for each library clause, questions, answer types/options, and answer-to-clause rules]. Use only current Master Data values, preserve unrelated data and wording, validate the result, and return the updated `.xlsx` for Legal review and import.

## Review the Clause Library

Review the Clause Library in my attached workbook for the change I describe: [describe the clause or issue]. Read the full prompt in AI Instructions and verify `Templates!N1` is exactly `2.6.0`. Check current Master Data scopes and category hierarchy, spend ranges, Agreement coverage, Clause IDs, Clause Section values, standard/fallback wording and every template or question-rule reference. Summarize conflicts or missing decisions before editing.

## Draft a researched clause

Help me draft a new clause about [topic] for [jurisdiction and contract context]. Research reliable legal sources on the web and provide one proposed Standard wording plus two fallback alternatives with different levels of protection. Explain when each option may fit, link the sources, identify the jurisdiction and research date, and mark all wording as a proposal for Legal review. If I ask to add it to the workbook, first follow the AI Instructions prompt and verify `Templates!N1` is `2.6.0`. Preserve the schema and ask which Template ID, Buyer Legal Entity, spend range, Agreement coverage, Question ID/answer rule, and Clause ID should use it when those mappings are missing.
