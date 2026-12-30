import { CATEGORIES, CONTRACTS, DEMO_AS_OF, SUBCATEGORIES, isCommercial, isExecuted, type Contract } from '@/data/contracts';

/** ERP outline agreement: value or quantity contract; optionally linked to one contract. */
export type OaType = 'Value' | 'Quantity';
export type OaStatus = 'Draft' | 'Pending Approval' | 'Pending SAP' | 'Active' | 'Expired' | 'Consumed';
export type OaApproval = 'Pending' | 'Approved' | 'Rejected';
/** Missing approval means approved (ERP-synced seed lines). */
export interface OaLine {
  material: string; unit: string; targetQty: number; unitPrice: number; approval?: OaApproval; proposedBy?: string; reason?: string | undefined;
  itemNumber?: string; description?: string; itemCategory?: string; plant?: string; materialGroup?: string; priceUnit?: number; priceUnitOfMeasure?: string; currency?: string;
  pricingConditions?: { conditionType: string; amount: number; calculationType: string; pricingUnit: number; validFrom: string; validTo: string; scales: string; referenceFormula: string; contractualSource: string }[];
  accountAssignment?: string; validationStatus?: string;
}
export interface OaClause { id: string; title: string; text: string; approval: OaApproval; proposedBy: string; decidedBy?: string; reason?: string | undefined }
export interface OaRelease { id: string; date: string; reference: string; amount: number; by: string }
export interface OaParty { role: string; name: string; contact: string }
export interface OaEvent { at: string; by: string; text: string }
export interface OlaAmendmentUpdate {
  amendmentId: string;
  parentContractId: string;
  signedAt: string;
  beforeStart: string;
  beforeEnd: string;
  beforePaymentTerms: string;
  beforePaymentRunFrequency?: string;
  start: string;
  end: string;
  paymentTerms: string;
  paymentRunFrequency?: string;
  spendDelta: number;
  currency: string;
  status: 'Pending' | 'Applied';
  termsApplied?: boolean;
  spendAllocation?: number;
}
export interface OutlineAgreement {
  id: string; supplier: string; contractId: string | null; type: OaType; description: string;
  /** Owner inherited from the linked legal contract; empty for standalone OLAs. */
  contractOwner?: string;
  /** Implementation/Ops owners inherited from the linked contract or selected for a standalone OLA. */
  implementationOwners?: string[];
  start: string; end: string; targetValue: number; currency: string;
  lines: OaLine[]; clauses?: OaClause[]; parties?: OaParty[]; plant?: string; supplierId?: string; purchasingOrg?: string; purchasingGroup?: string; companyCode?: string; category?: string; subcategory?: string; zone?: string; country?: string; incoterms?: string; paymentTerms?: string; paymentRunFrequency?: string; lifecycleStatus?: 'Draft'; syncStatus?: 'Pending Approval' | 'Pending SAP'; sourceKind?: 'scratch' | 'copy' | 'ai'; amendmentSync?: 'Required'; amendmentUpdates?: OlaAmendmentUpdate[]; releases: OaRelease[]; history: OaEvent[];
}
type ContractLike = Pick<Contract, 'id' | 'supplier' | 'start' | 'end' | 'value'>;

export const released = (oa: OutlineAgreement) => oa.releases.reduce((s, r) => s + r.amount, 0);
export const consumedPct = (oa: OutlineAgreement) => oa.targetValue > 0 ? Math.round(released(oa) / oa.targetValue * 100) : 0;

export type OaPaymentTermComparison = {
  status: 'match' | 'mismatch' | 'unknown';
  agreementDays: number | null;
  contractDays: number | null;
  agreementBasis: 'Net' | 'End of month' | null;
  contractBasis: 'Net' | 'End of month' | null;
};

function paymentTermDays(value: string | undefined) {
  if (!value?.trim()) return null;
  const matches = [...value.matchAll(/\b(\d{1,4})\s*(?:(?:calendar\s*)?days?\b|net\b)/gi)];
  return matches.length ? Number(matches.at(-1)?.[1]) : null;
}

