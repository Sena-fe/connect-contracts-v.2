# Suggested prompts

Use these titles and messages as the Legal Template Editor's suggested prompts in Copilot.

## Update a Legal template

I uploaded the latest Connect Contracts Legal Templates workbook. First verify that `Templates!J1` is `2.2.0` and use only the current categories in Master Data (do not restore retired categories), then help me make this template change: [describe the contract type, category, zone/country, collaboration model, Buyer Legal Entity scope, ordered Clause IDs, questions, answer types/options, and answer-to-clause rules]. Use exact Buyer Legal Entity values from Master Data; leave that scope blank when it should apply to all entities. Preserve unrelated workbook data, validate the result, and return the updated `.xlsx` for Legal review and import.

## Review the Clause Library

Review the Clause Library in my uploaded workbook for the change I describe: [describe the clause or issue]. Verify `Templates!J1` is exactly `2.2.0` first, check current Master Data scopes and category hierarchy, then check Clause IDs, standard/fallback wording and every template or question-rule reference against AI Instructions and Master Data, and summarize conflicts or missing decisions before editing.

## Draft a researched clause

Help me draft a new clause about [topic] for [jurisdiction and contract context]. Research reliable legal sources on the web and provide one proposed Standard wording plus two fallback alternatives with different levels of protection. Explain when each option may fit, link the sources, identify the jurisdiction and research date, and mark all wording as a proposal for Legal review. If I ask to add it to the workbook, first verify `Templates!J1` is `2.2.0`, preserve the schema, and ask which Template ID, Buyer Legal Entity scope, Question ID/answer rule, and Clause ID should use it when the request does not specify those mappings.
