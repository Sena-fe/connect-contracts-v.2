# DAG approval logic (runtime reference)

`src/data/dag-reference-data.json` is the executable catalogue for DAG rules. Each row defines its DAG sheet, rule identifier, spend bounds, zone/country condition, Collaboration Model, payment condition, entity/contract-type/question conditions, route mode, and ordered approver steps. `src/data/dag-category-mapping.json` maps category/subcategory pairs to the default DAG; Annual Pricing Policy = Yes routes an eligible purchase to Agro & Raw Materials.

## Resolution behavior

1. Resolve the DAG from the exact category/subcategory mapping, subject to the Agro Annual Pricing Policy override.
2. Require every rule condition to match: USD spend, geography, Collaboration Model, payment term, entity, Procurement Organization, contract type and applicable answer.
3. Select the most specific matching base route and append every matching additive rule. Additive rows preserve the selected base approvers. Rules sharing a step number run in parallel; different step numbers run sequentially.
4. Payment condition `>0` and `>0 Days` both mean payment days must be strictly greater than zero. Range conditions such as `0-90 Days; 91-119 Days` are inclusive at both ends.
5. An approver group is a role label, not a resolved user identity. The buyer selects platform users for each role before starting DAG; user profile based automatic identity matching is future work.

## Current DAG scope

The category map covers Procurement, Marketing, Leases & Rental, Agro & Raw Materials, UaaS, and Corporate Membership. All routes and overlays are data-driven in the JSON catalogue. Previously classified replacement rules were converted to additive overlays. Risk Management is an additive approver rule and has a separate eligibility gate for showing Risk Assessment Questions: configured commodity, USD spend of at least $1M, and GPO/GPO-Led; the gate does not depend on a user-facing ABI Risk Yes/No response. Annual Pricing Policy Yes selects Agro. Touch-Point Vendor Yes and Data Privacy Yes activate only their configured matching rules. Hedging rules are excluded.

## Guardrails and regression cases

The authoring flow's visible Category requirement only checks category and subcategory. Missing DAG route is reported independently with instructions to review the matching contract fields, and start is blocked until approval roles are resolved and assigned. Unit scenarios for common base routes, additive overlays, parallel stages, Agro routing and the $1M risk boundary live in `src/test/dag-approval.test.ts`. User-facing manual and Copilot checks are in `outputs/connect-contracts-dag-update/dag-and-copilot-test-scenarios.md`.