function paymentTermBasis(value: string | undefined): OaPaymentTermComparison['agreementBasis'] {
  if (!value) return null;
  if (/\b(end of month|eom)\b/i.test(value)) return 'End of month';
  if (/\bnet\b/i.test(value)) return 'Net';
  return null;
}

/** Compare the final due date term and basis between an OLA and its linked contract. */
export function compareOaPaymentTerms(
  agreementTerms: string | undefined,
  contractDays: number | string | undefined,
  contractBasis?: string,
): OaPaymentTermComparison {
  const agreementDays = paymentTermDays(agreementTerms);
  const parsedContractDays = typeof contractDays === 'number'
    ? (Number.isFinite(contractDays) ? contractDays : null)
    : contractDays?.trim() && Number.isFinite(Number(contractDays)) ? Number(contractDays) : paymentTermDays(contractDays);
  const agreementBasis = paymentTermBasis(agreementTerms);
  const normalizedContractBasis = /end of month|eom/i.test(contractBasis ?? '')
    ? 'End of month'
    : /net/i.test(contractBasis ?? '') ? 'Net' : null;
  if (agreementDays == null || parsedContractDays == null || agreementBasis == null || normalizedContractBasis == null) {
    return { status: 'unknown', agreementDays, contractDays: parsedContractDays, agreementBasis, contractBasis: normalizedContractBasis };
  }
  return {
    status: agreementDays === parsedContractDays && agreementBasis === normalizedContractBasis ? 'match' : 'mismatch',
    agreementDays,
    contractDays: parsedContractDays,
    agreementBasis,
    contractBasis: normalizedContractBasis,
  };
}

export function oaStatus(oa: OutlineAgreement, asOf = DEMO_AS_OF): OaStatus {
  if (oa.lifecycleStatus === 'Draft') return 'Draft';
  if (oa.syncStatus) return oa.syncStatus;
  if (released(oa) >= oa.targetValue) return 'Consumed';
  return oa.end < asOf ? 'Expired' : 'Active';
}
export const linesTotal = (lines: OaLine[]) => lines.reduce((s, l) => s + l.targetQty * l.unitPrice, 0);

/** Blocking errors for a new or edited OA. */
export function oaErrors(oa: OutlineAgreement, contract?: ContractLike | null): string[] {
  const e: string[] = [];
  if (!oa.supplier) e.push('Choose a supplier.');
  if (!oa.start || !oa.end || oa.end < oa.start) e.push('Validity end must be on or after the start.');
  if (!(oa.targetValue > 0)) e.push('Target value must be above zero.');
  if (oa.type === 'Quantity' && (!oa.lines.length || oa.lines.some(l => !l.material.trim() || l.targetQty <= 0 || l.unitPrice < 0))) e.push('Quantity contracts need lines with material, quantity and price.');
  if (contract && contract.supplier !== oa.supplier) e.push('The contract belongs to a different supplier.');
  return e;
}
/** Non-blocking warnings when linking to a contract. */
export function oaWarnings(oa: OutlineAgreement, contract: ContractLike | null | undefined, all: OutlineAgreement[]): string[] {
  if (!contract) return [];
  const w: string[] = [];
  if ((contract.start && oa.start < contract.start) || (contract.end && oa.end > contract.end)) w.push('Validity falls outside the contract term.');
  const total = contractTargets(contract.id, all.filter(a => a.id !== oa.id)) + oa.targetValue;
  if (contract.value > 0 && total > contract.value) w.push('Linked outline agreements exceed the contract committed value.');
  return w;
}

export const oasForContract = (contractId: string, all: OutlineAgreement[]) => all.filter(a => a.contractId === contractId);
export const contractTargets = (contractId: string, all: OutlineAgreement[]) => oasForContract(contractId, all).reduce((s, a) => s + a.targetValue, 0);

