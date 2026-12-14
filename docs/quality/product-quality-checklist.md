# Connect Contracts V2 — Product Quality Checklist

Use this as a coverage guide, not as a product specification. Check a scenario only after exercising it or reviewing evidence. Record a question instead of inventing expected behavior. The first local review completed 1 of these 41 checklist items.

## Input & Boundary Testing (1/8)

- [ ] Excessively long text
- [ ] Empty fields or fields containing only spaces
- [ ] Special characters, emoji, and accents
- [ ] Negative numbers, zero, and extreme values
- [x] Invalid or excessively distant dates — tested a 100-year term; red 50-year validation observed. See QA-001 in `qa-findings.md`.
- [ ] Invalid combinations between fields
- [ ] Duplicate values
- [ ] Minimum and maximum limits

## Visual Edge Cases (0/7)

- [ ] Text overflow
- [ ] Long names in tables and cards
- [ ] Lists with hundreds of records
- [ ] Tables with no results
- [ ] Different viewport sizes
- [ ] 200% zoom
- [ ] Components with incomplete data

## Error States & Recovery (0/8)

- [ ] Connection failure
- [ ] Request timeout
- [ ] Save failure
- [ ] Invalid or interrupted upload
- [ ] Expired session
- [ ] Insufficient permission
- [ ] Data preserved after failure
- [ ] Recovery feedback and options

## Interaction & State Management (0/8)

- [ ] Double click on primary actions
- [ ] Back during a process
- [ ] Exit without saving
- [ ] Refresh during editing
- [ ] Two users editing simultaneously
- [ ] Dependencies between fields and steps
- [ ] Changes to already completed steps
- [ ] Loading, empty, success, and disabled states

## Heuristic Evaluation (0/10)

- [ ] Visibility of system status
- [ ] Match between system and the real world
- [ ] User control and freedom
- [ ] Consistency and standards
- [ ] Error prevention
- [ ] Recognition rather than recall
- [ ] Flexibility and efficiency of use
- [ ] Aesthetic and minimalist design
- [ ] Recognition and recovery from errors
- [ ] Help and documentation

## Connect Contracts domain probes

These are prompts to validate against approved product policy. They do not establish rules or thresholds:

- End date before start date: confirm contextual field feedback.
- 100-year duration: confirm policy; flag as unusual while policy is unresolved.
- 300-character supplier name: keep layout usable and full name accessible.
- Negative payment terms: confirm the intended validation rule.
- Supplier changes a clause already approved: confirm whether Legal approval must be revisited.
- Buyer changes contract after DAG approval: confirm approval snapshot behavior.
- Legal and supplier edit simultaneously: confirm versions and conflict handling.
- Internal comments visible to supplier: verify audience isolation.
- Signature handoff failure: preserve document and support a safe retry.
- Business Owner removed during review: confirm dependent review status.

For each scenario, capture the role, data, state, expected behavior source, actual behavior, reproducible steps, severity 0–4, evidence, and unresolved product question. Only use synthetic data in local or staging environments.
