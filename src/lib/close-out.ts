import { DEMO_AS_OF, newRepositoryState, type RepositoryRow, type RepositoryState, type ObligationRecord } from '@/data/contracts';

export interface CloseOutPayment { id: string; amount: number; date: string; reference: string; actor: string }
export interface CloseOutRecord {
  status: 'Draft' | 'Closed'; finalInvoice: number; previouslyPaid: number; credits: number;
  payments: CloseOutPayment[]; reconciled: boolean; reference: string; note: string;
  closedAt?: string; closedBy?: string;
  deliveryConfirmed?: boolean; invoicingConfirmed?: boolean;
}
export const isClosedContract = (id: string, records: RepositoryState[]) => records.some(r => r.id === id && (r.closeOut?.status === 'Closed' || r.archived && r.archiveReason.startsWith('Closed out')));
/** Open obligations that still block close-out; ones stopped by termination/expiry ("Not required") do not. */
export const blockingObligations = (id: string, obligations: ObligationRecord[]) => obligations.filter(o => o.contract.id === id && !o.completed && o.status !== 'Not required');
export const newCloseOut = (row: RepositoryRow): CloseOutRecord => ({ status: 'Draft', finalInvoice: row.contract?.invoiced ?? 0, previouslyPaid: 0, credits: 0, payments: [], reconciled: false, reference: '', note: '', deliveryConfirmed: false, invoicingConfirmed: false });
const cents = (value: number) => Math.round(value * 100);
export function settlementBalance(record: CloseOutRecord) {
  return (cents(record.finalInvoice) - cents(record.credits) - cents(record.previouslyPaid) - record.payments.reduce((sum, p) => sum + cents(p.amount), 0)) / 100;
}
export function settlementErrors(record: CloseOutRecord): string[] {
  const amounts = [record.finalInvoice, record.previouslyPaid, record.credits];
  return [
    ...(amounts.some(n => !Number.isFinite(n) || n < 0) ? ['Enter non-negative invoice, paid and credit amounts.'] : []),
    ...(record.payments.some(p => !Number.isFinite(p.amount) || p.amount <= 0 || !p.reference.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(p.date)) ? ['Every payment needs a positive amount, date and reference.'] : []),
    ...(settlementBalance(record) < 0 ? ['Payments and credits exceed the final invoice. Reconcile the amounts.'] : []),
  ];
}
export function recordCloseOutPayment(record: CloseOutRecord, amount: number, reference: string, actor: string): CloseOutRecord | null {
  if (record.status === 'Closed' || settlementErrors(record).length || !['Buyer', 'Ops'].includes(actor) || !Number.isFinite(amount) || cents(amount) <= 0 || cents(amount) > cents(settlementBalance(record)) || !reference.trim()) return null;
  return { ...record, reconciled: false, payments: [...record.payments, { id: `PAY-${record.payments.length + 1}`, amount: cents(amount) / 100, date: DEMO_AS_OF, reference: reference.trim(), actor }] };
}
export function closureErrors(row: RepositoryRow, _obligations: ObligationRecord[], record: CloseOutRecord): string[] {
  const ended = ['Expired', 'Terminated'].includes(row.stage) || !!row.end && row.end <= DEMO_AS_OF;
  return [
    ...settlementErrors(record),
    ...(!ended ? ['The contract must expire or be terminated before close-out.'] : []),
    ...(settlementBalance(record) !== 0 ? ['Settle the outstanding payment balance before closing.'] : []),
    ...(!record.deliveryConfirmed ? ['Confirm all goods and services have been delivered and accepted.'] : []),
    ...(!record.invoicingConfirmed ? ['Confirm all final invoices and credit notes have been received.'] : []),
    ...(!record.reconciled || !record.reference.trim() ? ['Confirm final reconciliation and enter its reference.'] : []),
    ...(record.finalInvoice > row.value && !record.note.trim() ? ['Explain the final invoice above the committed value.'] : []),
  ];
}
export function closeContractRecord(row: RepositoryRow, state: RepositoryState, obligations: ObligationRecord[], actor: string): RepositoryState | null {
  if (actor !== 'Buyer' || row.stage === 'Closed' || state.closeOut?.status === 'Closed' || !state.closeOut || closureErrors(row, obligations, state.closeOut).length) return null;
  const closeOut: CloseOutRecord = { ...state.closeOut, status: 'Closed', payments: state.closeOut.payments.map(p => ({ ...p })), closedAt: DEMO_AS_OF, closedBy: actor };
  return { ...state, closeOut, activity: [`${DEMO_AS_OF} · ${actor} · Contract closed out · balance settled · ${closeOut.reference}`, ...state.activity] };
}
export const closeOutState = (row: RepositoryRow, records: RepositoryState[]) => records.find(r => r.id === row.id) ?? newRepositoryState(row);