export function linkOa(oa: OutlineAgreement, contract: ContractLike, by: string): OutlineAgreement | string {
  if (oa.contractId && oa.contractId !== contract.id) return `Already linked to ${oa.contractId}. Unlink it first.`;
  if (contract.supplier !== oa.supplier) return 'The contract belongs to a different supplier.';
  return { ...oa, contractId: contract.id, history: [...oa.history, { at: DEMO_AS_OF, by, text: `Linked to contract ${contract.id}` }] };
}
export function unlinkOa(oa: OutlineAgreement, by: string): OutlineAgreement {
  if (!oa.contractId) return oa;
  return { ...oa, contractId: null, history: [...oa.history, { at: DEMO_AS_OF, by, text: `Unlinked from ${oa.contractId} · now standalone` }] };
}
export const lineApproval = (l: OaLine): OaApproval => l.approval ?? 'Approved';
export const pendingItems = (oa: OutlineAgreement) => oa.lines.filter(l => lineApproval(l) === 'Pending').length + (oa.clauses ?? []).filter(c => c.approval === 'Pending').length;
const ev = (oa: OutlineAgreement, by: string, text: string) => [...oa.history, { at: DEMO_AS_OF, by, text }];
/** Propose a new material price line; it cannot be used on a purchase order until a Buyer approves it. */
export function proposeLine(oa: OutlineAgreement, line: Omit<OaLine, 'approval' | 'proposedBy' | 'reason'>, by: string): OutlineAgreement | string {
  if (!line.material.trim() || !line.unit.trim()) return 'Enter material and unit.';
  if (!(line.targetQty > 0) || !(line.unitPrice > 0)) return 'Quantity and unit price must be above zero.';
  if (oa.lines.some(l => lineApproval(l) !== 'Rejected' && l.material.trim().toLowerCase() === line.material.trim().toLowerCase())) return 'This material is already on the agreement.';
  return { ...oa, lines: [...oa.lines, { ...line, material: line.material.trim(), approval: 'Pending', proposedBy: by }], history: ev(oa, by, `Material ${line.material.trim()} proposed · awaiting Buyer approval`) };
}
export function proposeClause(oa: OutlineAgreement, title: string, text: string, by: string): OutlineAgreement | string {
  if (!title.trim() || !text.trim()) return 'Enter clause title and wording.';
  const clauses = oa.clauses ?? [];
  const c: OaClause = { id: `${oa.id}-CL${clauses.length + 1}`, title: title.trim(), text: text.trim(), approval: 'Pending', proposedBy: by };
  return { ...oa, clauses: [...clauses, c], history: ev(oa, by, `Clause ${c.title} proposed · awaiting Buyer approval`) };
}
/** Buyer decision on a pending line (by index) or clause (by id). Rejection needs a reason. */
export function decideOaItem(oa: OutlineAgreement, item: { line: number } | { clause: string }, approve: boolean, by: string, reason = ''): OutlineAgreement | string {
  if (!approve && !reason.trim()) return 'Give a reason for rejecting.';
  const approval: OaApproval = approve ? 'Approved' : 'Rejected';
  const verb = approve ? 'approved' : `rejected · ${reason.trim()}`;
  if ('line' in item) {
    const l = oa.lines[item.line];
    if (!l || lineApproval(l) !== 'Pending') return 'Nothing pending to decide.';
    return { ...oa, lines: oa.lines.map((x, i) => i === item.line ? { ...x, approval, reason: approve ? undefined : reason.trim() } : x), history: ev(oa, by, `Material ${l.material} ${verb}`) };
  }
  const c = (oa.clauses ?? []).find(x => x.id === item.clause);
  if (!c || c.approval !== 'Pending') return 'Nothing pending to decide.';
  return { ...oa, clauses: oa.clauses!.map(x => x.id === c.id ? { ...x, approval, decidedBy: by, reason: approve ? undefined : reason.trim() } : x), history: ev(oa, by, `Clause ${c.title} ${verb}`) };
}
export function recordRelease(oa: OutlineAgreement, amount: number, reference: string, by: string): OutlineAgreement | string {
  if (pendingItems(oa)) return 'A Buyer must approve or reject the pending materials and clauses before a purchase order.';
  if (!(amount > 0)) return 'Release amount must be above zero.';
  if (!reference.trim()) return 'Enter the release order reference.';
  if (oaStatus(oa) === 'Expired') return 'This outline agreement has expired.';
  if (released(oa) + amount > oa.targetValue) return 'Release would exceed the target value.';
  const id = `${oa.id}-R${oa.releases.length + 1}`;
  return { ...oa, releases: [...oa.releases, { id, date: DEMO_AS_OF, reference: reference.trim(), amount, by }], history: [...oa.history, { at: DEMO_AS_OF, by, text: `Release ${reference.trim()} recorded` }] };
}

