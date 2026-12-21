import type { Contract, ObligationRecord, RepositoryRow, RepositoryState } from '@/data/contracts';
import { DEMO_AS_OF, newRepositoryState, obligationStatus } from '@/data/contracts';

export type ChangeTerms = Pick<Contract, 'title' | 'value' | 'start' | 'end' | 'paymentTerms' | 'paymentTermMethod' | 'paymentRunFrequency' | 'currency' | 'law' | 'liabilityCap' | 'autoRenew' | 'noticeDays' | 'renewalTermMonths' | 'terminationNoticeDays' | 'termType' | 'renewalLimit'>;
export interface ContractChange {
  id: string; contractId: string; kind: 'Amendment' | 'Termination'; status: 'Draft' | 'In review' | 'Approved' | 'Applied' | 'Cancelled';
  title: string; reason: string; effectiveDate: string; baseVersion: number;
  noticeLetter?: string;
  before: ChangeTerms; terms: ChangeTerms; obligations: ObligationRecord[]; baselineObligations: ObligationRecord[];
  legalApproved: boolean; procurementApproved: boolean; signed: boolean;
  noticeDate: string; noticeReference: string; noticeWaiver: boolean;
  events: { at: string; action: string; note: string }[];
  reviewCopies?: { version: number; at: string; terms: ChangeTerms; obligations: ObligationRecord[]; reason: string; effectiveDate: string }[];
}
export function changeTerms(row: RepositoryRow): ChangeTerms {
  const termType=row.contract?.termType??row.draft?.termType??(row.contract?.autoRenew?'Automatic Renewal':'Fixed Term');
  return { title: row.title, value: row.value, start: row.start, end: row.end, paymentTerms: row.contract?.paymentTerms ?? Number(row.draft?.paymentDays ?? 60), paymentTermMethod: row.contract?.paymentTermMethod ?? row.draft?.paymentTermMethod, paymentRunFrequency: row.contract?.paymentRunFrequency ?? row.draft?.paymentRunFrequency, currency: row.currency || 'USD', law: row.contract?.law ?? row.draft?.law ?? '', liabilityCap: row.contract?.liabilityCap || '12 months fees', autoRenew: termType==='Automatic Renewal', noticeDays: row.contract?.noticeDays ?? 90, renewalTermMonths: row.contract?.renewalTermMonths ?? row.draft?.renewalTermMonths ?? 12, terminationNoticeDays: row.contract?.terminationNoticeDays ?? 90, termType, renewalLimit: row.contract?.renewalLimit ?? row.draft?.renewalLimit ?? null };
}
export function newContractChange(row: RepositoryRow, obligations: ObligationRecord[], id: string, kind: ContractChange['kind']): ContractChange {
  const terms = changeTerms(row);
  const scoped = obligations.filter(o => o.contract.id === row.id);
  const noticeLetter = kind === 'Termination' ? `Subject: Notice of termination · ${row.title}\n\nTo: ${row.supplier}\nContract: ${row.id}\n\nConnect gives notice of termination under the applicable contract clause. Proposed effective date: ${DEMO_AS_OF}.\n\nGrounds and clause reference: [Legal to confirm]\nNotice period and jurisdiction: [Legal to confirm]\nTransition, open commitments and return of data/assets: [Procurement and Legal to confirm]\n\nThis is an illustrative draft for internal review only. It is not approved for issue.` : undefined;
  return { id, contractId: row.id, kind, status: 'Draft', title: `${kind} · ${row.id}`, reason: '', effectiveDate: DEMO_AS_OF, baseVersion: row.version, ...(noticeLetter ? { noticeLetter } : {}), before: terms, terms: { ...terms }, obligations: structuredClone(scoped), baselineObligations: structuredClone(scoped), legalApproved: false, procurementApproved: false, signed: false, noticeDate: '', noticeReference: '', noticeWaiver: false, events: [] };
}
const dateValid = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
export function changeErrors(change: ContractChange, row: RepositoryRow): string[] {
  const errors: string[] = [];
  if (change.contractId !== row.id || !['Active', 'Renewal'].includes(row.stage) && !(change.kind === 'Termination' && row.stage === 'Expired')) errors.push('Select an active or expired agreement for termination, or an active agreement for amendment.');
  if (change.baseVersion !== row.version) errors.push('The contract has changed. Cancel this proposal and create a fresh one.');
  if (!change.title.trim() || !change.reason.trim()) errors.push('Enter a title and reason for the change.');
  const currentPerpetual=row.contract?.termType==='Perpetual'||!row.end;
  if (!dateValid(change.effectiveDate) || change.kind === 'Amendment' && (change.effectiveDate < row.start || !currentPerpetual && change.effectiveDate > row.end) || change.kind === 'Termination' && row.stage === 'Expired' && change.effectiveDate < DEMO_AS_OF || change.kind === 'Termination' && row.stage !== 'Expired' && (change.effectiveDate < row.start || !currentPerpetual && change.effectiveDate > row.end)) errors.push(change.kind === 'Termination' && row.stage === 'Expired' ? 'Choose a valid proposed effective date on or after the demo date.' : 'The effective date must fall within the current contract term.');
  if (change.kind === 'Amendment') {
    const t = change.terms;
    if (!t.title.trim() || !t.law.trim() || !t.liabilityCap.trim()) errors.push('Contract title, governing law and liability cap are required.');
    if (!dateValid(t.start) || (t.termType==='Perpetual' ? t.end!=='' : !dateValid(t.end) || t.start>t.end || t.end<change.effectiveDate)) errors.push('Enter a valid term end date or choose Perpetual with no end date.');
    if (![t.value, t.paymentTerms, t.noticeDays, t.terminationNoticeDays, t.renewalTermMonths].every(n => Number.isFinite(n) && n >= 0) || t.renewalTermMonths < 1 || t.autoRenew!==(t.termType==='Automatic Renewal') || t.renewalLimit!==null&&(!Number.isInteger(t.renewalLimit)||t.renewalLimit<1)) errors.push('Commercial values and notice periods must be valid; renewal settings must match the selected term.');
    if (change.obligations.some(o => {
      const before=change.baselineObligations.find(b=>b.id===o.id);
      // Shortening the term may leave existing obligations past the new end; they are kept and flagged "Outside term" rather than blocking the amendment.
      const needsTermCheck=!before || before.due!==o.due;
      return o.contract.id !== row.id || !o.detail.trim() || !o.owner.trim() || !o.reviewer.trim() || !o.clauseRef.trim() || !dateValid(o.due) || !o.completed && needsTermCheck && (o.due < t.start || Boolean(t.end) && o.due > t.end);
    })) errors.push('Each open obligation needs an owner, reviewer, source clause and valid due date within the proposed term.');
    if (JSON.stringify(change.before) === JSON.stringify(t) && !change.obligations.some(o => o.events[0]?.action === 'Amendment proposal')) errors.push('Change at least one term or obligation before review.');
  } else {
    if (!change.noticeLetter?.trim()) errors.push('Prepare the notice letter draft for Legal review.');
    if (change.status === 'Approved') {
      if (!change.noticeReference.trim() || !dateValid(change.noticeDate) || change.noticeDate > change.effectiveDate || change.noticeDate > DEMO_AS_OF) errors.push('Record a valid notice issue date and delivery reference before applying. No notice is actually sent.');
      const noticeDays = dateValid(change.noticeDate) ? (Date.parse(change.effectiveDate) - Date.parse(change.noticeDate)) / 86400000 : 0;
      if (row.stage !== 'Expired' && noticeDays < (row.contract?.terminationNoticeDays ?? 90) && !change.noticeWaiver) errors.push('The contractual notice period is not met. Request a Legal-approved notice exception.');
    }
  }
  return errors;
}
function event(change: ContractChange, action: string, note = ''): ContractChange {
  return { ...change, events: [{ at: DEMO_AS_OF, action, note }, ...change.events] };
}
export function transitionContractChange(change: ContractChange, row: RepositoryRow, action: 'submit' | 'legal' | 'procurement' | 'sign' | 'revise' | 'cancel'): ContractChange {
  if (action === 'cancel') return ['Applied', 'Cancelled'].includes(change.status) ? change : event({ ...change, status: 'Cancelled' }, 'Proposal cancelled');
  if (action === 'revise') return ['In review', 'Approved'].includes(change.status) ? event({ ...change, status: 'Draft', legalApproved: false, procurementApproved: false, signed: false }, 'Returned to draft', 'All review and signature decisions reset') : change;
  if (changeErrors(change, row).length) return change;
  if (action === 'submit' && change.status === 'Draft') return event({ ...structuredClone(change), status: 'In review', reviewCopies: [...(change.reviewCopies??[]), {version:(change.reviewCopies?.length??0)+1, at:DEMO_AS_OF, terms:structuredClone(change.terms), obligations:structuredClone(change.obligations), reason:change.reason, effectiveDate:change.effectiveDate}] }, 'Review copy submitted');
  if (action === 'sign' && change.kind === 'Amendment' && change.status === 'Approved') return event({ ...change, signed: true }, 'Both-party signature recorded · simulated');
  if (change.status !== 'In review') return change;
  if (action !== 'legal' && action !== 'procurement') return change;
  const next = { ...change, legalApproved: change.legalApproved || action === 'legal', procurementApproved: change.procurementApproved || action === 'procurement' };
  return event({ ...next, status: next.legalApproved && next.procurementApproved ? 'Approved' : 'In review' }, `${action === 'legal' ? 'Legal' : 'Procurement'} approved · simulated`, action === 'legal' && change.noticeWaiver ? 'Notice exception approved' : '');
}
export function applyContractChange(change: ContractChange, row: RepositoryRow, state: RepositoryState, currentObligations: ObligationRecord[]): { state: RepositoryState; obligations: ObligationRecord[] } | null {
  // An executed amendment changes the agreement record as soon as it is signed.
  // Its revised dates may begin later; that does not defer the signed amendment itself.
  if (state.archived || change.status !== 'Approved' || !change.legalApproved || !change.procurementApproved || change.kind === 'Amendment' && !change.signed || change.kind === 'Termination' && change.effectiveDate > DEMO_AS_OF || changeErrors(change, row).length) return null;
  if (change.kind === 'Termination') {
    if (!change.noticeReference.trim() || !dateValid(change.noticeDate) || change.noticeDate > DEMO_AS_OF || change.noticeDate > change.effectiveDate) return null;
    const noticeDays = (Date.parse(change.effectiveDate) - Date.parse(change.noticeDate)) / 86400000;
    if (row.stage !== 'Expired' && noticeDays < (row.contract?.terminationNoticeDays ?? 90) && !change.noticeWaiver) return null;
  }
  // Do not overwrite evidence or ownership updates made after the review copy was submitted.
  if (change.kind === 'Amendment' && JSON.stringify(currentObligations.filter(o=>o.contract.id===row.id).slice().sort((a,b)=>a.id.localeCompare(b.id))) !== JSON.stringify(change.baselineObligations.slice().sort((a,b)=>a.id.localeCompare(b.id)))) return null;
  const applied = event({ ...change, status: 'Applied' }, change.kind === 'Termination' ? 'Contract terminated · simulated' : 'Amendment activated · simulated', `Effective ${change.effectiveDate} · v${row.version + 1}`);
  const nextState = { ...state, changes: [applied, ...(state.changes ?? []).filter(c => c.id !== change.id)], activity: [`${applied.events[0]?.action} · ${change.title} · ${change.effectiveDate}`, ...state.activity] };
  const stage = change.kind === 'Termination' ? 'Terminated' as const : row.stage;
  const obligations = currentObligations.filter(o => o.contract.id !== row.id).concat((change.kind === 'Termination' ? currentObligations.filter(o => o.contract.id === row.id) : change.obligations).map(o => ({ ...o, contract: { ...o.contract, title: change.kind === 'Amendment' ? change.terms.title : row.title, start: change.kind === 'Amendment' ? change.terms.start : row.start, end: change.kind === 'Amendment' ? change.terms.end : change.effectiveDate, stage }, status: obligationStatus(o.due, o.completed), events: [{ sequence: o.events.length + 1, at: DEMO_AS_OF, actor: 'Contract manager · simulated', action: 'Amendment applied', note: `${change.id} · ${change.kind === 'Termination' ? 'Commitment retained after termination; evidence and completion unchanged' : change.reason}` }, ...o.events.filter(e => e.action !== 'Amendment proposal')] })));
  return { state: nextState, obligations };
}
export function saveContractChange(state: RepositoryState, change: ContractChange): RepositoryState {
  const previous = state.changes?.find(c => c.id === change.id);
  if (state.archived || previous && ['Applied', 'Cancelled'].includes(previous.status)) return state;
  return { ...state, changes: [structuredClone(change), ...(state.changes ?? []).filter(c => c.id !== change.id)] };
}
export function changesState(row: RepositoryRow, records: RepositoryState[]) { return records.find(r => r.id === row.id) ?? newRepositoryState(row); }
