import { DEMO_AS_OF, newObligation, obligationStatus, obligationReminderOffsets, resolvePlatformUserEmail, clausePlainText, type AuthoringDraft, type ObligationRecord, type SignaturePacket } from "@/data/contracts";

/** Clause keyword → obligation registered when a contract is executed. */
const RULES: { match: RegExp; type: string; detail: string; party: string; frequency: string; months: number }[] = [
  { match: /service level|sla/i, type: "SLA report", detail: "Report service-level performance against agreed targets", party: "Supplier", frequency: "Monthly", months: 1 },
  { match: /insurance/i, type: "Insurance certificate", detail: "Provide current certificate of insurance", party: "Supplier", frequency: "Annual", months: 1 },
  { match: /data protection|privacy|gdpr/i, type: "Data", detail: "Confirm data processing safeguards and sub-processor list", party: "Supplier", frequency: "Annual", months: 3 },
  { match: /audit/i, type: "Audit", detail: "Schedule contractual audit right review", party: "Buyer", frequency: "Annual", months: 6 },
  { match: /payment|invoice/i, type: "Payment", detail: "Pay approved invoices within agreed payment terms", party: "Buyer", frequency: "Monthly", months: 1 },
];

function addMonths(date: string, m: number) {
  const d = new Date(`${date}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + m); return d.toISOString().slice(0, 10);
}
function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10);
}

export type TemporalObligationHint = { type: string; detail: string; party: 'Buyer' | 'Supplier'; frequency: string; months: number; days?: number };

/** Detect recurring cadence stated in clause wording. Suggestions are optional and can be declined per clause. */
export function temporalObligationHint(name: string, text: string): TemporalObligationHint | null {
  const wording = `${name} ${clausePlainText(text)}`.toLocaleLowerCase().replace(/\[[^\]]*\]/g, ' ');
  let frequency = '';
  let months = 0;
  let days: number | undefined;
  const semiAnnual = /\b(semi[- ]annual(?:ly)?|twice (?:a|per) year|every six months?)\b/.test(wording);
  const quarterly = /\b(quarterly|every quarter|each quarter|per quarter)\b/.test(wording);
  const monthly = /\b(monthly|every month|each month|per month|once a month)\b/.test(wording);
  const annual = !semiAnnual && /\b(annually|annual|yearly|every year|each year|per year)\b/.test(wording);
  const weekly = /\b(weekly|every week|each week|per week)\b/.test(wording);
  if ([semiAnnual, quarterly, monthly, annual, weekly].filter(Boolean).length !== 1) return null;
  if (semiAnnual) { frequency = 'Semi-annual'; months = 6; }
  else if (quarterly) { frequency = 'Quarterly'; months = 3; }
  else if (monthly) { frequency = 'Monthly'; months = 1; }
  else if (annual) { frequency = 'Annual'; months = 12; }
  else if (weekly) { frequency = 'Weekly'; days = 7; }
  else return null;

  const type = /rebate/.test(wording) ? 'Rebate'
    : /price review|price adjustment|pricing review/.test(wording) ? 'Price review'
      : /insurance/.test(wording) ? 'Insurance certificate'
        : /payment|invoice/.test(wording) ? 'Payment'
          : /sla|service level/.test(wording) ? 'SLA report'
            : /security|cyber/.test(wording) ? 'Security'
              : /data|privacy|gdpr/.test(wording) ? 'Data'
                : /quality/.test(wording) ? 'Quality'
                  : /audit/.test(wording) ? 'Audit'
                    : /confidentiality|nda/.test(wording) ? 'Confidentiality'
                      : /report/.test(wording) ? 'Status report'
                        : 'Deliverable';
  const party: 'Buyer' | 'Supplier' = /payment|invoice|audit|price review|pricing review/.test(wording) ? 'Buyer' : 'Supplier';
  return { type, detail: `${name}: complete the commitment stated in this clause`, party, frequency, months, ...(days ? { days } : {}) };
}

/** Obligations to register when a packet becomes Executed. Returns [] if the contract already has obligations or isn't executed.
 *  Due dates count from the later of signing and the contract start, so nothing falls due before the term begins. */
export function obligationsFromExecution(packet: SignaturePacket, existing: ObligationRecord[], end: string, contractStart = "", draft?: AuthoringDraft): ObligationRecord[] {
  if (packet.status !== "Executed") return [];
  const hasExisting = existing.some(o => o.contract.id === packet.contractId);
  const signed = packet.executionDate ?? DEMO_AS_OF;
  const start = /^\d{4}-\d{2}-\d{2}$/.test(contractStart) && contractStart > signed ? contractStart : signed;
  const contract = { id: packet.contractId, title: packet.title, supplier: packet.supplier, start, end, stage: "Active" as const };
  const documentClauses = [...packet.document, ...(draft?.rebateTerms ? [{ id: 'commercial-rebate', name: 'Rebate', text: `Rebate frequency ${draft.rebateTerms.frequency}` }] : [])];
  const optedOut = new Set(draft?.autoObligationOptOutClauseIds ?? []);
  const matched = documentClauses.flatMap(clause => {
    if (optedOut.has(clause.id)) return [];
    const temporal = temporalObligationHint(clause.name, clause.text);
    const rule = temporal ?? RULES.find(r => r.match.test(clause.name));
    return rule ? [{ rule, clause }] : [];
  }).filter((x, n, all) => all.findIndex(y => y.clause.id === x.clause.id || y.clause.name === x.clause.name) === n)
    .filter(({ rule, clause }) => !(draft?.obligationSuggestions ?? []).some(suggestion => suggestion.type.toLocaleLowerCase() === rule.type.toLocaleLowerCase() && suggestion.clauseName?.trim().toLocaleLowerCase() === clause.name.trim().toLocaleLowerCase()));
  const items = matched;
  const generated: ObligationRecord[] = (hasExisting ? [] : items).map(({ rule, clause }, n) => {
    const due = 'days' in rule && rule.days ? addDays(start, rule.days) : addMonths(start, rule.months);
    const o = newObligation(`O-${packet.contractId}-${n + 1}`, contract);
    return {
      ...o, type: rule.type, detail: rule.detail, clauseRef: clause.name, party: rule.party, frequency: rule.frequency,
      owner: packet.owner, reviewer: packet.owner, due, originalDue: due, ...(rule.frequency === 'Semi-annual' ? { startDate: due } : ['Weekly','Fortnightly','Monthly','Quarterly'].includes(rule.frequency) ? { startDate: start } : {}), status: obligationStatus(due, null),
      reminders: (o.reminders ?? []).map(reminder => ({ ...reminder, title: `${rule.type} due date`, date: due, offsets: obligationReminderOffsets(rule.frequency), recipients: [packet.owner].filter(Boolean), enabled: true })),
      events: [{ sequence: 1, at: signed, actor: "Connect", action: "Obligation registered", note: `From executed clause "${clause.name}"` }],
    };
  });
  const clauseAlerts = (draft?.clauses ?? [])
    .filter(clause => clause.alert && packet.document.some(item => item.id === clause.id || item.name === clause.name))
    .map(clause => ({ id: clause.id, name: clause.name, alert: clause.alert!, source: 'clause' as const }));
  const structuredAlerts = [
    ...(draft?.spendAlert ? [{ id: 'contract-spend', name: 'Contract Spend', alert: draft.spendAlert, source: 'spend' as const }] : []),
    ...(draft?.paymentTermAlert ? [{ id: 'payment-terms', name: 'Payment Terms', alert: draft.paymentTermAlert, source: 'payment' as const }] : []),
  ];
  const alerts = hasExisting ? [] : [...clauseAlerts, ...structuredAlerts];
  let nextIndex = generated.length;
  for (const clause of alerts) {
    const alert = clause.alert!;
    const due = alert.date;
    const validDue = /^\d{4}-\d{2}-\d{2}$/.test(due) && due >= start && (!end || due <= end);
    if (!validDue) continue;
    const name = clause.name.toLowerCase();
    const type = clause.source === 'spend' ? 'Spend commitment' : /rebate/.test(name) ? "Rebate"
      : /payment|invoice/.test(name) ? "Payment"
        : /insurance/.test(name) ? "Insurance certificate"
          : /security|cyber/.test(name) ? "Security"
            : /data|privacy|dpa/.test(name) ? "Data"
              : /sla|service level/.test(name) ? "SLA report"
                : /audit/.test(name) ? "Audit"
                  : /price/.test(name) ? "Price review"
                    : /access/.test(name) ? "Access review"
                      : /quality/.test(name) ? "Quality"
                        : /confidentiality|nda/.test(name) ? "Confidentiality"
                          : /status|report/.test(name) ? "Status report"
                            : /deliverable|scope/.test(name) ? "Deliverable"
                              : "Deliverable";
    const party = clause.source === 'spend' || /payment|invoice|audit|price review|business review/.test(name) ? "Buyer" : "Supplier";
    const frequency = clause.source === 'payment' ? 'Monthly' : clause.source === 'spend' && draft?.valueBasis === 'Annual value' ? 'Annual' : clause.source !== 'clause' ? 'One-time' : undefined;
    const reminder = { id: `obligation-due-O-${packet.contractId}-${nextIndex + 1}`, kind: 'custom' as const, title: alert.title || `${type} due date`, date: due, offsets: alert.offsets.map(offset => ({ ...offset })), recipients: [packet.owner].filter(Boolean), emailEnabled: alert.emailEnabled, calendarEnabled: alert.calendarEnabled, enabled: true };
    const previous = generated.find(item => item.clauseRef === clause.name);
    if (previous) {
      const replacement = { ...previous, type, detail: alert.title || previous.detail, party, ...(frequency ? { frequency } : {}), due, originalDue: due, status: obligationStatus(due, null), reminders: [reminder] };
      generated.splice(generated.indexOf(previous), 1, replacement);
    } else {
      const obligation = newObligation(`O-${packet.contractId}-${++nextIndex}`, contract);
      generated.push({ ...obligation, type, detail: alert.title || `${type} commitment for ${clause.name}`, clauseRef: clause.name, owner: packet.owner, reviewer: packet.owner, party, ...(frequency ? { frequency } : {}), due, originalDue: due, status: obligationStatus(due, null), reminders: [reminder], events: [{ sequence: 1, at: signed, actor: 'Connect', action: 'Obligation registered', note: `From ${clause.source === 'spend' ? 'Contract Spend' : clause.source === 'payment' ? 'Payment Terms' : `clause "${clause.name}"`}` }] });
    }
  }
  const knownIds = new Set(existing.map(obligation => obligation.id));
  for (const [index, suggestion] of (draft?.obligationSuggestions ?? []).entries()) {
    const id = `O-${packet.contractId}-import-${index + 1}`;
    if (knownIds.has(id) || generated.some(item => item.type === suggestion.type && item.clauseRef === (suggestion.clauseName ?? '') && item.detail.trim().toLowerCase() === suggestion.detail.trim().toLowerCase())) continue;
    const due = suggestion.due;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || due < start || Boolean(end) && due > end) continue;
    const base = newObligation(id, contract);
    const ownerEmail = suggestion.ownerEmail?.trim() || suggestion.owner?.trim() || "";
    const owner = (ownerEmail ? resolvePlatformUserEmail(ownerEmail) : null) || ownerEmail || packet.owner;
    const reminders = (base.reminders ?? []).map(reminder => ({ ...reminder, title: `${suggestion.type} due date`, date: due, offsets: obligationReminderOffsets(suggestion.frequency), recipients: [owner].filter(Boolean), enabled: true }));
    generated.push({
      ...base,
      type: suggestion.type,
      detail: suggestion.detail,
      clauseRef: suggestion.clauseName ?? '',
      owner,
      reviewer: packet.owner,
      party: suggestion.party,
      frequency: suggestion.frequency,
      due,
      ...(suggestion.startDate ? { startDate: suggestion.startDate } : {}),
      ...(suggestion.secondDueDate ? { secondDueDate: suggestion.secondDueDate } : {}),
      originalDue: due,
      priority: suggestion.priority,
      status: obligationStatus(due, null),
      reminders,
      events: [{ sequence: 1, at: signed, actor: 'Connect', action: 'Obligation registered', note: suggestion.clauseName ? `Confirmed in Excel from clause "${suggestion.clauseName}"` : 'Confirmed in Excel as a standalone obligation' }],
    });
  }
  return generated;
}