export const OA_STANDALONE_ALERT_USD = 1_500_000;
export interface OaAlert { oaId: string; kind: 'No contract' | 'Nearly consumed'; text: string }
export function oaAlerts(all: OutlineAgreement[]): OaAlert[] {
  return all.flatMap(oa => {
    if (oaStatus(oa) === 'Expired') return [];
    const out: OaAlert[] = [];
    if (!oa.contractId && oa.targetValue > OA_STANDALONE_ALERT_USD) out.push({ oaId: oa.id, kind: 'No contract', text: `${oa.id} · ${oa.supplier} has no contract above 1.5M · create a contract` });
    const pct = consumedPct(oa);
    if (pct >= 90 && pct < 100) out.push({ oaId: oa.id, kind: 'Nearly consumed', text: `${oa.id} · ${pct}% consumed · plan renewal` });
    return out;
  });
}

export function nextOaId(all: OutlineAgreement[]) {
  const n = Math.max(4600000000, ...all.map(a => Number(a.id) || 0)) + 1;
  return String(n);
}

const MATERIALS = [['Corrugated carton 40x30', 'EA', 1.2], ['Pallet wrap film', 'ROLL', 18], ['Freight lane BR-MX', 'TRIP', 2400], ['Cloud compute hour', 'HR', 0.9], ['Aluminium can body', 'K', 42], ['Crown cork 26mm', 'K', 6.5], ['Glass bottle 330ml amber', 'EA', 0.21], ['Shrink sleeve label', 'K', 11], ['CO2 food grade', 'T', 140], ['Forklift maintenance visit', 'EA', 310], ['Malt pilsner', 'T', 520], ['Hop pellets T90', 'KG', 14]] as const;
const PLANTS = [['BR10 · Jaguariúna Brewery', 'SAZ Procurement', 'CIF'], ['MX20 · Zacatecas Brewery', 'MAZ Procurement', 'DAP'], ['US30 · St. Louis Brewery', 'NAZ Procurement', 'FCA'], ['BE01 · Leuven Brewery', 'EUR Procurement', 'DAP'], ['ZA40 · Rosslyn Brewery', 'AFR Procurement', 'FOB'], ['CN50 · Wuhan Brewery', 'APAC Procurement', 'CIF']] as const;
const BUYERS = [['L. Coelho', 'l.coelho@ab-inbev.com'], ['M. Silva', 'm.silva@ab-inbev.com'], ['J. Peters', 'j.peters@ab-inbev.com'], ['A. Okafor', 'a.okafor@ab-inbev.com']] as const;
const SUP_CONTACT = ['Key account manager', 'Sales director', 'Customer service lead'];
const CLAUSES: [string, string][] = [
  ['Price validity', 'Unit prices are fixed for the validity period. Index-linked adjustments apply quarterly against the published reference index, capped at 4% per year.'],
  ['Call-off lead time', 'Supplier delivers each release order within 10 working days of acknowledgement. Urgent releases within 72 hours carry no surcharge up to 5% of monthly volume.'],
  ['Volume flexibility', 'Released quantities may vary by ±15% against forecast without penalty. Target quantities are non-binding estimates, not a purchase commitment.'],
  ['Quality & rejection', 'Deliveries failing incoming inspection may be rejected within 5 days; replacement at supplier cost within 48 hours.'],
  ['Service levels', 'On-time-in-full of at least 95% per month. Below 90% for two consecutive months triggers a corrective action plan.'],
  ['Rebate', 'A 1.5% volume rebate applies once cumulative releases exceed 80% of target value, credited at year end.'],
];
const at = <T,>(xs: readonly T[], i: number) => xs[i % xs.length]!;
function dateAdd(start: string, days: number) { const d = new Date(start + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); }
function build(n: number, supplier: string, contractId: string | null, start: string, end: string, target: number, consumed: number, i: number, description?: string): OutlineAgreement {
  const id = String(n); const type: OaType = i % 3 === 2 ? 'Value' : 'Quantity';
  const plant = at(PLANTS, i); const buyer = at(BUYERS, i);
  const contract = CONTRACTS.find(item => item.id === contractId);
  const category = contract?.category ?? at(CATEGORIES, i);
  const subcategory = contract?.subcategory ?? at(SUBCATEGORIES[category] ?? [], i);
  const zone = plant[1].split(' ')[0] ?? 'GLOBAL';
  const country = ({ SAZ: 'Brazil', MAZ: 'Mexico', NAZ: 'United States', EUR: 'Belgium', AFR: 'South Africa', APAC: 'China' } as Record<string,string>)[zone] ?? '';
  const mats = [at(MATERIALS, i), at(MATERIALS, i + 5), at(MATERIALS, i + 7)].slice(0, 1 + (i % 3));
  const share = target / mats.length;
  const lines: OaLine[] = type === 'Quantity' ? mats.map(m => ({ material: m[0], unit: m[1], targetQty: Math.max(1, Math.round(share / m[2])), unitPrice: m[2] })) : [];
  const total = Math.round(target * consumed); const count = 2 + (i % 4);
  const span = Math.max(30, Math.min(260, (Date.parse(end) - Date.parse(start)) / 864e5));
  const releases: OaRelease[] = total > 0 ? Array.from({ length: count }, (_, k) => ({ id: `${id}-R${k + 1}`, date: dateAdd(start, Math.round(span * (k + 1) / (count + 1))), reference: `45${String(n).slice(-5)}${k}`, amount: k === count - 1 ? total - Math.round(total / count) * (count - 1) : Math.round(total / count), by: k % 2 ? 'Ops' : 'ERP sync' })) : [];
  const clauses: OaClause[] = [0, 1, 2, 3, 4, 5].filter(k => (k + i) % 2 === 0 || k < 2).slice(0, 2 + (i % 3)).map((k, j) => ({ id: `${id}-CL${j + 1}`, title: CLAUSES[k]![0], text: CLAUSES[k]![1], approval: 'Approved', proposedBy: buyer[0], decidedBy: 'Legal · R. Martins' }));
  if (i % 7 === 3) clauses.push({ id: `${id}-CL${clauses.length + 1}`, title: 'Fuel surcharge', text: 'Supplier may apply a monthly fuel surcharge when diesel exceeds the agreed base price by more than 10%.', approval: 'Pending', proposedBy: `${supplier} · Supplier` });
  return { id, supplier, contractId, type, description: description ?? `${mats[0]![0]} ${type === 'Quantity' ? 'scheduling agreement' : 'call-offs'}`, start, end, targetValue: Math.round(target), currency: 'USD', category, subcategory, zone, country, lines, clauses, releases,
    parties: [{ role: 'Buyer entity', name: `Anheuser-Busch InBev · ${plant[1]}`, contact: `${buyer[0]} · ${buyer[1]}` }, { role: 'Supplier', name: supplier, contact: `${at(SUP_CONTACT, i)} · sales@${supplier.toLowerCase().replace(/[^a-z]/g, '')}.com` }, { role: 'Receiving plant', name: plant[0], contact: 'Warehouse goods receipt' }],
    plant: plant[0], purchasingOrg: plant[1], incoterms: plant[2], paymentTerms: at(['60 days net', '90 days net', '30 days 2% / 60 net', '120 days net'], i),
    history: [{ at: start, by: 'ERP sync', text: contractId ? `Created in SAP S/4 and linked to ${contractId}` : 'Created in SAP S/4 without a contract' }, ...clauses.filter(c => c.approval === 'Approved').map(c => ({ at: start, by: c.decidedBy!, text: `Clause ${c.title} approved` })), ...releases.map(r => ({ at: r.date, by: r.by, text: `Release ${r.reference} · ${r.amount.toLocaleString('en-US')} USD` }))] };
}
function seed(): OutlineAgreement[] {
  const linked = CONTRACTS.filter(c => isExecuted(c) && isCommercial(c.type) && c.value > 0).slice(0, 12);
  const list: OutlineAgreement[] = []; let n = 4600000100; let i = 0;
  linked.forEach((c, ci) => {
    const count = 1 + (ci % 3);
    for (let k = 0; k < count; k++, i++) {
      const row = build(n++, c.supplier, c.id, c.start, c.end, c.value / (count + 1), ci === 3 && k === 0 ? 1 : [0.35, 0.92, 0.6, 0.15, 0.78, 1, 0.48][i % 7]!, i);
      if (ci === 4 && k === 0) row.amendmentSync = 'Required';
      list.push(row);
    }
  });
  const standaloneContracts = [CONTRACTS[21], CONTRACTS[23], CONTRACTS[25], CONTRACTS[27], CONTRACTS[28], CONTRACTS[31]].filter((c): c is Contract => Boolean(c && isCommercial(c.type) && c.value > 0));
  standaloneContracts.forEach((contract, index) => {
    const target = Math.max(95000, Math.round(contract.value * [0.4, 0.2, 0.1, 0.55, 0.95, 0.35][index]!));
    const agreement = build(n++, contract.supplier, null, contract.start, contract.end, target, [0.4, 0.2, 0.1, 0.55, 0.95, 0][index]!, i++, `Standalone OLA · ${contract.subcategory} · no legal contract linked`);
    list.push({ ...agreement, category: contract.category, subcategory: contract.subcategory, ...(contract.zone ? { zone: contract.zone } : {}), ...(contract.country ? { country: contract.country } : {}), ...(contract.supplierCode ? { supplierId: contract.supplierCode } : {}), implementationOwners: [contract.procurementOwner] });
  });
  const sowWithActiveParent = CONTRACTS.find(contract => contract.type === 'SOW' && contract.stage === 'Active' && contract.parentId && CONTRACTS.some(parent => parent.id === contract.parentId && ['Active', 'Renewal'].includes(parent.stage)));
  if (sowWithActiveParent) list.push(build(n++, sowWithActiveParent.supplier, sowWithActiveParent.id, sowWithActiveParent.start, sowWithActiveParent.end, Math.round(sowWithActiveParent.value * 0.45), 0.97, i++, `SOW delivery releases · ${sowWithActiveParent.supplier}`));
  return list;
}
export const DEMO_OUTLINE_AGREEMENTS: OutlineAgreement[] = seed();

