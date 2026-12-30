import { CONTRACTS, DEMO_AS_OF, SUPPLIER_PROFILES, emptyRequest, isCommercial, makeRequest, type DemoRequest, type RepositoryRow, type ConsoleAlert } from '@/data/contracts';
import type { NotificationRecord } from '@/lib/notifications';
export const SPEND_THRESHOLD_USD = 1_500_000;
export interface SupplierSpend { supplier: string; amount: number; currency: 'USD'; from: string; to: string }
// Fictional trailing-year spend; never derived from commitments or invoice totals.
export const DEMO_SUPPLIER_SPEND: SupplierSpend[] = [...CONTRACTS.filter(contract => ['Active', 'Renewal'].includes(contract.stage) && isCommercial(contract.type) && contract.value > 0)
  .reduce((totals, contract) => totals.set(contract.supplier, (totals.get(contract.supplier) ?? 0) + contract.value), new Map<string, number>())]
  .map(([supplier, amount]) => ({ supplier, amount, currency: 'USD' as const, from: '2025-12-29', to: DEMO_AS_OF }));
export interface SpendTask extends SupplierSpend { id: string; owner: string; status: 'Open' | 'Request created' | 'Covered'; requestId?: string | undefined }
type Coverage = Pick<RepositoryRow, 'supplier' | 'type' | 'stage' | 'start' | 'end'>;
export function hasCommercialCoverage(supplier: string, rows: Coverage[], asOf = DEMO_AS_OF) {
  return rows.some(r => r.supplier === supplier && isCommercial(r.type) && ['Active', 'Renewal'].includes(r.stage) && r.start <= asOf && (!r.end || r.end >= asOf));
}
export function uncoveredSpend(spend: SupplierSpend[], rows: Coverage[], asOf = DEMO_AS_OF) {
  return spend.filter(s => Number.isFinite(s.amount) && s.amount > SPEND_THRESHOLD_USD && !hasCommercialCoverage(s.supplier, rows, asOf));
}
export function initialSpendTasks(rows: Coverage[]): SpendTask[] {
  return uncoveredSpend(DEMO_SUPPLIER_SPEND, rows).map(s => ({ ...s, id: `SPEND-${SUPPLIER_PROFILES.find(p => p.name === s.supplier)?.id ?? s.supplier}`, owner: SUPPLIER_PROFILES.find(p => p.name === s.supplier)?.owner ?? 'Unassigned', status: 'Open' }));
}
export function spendTasksForSession(tasks: SpendTask[], rows: Coverage[], requests: DemoRequest[]): SpendTask[] {
  const discovered = initialSpendTasks(rows).filter(t => !tasks.some(existing => existing.id === t.id));
  return [...tasks, ...discovered].map(t => {
    const request = requests.find(r => r.sourcingEvent === `Spend coverage:${t.id}` && !['Rejected', 'Withdrawn'].includes(r.status));
    return { ...t, requestId: request?.id, status: hasCommercialCoverage(t.supplier, rows) ? 'Covered' : request ? 'Request created' : 'Open' };
  });
}
export function requestForSpendTask(task: SpendTask, requests: DemoRequest[]): DemoRequest {
  const existing = requests.find(r => r.sourcingEvent === `Spend coverage:${task.id}` && !['Rejected', 'Withdrawn'].includes(r.status));
  if (existing) return existing;
  const id = `R-${Math.max(309, ...requests.map(r => Number(r.id.slice(2))).filter(Number.isFinite)) + 1}`;
  const request = makeRequest({ ...emptyRequest(), title: `Establish commercial coverage · ${task.supplier}`, supplier: task.supplier, category: SUPPLIER_PROFILES.find(s => s.name === task.supplier)?.category ?? '', type: 'MSA', value: '', requester: task.owner, entity: '', unit: '', costCenter: '', neededBy: '', sourcingEvent: `Spend coverage:${task.id}`, purpose: `Recurring buyer need: review uncovered supplier spend. Illustrative USD ${task.amount.toLocaleString('en-US')} from ${task.from} to ${task.to}; no current commercial contract. Confirm scope, budget and required date before submitting. Spend is not committed contract value.` }, id, true);
  return { ...request, owner: task.owner, activity: [{ message: `Opened from ${task.id}; coverage remains open until a commercial contract is active.`, actor: `${task.owner} · Buyer`, at: DEMO_AS_OF }, ...request.activity] };
}
export function spendNotification(task: SpendTask): NotificationRecord {
  return { id: `NTF-${task.id}`, kind: 'Request', target: 'requests', requestId: task.requestId, taskId: task.id, read: false, at: `${task.to}T09:00:00Z`, title: `Uncovered spend · ${task.supplier}`, body: `Demo USD ${task.amount.toLocaleString('en-US')} · ${task.from}–${task.to} · no active commercial contract. Task ${task.id} · ${task.owner}${task.requestId ? ` · request ${task.requestId}` : ''}.`, tone: 'unfavorable' };
}
export function spendTaskAlert(task: SpendTask): ConsoleAlert {
  return { id: task.id, contractId: task.id, supplier: task.supplier, title: 'Spend above USD 1.5M without a commercial contract', owner: task.owner, kind: 'Spend coverage', severity: 'High', evidence: `Illustrative USD ${task.amount.toLocaleString('en-US')} · ${task.from}–${task.to}. ${task.status}${task.requestId ? ` · ${task.requestId}` : ''}. NDA/DPA do not cover commercial supply.`, recommendation: 'Confirm the recurring supply need and start a commercial contract request. A request does not resolve the coverage gap.', sourceId: task.requestId ?? task.id, destination: 'requests', status: 'Open', note: '' };
}
