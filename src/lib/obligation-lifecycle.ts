import { obligationStatus, type ObligationRecord, type RepositoryRow, type RepositoryState } from '@/data/contracts';

const ENDED = ['Closed', 'Terminated', 'Expired'];
const OPEN_CHANGE = ['In review', 'Approved'];

/** Projects each obligation through its contract's current status: ended stops, open amendment pauses, renewal extends the term, dates past term are flagged. Completed history is untouched. */
export function projectObligations(obligations: ObligationRecord[], rows: RepositoryRow[], records: RepositoryState[]): ObligationRecord[] {
  const byId = new Map(rows.map(r => [r.id, r]));
  return obligations.map(o => {
    const row = byId.get(o.contract.id);
    if (!row) return o;
    const contract = { ...o.contract, stage: row.stage, start: row.start, end: row.end };
    if (o.completed || o.cancelledAt) return { ...o, contract, status: o.completed ? 'Done' : 'Cancelled' };
    if (o.pausedAt) return { ...o, contract, status: 'Paused' };
    let status = o.status;
    if (ENDED.includes(row.stage)) status = 'Not required';
    else if (records.find(s => s.id === row.id)?.changes?.some(c => c.kind === 'Amendment' && OPEN_CHANGE.includes(c.status))) status = 'Paused';
    else if (row.end && o.due > row.end) status = 'Outside term';
    else status = obligationStatus(o.due, null);
    return { ...o, contract, status };
  });
}