/** Bell notifications: flagged agreements plus purchase orders recorded in this session. */
export function oaNotifications(all: OutlineAgreement[]) {
  const flagged = oaAlerts(all).map(a => ({ id: `NTF-SLA-OA-${a.oaId}-${a.kind}`, kind: 'Outline agreement' as const, title: a.kind === 'No contract' ? `Outline agreement without contract · ${a.oaId}` : `Outline agreement nearly consumed · ${a.oaId}`, body: a.text, tone: 'unfavorable' as const, oaId: a.oaId }));
  const orders = all.flatMap(oa => oa.releases.filter(r => r.by !== 'ERP sync').map(r => ({ id: `NTF-SLA-OA-PO-${r.id}`, kind: 'Outline agreement' as const, title: `Purchase order ${r.reference} · ${oa.id}`, body: `${oa.supplier} · ${r.amount.toLocaleString('en-US')} USD released · ${consumedPct(oa)}% consumed`, tone: 'primary' as const, oaId: oa.id })));
  const pending = all.filter(pendingItems).map(oa => ({ id: `NTF-SLA-OA-PEND-${oa.id}-${pendingItems(oa)}`, kind: 'Outline agreement' as const, title: `Approval needed · ${oa.id}`, body: `${pendingItems(oa)} material or clause change awaiting Buyer approval · purchase orders on hold`, tone: 'unfavorable' as const, oaId: oa.id }));
  return [...pending, ...flagged, ...orders];
}
