import { contractCopy, copyContractContent, contractCopyText, type ContractCopy } from '@/lib/contract-copy';
import { paymentTierErrors } from "@/lib/contract-extras";
// Sample data for the CONNECT CONTRACTS concept demo. Nothing is persisted.
import type { ContractChange, ChangeTerms } from '@/lib/contract-changes';
import type { RenewalActivation } from '@/lib/renewal-workspace';
import type { CloseOutRecord } from '@/lib/close-out';
import { collaborationModelFor, normalizeDagSpendToUsd, PROCUREMENT_CATEGORY_PACKAGES, resolveDagApprovalRoles } from '@/data/dag-reference-data';
import { CLAUSE_TRANSLATIONS } from '@/data/clause-translations';
import { SAAS_MSA_PLAYBOOK_CLAUSES } from '@/data/saas-msa-playbook';
import DEMO_SUPPLIER_CONTEXTS from '@/data/demo-contract-suppliers.json';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}
const rnd = seeded(42);
const at = <T,>(a: readonly T[], i: number): T => a[i % a.length] as T;
const pick = <T,>(a: readonly T[]) => at(a, Math.floor(rnd() * a.length));

export const STAGES = [
  "Request",
  "Authoring",
  "Negotiation",
  "Approval",
  "Signature",
  "Active",
  "Renewal",
  "Expired",
  "Terminated",
  "Closed",
];
export type Stage = (typeof STAGES)[number];
export type Risk = "high" | "medium" | "low";

export const SUPPLIERS = DEMO_SUPPLIER_CONTEXTS.map(item => item.supplier);
export const TYPES = ["MSA", "SOW", "NDA", "DPA", "Amendment"] as const;
export const CONTRACT_TYPES = [...TYPES, "Short Form", "Order Form", "POC"] as const;
export type ContractType = (typeof CONTRACT_TYPES)[number];
export type ContractTermType = 'Fixed Term' | 'Automatic Renewal' | 'Perpetual';
export type LegalControlledTermType = Extract<ContractTermType, 'Automatic Renewal' | 'Perpetual'>;
export const CATEGORIES = ["IT & Software", "Logistics", "Packaging", "Raw Materials", "Facilities", "Professional Services"];
export const SUBCATEGORIES: Record<string, string[]> = {
  "IT & Software": ["Cloud services", "Enterprise software", "Cybersecurity", "IT consulting"],
  Logistics: ["Freight", "Warehousing", "Courier services"],
  Packaging: ["Primary packaging", "Labels"],
  "Raw Materials": ["Chemicals", "Food ingredients", "Industrial materials"],
  Facilities: ["Maintenance", "Cleaning", "Utilities"],
  "Professional Services": ["Consulting", "Legal services", "Staff augmentation"],
};
const OWNERS = ["A. Martins", "L. Coelho", "J. Patel", "M. Rossi", "S. Kim"];
export const CONTRACT_OWNERS = OWNERS.filter(owner => owner !== "S. Kim");
const CONTRACT_PLATFORM_USERS = [...new Set([...CONTRACT_OWNERS, "S. Kim"])].map(name => ({ name, email: `${name.toLocaleLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "")}@connect.example` }));
export function resolvePlatformUserEmail(email: string): string | null {
  const match = CONTRACT_PLATFORM_USERS.find(user => user.email.toLocaleLowerCase() === email.trim().toLocaleLowerCase());
  return match?.name ?? null;
}
const LAWS = ["England & Wales", "New York", "Delaware", "Germany", "Brazil"];

export interface Contract {
  id: string;
  createdAt?: string;
  title: string;
  supplier: string;
  supplierCode?: string;
  type: ContractType;
  category: string;
  subcategory: string;
  stage: Stage;
  value: number;
  start: string;
  end: string;
  noticeDays: number;
  autoRenew: boolean;
  risk: Risk;
  riskScore: number;
  owner: string;
  law: string;
  liabilityCap: string;
  paymentTerms: number;
  gdpr: boolean;
  dpa: boolean;
  compliance: number;
  invoiced: number;
  amendments: number;
  version: number;
  currency: "USD";
  valueBasis: "Total committed value" | "Non-commercial";
  legalEntity: string;
  zone?: string;
  country?: string;
  collaborationModel?: string;
  parentSupplier?: string;
  paymentTermMethod?: "Net" | "End of month";
  paymentRunFrequency?: string;
  dagValueBasis?: "Annual value" | "Total value";
  legalEntities?: string[];
  businessUnit: string;
  costCenter: string;
  requester: string;
  legalOwner: string;
  procurementOwner: string;
  sourcingEvent: string;
  purchaseOrder: string;
  parentId: string | null;
  executionDate: string | null;
  renewalTermMonths: number;
  termType: ContractTermType;
  renewalLimit: number | null;
  extensionOption?: boolean;
  extensionDurationDefined?: boolean;
  extensionMonths?: number | null;
  terminationNoticeDays: number;
  approvedBudget: number;
  documentOrigin: "Buyer template" | "Supplier paper";
  confidentiality: "Internal" | "Confidential";
  businessNeed?: string;
  softwareName?: string;
  requiredSignatureDate?: string;
}

export const DEMO_AS_OF = "2026-12-29";
const today = new Date(DEMO_AS_OF);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);
// Prototype entity directory: verified group names are combined with clearly labelled operational placeholders.
export const LEGAL_ENTITY_GROUPS = [
  { id: 'gpo-entities', label: 'GPO Entities', items: [
    { id: 'Anheuser-Busch InBev International GmbH', label: 'Anheuser-Busch InBev International GmbH' },
    { id: 'AmBev Luxembourg Senningerberg, Risch Branch', label: 'AmBev Luxembourg Senningerberg, Risch Branch' },
  ] },
  { id: 'bees-entities', label: 'BEES Entities', items: [
    { id: 'BEES Global AG', label: 'BEES Global AG' },
  ] },
  { id: 'ghq-entities', label: 'GHQ Entities', items: [
    { id: 'Anheuser Busch InBev SA/NV (GHQ Leuven)', label: 'Anheuser Busch InBev SA/NV (GHQ Leuven)' },
  ] },
  { id: 'us-entities', label: 'US Entities', items: [
    { id: 'Anheuser-Busch InBev Services, LLC', label: 'Anheuser-Busch InBev Services, LLC' },
    { id: 'Anheuser Busch Companies, LLC', label: 'Anheuser Busch Companies, LLC' },
    { id: 'Anheuser-Busch Worldwide Investments Inc', label: 'Anheuser-Busch Worldwide Investments Inc' },
  ] },
  { id: 'gcc-entities', label: 'GCC Entities', items: [
    { id: 'IND04 AB INBEV GCC Services India Private Limited', label: 'IND04 AB INBEV GCC Services India Private Limited' },
  ] },
];
export const LEGAL_ENTITIES = LEGAL_ENTITY_GROUPS.flatMap(group => group.items.map(entity => entity.label));
export const BUSINESS_UNITS = ["Technology", "Operations", "Corporate services"];
// Illustrative buyer policy, not vendor defaults or external market benchmarks.
export const BUYER_POLICY = { paymentDays: 150, renewalAlertDays: 30, escalationBusinessDays: 5, renewalTermMonths: 12, renewalNoticeDays: 90 };
const SUPPLIER_CATEGORIES = DEMO_SUPPLIER_CONTEXTS.map(item => item.mainCategory);
export const isExecuted = (c: Pick<Contract, "stage">) => ["Active", "Renewal", "Expired", "Terminated"].includes(c.stage);
export const isCommercial = (type: string) => type !== "NDA" && type !== "DPA";

const DEMO_SCENARIOS: { stage: Stage; type: ContractType; supplier?: number; parent?: number; value?: number; endOffset?: number }[] = [
  {stage:'Request',type:'NDA'}, {stage:'Request',type:'MSA',value:840000},
  {stage:'Authoring',type:'MSA',value:1250000}, {stage:'Authoring',type:'SOW',parent:2,value:145000}, {stage:'Authoring',type:'Short Form',value:325000}, {stage:'Authoring',type:'DPA'},
  {stage:'Negotiation',type:'MSA',value:980000}, {stage:'Negotiation',type:'SOW',parent:6,value:185000}, {stage:'Negotiation',type:'Amendment',parent:6,value:90000}, {stage:'Negotiation',type:'Short Form',value:280000}, {stage:'Negotiation',type:'Order Form',value:125000},
  {stage:'Approval',type:'MSA',value:2100000}, {stage:'Approval',type:'SOW',parent:11,value:175000}, {stage:'Approval',type:'Amendment',parent:11,value:260000}, {stage:'Approval',type:'Short Form',value:410000}, {stage:'Approval',type:'Order Form',value:95000}, {stage:'Approval',type:'DPA'},
  {stage:'Signature',type:'MSA',value:1750000}, {stage:'Signature',type:'SOW',parent:17,value:160000}, {stage:'Signature',type:'Amendment',parent:17,value:225000}, {stage:'Signature',type:'Short Form',value:390000},
  {stage:'Active',type:'MSA',value:3200000}, {stage:'Active',type:'SOW',parent:21,value:210000}, {stage:'Active',type:'MSA',value:850000}, {stage:'Active',type:'Amendment',parent:21,value:325000,endOffset:540}, {stage:'Active',type:'MSA',value:1200000}, {stage:'Active',type:'Order Form',parent:25,value:170000}, {stage:'Active',type:'Short Form',value:450000}, {stage:'Active',type:'MSA',value:2750000}, {stage:'Active',type:'SOW',parent:28,value:145000}, {stage:'Active',type:'DPA'}, {stage:'Active',type:'POC',value:75000},
  {stage:'Renewal',type:'MSA',value:1900000,endOffset:45}, {stage:'Renewal',type:'Short Form',value:300000,endOffset:75},
  {stage:'Expired',type:'MSA',value:740000,endOffset:-20}, {stage:'Expired',type:'SOW',parent:34,value:80000,endOffset:-35},
  {stage:'Terminated',type:'MSA',value:640000},
  {stage:'Closed',type:'NDA'}, {stage:'Closed',type:'DPA'}, {stage:'Closed',type:'MSA',value:520000},
];
const AGREEMENT_NAMES: Record<ContractType, string> = { MSA:'Master Agreement', SOW:'Statement of Work', NDA:'Non-Disclosure Agreement', DPA:'Data Processing Agreement', Amendment:'Contract Amendment', 'Short Form':'Short Form Agreement', 'Order Form':'Order Form', POC:'Proof of Concept' };
function demoEntity(zone: string, country: string) {
  if (zone === 'GHQ') return 'Anheuser Busch InBev SA/NV (GHQ Leuven)';
  if (zone === 'NAZ' || /united states|usa/i.test(country)) return 'Anheuser-Busch InBev Services, LLC';
  if (zone === 'EUR' || zone === 'AFR' || zone === 'APAC') return 'Anheuser-Busch InBev International GmbH';
  if (zone === 'SAZ' || zone === 'MAZ') return 'AmBev Luxembourg Senningerberg, Risch Branch';
  return LEGAL_ENTITIES[0];
}
export const CONTRACTS: Contract[] = DEMO_SCENARIOS.map((scenario, i) => {
  const context = DEMO_SUPPLIER_CONTEXTS[scenario.supplier ?? i] ?? DEMO_SUPPLIER_CONTEXTS[i % DEMO_SUPPLIER_CONTEXTS.length];
  const parentScenario = scenario.parent == null ? undefined : DEMO_SCENARIOS[scenario.parent]!;
  const parentContext = parentScenario ? DEMO_SUPPLIER_CONTEXTS[parentScenario.supplier ?? scenario.parent!] : undefined;
  const supplier = parentContext?.supplier ?? context.supplier;
  const supplierCode = parentContext?.supplierCode ?? context.supplierCode;
  const parentSupplier = parentContext?.parentSupplier ?? context.parentSupplier;
  const category = parentContext?.category ?? context.category;
  const subcategory = parentContext?.subcategory ?? context.subcategory;
  const zone = parentContext?.zone ?? context.zone;
  const country = parentContext?.country ?? context.country;
  const collaborationModel = parentContext?.collaborationModel ?? context.collaborationModel;
  const type = scenario.type;
  const stage = scenario.stage;
  const startDate = stage === 'Active' || stage === 'Renewal' || stage === 'Expired' || stage === 'Terminated' || stage === 'Closed' ? addDays(today, -365 - (i % 8) * 45) : addDays(today, 12 + (i % 36));
  const endDate = scenario.endOffset != null ? addDays(today, scenario.endOffset) : stage === 'Active' ? addDays(today, 180 + (i % 6) * 30) : stage === 'Renewal' ? addDays(today, 45 + i % 30) : stage === 'Terminated' || stage === 'Closed' ? addDays(today, -20 - i % 90) : addDays(new Date(startDate), type === 'NDA' || type === 'DPA' ? 365 : 365 + (i % 3) * 180);
  const value = scenario.value ?? 0;
  const legalEntity = demoEntity(zone, country);
  const owner = at(OWNERS, i);
  const autoRenew = stage === 'Renewal' && type !== 'NDA' && type !== 'DPA';
  const riskScore = 28 + ((i * 17) % 65);
  return {
    id:`C-${1001+i}`, createdAt:iso(addDays(today,-(12+i*3))), title:`${supplier} – ${AGREEMENT_NAMES[type]}${type === 'SOW' ? ' · Work Order' : ''}`,
    supplier, supplierCode, type, category, subcategory, stage, value, start:iso(startDate), end:iso(endDate), noticeDays:60, autoRenew,
    risk:riskScore > 70 ? 'high' : riskScore > 45 ? 'medium' : 'low', riskScore, owner, law:zone === 'NAZ' ? 'New York' : 'England & Wales', liabilityCap:'2x annual fees', paymentTerms:150,
    gdpr:type === 'DPA' || type === 'MSA', dpa:type === 'DPA' || type === 'MSA', compliance:72 + ((i * 7) % 27), invoiced:isExecuted({stage}) ? Math.round(value * (0.18 + (i % 6) * 0.1)) : 0,
    amendments:type === 'Amendment' ? 0 : (stage === 'Active' && i === 21 ? 1 : 0), version:stage === 'Negotiation' || stage === 'Approval' ? 2 : 1, currency:'USD', valueBasis:value ? 'Total committed value' : 'Non-commercial',
    legalEntity, legalEntities:[legalEntity], zone, country, collaborationModel:collaborationModel as Contract['collaborationModel'], parentSupplier, paymentTermMethod:'Net', paymentRunFrequency:'1x month', dagValueBasis:'Total value',
    businessNeed:`${type === 'NDA' || type === 'DPA' ? 'Document confidentiality and data processing requirements' : `Procure ${subcategory.toLowerCase()} for ${country}`} with ${supplier}.`,
    businessUnit:context.mainCategory === 'INDIRECT' ? 'Corporate services' : context.mainCategory === 'DIRECT' ? 'Operations' : 'Supply chain', costCenter:`CC-${4100+i%8}`, requester:at(OWNERS,i+1), legalOwner:'S. Kim', procurementOwner:owner,
    sourcingEvent:value ? `SRC-${2501+i}` : 'Not applicable', purchaseOrder:isExecuted({stage}) && value ? `PO-${72001+i}` : 'Not issued', parentId:scenario.parent == null ? null : `C-${1001+scenario.parent}`,
    executionDate:isExecuted({stage}) ? iso(addDays(startDate,-3)) : null, renewalTermMonths:12, termType:autoRenew ? 'Automatic Renewal' : 'Fixed Term', renewalLimit:null, extensionOption:stage === 'Renewal', extensionDurationDefined:stage === 'Renewal', extensionMonths:12,
    terminationNoticeDays:60, approvedBudget:value, documentOrigin:'Buyer template', confidentiality:type === 'NDA' || type === 'DPA' ? 'Confidential' : 'Internal',
    ...(stage === 'Signature' ? {requiredSignatureDate:iso(addDays(today,14+i%8))} : {}),
  } as Contract;
});
for (const amendment of CONTRACTS.filter(c => c.type === 'Amendment' && c.stage === 'Active' && c.parentId)) {
  const parent = CONTRACTS.find(c => c.id === amendment.parentId);
  if (parent) { parent.value += amendment.value; parent.approvedBudget = parent.value; parent.end = amendment.end > parent.end ? amendment.end : parent.end; parent.amendments += 1; }
}

export const renewalNotice = (c: Contract) => c.termType === 'Perpetual' || !c.end ? { date: 'No expiry', days: Number.POSITIVE_INFINITY } : { date: iso(addDays(new Date(c.end), -c.noticeDays)), days: daysUntil(c.end) - c.noticeDays };
export const dpaStatus = (c: Pick<Contract, "gdpr" | "dpa" | "stage">) => !c.gdpr ? "Not applicable" : c.dpa && isExecuted(c) ? "Signed DPA" : "DPA review required";
function dagRolesForDraft(draft: AuthoringDraft, valueUsd = draft.noCommittedValue ? 0 : normalizeDagSpendToUsd(Number(String(draft.value).replace(/,/g, '')) || 0, draft.currency ?? 'USD', draft.valueBasis, draft.start, draft.end)) {
  return resolveDagApprovalRoles({
    category: draft.category ?? '', subcategory: draft.subcategory ?? '', zone: draft.zone ?? '', country: draft.country ?? '',
    collaborationModel: draft.collaborationModel ?? '', valueUsd, paymentDays: draft.paymentDays,
    contractEntity: (draft.legalEntities ?? []).join(', ') || draft.entity,
    hierarchicalType: (()=>{const type=TEMPLATES.find(template=>template.id===draft.templateId)?.type??'';return type==='MSA'?'Master Agreement':type;})(),
    templateAnswers: draft.templateQuestionAnswers ?? {},
    approvalQuestions: { dataPrivacy: draft.complianceAnswers?.['data-privacy-relevant'] ?? '', 'touch-point-vendor': draft.complianceAnswers?.['touch-point-vendor'] ?? '', 'agro-annual-pricing-policy': draft.complianceAnswers?.['agro-annual-pricing-policy'] ?? '' },
  });
}
function dagRolesForContract(contract: Contract, valueUsd = contract.value) {
  return resolveDagApprovalRoles({
    category: contract.category, subcategory: contract.subcategory, zone: contract.zone ?? '', country: contract.country ?? '', collaborationModel: contract.collaborationModel ?? '',
    valueUsd, paymentDays: String(contract.paymentTerms), contractEntity: contract.legalEntity, hierarchicalType: contract.type === 'MSA' ? 'Master Agreement' : contract.type,
    approvalQuestions: { dataPrivacy: contract.gdpr ? 'Yes' : 'No' },
  });
}
export const allReviewsApproved = (steps: { role: string; status: string }[], decisions: string[]) => steps.every((s) => s.status === "skipped" || s.status === "approved" || decisions.includes(s.role));
export const obligationStatus = (due: string, completed: string | null) => {
  if (completed) return "Done";
  const delta = Math.ceil((Date.parse(`${due}T00:00:00Z`) - Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)) / 86400000);
  return delta < 0 ? "Overdue" : delta <= 14 ? "Due soon" : "Upcoming";
};

export const contractById = (id: string) => CONTRACTS.find((c) => c.id === id);
export const daysUntil = (date: string) =>
  Math.round((new Date(date).getTime() - today.getTime()) / 86400000);

export const fmtMoney = (n: number) =>
  n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}K` : `$${n}`;

/* ---------- Clause library ---------- */
export interface Clause {
  id: string;
  name: string;
  family: string;
  placement?: 'Commercial Terms' | 'SOW' | 'General Standard Terms';
  risk: Risk;
  owner: string;
  standard: string;
  fallbacks: string[];
  neverAccept: string;
  usage: number;
  deviationRate: number;
  translations?: { pt?: string; es?: string; status?: 'Draft' | 'Legal approved' };
}

// Realistic playbook wording (illustrative, not legal advice). Index order is stable: CL-001..CL-015 map to these entries.
const CLAUSE_DEFS: [string, string, Risk, string, string[], string][] = [
  ["Limitation of Liability", "Risk allocation", "high",
    "Except for liability arising from (a) a party's gross negligence, fraud or wilful misconduct, (b) death or personal injury caused by negligence, (c) breach of the confidentiality or data protection obligations, or (d) the indemnities in this Agreement, each party's total aggregate liability arising out of or in connection with this Agreement, whether in contract, tort (including negligence) or otherwise, shall not exceed an amount equal to the total Fees paid and payable by Buyer in the twelve (12) months immediately preceding the event giving rise to the claim. Neither party shall be liable for any indirect, special or consequential loss, or for loss of profits, revenue or goodwill.",
    ["Each party's total aggregate liability shall not exceed two times (2x) the total Fees paid and payable in the twelve (12) months preceding the claim, subject to the same exclusions from the cap.",
     "Each party's total aggregate liability shall not exceed one and a half times (1.5x) the annual Fees, save that Supplier's liability for breach of its data protection obligations shall be subject to a separate cap of USD 5,000,000."],
    "Any clause that leaves Buyer's liability unlimited while capping Supplier's liability, or that removes data protection breaches from the excluded heads of loss."],
  ["Indemnification", "Risk allocation", "high",
    "Supplier shall defend, indemnify and hold harmless Buyer, its Affiliates and their respective officers, directors and employees from and against all losses, damages, costs (including reasonable legal fees) and liabilities arising out of any third-party claim that (a) the Deliverables or Services infringe any Intellectual Property Right, or (b) results from Supplier's negligence, wilful misconduct or breach of applicable law. Buyer shall promptly notify Supplier of any such claim, permit Supplier to control its defence, and provide reasonable cooperation at Supplier's cost.",
    ["Each party shall indemnify the other against third-party claims for infringement of Intellectual Property Rights arising from materials supplied by the indemnifying party, subject to prompt notice and control of the defence."],
    "Buyer indemnifies Supplier for all third-party claims, or Supplier's indemnity is subject to the general liability cap."],
  ["Termination for Convenience", "Term & exit", "medium",
    "Buyer may terminate this Agreement, or any Order, in whole or in part, for convenience at any time by giving Supplier not less than ninety (90) days' written notice. On termination Buyer shall pay for Services properly performed and Goods delivered up to the effective date of termination, and Supplier shall have no claim for loss of anticipated profits.",
    ["Buyer may terminate for convenience on one hundred and twenty (120) days' written notice.",
     "Buyer may terminate for convenience on ninety (90) days' written notice, subject to payment of a wind-down fee equal to one (1) month's average Fees."],
    "No right of termination for convenience, or a termination fee exceeding three (3) months of Fees."],
  ["Payment Terms", "Commercial", "medium",
    "Supplier shall invoice Buyer monthly in arrears in accordance with the Price Sheet. Buyer shall pay each valid and undisputed invoice within one hundred and fifty (150) days of receipt. Buyer may withhold payment of any amount it disputes in good faith, provided it notifies Supplier of the dispute within fifteen (15) days of receipt of the invoice. No late payment interest shall accrue on disputed amounts.",
    ["Buyer shall pay each valid and undisputed invoice within forty-five (45) days of receipt.",
     "Buyer shall pay each valid and undisputed invoice within thirty (30) days of receipt, and Supplier shall grant an early payment discount of two percent (2%)."],
    "Payment in advance, or within fewer than thirty (30) days without a discount."],
  ["Auto-Renewal", "Term & exit", "medium",
    "This Agreement shall commence on the Effective Date and continue for the Initial Term. It shall not renew automatically. Any extension or renewal shall be agreed in writing and signed by authorised representatives of both parties before the expiry of the then-current term.",
    ["On expiry of the Initial Term this Agreement shall renew for successive periods of twelve (12) months unless either party gives at least ninety (90) days' written notice of non-renewal before the end of the then-current term. Renewal pricing shall not exceed the prices in force at expiry."],
    "Automatic renewal for periods longer than twenty-four (24) months, or with a non-renewal notice period shorter than thirty (30) days."],
  ["Data Protection", "Compliance", "high",
    "Where Supplier processes Personal Data on behalf of Buyer, Supplier shall: (a) process such Personal Data only on Buyer's documented instructions and in accordance with the Data Processing Agreement and Applicable Data Protection Law, including the GDPR; (b) implement appropriate technical and organisational measures to protect it; (c) not engage any sub-processor without Buyer's prior written consent; (d) notify Buyer without undue delay, and in any event within forty-eight (48) hours, of becoming aware of a Personal Data Breach; and (e) not transfer Personal Data outside the EEA or UK without appropriate safeguards.",
    ["Supplier may engage the sub-processors listed in Annex 3 and may add or replace sub-processors on thirty (30) days' prior written notice, during which Buyer may object on reasonable grounds."],
    "Supplier may transfer Personal Data outside the EEA or UK without appropriate safeguards, or breach notification exceeds seventy-two (72) hours."],
  ["Confidentiality", "Compliance", "low",
    "Each party shall keep the other party's Confidential Information strictly confidential, use it only for the purposes of this Agreement and disclose it only to its employees, Affiliates and advisers who need to know it and are bound by equivalent obligations. These obligations do not apply to information that is or becomes public other than through breach, was lawfully known before disclosure, or must be disclosed by law. This clause survives for five (5) years after termination or expiry.",
    ["The confidentiality obligations survive for three (3) years after termination or expiry, save for trade secrets, which remain protected for so long as they remain trade secrets."],
    "No confidentiality obligation on Supplier, or a survival period shorter than two (2) years."],
  ["Governing Law", "Boilerplate", "low",
    "This Agreement and any dispute or claim (including non-contractual disputes or claims) arising out of or in connection with it shall be governed by and construed in accordance with the laws of England and Wales. The courts of England and Wales shall have exclusive jurisdiction to settle any such dispute or claim.",
    ["This Agreement is governed by the laws of the State of New York, and the state and federal courts located in New York County shall have exclusive jurisdiction.",
     "This Agreement is governed by the laws of the country of Buyer's contracting entity, and its competent courts shall have exclusive jurisdiction."],
    "Laws or courts of a jurisdiction where Buyer has no presence."],
  ["Service Levels", "Performance", "medium",
    "Supplier shall provide the Services so as to achieve at least 99.9% Availability in each calendar month, measured as set out in the Service Level Schedule. If Availability falls below the target, Supplier shall credit Buyer five percent (5%) of the monthly Fees for each 0.1% shortfall, up to a maximum of twenty-five percent (25%). Three (3) consecutive months of failure entitle Buyer to terminate for material breach. Service credits are without prejudice to Buyer's other rights and remedies.",
    ["Supplier shall achieve 99.5% monthly Availability, with service credits capped at fifteen percent (15%) of the monthly Fees."],
    "Service levels are targets only, with no service credits or termination right."],
  ["Price Adjustment", "Commercial", "medium",
    "The prices set out in the Price Sheet are fixed for the Initial Term. Thereafter Supplier may request an adjustment no more than once in any twelve (12) month period, on at least ninety (90) days' written notice and supported by evidence. Any increase shall not exceed the lower of the change in the Consumer Price Index over the preceding twelve months and three percent (3%), and shall take effect only once recorded in an updated Price Sheet approved by Buyer.",
    ["Price increases shall not exceed the change in the Consumer Price Index plus one percentage point (CPI + 1%) per year."],
    "Supplier may change prices at its discretion, or without updating the agreed Price Sheet."],
  ["Intellectual Property", "Risk allocation", "high",
    "All Intellectual Property Rights in the Deliverables and any work product created by Supplier specifically for Buyer under this Agreement shall vest in Buyer on creation, and Supplier hereby assigns all such rights to Buyer with full title guarantee upon payment of the relevant Fees. Supplier retains ownership of its pre-existing materials and grants Buyer a non-exclusive, perpetual, royalty-free licence to use any such materials incorporated in the Deliverables.",
    ["Supplier retains ownership of the Deliverables and grants Buyer a perpetual, irrevocable, worldwide, royalty-free licence to use, modify and sub-license them for Buyer's business purposes."],
    "Supplier owns all Deliverables and grants only a term-limited or revocable licence."],
  ["Audit Rights", "Compliance", "low",
    "Supplier shall keep complete and accurate records relating to the Services and the Fees for at least six (6) years. Buyer or its appointed auditor may, on thirty (30) days' written notice and no more than once in any twelve (12) month period (save where a material irregularity is suspected), audit such records during normal business hours. If an audit reveals an overcharge of more than five percent (5%), Supplier shall reimburse the overcharge and the reasonable cost of the audit.",
    ["Audits shall be carried out only by an independent third-party auditor bound by confidentiality, at Buyer's cost."],
    "No audit or records retention rights."],
  ["Insurance", "Risk allocation", "low",
    "Supplier shall maintain, with reputable insurers, for the term of this Agreement and for six (6) years thereafter: professional indemnity insurance of not less than USD 5,000,000 per claim; public and product liability insurance of not less than USD 10,000,000 per occurrence; and employer's liability insurance as required by law. Supplier shall provide certificates of insurance on request.",
    ["Professional indemnity insurance of not less than USD 2,000,000 per claim, with other cover as above."],
    "No insurance requirement, or cover below USD 1,000,000."],
  ["Force Majeure", "Boilerplate", "low",
    "Neither party shall be in breach of this Agreement nor liable for delay in performing its obligations to the extent caused by an event beyond its reasonable control, provided it promptly notifies the other party and uses reasonable endeavours to mitigate the effect. If the event continues for more than sixty (60) days, the unaffected party may terminate this Agreement on written notice. A Force Majeure Event does not include labour disputes involving the affected party's own workforce, or changes in market prices.",
    ["Force majeure expressly includes epidemics, pandemics and cyber-attacks not resulting from the affected party's failure to maintain reasonable security measures."],
    "Force majeure includes Supplier's own labour disputes, subcontractor failure or price increases."],
  ["Warranties", "Performance", "medium",
    "Supplier warrants that (a) the Services will be performed with reasonable skill and care in accordance with good industry practice; (b) the Goods and Deliverables will conform to the Specification and be free from material defects in design, materials and workmanship for twelve (12) months from acceptance; and (c) it will comply with all applicable laws. Supplier shall, at Buyer's option, promptly repair, replace or re-perform any non-conforming item at no additional cost.",
    ["The warranty period for Goods and Deliverables is six (6) months from acceptance."],
    "Goods or Deliverables are provided as-is, with all warranties excluded."],
];

export const PARTY_IDENTIFICATION_CLAUSE_ID = "CL-061";
export const CLAUSES: Clause[] = [...Array.from({ length: 60 }, (_, i) => {
  const d = at(CLAUSE_DEFS, i);
  const variant = Math.floor(i / CLAUSE_DEFS.length);
  return {
    id: `CL-${String(i + 1).padStart(3, "0")}`,
    name: variant ? `${d[0]} (${at(["", "SaaS", "Supply", "Services"], variant)})` : d[0],
    family: d[1],
    risk: d[2],
    owner: at(OWNERS, i),
    standard: d[3],
    fallbacks: d[4],
    neverAccept: d[5],
    ...(CLAUSE_TRANSLATIONS[d[0]] ? { translations: { ...CLAUSE_TRANSLATIONS[d[0]]!, status: 'Draft' as const } } : {}),
    usage: Math.round(5 + rnd() * 120),
    deviationRate: Math.round(rnd() * 45),
  };
}), {
  id: PARTY_IDENTIFICATION_CLAUSE_ID,
  name: "Identification",
  family: "Boilerplate",
  risk: "low",
  owner: "Legal",
  standard: "This agreement is made between {{Buyer}} (“Buyer”) and {{Supplier}} (“Supplier”){{ParentAgreement}}.",
  fallbacks: [],
  neverAccept: "",
  translations: { pt: "Este contrato é celebrado entre {{Buyer}} (“Comprador”) e {{Supplier}} (“Fornecedor”){{ParentAgreement}}.", es: "Este contrato se celebra entre {{Buyer}} (“Comprador”) y {{Supplier}} (“Proveedor”){{ParentAgreement}}.", status: 'Draft' },
  usage: 0,
  deviationRate: 0,
},
  { id: 'CL-DIR-001', name: 'Take-or-Pay / Minimum Volume', family: 'Commercial · Direct Procurement', risk: 'high', owner: 'Legal', standard: 'Buyer will purchase at least [minimum volume] during [measurement period]. Any take-or-pay remedy applies only to the shortfall below that minimum and is calculated using the agreed unit price, subject to the agreed tolerance, forecasting process, and any stated exceptions.', fallbacks: [], neverAccept: '', usage: 0, deviationRate: 0, translations: { pt: 'O Comprador adquirirá pelo menos [volume mínimo] durante [período de medição]. Qualquer obrigação de pagamento pelo volume mínimo aplica-se somente à diferença abaixo desse mínimo e será calculada pelo preço unitário acordado, sujeita à tolerância, ao processo de previsão e às exceções expressamente acordadas.', es: 'El Comprador adquirirá al menos [volumen mínimo] durante [período de medición]. Cualquier obligación de pago por volumen mínimo se aplicará únicamente al déficit respecto de ese mínimo y se calculará al precio unitario acordado, sujeta a la tolerancia, al proceso de previsión y a las excepciones expresamente acordadas.', status: 'Draft' } },
  { id: 'CL-DIR-002', name: 'Incoterm', family: 'Commercial · Direct Procurement', risk: 'medium', owner: 'Legal', standard: 'Delivery of the Goods will be made [Incoterm rule] [precisely named place or port], Incoterms® 2020. The parties will identify the point of delivery and allocation of transport, insurance, customs and risk in accordance with that rule.', fallbacks: [], neverAccept: '', usage: 0, deviationRate: 0, translations: { pt: 'A entrega dos Bens ocorrerá conforme a regra [regra Incoterms] no [local ou porto precisamente identificado], Incoterms® 2020. As partes identificarão o ponto de entrega e a alocação de transporte, seguro, alfândega e risco de acordo com essa regra.', es: 'La entrega de los Bienes se realizará conforme a la regla [regla Incoterms] en [lugar o puerto identificado con precisión], Incoterms® 2020. Las partes identificarán el punto de entrega y la asignación del transporte, seguro, aduanas y riesgo de acuerdo con dicha regla.', status: 'Draft' } },
  { id: 'CL-DIR-003', name: 'Most-Favoured-Nation (MFN)', family: 'Commercial · Direct Procurement', risk: 'high', owner: 'Legal', standard: 'If Supplier offers a third party materially more favourable terms for substantially similar goods or services under comparable circumstances, Supplier will notify Buyer and offer Buyer the benefit of those terms from the same effective date, subject to the agreed scope and exceptions.', fallbacks: [], neverAccept: '', usage: 0, deviationRate: 0, translations: { pt: 'Se o Fornecedor oferecer a terceiro condições materialmente mais favoráveis para bens ou serviços substancialmente semelhantes em circunstâncias comparáveis, o Fornecedor notificará o Comprador e oferecerá a este o benefício dessas condições a partir da mesma data de vigência, observados o escopo e as exceções acordados.', es: 'Si el Proveedor ofrece a un tercero condiciones materialmente más favorables para bienes o servicios sustancialmente similares en circunstancias comparables, notificará al Comprador y le ofrecerá el beneficio de esas condiciones desde la misma fecha de vigencia, sujeto al alcance y las excepciones acordados.', status: 'Draft' } },
  { id: 'CL-DIR-004', name: 'Meet Competition', family: 'Commercial · Direct Procurement', risk: 'medium', owner: 'Legal', standard: 'If Buyer receives a bona fide competing offer for substantially similar goods or services, Buyer may provide the relevant commercial details to Supplier. Supplier will have [response period] to match or improve the offer; if it does not, Buyer may source the affected volume elsewhere without penalty.', fallbacks: [], neverAccept: '', usage: 0, deviationRate: 0, translations: { pt: 'Se o Comprador receber uma oferta concorrente de boa-fé para bens ou serviços substancialmente semelhantes, poderá fornecer ao Fornecedor os detalhes comerciais pertinentes. O Fornecedor terá [prazo de resposta] para igualar ou melhorar a oferta; caso não o faça, o Comprador poderá contratar o volume afetado de outra fonte, sem penalidade.', es: 'Si el Comprador recibe una oferta competidora de buena fe para bienes o servicios sustancialmente similares, podrá proporcionar al Proveedor los detalles comerciales pertinentes. El Proveedor dispondrá de [plazo de respuesta] para igualar o mejorar la oferta; si no lo hace, el Comprador podrá obtener el volumen afectado de otra fuente sin penalización.', status: 'Draft' } },
  { id: 'CL-DIR-005', name: 'Continuous Improvement', family: 'Commercial · Direct Procurement', risk: 'medium', owner: 'Legal', standard: 'The parties will meet at least [frequency] to identify and review measurable opportunities to improve cost, quality, yield, service and sustainability for [relevant category or goods]. Agreed initiatives, owners and target dates will be recorded and tracked by the parties.', fallbacks: [], neverAccept: '', usage: 0, deviationRate: 0, translations: { pt: 'As partes se reunirão pelo menos a cada [frequência] para identificar e revisar oportunidades mensuráveis de melhoria de custo, qualidade, rendimento, serviço e sustentabilidade para [categoria ou bens relevantes]. As iniciativas acordadas, os responsáveis e as datas-alvo serão registrados e acompanhados pelas partes.', es: 'Las partes se reunirán al menos cada [frecuencia] para identificar y revisar oportunidades medibles de mejora de costos, calidad, rendimiento, servicio y sostenibilidad para [categoría o bienes pertinentes]. Las iniciativas acordadas, los responsables y las fechas objetivo serán registradas y supervisadas por las partes.', status: 'Draft' } },
  { id: 'CL-DIR-006', name: 'Tolling Rights', family: 'Commercial · Direct Procurement', risk: 'high', owner: 'Legal', standard: 'Buyer will provide [identified input materials] to Supplier solely for conversion into [finished goods]. Supplier will segregate and safeguard Buyer-owned inputs, maintain quantity and loss records, apply the agreed conversion price, and return the finished goods and unused inputs under the agreed delivery terms.', fallbacks: [], neverAccept: '', usage: 0, deviationRate: 0, translations: { pt: 'O Comprador fornecerá [insumos identificados] ao Fornecedor exclusivamente para conversão em [produtos acabados]. O Fornecedor segregará e protegerá os insumos de propriedade do Comprador, manterá registros de quantidades e perdas, aplicará o preço de conversão acordado e devolverá os produtos acabados e os insumos não utilizados conforme as condições de entrega acordadas.', es: 'El Comprador proporcionará al Proveedor [insumos identificados] exclusivamente para su transformación en [productos terminados]. El Proveedor separará y protegerá los insumos propiedad del Comprador, mantendrá registros de cantidades y pérdidas, aplicará el precio de conversión acordado y devolverá los productos terminados y los insumos no utilizados conforme a las condiciones de entrega acordadas.', status: 'Draft' } },
  { id: 'CL-DIR-007', name: 'Sustainability · Eclipse', family: 'Sustainability · Direct Procurement', risk: 'medium', owner: 'Legal', standard: 'Supplier will meet the applicable Eclipse standard for this category, maintain the agreed sustainability controls, and provide reasonable evidence of performance on request. The parties will record category-specific targets, reporting cadence and corrective actions in writing.', fallbacks: ['Supplier will meet the Eclipse Advanced requirements for this category, including enhanced measurable targets, periodic performance reporting and corrective actions for material gaps.', 'Supplier will meet the minimum applicable legal requirements and the Buyer’s baseline sustainability expectations for this category, without additional category-specific targets unless agreed in writing.'], neverAccept: '', usage: 0, deviationRate: 0, translations: { pt: 'O Fornecedor cumprirá os requisitos de sustentabilidade identificados pelo Comprador para esta categoria e fornecerá evidências razoáveis de desempenho quando solicitado. As partes acordarão por escrito quaisquer metas específicas da categoria, periodicidade de relatórios e ações corretivas.', es: 'El Proveedor cumplirá los requisitos de sostenibilidad identificados por el Comprador para esta categoría y proporcionará evidencia razonable de desempeño cuando se solicite. Las partes acordarán por escrito los objetivos específicos de la categoría, la periodicidad de los informes y las medidas correctivas.', status: 'Draft' } },
  ...SAAS_MSA_PLAYBOOK_CLAUSES.map((clause) => ({
    id: `CL-SAAS-${clause.id}`,
    name: clause.label,
    family: clause.label.replace(/^\d+(?:\.\d+)*(?:\([^)]*\))?\s*/, '').split('"')[0].trim() || 'SaaS MSA · Legal',
    risk: 'medium' as Risk,
    owner: 'Legal',
    standard: clause.standard,
    fallbacks: clause.alternatives,
    neverAccept: '',
    usage: 0,
    deviationRate: 0,
  })),
  { id: 'CL-SAAS-PROC-SLA', name: 'Service Level and Credits Details', family: 'SaaS · Procurement', risk: 'medium', owner: 'Connect Contracts', standard: 'Service availability, measurement, support response targets, service credits and any claim process will be defined in this Schedule. The parties will record the applicable monthly availability target, exclusions, calculation method, reporting source, credit tiers and any escalation or termination rights here. No target or credit applies unless the parties complete and agree the corresponding values.', fallbacks: [], neverAccept: '', usage: 0, deviationRate: 0 },
  { id: 'CL-SAAS-PROC-KPI', name: 'Service Level KPIs', family: 'SaaS · Procurement', risk: 'medium', owner: 'Connect Contracts', standard: 'Supplier will report the agreed service measures at the cadence stated below. Each report will show the measurement period, target, actual result, calculation method, material incidents and corrective actions. The parties will identify the reporting owner, delivery date and review meeting in the service schedule.', fallbacks: [], neverAccept: '', usage: 0, deviationRate: 0 },
  { id: 'CL-SAAS-PROC-DELIVERABLES', name: 'Deliverable Details', family: 'SaaS · Procurement', risk: 'low', owner: 'Connect Contracts', standard: 'Supplier will provide the deliverables listed in this Schedule in the agreed format and by each stated due date. For each deliverable, the parties will identify the description, acceptance criteria, responsible contact, review period and any dependencies. Supplier will correct a deliverable that does not meet the agreed acceptance criteria within the agreed cure period.', fallbacks: [], neverAccept: '', usage: 0, deviationRate: 0 },
  { id: 'CL-SAAS-PROC-CHARGES', name: 'Software Charges', family: 'SaaS · Procurement', risk: 'medium', owner: 'Connect Contracts', standard: 'The subscription charges, billing frequency, user or usage bands, currency, taxes and any one-time fees are those set out in the agreed Software Order or Price Sheet. Supplier may not add a charge or change an agreed rate unless the parties approve the change in writing. The parties will state any usage measurement, overage rate and invoice detail requirements in the applicable order.', fallbacks: [], neverAccept: '', usage: 0, deviationRate: 0 },
  { id: 'CL-SAAS-PROC-SUBPROCESSORS', name: 'Approved Sub-processors', family: 'SaaS · Procurement', risk: 'high', owner: 'Connect Contracts', standard: 'Supplier may use only the sub-processors identified in the agreed schedule to process Buyer data. Supplier will identify each sub-processor, its service, processing location and data access. Any addition or replacement must follow the notice, objection and approval process in the applicable data protection terms. Supplier remains responsible for each sub-processor’s acts and omissions.', fallbacks: [], neverAccept: '', usage: 0, deviationRate: 0 },
];

/* ---------- Templates ---------- */
export const TEMPLATES = [
  { id: "T-MSA", name: "Master Services Agreement", type: "MSA", clauses: 24, uses: 132, updated: "2026-08-12" },
  { id: "T-SOW", name: "Statement of Work", type: "SOW", clauses: 12, uses: 284, updated: "2026-09-02" },
  { id: "T-NDA", name: "Non-Disclosure Agreement", type: "NDA", clauses: 9, uses: 512, updated: "2026-05-21" },
  { id: "T-DPA", name: "Data Processing Agreement", type: "DPA", clauses: 18, uses: 96, updated: "2026-07-30" },
  { id: "T-AMENDMENT", name: "Contract Amendment", type: "Amendment", clauses: 7, uses: 0, updated: "2026-11-30" },
  { id: "T-SHORT-TERM", name: "Short Form Agreement", type: "Short Form", clauses: 8, uses: 0, updated: "2026-12-15" },
  { id: "T-ORDER-FORM", name: "Order Form", type: "Order Form", clauses: 3, uses: 0, updated: "2026-12-15" },
  { id: "T-POC", name: "Proof of Concept", type: "POC", clauses: 4, uses: 0, updated: "2026-12-02" },
];

/* ---------- Redlines ---------- */
export type Segment = { t: string; kind?: "ins" | "del" };
export interface RedlineSection {
  clause: string;
  segments: Segment[];
  author: "Supplier" | "Buyer";
  deviation: Risk | null;
  aiNote: string;
  suggestion: string;
  comments: { who: string; text: string; at: string }[];
}

export const REDLINES: RedlineSection[] = [
  {
    clause: "1. Limitation of Liability",
    author: "Supplier",
    deviation: "high",
    segments: [
      { t: "Each party's aggregate liability shall not exceed " },
      { t: "the fees paid in the twelve (12) months preceding the claim", kind: "del" },
      { t: "fifty percent (50%) of the fees paid in the six (6) months preceding the claim", kind: "ins" },
      { t: ", excluding liability for death, personal injury, fraud " },
      { t: "and breach of data protection obligations", kind: "del" },
      { t: "." },
    ],
    aiNote: "Cap reduced ~75% vs playbook and data-breach carve-out removed. Outside approved fallbacks.",
    suggestion: "Counter with Fallback 2: cap at 1.5x annual fees, keep data-breach carve-out up to $5M.",
    comments: [{ who: "Supplier Legal", text: "Our insurer cannot cover 12 months of fees.", at: "Oct 17" }],
  },
  {
    clause: "2. Payment Terms",
    author: "Supplier",
    deviation: "medium",
    segments: [
      { t: "Undisputed invoices are payable within " },
      { t: "sixty (60)", kind: "del" },
      { t: "thirty (30)", kind: "ins" },
      { t: " days of receipt." },
    ],
    aiNote: "Payment terms shortened to 30 days versus the standard buyer term of 150. Finance should assess cash-flow impact using the payment schedule.",
    suggestion: "Counter with approved Fallback 1: payment within 45 days. Any early-payment discount needs separate Finance review.",
    comments: [],
  },
  {
    clause: "3. Auto-Renewal",
    author: "Supplier",
    deviation: "medium",
    segments: [
      { t: "The Agreement " },
      { t: "shall not renew automatically", kind: "del" },
      { t: "shall automatically renew for successive twenty-four (24) month periods unless either party gives thirty (30) days notice", kind: "ins" },
      { t: "." },
    ],
    aiNote: "24-month auto-renewal with 30-day notice exceeds approved fallback (12 months / 90 days).",
    suggestion: "Counter with Fallback 1: 12 months auto-renewal, 90 days notice.",
    comments: [{ who: "J. Patel", text: "Finance will not approve 24-month lock-in.", at: "Oct 18" }],
  },
  {
    clause: "4. Confidentiality",
    author: "Supplier",
    deviation: null,
    segments: [
      { t: "Each party shall keep confidential information secret for " },
      { t: "five (5)", kind: "del" },
      { t: "three (3)", kind: "ins" },
      { t: " years after termination." },
    ],
    aiNote: "Matches approved Fallback 1. Low risk.",
    suggestion: "Accept.",
    comments: [],
  },
  {
    clause: "5. Governing Law",
    author: "Buyer",
    deviation: null,
    segments: [{ t: "This Agreement is governed by the laws of England and Wales." }],
    aiNote: "Unchanged from template.",
    suggestion: "No action needed.",
    comments: [],
  },
];

export const VERSIONS = [
  { v: "v1", who: "Buyer", at: "Sep 28", note: "Issued from MSA template" },
  { v: "v2", who: "Supplier", at: "Oct 06", note: "14 changes, 3 comments" },
  { v: "v3", who: "Buyer", at: "Oct 11", note: "Countered 9, accepted 5" },
  { v: "v4", who: "Supplier", at: "Oct 17", note: "5 open changes" },
];

/* ---------- Requests ---------- */
export const REQUESTS = Array.from({ length: 9 }, (_, i) => ({
  id: `R-${301 + i}`,
  title: at(["New WMS SaaS", "Freight lanes 2027", "Consulting SOW", "Packaging resin", "Cloud hosting renewal", "Pilot NDA", "Facilities cleaning", "Data enrichment API", "Spare parts supply"], i),
  requester: at(OWNERS, (i + 2)),
  supplier: at(SUPPLIERS, i),
  type: at(["MSA", "SOW", "SOW", "SOW", "MSA", "NDA", "MSA", "MSA", "MSA"] as const, i),
  value: i === 5 ? 0 : Math.round((20 + rnd() * 2000) * 1000),
  submitted: iso(addDays(today, -i * 2)),
  status: at(["New", "Triage", "In authoring", "New", "Triage", "Approved", "New", "Triage", "In authoring"], i),
  aiTemplate: TEMPLATES.find((t) => t.type === at(["MSA", "SOW", "SOW", "SOW", "MSA", "NDA", "MSA", "MSA", "MSA"], i))?.name ?? "Master Services Agreement",
  aiPath: at(["DAG route selected in Contract Creation", "Commercial DAG rule", "Parent agreement review", "DAG route selected in Contract Creation", "Renewal DAG rule", "NDA workflow", "DAG route selected in Contract Creation", "DAG route selected in Contract Creation", "Commercial DAG rule"], i),
}));

export const REQUEST_STATUSES = ["Draft", "New", "Triage", "Needs information", "In review", "Approved", "In authoring", "Rejected", "Withdrawn"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export interface RequestForm {
  title: string; purpose: string; kind: "New contract" | "Renewal" | "Amendment";
  type: string; supplier: string; category: string; value: string;
  entity: string; unit: string; costCenter: string; neededBy: string; sourcingEvent: string;
  parentId: string; requester: string; supplierPaper: boolean; data: boolean; critical: boolean;
  attachments: { name: string; size: number }[];
}
export interface DemoRequest extends RequestForm {
  id: string; submitted: string; status: RequestStatus; owner: string;
  reviews: { role: string; status: "pending" | "approved" }[];
  activity: { message: string; actor: string; at: string }[];
}
export const emptyRequest = (): RequestForm => ({
  title: "", purpose: "", kind: "New contract", type: "MSA", supplier: SUPPLIERS[0] ?? "",
  category: "IT & Software", value: "250000", entity: LEGAL_ENTITIES[0] ?? "",
  unit: BUSINESS_UNITS[0] ?? "", costCenter: "", neededBy: "2026-12-01", sourcingEvent: "",
  parentId: "", requester: "L. Coelho", supplierPaper: false, data: false, critical: false, attachments: [],
});
export function requestErrors(form: RequestForm): string[] {
  const errors: string[] = [];
  if (!form.title.trim()) errors.push("Enter a request title.");
  if (!form.purpose.trim()) errors.push("Enter the business need.");
  if (!form.requester.trim() || !form.supplier || !form.entity || !form.unit || !form.costCenter.trim()) errors.push("Complete requester, supplier, legal entity, business unit and cost center.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.neededBy) || form.neededBy < DEMO_AS_OF) errors.push("Required signature date must be on or after 19 Oct 2026.");
  if (isCommercial(form.type) && (!form.value.trim() || !Number.isFinite(Number(form.value)) || Number(form.value) < 0)) errors.push("Enter a valid non-negative committed value.");
  if (form.kind !== "New contract" || form.type === "SOW" || form.type === "DPA" || form.type === "Order Form") {
    const requiresParentMsa = form.type === "SOW" || form.type === "DPA";
    const parent = CONTRACTS.find((c) => c.id === form.parentId && c.supplier === form.supplier && (c.stage === "Active" || c.stage === "Renewal") && (!requiresParentMsa || c.type === "MSA"));
    if (!parent) errors.push(requiresParentMsa ? "Select an active parent MSA for this supplier." : "Select an active parent agreement for this supplier.");
  }
  return errors;
}
export function requestRecommendation(form: RequestForm) {
  return {
    template: TEMPLATES.find((t) => t.type === form.type)?.name ?? "Master Services Agreement",
    path: "Request intake review · DAG routing is selected in Contract Creation",
    roles: ["Procurement", "Business owner"],
  };
}
export function makeRequest(form: RequestForm, id: string, draft = false): DemoRequest {
  return { ...form, value: isCommercial(form.type) ? form.value : "0", id, submitted: DEMO_AS_OF, status: draft ? "Draft" : "New", owner: "Unassigned", reviews: requestRecommendation(form).roles.map((role) => ({ role, status: "pending" })), activity: [{ message: draft ? "Draft saved" : "Request submitted", actor: form.requester, at: "19 Oct 2026" }] };
}
export type RequestAction = "triage" | "clarify" | "resubmit" | "review" | "reject" | "withdraw" | "author";
export function transitionRequest(request: DemoRequest, action: RequestAction, note = ""): DemoRequest {
  const allowed: Record<RequestAction, RequestStatus[]> = {
    triage: ["New"], clarify: ["Triage", "In review"], resubmit: ["Needs information"], review: ["Triage"],
    reject: ["Triage", "In review"], withdraw: ["Draft", "New", "Triage", "Needs information", "In review", "Approved"], author: ["Approved"],
  };
  if (!allowed[action].includes(request.status)) return request;
  if (["clarify", "reject", "resubmit"].includes(action) && !note.trim()) return request;
  if ((action === "review" || action === "resubmit") && requestErrors(request).length) return request;
  if (action === "review" && request.owner === "Unassigned") return request;
  if (action === "author" && !request.reviews.every((r) => r.status === "approved")) return request;
  const statuses: Record<RequestAction, RequestStatus> = { triage: "Triage", clarify: "Needs information", resubmit: "Triage", review: "In review", reject: "Rejected", withdraw: "Withdrawn", author: "In authoring" };
  const messages: Record<RequestAction, string> = { triage: "Triage started", clarify: "Information requested", resubmit: "Clarification submitted", review: "Intake reviews started", reject: "Request rejected", withdraw: "Request withdrawn", author: "Draft workspace created" };
  return { ...request, status: statuses[action], activity: [{ message: `${messages[action]}${note ? `: ${note}` : ""}`, actor: "L. Coelho", at: "19 Oct 2026" }, ...request.activity] };
}
export function approveRequestReview(request: DemoRequest, role: string): DemoRequest {
  if (request.status !== "In review" || !request.reviews.some((r) => r.role === role && r.status === "pending")) return request;
  const reviews = request.reviews.map((r) => r.role === role ? { ...r, status: "approved" as const } : r);
  return { ...request, reviews, status: reviews.every((r) => r.status === "approved") ? "Approved" : "In review", activity: [{ message: `${role} intake review approved`, actor: `${role} reviewer · demo`, at: "19 Oct 2026" }, ...request.activity] };
}
export const DEMO_REQUESTS: DemoRequest[] = REQUESTS.map((r, i) => {
  const parent = CONTRACTS.find((c) => c.type === "MSA" && (c.stage === "Active" || c.stage === "Renewal"));
  const form: RequestForm = { ...emptyRequest(), title: r.title, purpose: `Secure ${r.title.toLowerCase()} for the 2027 operating plan.`, supplier: r.type === "SOW" && parent ? parent.supplier : r.supplier, type: r.type, value: String(r.value), requester: r.requester, costCenter: `CC-${4100 + i}`, category: r.type === "MSA" ? "IT & Software" : r.type === "SOW" ? "Professional Services" : "Facilities", data: i % 3 === 0, critical: i === 4, parentId: r.type === "SOW" ? parent?.id ?? "" : "", attachments: [{ name: `${r.id}-business-requirements.pdf`, size: 48200 }] };
  const request = makeRequest(form, r.id);
  const status: RequestStatus = r.status === "Triage" ? "Triage" : r.status === "Approved" ? "Approved" : r.status === "In authoring" ? "In authoring" : "New";
  return { ...request, submitted: r.submitted, status, owner: status === "New" ? "Unassigned" : at(OWNERS, i), reviews: request.reviews.map((review) => ({ ...review, status: status === "Approved" || status === "In authoring" ? "approved" : "pending" })), activity: [{ message: `Request ${status === "New" ? "submitted" : status.toLowerCase()}`, actor: r.requester, at: r.submitted }] };
});

/* ---------- Approvals ---------- */
export const APPROVALS = CONTRACTS.filter((c) => c.stage === "Approval").map((c) => ({
  contract: c,
  steps: dagRolesForContract(c).roles.map(role => ({ role, who: "Approver to be assigned", status: "pending" as const })),
  reason: dagRolesForContract(c).ruleIds.join(" · ") || "No matching DAG rule for this legacy demo category; classify the contract before starting DAG.",
}));

export const AUDIT = APPROVALS.map(({ contract: c }, i) => ({ at: `Oct 19 09:${String(i).padStart(2, "0")}`, who: c.procurementOwner, what: `Submitted ${c.id} for mandatory reviewer decisions` }));

/* ---------- Signatures ---------- */
export const SIGNATURES = CONTRACTS.filter((c) => c.stage === "Signature").map((c, i) => ({
  contract: c,
  sent: iso(addDays(today, -(i + 2))),
  signers: [
    { name: `${c.supplier} – authorised signatory`, side: "Supplier", status: i % 2 ? "signed" : "pending" },
    { name: `${c.legalEntity} – authorised signatory 1`, side: "Buyer", status: "pending" },
    { name: `${c.legalEntity} – authorised signatory 2`, side: "Buyer", status: "pending" },
  ] as { name: string; side: string; status: "signed" | "pending" | "viewed" }[],
}));

/* ---------- Obligations ---------- */
/** Obligation templates per contract type; every live contract gets its own commitments. */
type OblTpl = [type: string, detail: string, clause: string, freq: string, party: 'Supplier' | 'Buyer', cadenceDays: number];
const OBL_TEMPLATES: Record<string, OblTpl[]> = {
  Supply: [["Deliverable", "Monthly on-time-in-full delivery report", "Schedule B §2", "Monthly", "Supplier", 30], ["Price review", "Annual price adjustment review", "Schedule Pricing §6", "Annual", "Buyer", 365], ["Rebate", "Quarterly volume rebate reconciliation", "Schedule Pricing §4", "Quarterly", "Supplier", 90], ["Insurance certificate", "Product liability insurance certificate", "§12 Insurance", "Annual", "Supplier", 365], ["Quality", "Certificate of analysis per batch", "Schedule Q §3", "Monthly", "Supplier", 30], ["Payment", "Pay approved invoices within terms", "§5 Payment", "Monthly", "Buyer", 30]],
  SaaS: [["SLA report", "Monthly uptime and service-level report", "Schedule SLA §3", "Monthly", "Supplier", 30], ["Security", "SOC 2 Type II report", "§11 Security", "Annual", "Supplier", 365], ["Payment", "Annual subscription invoice approval", "§5 Payment", "Annual", "Buyer", 365], ["Access review", "Quarterly user access review", "§11.4 Access", "Quarterly", "Buyer", 90], ["Data", "Backup and restore test evidence", "Schedule DPA §6", "Quarterly", "Supplier", 90]],
  SOW: [["Deliverable", "Milestone deliverable acceptance", "SOW §2 Milestones", "One-time", "Buyer", 45], ["Status report", "Monthly project status report", "SOW §4 Governance", "Monthly", "Supplier", 30], ["Payment", "Approved milestone invoice", "§5 Payment", "One-time", "Buyer", 45], ["Resourcing", "Named key personnel confirmation", "SOW §6 Personnel", "Quarterly", "Supplier", 90]],
  MSA: [["Audit", "Annual compliance audit", "§14 Audit", "Annual", "Supplier", 365], ["Insurance certificate", "Professional indemnity certificate", "§12 Insurance", "Annual", "Supplier", 365], ["Business review", "Quarterly business review", "§8 Governance", "Quarterly", "Buyer", 90], ["ESG", "Sustainability and code-of-conduct attestation", "§16 Responsible sourcing", "Annual", "Supplier", 365]],
  DPA: [["Data", "Sub-processor list update", "DPA §7", "Quarterly", "Supplier", 90], ["Audit", "Data protection audit report", "DPA §10", "Annual", "Supplier", 365]],
  NDA: [["Confidentiality", "Return or destroy confidential information", "§6 Return", "One-time", "Supplier", 0]],
};
const OBL_TYPES = [...new Set(Object.values(OBL_TEMPLATES).flatMap((l) => l.map((t) => t[0])))];
export const OBLIGATIONS = CONTRACTS.filter((c) => c.stage === "Active" || c.stage === "Renewal").flatMap((c, ci) => {
  const tpls = OBL_TEMPLATES[c.type] ?? OBL_TEMPLATES['MSA']!;
  return tpls.flatMap((t, ti) => [0, 1].slice(0, t[5] && t[5] <= 90 ? 2 : 1).map((k) => ({ c, t, k, ci, ti })));
}).map(({ c, t, k, ci, ti }, i) => {
  const offset = ((ci * 37 + ti * 23 + k * 41) % 130) - 35;
  const due = addDays(today, i === 0 ? 7 : i === 1 ? -3 : k ? offset - t[5] : offset);
  const d = daysUntil(iso(due));
  const completed = d < 0 && (i % 3 !== 1) ? iso(addDays(due, -((i % 4) + 1))) : null;
  return {
    id: `O-${501 + i}`,
    contract: c,
    type: t[0],
    party: t[4],
    due: iso(due),
    status: obligationStatus(iso(due), completed),
    completed,
    detail: t[1],
    owner: t[4] === "Buyer" ? c.procurementOwner : at(OWNERS, i),
    clauseRef: t[2],
    frequency: t[3],
    evidence: completed ? `EV-${501 + i} · accepted` : "Not submitted",
  };
});

/* ---------- Signals ---------- */
export const SIGNALS = [
  { sev: "high" as Risk, text: `${CONTRACTS.filter((c) => ["Active", "Renewal"].includes(c.stage) && c.autoRenew && renewalNotice(c).days >= 0 && renewalNotice(c).days <= BUYER_POLICY.renewalAlertDays).length} auto-renewal notice deadlines fall within 30 days.`, to: "/renewals" as const },
  { sev: "high" as Risk, text: "Supplier redline on C-1003 removes data-breach carve-out.", to: "/negotiation" as const },
  { sev: "medium" as Risk, text: `${CONTRACTS.filter((c) => isExecuted(c) && c.invoiced > c.approvedBudget).length} contracts exceed approved budget; reconcile invoices and amendments.`, to: "/" as const },
  { sev: "medium" as Risk, text: "Review certificate evidence and responsible owners in the obligations register.", to: "/obligations" as const },
  { sev: "low" as Risk, text: "New clause fallback approved: Force Majeure (cyber-attacks).", to: "/clauses" as const },
];

export const TASKS = [
  { text: `Review supplier redlines · ${CONTRACTS.find((c) => c.stage === "Negotiation")?.title ?? "Negotiation queue"}`, to: "/negotiation" as const },
  { text: `Approve Legal step · ${APPROVALS[0]?.contract.title ?? "Approval queue"}`, to: "/approvals" as const },
  { text: "Triage request R-302 Freight lanes 2027", to: "/requests" as const },
  { text: "Review upcoming term ends and non-renewal notices", to: "/renewals" as const },
];

/* ---------- Simulated AI ---------- */
export const ASK_ANSWERS: Record<string, string> = {
  "Which contracts auto-renew next quarter?":
    `${CONTRACTS.filter((c) => ["Active", "Renewal"].includes(c.stage) && c.autoRenew && daysUntil(c.end) >= 0 && daysUntil(c.end) <= 92).length} active contracts auto-renew in the next quarter. Review the renewal workspace for actual notice dates and owners.`,
  "Where is our liability exposure highest?":
    `${CONTRACTS.filter((c) => ["Active", "Renewal"].includes(c.stage) && c.liabilityCap === "Uncapped").length} active contracts have uncapped liability. Legal should review the liable party, exceptions and insurance before proposing an amendment.`,
  "Which suppliers lack a DPA?":
    `${CONTRACTS.filter((c) => ["Active", "Renewal"].includes(c.stage) && c.gdpr && !c.dpa).length} active contracts processing personal data need a signed DPA review. Contracts with no personal-data processing are not counted.`,
  "Summarise the Initech negotiation":
    "Round 4 of negotiation. 5 open changes; 2 outside playbook (liability cap, auto-renewal). Suggested counters ready in the redline view.",
};

export const simulateAI = <T,>(value: T, ms = 900) => new Promise<T>((r) => setTimeout(() => r(value), ms));

/* ---------- Authoring demo ---------- */
export type ReminderOffsetUnit = 'days' | 'weeks' | 'months';
export interface ContractReminderOffset { amount: number; unit: ReminderOffsetUnit }
export interface ClauseAlertDraft { title: string; date: string; offsets: ContractReminderOffset[]; emailEnabled: boolean; calendarEnabled: boolean }
export interface DraftClause { id: string; name: string; text: string; position: "Standard" | "Fallback" | "Custom"; comments: string[]; schedule?: 1 | 2 | 3; reviewOwner?: 'Buyer' | 'Legal'; supplierInformation?: boolean; alert?: ClauseAlertDraft }
export type ContractReminderKind = 'expiration' | 'notice' | 'priceReview' | 'rebate' | 'kpi' | 'custom' | 'clause' | 'spend' | 'paymentTerms';
export interface ContractReminder {
  id: string;
  kind: ContractReminderKind;
  title: string;
  date: string;
  clauseId?: string;
  clauseName?: string;
  offsets: ContractReminderOffset[];
  recipients: string[];
  emailEnabled: boolean;
  calendarEnabled: boolean;
  enabled: boolean;
}
export interface DraftContent {
  title: string; templateId: string; supplier: string; supplierCode?: string; entity: string; parentId: string;
  origin: "Buyer template" | "Supplier paper" | "No contract"; sourceName: string; value: string; start: string; end: string;
  law: string; paymentDays: string; paymentTermMethod?: "Net" | "End of month" | undefined; paymentRunFrequency?: string | undefined; paymentTermsClause?: string | undefined; termType?: "Fixed Term" | "Automatic Renewal" | "Perpetual"; renewalTermMonths?: number; renewalLimit?: number | null; alertDays?: number[]; terminationNoticeDays?: string | undefined; rebateTerms?: { rate: string; threshold: string; frequency: string } | undefined; sowPricingVolume?: { columns: { id: string; label: string }[]; rows: string[][] } | undefined; scope: string; sowStart?: string; sowEnd?: string; sowSections?: { serviceLevels: string; deliverables: string; chargesPayment: string; other: string; userSubscriptions?: string; territories?: string; approvedSubprocessors?: string }; sowSectionRemoved?: string[]; commercialTermOverrides?: Record<string, string>; commercialTermRemoved?: string[]; generalStandardOverrides?: Record<string, string>; generalStandardRemoved?: string[]; clauseSectionOrder?: Record<string, string[]>; personalData: boolean; clauses: DraftClause[]; clauseOrder?: string[]; currency?: string; paymentTiers?: import("@/lib/contract-extras").PaymentTiers | undefined;
  noCommittedValue?: boolean; spendReviewed?: boolean; valueBasis?: 'Annual value' | 'Total value' | undefined; agreementTypeManuallySelected?: boolean; collaborationModel?: 'GPO' | 'GPO-Led' | 'RPO' | 'Local' | 'Not Addressable' | undefined; collaborationModelManual?: boolean; complianceAnswers?: Record<string,string>; riskAnswers?: Record<string,string>; templateQuestionAnswers?:Record<string,string>; supplierToBeSelected?: boolean; supplierSelectionStatus?: 'Onboarded' | 'Selecting' | 'Onboarding'; approvalOnly?: boolean;
  extensionOption?: boolean; extensionDurationDefined?: boolean; extensionMonths?: number | null;
  sapOutlineAgreement?: boolean;
  ndaDirection?: "One-way" | "Two-way";
  /** English remains the source wording; secondary-language text is stored by stable clause/field key. */
  bilingualLanguage?: 'pt-BR' | 'es';
  bilingualTranslations?: Record<string, string>;
  /** Direct Procurement assessment (Pelotas1). Contract facts above are reused where available. */
  directAssessment?: {
    volumeContractType?: 'Requirements based · no volume commitment' | 'Volume based · flexibility up/down' | 'Fixed volume · no tolerance/no out';
    volumeTolerance?: 'Better than ±10%' | 'Between ±5% and ±10% / downside flexibility' | 'Worse than ±5%';
    takeOrPay?: 'Do not include' | 'Include';
    priceStructure?: string;
    priceBreakdownClear?: boolean;
    additionalBrokens?: string;
    currencyFxExposure?: '100% local currency' | '>50% local currency' | '<50% local currency';
    incoterm?: string;
    conversionPrice?: string;
    commodityIndex?: string;
    commodityIndexAssessment?: 'Clear and traceable index' | 'Partial transparency' | 'No traceable index';
    pafApplication?: 'Flat or price reduction' | 'Maximum 50% of CPI/PPI' | 'Above 50% of CPI/PPI';
    pafFxAligned?: 'Aligned' | 'Not aligned';
    progressiveDiscount?: boolean;
    rebateAssessment?: 'Yes' | 'No';
    mfn?: 'Included' | 'Not included';
    meetCompetition?: 'Included' | 'Not included' | 'Not desired / not applicable';
    continuousImprovement?: 'Specific category commitment' | 'Generic commitment' | 'Not included';
    tollingRights?: 'Included or not relevant' | 'Partly included' | 'Not included and relevant';
    sustainability?: 'Eclipse Advanced' | 'Eclipse' | 'Minimal or none';
  };
  includeInitialSow?: boolean;
  otherGoverningLaw?: boolean;
  category?: string; subcategory?: string; zone?: string; country?: string; zoneCountrySelections?: { zone: string; countries: string[] }[]; parentSupplier?: string; legalEntities?: string[];
  businessUnit?: string; costCenter?: string; requiredSignatureDate?: string; sourcingEvent?: string; businessNeed?: string; softwareName?: string; businessNeedManuallyEdited?: boolean;
  businessOwnerName?: string; businessOwnerEmail?: string; businessOwnerReviewSelected?: boolean; businessOwnerReviewCompleted?: boolean;
  businessOwners?: { name: string; email: string; reviewSelected?: boolean }[];
  implementationTeamShared?: boolean;
  implementationTeamMembers?: string[];
  pricingVolume?: { columns: { id: string; label: string }[]; rows: string[][] } | undefined;
  spendAlert?: ClauseAlertDraft | undefined;
  paymentTermAlert?: ClauseAlertDraft | undefined;
}
export type DraftObligationSuggestion = {
  type: string;
  detail: string;
  clauseName?: string;
  party: 'Buyer' | 'Supplier';
  owner?: string;
  ownerEmail?: string;
  frequency: string;
  due: string;
  startDate?: string;
  secondDueDate?: string;
  priority: 'Normal' | 'High' | 'Critical';
};
export type WordClauseChange = {
  id: string;
  kind: 'Modified' | 'Removed' | 'Added';
  clauseId?: string;
  clauseName: string;
  originalText: string;
  proposedText: string;
  resolution: 'Pending' | 'Accepted' | 'Rejected' | 'Counterproposed' | 'Reviewed';
  owner?: 'Buyer' | 'Legal';
  buyerCounterProposal?: string;
  structuredField?: 'paymentDays' | 'value' | 'effectiveDate' | 'endDate' | 'supplier' | 'legalEntities' | 'currency' | 'law' | 'templateId' | 'title' | 'parentId' | 'paymentTermMethod' | 'paymentRunFrequency' | 'paymentStructure' | 'paymentTiers' | 'valueBasis' | 'pricingVolume' | 'termType' | 'renewalTermMonths' | 'renewalLimit' | 'terminationNoticeDays';
  structuredValue?: string;
};
export type WordExportSnapshot = {
  id: string;
  version: number;
  exportedAt: string;
  clauseCount: number;
  changeSummary: string[];
  content: DraftContent;
  acknowledgedLegalDeviation: boolean;
};
export type WordReturnImport = {
  id: string;
  fileName: string;
  uploadedAt: string;
  baselineExportId: string;
  changes: WordClauseChange[];
  status: 'Needs review' | 'Applied';
};
export type WordRedliningState = {
  exports: WordExportSnapshot[];
  imports: WordReturnImport[];
  activeChannel?: 'Connect' | 'Word';
  externalCopyOutstanding?: boolean;
  suppressEditWarning?: boolean;
  acknowledgedFingerprints?: string[];
};
export interface AuthoringDraft extends DraftContent {
  createdAt?: string; sharedAt?: string;
  id: string; requestId: string | null; owner: string; status: "Draft" | "Negotiation";
  /** Marks drafts created by the session-only Excel bulk import. */
  bulkImportBatchId?: string;
  /** Imported through the Copilot-assisted Excel creation flow. */
  createdWithCopilot?: boolean;
  /** Custom clauses supplied in Excel but held back because the importing persona lacks clause creation access. */
  importedPendingClauses?: { name: string; text: string }[];
  /** Confirmed obligations supplied through the Excel draft import; registered after execution. */
  obligationSuggestions?: DraftObligationSuggestion[];
  /** Clause IDs whose automatically detected periodic-obligation suggestion was declined. */
  autoObligationOptOutClauseIds?: string[];
  createdBy?: string; contractEditors?: string[];
  /** Entry task used by the local workflow demo contracts. */
  demoTask?: 'setup' | 'supporting' | 'clauses' | 'review' | 'approvals';
  supportingDocuments?: { id: string; name: string; category: 'Project Evidence' | 'Negotiation deck' | 'Email' | 'Internal email approvals' | 'Supplier emails' | 'Legal emails' | 'Other'; type: string; size: number; file?: File }[];
  noSupportingDocuments?: boolean;
  supplierReviewSkipped?: boolean;
  supplierPreReviewApproved?: boolean;
  supplierReviewers?: SupplierReviewRecipient[];
  legalPreReviewSkipped?: boolean;
  legalPreReviewNotRequired?: boolean;
  /** Term options explicitly enabled by Legal for this contract only. */
  legalEnabledTermOptions?: LegalControlledTermType[];
  versions: { version: number; note: string; content: DraftContent }[];
  activity: string[];
  /** Legal review of a specific saved version; stale once a newer version exists. */
  legal?: { status: "In review" | "Validated" | "Changes proposed"; version: number; note?: string; startedAt?: string; completedAt?: string };
  wordRedlining?: WordRedliningState;
}
export const CURRENCIES = ["USD", "EUR", "GBP", "BRL", "CHF", "JPY", "CNY", "MXN", "CAD"] as const;
/** Standard starting payment term across categories. Buyers may edit it per contract. */
export const PAYMENT_TERMS_BY_CATEGORY: Record<string, number> = {};
export function suggestedPaymentDays(supplier: string): { days: number; category: string } {
  const i = SUPPLIERS.indexOf(supplier);
  const category = i >= 0 ? at(SUPPLIER_CATEGORIES, i) : "";
  return { days: BUYER_POLICY.paymentDays, category: category || "General" };
}
export function isLegalValidated(draft: AuthoringDraft): boolean {
  return draft.legal?.status === "Validated" && draft.legal.version === draft.versions.length;
}
export function sendDraftToLegal(draft: AuthoringDraft): AuthoringDraft {
  if (authoringErrors(draft).length || !draft.versions.length) return draft;
  return { ...draft, legalPreReviewNotRequired: false, legalPreReviewSkipped: false, legal: { status: "In review", version: draft.versions.length, startedAt: DEMO_AS_OF }, activity: [`v${draft.versions.length} sent to Legal for validation · simulated`, ...draft.activity] };
}
export function validateDraftByLegal(draft: AuthoringDraft): AuthoringDraft {
  if (draft.legal?.status !== "In review" || draft.legal.version !== draft.versions.length) return draft;
  return { ...draft, legal: { ...draft.legal, status: "Validated", completedAt: DEMO_AS_OF }, activity: [`Legal validated v${draft.legal.version} · simulated`, ...draft.activity] };
}
export const TEMPLATE_CLAUSE_NAMES: Record<string, string[]> = {
  MSA: ["Identification", "Limitation of Liability", "Indemnification", "Payment Terms", "Termination for Convenience", "Confidentiality", "Governing Law", "Insurance"],
  SOW: ["Identification", "Service Levels", "Payment Terms", "Intellectual Property", "Warranties", "Confidentiality", "Governing Law"],
  NDA: ["Identification", "Confidentiality", "Governing Law"],
  DPA: ["Identification", "Data Protection", "Confidentiality", "Audit Rights", "Governing Law"],
  SaaS: ["Identification", "Limitation of Liability", "Indemnification", "Payment Terms", "Termination for Convenience", "Data Protection", "Service Levels", "Auto-Renewal", "Confidentiality", "Governing Law"],
  Supply: ["Identification", "Payment Terms", "Price Adjustment", "Warranties", "Insurance", "Termination for Convenience", "Governing Law"],
  Amendment: ["Identification", "Governing Law"],
  "Short Form": ["Identification", "Payment Terms", "Termination for Convenience", "Governing Law"],
  "Order Form": ["Identification", "Payment Terms", "Governing Law"],
  "Short-term": ["Identification", "Payment Terms", "Termination for Convenience", "Governing Law"],
  POC: ["Identification", "Payment Terms", "Confidentiality", "Governing Law", "Termination for Convenience"],
};
export const REQUIRED_CLAUSE_NAMES: Record<string, string[]> = {
  MSA: ["Payment Terms", "Governing Law"],
  SOW: ["Service Levels", "Governing Law"],
  NDA: ["Confidentiality", "Governing Law"],
  DPA: ["Data Protection", "Governing Law"],
  SaaS: ["Payment Terms", "Data Protection", "Governing Law"],
  Supply: ["Payment Terms", "Warranties", "Governing Law"],
  Amendment: ["Governing Law"],
  "Short Form": ["Payment Terms", "Governing Law"],
  "Order Form": ["Payment Terms", "Governing Law"],
  "Short-term": ["Payment Terms", "Governing Law"],
  POC: ["Governing Law"],
};
export const RICH_CLAUSE_PREFIX = "__CONNECT_RICH_CLAUSE__";
export function clausePlainText(value: string): string {
  const text = value.startsWith(RICH_CLAUSE_PREFIX) ? value.slice(RICH_CLAUSE_PREFIX.length) : value;
  return text.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(?:p|li)>/gi, "\n").replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'");
}
export function draftTemplateClauses(type: string, library: Clause[] = CLAUSES): DraftClause[] {
  return (TEMPLATE_CLAUSE_NAMES[type] ?? TEMPLATE_CLAUSE_NAMES['MSA'] ?? []).flatMap(name => {
    const clause = library.find(c => c.name === name);
    return clause ? [{ id: clause.id, name: clause.name, text: clause.standard, position: "Standard" as const, comments: [] }] : [];
  });
}
export function newAuthoringDraft(id: string, request?: DemoRequest, library: Clause[] = CLAUSES): AuthoringDraft {
  const template = TEMPLATES.find(t => t.type === request?.type) ?? TEMPLATES[0];
  const type = template?.type ?? "MSA";
  const entity = request?.entity ?? LEGAL_ENTITIES[0] ?? "";
  const country = /Brasil/i.test(entity) ? "Brazil" : /Europe/i.test(entity) ? "Germany" : /\(US\)/i.test(entity) ? "United States" : "";
  const category = request?.category ?? "IT & Software";
  const origin = request?.supplierPaper ? "Supplier paper" : "Buyer template";
    return { id, createdAt: DEMO_AS_OF, requestId: request?.id ?? null, owner: "L. Coelho", createdBy: "L. Coelho", contractEditors: [], status: "Draft", title: request?.title ?? "New agreement", templateId: template?.id ?? "T-MSA", supplier: request?.supplier ?? SUPPLIERS[0] ?? "", entity, legalEntities: entity ? [entity] : [], parentId: request?.parentId ?? "", origin, sourceName: "", value: request?.value ?? "250000", start: DEMO_AS_OF, end: "2027-12-29", law: "England and Wales", paymentDays: String(BUYER_POLICY.paymentDays), paymentTermMethod: "End of month", paymentRunFrequency: "1x month", termType: "Fixed Term", legalEnabledTermOptions: [], renewalTermMonths: 12, renewalLimit: null, extensionOption: false, extensionDurationDefined: false, extensionMonths: null, supplierSelectionStatus: "Onboarded", supplierToBeSelected: false, alertDays: [120, 60, 30], scope: "", personalData: request?.data ?? type === "DPA", category, subcategory: SUBCATEGORIES[category]?.[0] ?? "", zone: country === "Brazil" ? "SAZ" : country === "United States" ? "NAZ" : country ? "EUR" : "", country, parentSupplier: "", sapOutlineAgreement: true, businessUnit: request?.unit ?? BUSINESS_UNITS[0] ?? "", costCenter: request?.costCenter ?? "", requiredSignatureDate: request?.neededBy ?? "", sourcingEvent: request?.sourcingEvent ?? "", businessNeed: request?.purpose ?? "", complianceAnswers: {}, riskAnswers: {}, templateQuestionAnswers:{}, clauses: draftTemplateClauses(type, library), versions: [], activity: [request ? `Created from ${request.id}` : "Draft workspace created"] };
}
export function draftContent(draft: AuthoringDraft): DraftContent {
    const { title, templateId, supplier, supplierCode, entity, parentId, origin, sourceName, value, start, end, sowStart, sowEnd, law, paymentDays, paymentTermMethod, paymentRunFrequency, paymentTermsClause, termType, renewalTermMonths, renewalLimit, alertDays, terminationNoticeDays, rebateTerms, sowPricingVolume, noCommittedValue, spendReviewed, valueBasis, agreementTypeManuallySelected, collaborationModel, collaborationModelManual, complianceAnswers, riskAnswers, templateQuestionAnswers, supplierToBeSelected, supplierSelectionStatus, extensionOption, extensionDurationDefined, extensionMonths, approvalOnly, sapOutlineAgreement, scope, sowSections, sowSectionRemoved, personalData, clauses, clauseOrder, currency = "USD", paymentTiers, pricingVolume, category, subcategory, zone, country, zoneCountrySelections, parentSupplier, legalEntities, businessUnit, costCenter, requiredSignatureDate, sourcingEvent, businessNeed, softwareName, businessNeedManuallyEdited, businessOwnerName, businessOwnerEmail, businessOwnerReviewSelected, businessOwnerReviewCompleted, businessOwners, implementationTeamShared, implementationTeamMembers, spendAlert, paymentTermAlert, includeInitialSow, bilingualLanguage, bilingualTranslations, directAssessment } = draft;
    const buyerName = (legalEntities?.length ? legalEntities : entity ? [entity] : []).filter(Boolean).join(", ") || "Buyer legal entity not set";
    const parentAgreementText = parentId ? ` under master agreement ${parentId}` : "";
    return { currency, ...(supplierCode ? { supplierCode } : {}), ...(sowStart !== undefined ? { sowStart } : {}), ...(sowEnd !== undefined ? { sowEnd } : {}), ...(sowSections ? { sowSections: { ...sowSections } } : {}), ...(sowSectionRemoved ? { sowSectionRemoved: [...sowSectionRemoved] } : {}), ...(draft.commercialTermOverrides ? { commercialTermOverrides: { ...draft.commercialTermOverrides } } : {}), ...(draft.commercialTermRemoved ? { commercialTermRemoved: [...draft.commercialTermRemoved] } : {}), ...(draft.generalStandardOverrides ? { generalStandardOverrides: { ...draft.generalStandardOverrides } } : {}), ...(draft.generalStandardRemoved ? { generalStandardRemoved: [...draft.generalStandardRemoved] } : {}), ...(draft.clauseSectionOrder ? { clauseSectionOrder: Object.fromEntries(Object.entries(draft.clauseSectionOrder).map(([key, ids]) => [key, [...ids]])) } : {}), ...(bilingualLanguage ? { bilingualLanguage } : {}), ...(bilingualTranslations ? { bilingualTranslations: { ...bilingualTranslations } } : {}), ...(directAssessment ? { directAssessment: { ...directAssessment } } : {}), ...(paymentTiers ? { paymentTiers: { mode: paymentTiers.mode, tiers: paymentTiers.tiers.map(t => ({ ...t })) } } : {}), ...(pricingVolume ? { pricingVolume: { columns: pricingVolume.columns.map(c => ({ ...c })), rows: pricingVolume.rows.map(r => [...r]) } } : {}), ...(sowPricingVolume ? { sowPricingVolume: { columns: sowPricingVolume.columns.map(c => ({ ...c })), rows: sowPricingVolume.rows.map(r => [...r]) } } : {}), ...(clauseOrder ? { clauseOrder: [...clauseOrder] } : {}), title, templateId, supplier, entity, legalEntities: legalEntities ?? (entity ? [entity] : []), parentId, origin, sourceName, value, start, end, law, paymentDays, ...(paymentTermMethod?{paymentTermMethod}:{}), ...(paymentRunFrequency?{paymentRunFrequency}:{}), ...(paymentTermsClause?{paymentTermsClause}:{}), ...(termType?{termType}:{}), ...(renewalTermMonths!==undefined?{renewalTermMonths}:{}), ...(renewalLimit!==undefined?{renewalLimit}:{}), ...(extensionOption!==undefined?{extensionOption}:{}), ...(extensionDurationDefined!==undefined?{extensionDurationDefined}:{}), ...(extensionMonths!==undefined?{extensionMonths}:{}), ...(alertDays?{alertDays:[...alertDays]}:{}), ...(terminationNoticeDays!==undefined?{terminationNoticeDays}:{}), ...(rebateTerms?{rebateTerms:{...rebateTerms}}:{}), ...(noCommittedValue!==undefined?{noCommittedValue}:{}), ...(spendReviewed!==undefined?{spendReviewed}:{}), ...(valueBasis?{valueBasis}:{}), ...(agreementTypeManuallySelected!==undefined?{agreementTypeManuallySelected}:{}), ...(collaborationModel?{collaborationModel}:{}), ...(collaborationModelManual!==undefined?{collaborationModelManual}:{}), ...(complianceAnswers?{complianceAnswers:{...complianceAnswers}}:{}), ...(riskAnswers?{riskAnswers:{...riskAnswers}}:{}), ...(templateQuestionAnswers?{templateQuestionAnswers:{...templateQuestionAnswers}}:{}), ...(supplierToBeSelected!==undefined?{supplierToBeSelected}:{}), ...(supplierSelectionStatus!==undefined?{supplierSelectionStatus}:{}), ...(approvalOnly!==undefined?{approvalOnly}:{}), ...(sapOutlineAgreement!==undefined?{sapOutlineAgreement}:{}), ...(includeInitialSow!==undefined?{includeInitialSow}:{}), ...(businessOwnerName!==undefined?{businessOwnerName}:{}), ...(businessOwnerEmail!==undefined?{businessOwnerEmail}:{}), ...(businessOwnerReviewSelected!==undefined?{businessOwnerReviewSelected}:{}), ...(businessOwnerReviewCompleted!==undefined?{businessOwnerReviewCompleted}:{}), ...(businessOwners!==undefined?{businessOwners:businessOwners.map(owner=>({...owner}))}:{}), ...(implementationTeamShared!==undefined?{implementationTeamShared}:{}), ...(implementationTeamMembers!==undefined?{implementationTeamMembers:[...implementationTeamMembers]}:{}), ...(spendAlert?{spendAlert:{...spendAlert,offsets:spendAlert.offsets.map(offset=>({...offset}))}}:{}), ...(paymentTermAlert?{paymentTermAlert:{...paymentTermAlert,offsets:paymentTermAlert.offsets.map(offset=>({...offset}))}}:{}), scope, personalData, ...(category!==undefined?{category}:{}), ...(subcategory!==undefined?{subcategory}:{}), ...(zone!==undefined?{zone}:{}), ...(country!==undefined?{country}:{}), ...(zoneCountrySelections!==undefined?{zoneCountrySelections:zoneCountrySelections.map(item=>({zone:item.zone,countries:[...item.countries]}))}:{}), ...(parentSupplier!==undefined?{parentSupplier}:{}), ...(businessUnit!==undefined?{businessUnit}:{}), ...(costCenter!==undefined?{costCenter}:{}), ...(requiredSignatureDate!==undefined?{requiredSignatureDate}:{}), ...(sourcingEvent!==undefined?{sourcingEvent}:{}), ...(businessNeed!==undefined?{businessNeed}:{}), ...(softwareName!==undefined?{softwareName}:{}), ...(businessNeedManuallyEdited!==undefined?{businessNeedManuallyEdited}:{}), clauses: clauses.map(c => ({ ...c, text: c.text.replaceAll("{{Buyer}}", buyerName).replaceAll("{{Supplier}}", supplier || parentSupplier || "Supplier not set").replaceAll("{{ParentAgreement}}", parentAgreementText), comments: [...c.comments], ...(c.alert ? { alert: { ...c.alert, offsets: c.alert.offsets.map(offset => ({ ...offset })) } } : {}) })) };
}
export function saveDraftVersion(draft: AuthoringDraft, note: string): AuthoringDraft {
  const version = draft.versions.length + 1;
  return { ...draft, versions: [...draft.versions, { version, note: note.trim() || "Draft saved", content: draftContent(draft) }], activity: [`Saved v${version}: ${note.trim() || "Draft saved"}`, ...draft.activity] };
}
export function authoringErrors(draft: AuthoringDraft): string[] {
  const errors: string[] = [];
  const type = TEMPLATES.find(t => t.id === draft.templateId)?.type ?? "MSA";
  const paymentExceptionApplies = dagRolesForDraft(draft).ruleIds.includes('Payment term exception (VP Procurement)');
  if (!draft.title.trim()) errors.push("Enter a contract title.");
  if (!clausePlainText(draft.scope).trim()) errors.push("Complete Scope & Deliverables before continuing.");
  if (draft.sowSections && !(type === "MSA" && /saas/i.test(draft.templateId)) && [draft.sowSections.serviceLevels, draft.sowSections.deliverables, draft.sowSections.chargesPayment, draft.sowSections.other].some(value => !value?.trim())) errors.push("Complete every Sample SoW section before starting DAG. Enter “Not applicable” where a section does not apply.");
  if (type === "NDA" && !draft.ndaDirection) errors.push("Choose whether this is a one-way or two-way NDA.");
  if (draft.otherGoverningLaw && (!draft.law.trim() || draft.law === "Other")) errors.push("Enter the other governing law.");
  if (draft.sapOutlineAgreement === false) {
    if (!draft.parentSupplier) errors.push("Select a parent supplier or group for this agreement.");
  } else if (!draft.supplier) errors.push("Select a supplier.");
  if (!draft.businessNeed?.trim()) errors.push("Explain why the business needs this agreement.");
  if (!(draft.businessOwners?.length || draft.businessOwnerName && draft.businessOwnerEmail)) errors.push("Select at least one Business Owner.");
  if (!(draft.legalEntities?.length ?? (draft.entity ? 1 : 0))) errors.push("Select at least one buying legal entity.");
  if (!draft.category || !draft.subcategory) errors.push("Select a contract category and subcategory.");
  if (!draft.zone) errors.push("Select a zone.");
  if (!draft.start || draft.termType !== 'Perpetual' && (!draft.end || draft.end <= draft.start)) errors.push("Contract end date must be after its effective date, or choose Perpetual.");
  if ((draft.termType === 'Automatic Renewal' || draft.termType === 'Perpetual') && !draft.legalEnabledTermOptions?.includes(draft.termType)) errors.push(`Legal must enable ${draft.termType === 'Automatic Renewal' ? 'Automatic Renewal' : 'Perpetual'} for this contract before it can be used.`);
  if (draft.extensionOption && draft.extensionDurationDefined && (!Number.isInteger(draft.extensionMonths) || (draft.extensionMonths ?? 0) < 1)) errors.push("Enter the maximum extension duration in whole months.");
  if (draft.termType === 'Automatic Renewal' && (!Number.isInteger(draft.renewalTermMonths) || (draft.renewalTermMonths ?? 0) < 1 || draft.renewalLimit !== null && draft.renewalLimit !== undefined && (!Number.isInteger(draft.renewalLimit) || draft.renewalLimit < 1))) errors.push("Enter a valid renewal period and limit.");
  if (draft.start && draft.termType !== 'Perpetual' && draft.end) {
    const effective = new Date(`${draft.start}T00:00:00`);
    const today = new Date(); today.setHours(0,0,0,0);
    const farthest = new Date(today); farthest.setFullYear(farthest.getFullYear()+50);
    if (effective > farthest) errors.push("Check the effective date. Contract dates cannot be more than 50 years in the future.");
    const latestAllowed = new Date(effective); latestAllowed.setFullYear(latestAllowed.getFullYear() + 50);
    if (new Date(`${draft.end}T00:00:00`) > latestAllowed || new Date(`${draft.end}T00:00:00`) > farthest) errors.push("Check the contract end date. The agreement period cannot exceed 50 years or extend more than 50 years into the future.");
  }
  if (draft.requiredSignatureDate && draft.start && draft.requiredSignatureDate > draft.start) errors.push("Required signature date must be on or before the effective date.");
  if (isCommercial(type) && !draft.noCommittedValue && (!draft.value.trim() || !Number.isFinite(Number(draft.value)) || Number(draft.value) < 0)) errors.push("Enter a valid non-negative Contract Spend.");
  if (isCommercial(type) && draft.paymentTiers) errors.push(...paymentTierErrors(draft.paymentTiers));
  if (isCommercial(type) && Number(draft.value) > 0 && (!draft.paymentDays.trim() || !Number.isInteger(Number(draft.paymentDays)) || Number(draft.paymentDays) < 0 || Number(draft.paymentDays) === 0 && !paymentExceptionApplies)) errors.push("Payment terms must be a positive whole number of days unless a matching payment-term exception rule allows zero days.");
  if (!draft.clauses.length || draft.clauses.some(c => !c.name.trim() || !clausePlainText(c.text).trim())) errors.push("Include at least one complete clause.");
  const requiredClauses = draft.origin === 'Supplier paper' ? [] : REQUIRED_CLAUSE_NAMES[type] ?? [];
  for (const name of requiredClauses) if (!draft.clauses.some(c => c.name === name && clausePlainText(c.text).trim())) errors.push(`The required ${name} clause must be included.`);
  if (draft.origin === "Supplier paper" && !draft.sourceName) errors.push("Attach the supplier's source document.");
  if (type === "SOW" && !CONTRACTS.some(c => c.id === draft.parentId && c.supplier === draft.supplier && c.type === "MSA" && ["Active", "Renewal"].includes(c.stage))) errors.push("Select an active parent MSA for this supplier.");
  if (type === "Order Form" && !draft.parentId) errors.push("Select a parent agreement for this Order Form.");
  if (type === "Amendment" && !CONTRACTS.some(c => c.id === draft.parentId && c.supplier === draft.supplier)) errors.push("Select the agreement this amendment will change.");
  return errors;
}
export function authoringFindings(draft: AuthoringDraft) {
  const type = TEMPLATES.find(t => t.id === draft.templateId)?.type ?? "MSA";
  const findings: { title: string; detail: string; clauseId: string | null }[] = [];
  const required = type === "NDA" ? ["Confidentiality", "Governing Law"] : type === "DPA" ? ["Data Protection", "Audit Rights"] : ["Payment Terms", "Governing Law"];
  for (const name of required) if (!draft.clauses.some(c => c.name === name)) findings.push({ title: `Missing ${name}`, detail: "Add the approved clause before Legal review.", clauseId: null });
  for (const c of draft.clauses) if (c.position === "Custom") findings.push({ title: `Custom wording: ${c.name}`, detail: "Legal exception review required; wording has not been approved.", clauseId: c.id });
  if (isCommercial(type) && Number(draft.paymentDays) < BUYER_POLICY.paymentDays) findings.push({ title: "Payment terms below buyer policy", detail: `Illustrative buyer target: ${BUYER_POLICY.paymentDays} days. Align the clause and commercial terms.`, clauseId: null });
  if (draft.personalData && !draft.clauses.some(c => c.name === "Data Protection")) findings.push({ title: "Personal-data safeguards missing", detail: "Add Data Protection and arrange a DPA / Privacy review.", clauseId: null });
  if (draft.origin === "Supplier paper") findings.push({ title: "Supplier paper", detail: "Source attachment recorded; clause wording must be reviewed by Legal. No automatic document extraction.", clauseId: null });
  return findings;
}
export function sendAuthoringDraft(draft: AuthoringDraft, options: { legalValidationRequired?: boolean } = {}): AuthoringDraft {
  const legalValidationRequired = options.legalValidationRequired ?? true;
  if (authoringErrors(draft).length || !draft.versions.length) return draft;
  const notRequiredLog = !legalValidationRequired ? ["Legal pre-review not required; approved Legal template and clause wording are unchanged · simulated"] : [];
  return { ...draft, legalPreReviewNotRequired: !legalValidationRequired, status: "Negotiation", sharedAt: DEMO_AS_OF, activity: [...notRequiredLog, `v${draft.versions.length} shared with ${draft.supplier} · simulated supplier review`, ...draft.activity] };
}

/* ---------- Supplier profiles (fictional demo records) ---------- */
export const SUPPLIER_PROFILES = SUPPLIERS.map((name, i) => ({
  id: `S-${201 + i}`,
  name,
  category: at(SUPPLIER_CATEGORIES, i),
  headquarters: at(["Chicago, United States", "London, United Kingdom", "São Paulo, Brazil", "Frankfurt, Germany"], i),
  relationshipSince: `${2020 + (i % 5)}-03-15`,
  owner: at(OWNERS, i),
  contact: at(["Jordan Ellis", "Alex Morgan", "Taylor Chen", "Sam Rivera"], i),
  contactRole: "Account director",
  email: `contracts@${name.toLowerCase().replace(/ /g, "")}.example`,
  financialHealth: 62 + (i * 7) % 34,
  cyberExposure: 22 + (i * 11) % 55,
  esgRating: 58 + (i * 9) % 39,
}));

export function supplierPortfolio(name: string, trackedObligations: (typeof OBLIGATIONS)[number][] | ObligationRecord[] = OBLIGATIONS) {
  const contracts = CONTRACTS.filter((c) => c.supplier === name);
  const obligations = trackedObligations.filter((o) => o.contract.supplier === name);
  const renewals = contracts
    .filter((c) => (c.stage === "Active" || c.stage === "Renewal") && c.termType !== 'Perpetual' && Boolean(c.end))
    .map((contract) => ({
      contract,
      noticeDate: iso(addDays(new Date(contract.end), -contract.noticeDays)),
      daysToNotice: daysUntil(contract.end) - contract.noticeDays,
    }))
    .sort((a, b) => a.daysToNotice - b.daysToNotice);
  return {
    contracts,
    active: contracts.filter(c => c.stage === "Active" || c.stage === "Renewal"),
    past: contracts.filter(c => c.stage === "Expired"),
    negotiations: contracts.filter(c => c.stage === "Negotiation"),
    pipeline: contracts.filter(c => ["Request", "Authoring", "Approval", "Signature"].includes(c.stage)),
    obligations,
    renewals,
    value: contracts.reduce((sum, c) => sum + c.value, 0),
    invoiced: contracts.reduce((sum, c) => sum + c.invoiced, 0),
    risk: contracts.length ? Math.round(contracts.reduce((sum, c) => sum + c.riskScore, 0) / contracts.length) : 0,
    performance: obligations.length ? Math.round(obligations.filter((o) => o.status === "Done").length / obligations.length * 100) : 0,
    overdue: obligations.filter((o) => o.status === "Overdue").length,
  };
}

export function supplierPeers(name: string) {
  const profile = SUPPLIER_PROFILES.find(s => s.name === name);
  const peers = SUPPLIER_PROFILES.filter(s => s.category === profile?.category && s.name !== name);
  const avg = (values: number[]) => values.length ? Math.round(values.reduce((a,b) => a+b,0) / values.length) : null;
  return { peers, financialHealth: avg(peers.map(s => s.financialHealth)), cyberExposure: avg(peers.map(s => s.cyberExposure)), esgRating: avg(peers.map(s => s.esgRating)), paymentTerms: avg(peers.flatMap(s => supplierPortfolio(s.name).active.filter(c => isCommercial(c.type)).map(c => c.paymentTerms))) };
}

/* ---------- Material agreement price sheets · illustrative ---------- */
export interface MaterialPriceRevision { price: number; effectiveFrom: string; effectiveTo: string; reason: string; actor: string }
export interface MaterialPrice { id: string; agreementId: string; material: string; description: string; uom: string; priceUnit: number; currency: "USD"; revisions: MaterialPriceRevision[]; moq?: number; incoterm?: string; leadDays?: number; breaks?: { minQty: number; price: number }[] }
export const PRICE_SHEET_AGREEMENTS = CONTRACTS.filter(c => c.type === "MSA" && ["Packaging", "Raw Materials", "Facilities"].includes(c.category));
export const MATERIAL_PRICES: MaterialPrice[] = PRICE_SHEET_AGREEMENTS.flatMap((c,i) => [
  { id: `${c.id}-01`, agreementId:c.id, material:`MAT-${10001+i*3}`, description:"Industrial component · standard grade", uom:"EA", priceUnit:1, currency:"USD" as const, moq:500, incoterm:"FCA", leadDays:21, breaks:[{minQty:5000,price:+(23.9+i*2).toFixed(2)},{minQty:20000,price:+(23.1+i*2).toFixed(2)}], revisions:[{price:24.5+i*2,effectiveFrom:c.start,effectiveTo:c.end,reason:"Initial agreement price · illustrative",actor:c.owner}] },
  { id: `${c.id}-02`, agreementId:c.id, material:`MAT-${10002+i*3}`, description:"Bulk material · specification B", uom:"KG", priceUnit:100, currency:"USD" as const, moq:1000, incoterm:"DAP", leadDays:30, breaks:[{minQty:10000,price:180+i*10}], revisions:[{price:185+i*10,effectiveFrom:c.start,effectiveTo:c.end,reason:"Initial agreement price · illustrative",actor:c.owner}] },
  { id: `${c.id}-03`, agreementId:c.id, material:`MAT-${10003+i*3}`, description:"Packaging unit · reusable", uom:"EA", priceUnit:1, currency:"USD" as const, moq:200, incoterm:"EXW", leadDays:14, breaks:[], revisions:[{price:8.75+i,effectiveFrom:c.start,effectiveTo:c.end,reason:"Initial agreement price · illustrative",actor:c.owner}] },
]);
export function currentMaterialPrice(item: MaterialPrice, asOf = DEMO_AS_OF) { return [...item.revisions].reverse().find(r => r.effectiveFrom <= asOf && r.effectiveTo >= asOf); }
export function priceUpdateErrors(item: MaterialPrice, revision: MaterialPriceRevision, terms?: {start:string;end:string}): string[] {
  const agreement=terms??CONTRACTS.find(c=>c.id===item.agreementId); const errors:string[]=[];
  if(!agreement || !terms && !PRICE_SHEET_AGREEMENTS.some(c=>c.id===item.agreementId)) errors.push("Select a material agreement.");
  if(!Number.isFinite(revision.price)||revision.price<=0) errors.push("Price must be greater than zero.");
  if(!revision.reason.trim()) errors.push("Enter a reason for the price update.");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(revision.effectiveFrom)||!/^\d{4}-\d{2}-\d{2}$/.test(revision.effectiveTo)||revision.effectiveFrom>revision.effectiveTo) errors.push("Enter a valid price validity period.");
  if(agreement&&(revision.effectiveFrom<agreement.start||revision.effectiveTo>agreement.end)) errors.push("Price validity must fall within the agreement term.");
  const latest=item.revisions.at(-1);
  if(latest&&revision.effectiveFrom<latest.effectiveFrom) errors.push("A revision cannot start before the latest price revision.");
  return errors;
}
export function reviseMaterialPrice(item: MaterialPrice, revision: MaterialPriceRevision, terms?: {start:string;end:string}): MaterialPrice {
  if(priceUpdateErrors(item,revision,terms).length) return item;
  const preceding=new Date(`${revision.effectiveFrom}T00:00:00Z`);preceding.setUTCDate(preceding.getUTCDate()-1);
  return {...item,revisions:[...item.revisions.map(r=>r.effectiveTo>=revision.effectiveFrom?{...r,effectiveTo:preceding.toISOString().slice(0,10)}:{...r}),{...revision}]};
}

/* ---------- Clause governance · session-only simulation ---------- */
export type ClauseStatus = "Draft" | "In review" | "Approved" | "Retired" | "Personal" | "Proposed" | "Rejected";
export interface ClauseContent extends Clause { contractTypes: string[]; jurisdiction: string; guidance: string }
export type ClauseCategoryScope = { category: string; subcategory?: string };
export interface LibraryClause extends ClauseContent {
  createdByTeam?: 'Legal' | 'Procurement'; categoryScope?: ClauseCategoryScope[];
  workingCopy?: ClauseContent | undefined;
  status: ClauseStatus; versions: { version: number; note: string; content: ClauseContent }[];
  activity: string[]; reviewNote: string;
}
export const SETUP_AI_CLAUSE = {
  id: 'SETUP-ANNEX-AI',
  name: 'Annex — AI use and safeguards',
  family: 'Technology',
  standard: 'The Supplier will disclose the AI systems and material model providers used to perform the Services, their purpose and the data they process, and obtain the Buyer’s written approval before material changes. The Supplier will not use Buyer Data or Personal Data to train a model available to other customers unless the Buyer agrees in writing. The Supplier will maintain appropriate human oversight, security, testing, monitoring and records; promptly notify the Buyer of material AI incidents; and provide reasonable information and assistance for audits and applicable legal obligations. The Supplier remains responsible for the Services and AI-generated outputs.',
} as const;
export const SETUP_PERSONAL_DATA_CLAUSE = {
  id: 'SETUP-ANNEX-PERSONAL-DATA',
  name: 'Annex — Personal data processing',
  family: 'Privacy',
  standard: 'The Supplier will process Personal Data only on the Buyer’s documented instructions and solely to provide the Services. The parties will document the subject matter, duration, nature and purpose of processing, data types and data-subject categories in this schedule. The Supplier will ensure confidentiality and appropriate technical and organisational security measures; obtain prior written authorisation for sub-processors and flow down equivalent obligations; assist with data-subject requests, security incidents, impact assessments and regulatory enquiries; notify the Buyer without undue delay of a Personal Data Breach; make available information needed to demonstrate compliance and support audits; and, at the Buyer’s choice, return or securely delete Personal Data when the Services end, unless law requires retention. International transfers require an approved transfer mechanism.',
} as const;
export function clauseContent(c: ClauseContent): ClauseContent {
  const {id,name,family,risk,owner,standard,fallbacks,neverAccept,usage,deviationRate,contractTypes,jurisdiction,guidance,translations}=c;
  return {id,name,family,risk,owner,standard,fallbacks:[...fallbacks],neverAccept,usage,deviationRate,contractTypes:[...contractTypes],jurisdiction,guidance,...(translations?{translations:{...translations}}:{})};
}
export const LIBRARY_CLAUSES: LibraryClause[] = CLAUSES.map(c=>{
  const content:ClauseContent={...c,fallbacks:[...c.fallbacks],contractTypes:c.name.includes('(SaaS)')?['SaaS']:c.name.includes('(Supply)')?['Supply']:c.name.includes('(Services)')?['MSA','SOW']:[...CONTRACT_TYPES],jurisdiction:'England and Wales',guidance:'Use the standard position first. Approved fallback wording requires the clause owner’s review of commercial context.'};
  return {...content,createdByTeam:'Legal' as const,status:'Approved' as const,versions:[{version:1,note:'Initial illustrative playbook',content:clauseContent(content)}],activity:['v1 approved · sample Legal review'],reviewNote:''};
}).concat([SETUP_AI_CLAUSE, SETUP_PERSONAL_DATA_CLAUSE].map(setup => {
  const content: ClauseContent = { id: setup.id, name: setup.name, family: setup.family, risk: 'high', owner: 'Legal', standard: setup.standard, fallbacks: [], neverAccept: '', usage: 0, deviationRate: 0, contractTypes: ['MSA'], jurisdiction: 'Global', guidance: 'Illustrative prototype wording. Legal may replace it through a reviewed library update.' };
  return { ...content, createdByTeam: 'Legal' as const, status: 'Approved' as const, versions: [{ version: 1, note: 'Illustrative MSA prototype baseline', content: clauseContent(content) }], activity: ['v1 · illustrative MSA prototype baseline'], reviewNote: '' };
}));
export function newLibraryClause(id:string):LibraryClause { return {id,name:'',family:'Commercial',risk:'medium',owner:'L. Coelho',standard:'',fallbacks:[],neverAccept:'',usage:0,deviationRate:0,contractTypes:['MSA'],jurisdiction:'England and Wales',guidance:'',status:'Draft',versions:[],activity:['Clause created'],reviewNote:''}; }
export function clauseErrors(c:ClauseContent):string[] {
  const errors:string[]=[];
  if(!c.name.trim()||!c.standard.trim())errors.push('Enter a clause name and standard wording.');
  if(!c.contractTypes.length)errors.push('Select at least one applicable contract type.');
  if(c.fallbacks.some(f=>!f.trim()))errors.push('Complete or remove empty fallbacks.');
  return errors;
}
export function saveLibraryClause(c:LibraryClause,content:ClauseContent,note:string):LibraryClause {
  return {...c,...clauseContent(content),status:'Draft',reviewNote:'',activity:[`Working copy saved: ${note.trim()||'Clause updated'}`,...c.activity]};
}
export function transitionClause(c:LibraryClause,action:'submit'|'approve'|'return'|'retire',note:string):LibraryClause {
  if(action==='submit'&&c.status==='Draft'&&!clauseErrors(c).length)return {...c,status:'In review',reviewNote:note,activity:[`Submitted for simulated Legal review: ${note||'Review requested'}`,...c.activity]};
  if(action==='approve'&&c.status==='In review'&&!clauseErrors(c).length&&note.trim())return {...c,status:'Approved',reviewNote:note,versions:[...c.versions,{version:c.versions.length+1,note,content:clauseContent(c)}],activity:[`Approved v${c.versions.length+1} · simulated Legal: ${note}`,...c.activity]};
  if(action==='return'&&c.status==='In review'&&note.trim())return {...c,status:'Draft',reviewNote:note,activity:[`Returned for changes · simulated Legal: ${note}`,...c.activity]};
  if(action==='retire'&&c.status==='Approved'&&note.trim())return {...c,status:'Retired',reviewNote:note,activity:[`Retired: ${note}`,...c.activity]};
  return c;
}
export function applyLibraryClause(draft:AuthoringDraft,c:LibraryClause,fallbackIndex?:number):AuthoringDraft {
  if(c.status!=='Approved'||draft.status!=='Draft')return draft;
  const type=TEMPLATES.find(t=>t.id===draft.templateId)?.type??'MSA';
  if(!c.contractTypes.includes(type))return draft;
  const text=fallbackIndex===undefined?c.standard:c.fallbacks[fallbackIndex];if(!text)return draft;
  const existing=draft.clauses.find(d=>d.id===c.id);
  const next:DraftClause={id:c.id,name:c.name,text,position:fallbackIndex===undefined?'Standard':'Fallback',comments:[...(existing?.comments??[])]};
  return {...draft,clauses:existing?draft.clauses.map(d=>d.id===c.id?next:d):[...draft.clauses,next],activity:[`Applied ${c.id} v${c.versions.length} · ${next.position}`,...draft.activity]};
}

/* ---------- Negotiation workspaces · simulated exchange ---------- */
export type NegotiationDecision = 'Pending' | 'Accepted' | 'Rejected' | 'Countered';
export type SupplierReviewRecipient = { id: string; name: string; role: string; email: string; status: 'Invited' | 'Reviewing' | 'Submitted' | 'Pending submission' };
export type SupplierReviewPhase = 'Supplier review' | 'Buyer review' | 'Legal review' | 'Awaiting supplier' | 'Ready for DAG' | 'In DAG';
export type SupplierReviewChange = { id: string; round: number; clauseId: string; clauseName: string; reviewerId: string; reviewerName: string; kind: 'Edit' | 'Remove' | 'Add'; original: string; proposed: string; comment: string; status: 'Needs buyer' | 'Conflict' | 'Legal review' | 'Legal approved' | 'Accepted' | 'Rejected' | 'Countered' | 'Awaiting supplier' | 'Confirmed' | 'Superseded' | 'Reviewed'; pendingAtClosure?: boolean; buyerReply?: string; legalNote?: string; legalReviewed?: boolean; legalApproved?: boolean; assignedTo?: 'Legal' | 'Business owner' | null; assignmentStatus?: 'Open' | 'Resolved'; target?: 'Clause' | 'Term'; termKey?: 'effectiveDate' | 'endDate' | 'value' | 'law'; structuredField?: 'paymentDays' | 'value' | 'effectiveDate' | 'endDate' | 'supplier' | 'legalEntities' | 'currency' | 'law' | 'templateId' | 'title' | 'parentId' | 'paymentTermMethod' | 'paymentRunFrequency' | 'paymentStructure' | 'paymentTiers' | 'valueBasis' | 'pricingVolume' | 'termType' | 'renewalTermMonths' | 'renewalLimit' | 'terminationNoticeDays'; structuredValue?: string; sourceWordImportId?: string; sourceWordChangeId?: string };
export type SupplierReviewComment = { id: string; round: number; clauseId: string; clauseName: string; authorId: string; authorName: string; audience: 'Supplier-visible' | 'Internal'; text: string; replyToId?: string };
export type SupplierReviewState = { phase: SupplierReviewPhase; inviteActive: boolean; round: number; closed: boolean; recipients: SupplierReviewRecipient[]; changes: SupplierReviewChange[]; comments: SupplierReviewComment[]; resolvedTerms?: Partial<Record<'effectiveDate'|'endDate'|'value'|'law',string>>; activity: string[] };
export interface NegotiationClause { id:string; name:string; original:string; proposed:string; resolved:string; decision:NegotiationDecision; risk:Risk|null; guidance:string; comments:{who:string;text:string}[] }
export interface NegotiationSnapshot { version:number; round:number; actor:string; note:string; clauses:NegotiationClause[] }
export interface NegotiationSession {
  startedAt?: string; completedAt?: string | undefined;
  id:string; title:string; supplier:string; value:number; source:'Contract'|'Draft';
  collaboration?: { state: 'Needs Legal' | 'With Legal' | 'Returned to Buyer' | 'Validated'; note: string; fingerprint: string; startedAt?: string; completedAt?: string };
  status:'Buyer review'|'Awaiting supplier'|'Agreed'|'In approval'|'Approved'; round:number;
  clauses:NegotiationClause[]; snapshots:NegotiationSnapshot[]; activity:string[]; exceptionNote:string;
  supplierReview?: SupplierReviewState;
  reviews:{role:string;approved:boolean}[];
}
export function negotiationSnapshot(s:NegotiationSession,actor:string,note:string):NegotiationSnapshot {return {version:s.snapshots.length+1,round:s.round,actor,note,clauses:s.clauses.map(c=>({...c,comments:c.comments.map(m=>({...m}))}))};}
export function newNegotiation(source:Contract|AuthoringDraft):NegotiationSession {
  const isDraft='clauses' in source;
  const clauses:NegotiationClause[]=isDraft?source.clauses.map((c,i)=>({id:c.id,name:c.name,original:c.text,proposed:c.text,resolved:c.text,decision:'Accepted',risk:null,guidance:'Shared authoring wording. Any supplier deviation requires review.',comments:c.comments.map(text=>({who:'Buyer',text}))})):REDLINES.map((r,i)=>({id:`N-${i+1}`,name:r.clause,original:r.segments.filter(s=>s.kind!=='ins').map(s=>s.t).join(''),proposed:r.segments.filter(s=>s.kind!=='del').map(s=>s.t).join(''),resolved:'',decision:'Pending',risk:r.deviation,guidance:r.aiNote,comments:r.comments.map(c=>({who:c.who,text:c.text}))}));
  if(!isDraft){for(const c of draftTemplateClauses(source.type)){if(!clauses.some(n=>n.name===c.name))clauses.push({id:c.id,name:c.name,original:c.text,proposed:c.text,resolved:c.text,decision:'Accepted',risk:null,guidance:'Unchanged contract wording',comments:[]});}}
  const route = isDraft ? dagRolesForDraft(source) : dagRolesForContract(source);
  const s:NegotiationSession={id:source.id,title:source.title,supplier:source.supplier,value:Number(source.value),source:isDraft?'Draft':'Contract',status:isDraft?'Awaiting supplier':'Buyer review',round:1,clauses,snapshots:[],activity:[isDraft?'Authoring document shared · simulated exchange':'Supplier marked-up document received · illustrative'],exceptionNote:'',reviews:route.roles.map(role=>({role,approved:false}))};
  if (isDraft) s.startedAt = source.sharedAt ?? DEMO_AS_OF;
  const baseline={...s,clauses:clauses.map(c=>({...c,proposed:c.original,resolved:c.original,decision:'Accepted' as const}))};
  if(isDraft&&isLegalValidated(source))s.collaboration={state:'Validated',note:'Legal-validated authoring copy',fingerprint:JSON.stringify(s.clauses.map(c=>[c.id,c.resolved,c.decision]))};
  s.snapshots=[negotiationSnapshot(baseline,'Buyer','Shared baseline')];
  if(!isDraft)s.snapshots=[...s.snapshots,negotiationSnapshot(s,'Supplier','Initial proposed changes')];
  return s;
}
export const DEMO_NEGOTIATIONS=CONTRACTS.filter(c=>['Negotiation','Authoring'].includes(c.stage)).map(newNegotiation);
export function decideNegotiation(s:NegotiationSession,id:string,decision:NegotiationDecision,counter=''):NegotiationSession {
  if(s.status!=='Buyer review')return s;
  const clause=s.clauses.find(c=>c.id===id);if(!clause||decision==='Countered'&&!counter.trim())return s;
  return {...s,clauses:s.clauses.map(c=>c.id===id?{...c,decision,resolved:decision==='Accepted'?c.proposed:decision==='Rejected'?c.original:decision==='Countered'?counter.trim():''}:c),exceptionNote:'',activity:[`${clause.name}: ${decision}`,...s.activity]};
}
export function negotiationErrors(s:NegotiationSession,action:'send'|'handoff'):string[] {
  const errors:string[]=[];
  if(action==='handoff'&&s.reviews.length===0)errors.push('No matching DAG approval rule is available. Complete the current category and contract classification before handoff.');
  if(action==='send'&&s.collaboration&&(s.collaboration.state!=='Validated'||s.collaboration.fingerprint!==JSON.stringify(s.clauses.map(c=>[c.id,c.resolved,c.decision]))))errors.push('Legal must validate this round before sharing with the supplier.');
  if(action==='send'&&s.status!=='Buyer review')errors.push('Only a buyer review can be sent.');
  if(action==='handoff'&&s.status!=='Agreed')errors.push('Supplier agreement is required before approval handoff.');
  if(!s.clauses.length||s.clauses.some(c=>c.decision==='Pending'||!c.resolved.trim()))errors.push('Resolve every clause before continuing.');
  if(action==='handoff'&&s.clauses.some(c=>c.risk==='high'||c.risk==='medium')&&!s.exceptionNote.trim())errors.push('Record the deviation rationale for Legal review.');
  return errors;
}
export function sendNegotiation(s:NegotiationSession,note:string):NegotiationSession {
  if(negotiationErrors(s,'send').length||!note.trim())return s;
  return {...s,status:'Awaiting supplier',startedAt:s.startedAt??DEMO_AS_OF,snapshots:[...s.snapshots,negotiationSnapshot(s,'Buyer',note)],activity:[`Buyer response sent · round ${s.round} · no email sent`,...s.activity]};
}
export function simulateNegotiationResponse(s:NegotiationSession,mode:'changes'|'accept'):NegotiationSession {
  if(s.status!=='Awaiting supplier'||mode==='accept'&&s.snapshots.length<2)return s;
  if(mode==='accept'){const agreed={...s,status:'Agreed' as const,completedAt:DEMO_AS_OF,clauses:s.clauses.map(c=>({...c,proposed:c.resolved}))};return {...agreed,snapshots:[...s.snapshots,negotiationSnapshot(agreed,'Supplier','Accepted buyer response · simulated')],activity:['Supplier confirmed agreement · simulated',...s.activity]};}
  const next={...s,status:'Buyer review' as const,round:s.snapshots.length===1?1:s.round+1,clauses:s.clauses.map((c,i)=>{const original=c.resolved||c.original;const proposed=i===0?`${original} Supplier liability is limited to six (6) months of fees.`:c.name.includes('Payment Terms')?'Undisputed invoices are payable within thirty (30) days of receipt.':original;return {...c,original,proposed,resolved:proposed===original?original:'',decision:proposed===original?'Accepted' as const:'Pending' as const,risk:proposed===original?c.risk:i===0?'high' as const:'medium' as const};})};
  return {...next,snapshots:[...s.snapshots,negotiationSnapshot(next,'Supplier','Supplier proposed changes · simulated')],activity:[`Supplier changes received · round ${next.round}`,...s.activity]};
}
export function handoffNegotiation(s:NegotiationSession):NegotiationSession {if(negotiationErrors(s,'handoff').length)return s;return {...s,status:'In approval',snapshots:[...s.snapshots,negotiationSnapshot(s,'Buyer',`Approval copy · ${s.exceptionNote||'No flagged deviations'}`)],activity:['Agreed document submitted for mandatory review · not executed',...s.activity]};}
export function approveNegotiationReview(s:NegotiationSession,role:string):NegotiationSession {if(s.status!=='In approval')return s;const reviews=s.reviews.map(r=>r.role===role?{...r,approved:true}:r);return {...s,reviews,status:reviews.every(r=>r.approved)?'Approved':'In approval',activity:[`${role} approved · simulated`,...s.activity]};}

/* ---------- Approval demo ---------- */
export type ApprovalStatus = 'In review' | 'Changes requested' | 'Approved' | 'Ready for signature';
export interface ApprovalDocumentClause { id:string; name:string; text:string; risk:Risk|null }
export interface ApprovalReviewer { role:string; who:string; step?:number; status:'Waiting'|'Pending'|'Approved'|'Changes requested'; note:string }
export interface ApprovalEvent { sequence:number; who:string; action:string; note:string; version:number }
export interface ApprovalRequestField { section:string; label:string; value:string }
export interface ApprovalRequestSummary {
  contractType:string; supplier:string; legalEntities:string; category:string; zone:string;
  value:string; term:string; paymentTerms:string; paperType:string; negotiationDeck:string;
  fields?:ApprovalRequestField[];
}
export interface ApprovalBasis {
  origin:DraftContent['origin']; supplier:string; value:string; start:string; end:string;
  category:string; subcategory:string; zone:string; paymentDays:string; paymentRunFrequency?:string;
  supplierToBeSelected?:boolean; businessNeed?:string; noCommittedValue?:boolean;
  collaborationModel?:string; valueBasis?:string; complianceAnswers?:Record<string,string>; riskAnswers?:Record<string,string>; templateQuestionAnswers?:Record<string,string>;
}
export interface ApprovalSubmission { version:number; note:string; phase?:'Request'|'Contract'; requestSummary?:ApprovalRequestSummary; document:ApprovalDocumentClause[]; content?:ContractCopy }
export interface ApprovalRecord {
  startedAt?: string; completedAt?: string | undefined;
  workflowWithdrawal?: { at: string; reason: string };
  id:string; title:string; supplier:string; value:number; entity:string; owner:string;
  source:'Contract'|'Negotiation'; status:ApprovalStatus; reason:string; version:number;
  phase?:'Request'|'Contract'; requestSummary?:ApprovalRequestSummary; approvalBasis?:ApprovalBasis; legalReleaseReady?:boolean;
  supplierRedliningComplete?:boolean;
  approvalOnly?:boolean;
  content?: ContractCopy;
  supportingDocuments?: NonNullable<AuthoringDraft['supportingDocuments']>;
  document:ApprovalDocumentClause[]; reviewers:ApprovalReviewer[]; events:ApprovalEvent[];
  submissions:ApprovalSubmission[];
  signers:{name:string;side:string}[];
}
function approvalActor(role:string,c?:Contract) {
  return role==='Business owner'?c?.requester??'Business owner':role==='Procurement'?c?.procurementOwner??'L. Coelho':isLegalApprovalRole(role)?c?.legalOwner??'S. Kim':'Approver to be assigned';
}
const copyApprovalDocument=(document:ApprovalDocumentClause[])=>document.map(c=>({...c}));
const isLegalApprovalRole=(role:string)=>role.toLocaleLowerCase().includes('legal');
/** Keep only the earliest incomplete numbered step active; reviewers in that step act in parallel. */
export function activateCurrentApprovalStage(reviewers:ApprovalReviewer[],legalReady:boolean):ApprovalReviewer[] {
  const steps=[...new Set(reviewers.map(reviewer=>reviewer.step??1))].sort((a,b)=>a-b);
  const current=steps.find(step=>reviewers.some(reviewer=>(reviewer.step??1)===step&&reviewer.status!=='Approved'));
  return reviewers.map(reviewer=>{
    if(reviewer.status==='Approved')return reviewer;
    const step=reviewer.step??1;
    const active=step===current;
    const canReview=active&&(legalReady||!isLegalApprovalRole(reviewer.role));
    return {...reviewer,step,status:canReview?'Pending':'Waiting'};
  });
}
export function newApprovalRecord(source:Contract|NegotiationSession,draft?:AuthoringDraft,prices:MaterialPrice[]=[]):ApprovalRecord {
  const negotiated='clauses' in source;
  const contract=negotiated?contractById(source.id):source;
  const approvalValue = draft
    ? draft.noCommittedValue ? 0 : normalizeDagSpendToUsd(Number(String(draft.value).replace(/,/g,'')) || 0, draft.currency ?? 'USD', draft.valueBasis, draft.start, draft.end)
    : source.value;
  const document:ApprovalDocumentClause[]=negotiated?source.clauses.map(c=>({id:c.id,name:c.name,text:c.resolved,risk:c.risk})):draftTemplateClauses(source.type).map(c=>({id:c.id,name:c.name,text:c.text,risk:null}));
  const dagRoute=draft?dagRolesForDraft(draft, approvalValue):negotiated?undefined:dagRolesForContract(source);
  const roles=draft?dagRoute!.roles:negotiated?source.reviews.map(r=>r.role):dagRoute!.roles;
  const version=negotiated?source.snapshots.length:source.version;
  const reason=negotiated?source.exceptionNote||'Agreed supplier wording · no flagged deviations':dagRoute?.ruleIds.join(' · ')||'No matching DAG rule for this classification; complete the required category and contract details before starting DAG.';
  const routeStages=draft?dagRoute!.stages:negotiated?undefined:dagRoute!.stages;
  const reviewers:ApprovalReviewer[]=routeStages
    ? routeStages.flatMap(stage=>stage.roles.map(role=>({role,who:approvalActor(role,contract),step:stage.step,status:(negotiated&&source.reviews.find(r=>r.role===role)?.approved?'Approved':'Waiting') as ApprovalReviewer['status'],note:''})))
    : roles.map(role=>({role,who:approvalActor(role,contract),step:1,status:(negotiated&&source.reviews.find(r=>r.role===role)?.approved?'Approved':'Waiting') as ApprovalReviewer['status'],note:''}));
  const contentSource=contract??draft;
  const content=contentSource?contractCopy(contentSource,prices,contract?.type??TEMPLATES.find(t=>t.id===draft?.templateId)?.type??'MSA'):undefined;
  const releaseReady=negotiated||('stage' in source&&source.stage==='Approval');
  const releasedReviewers=activateCurrentApprovalStage(reviewers,releaseReady);
  const record:ApprovalRecord={...(content?{content}:{}),id:source.id,title:source.title,supplier:source.supplier,value:approvalValue,entity:contract?.legalEntity??draft?.entity??'Connect Corporation (US)',owner:contract?.procurementOwner??draft?.owner??'L. Coelho',source:negotiated?'Negotiation':'Contract',status:releasedReviewers.length>0&&releasedReviewers.every(r=>r.status==='Approved')?'Approved':'In review',reason,version,phase:'Contract',legalReleaseReady:releaseReady,document,reviewers:releasedReviewers,events:[],submissions:[{version,note:negotiated?'Agreed supplier-reviewed contract':'Initial review copy · illustrative demo',phase:'Contract',document:copyApprovalDocument(document),...(content?{content:copyContractContent(content)}:{})}],signers:[]};
  if (negotiated) { record.startedAt = DEMO_AS_OF; if (record.status === 'Approved') record.completedAt = DEMO_AS_OF; }
  return approvalEvent(record,record.owner,'Submitted for approval',reason);
}
export function approvalEvent(record:ApprovalRecord,who:string,action:string,note:string):ApprovalRecord {
  return {...record,events:[{sequence:record.events.length+1,who,action,note,version:record.version},...record.events]};
}
export function releaseLegalStage(record:ApprovalRecord):ApprovalRecord {
  const reviewers=activateCurrentApprovalStage(record.reviewers,Boolean(record.legalReleaseReady));
  return {...record,reviewers};
}
export const DEMO_APPROVAL_RECORDS=CONTRACTS.filter(c=>c.stage==='Approval').map(c=>newApprovalRecord(c));
export function approvalDecision(record:ApprovalRecord,role:string,action:'approve'|'changes',note:string):ApprovalRecord {
  const reviewer=record.reviewers.find(r=>r.role===role);
  if(record.status!=='In review'||!reviewer||reviewer.status!=='Pending'||record.phase==='Request'&&isLegalApprovalRole(reviewer.role)||action==='changes'&&!note.trim())return record;
  if(action==='changes')return approvalEvent({...record,status:'Changes requested',reviewers:record.reviewers.map(r=>r.role===role?{...r,status:'Changes requested' as const,note:note.trim()}:r)},reviewer.who,'Changes requested',note.trim());
  const updated=releaseLegalStage({...record,reviewers:record.reviewers.map(r=>r.role===role?{...r,status:'Approved' as const,note:note.trim()}:r)});
  const reviewers=updated.reviewers;
  return approvalEvent({...record,reviewers,completedAt:reviewers.every(r=>r.status==='Approved')?DEMO_AS_OF:undefined,status:reviewers.every(r=>r.status==='Approved')?'Approved':'In review'},reviewer.who,`${role} approved`,note.trim());
}
export function reassignApproval(record:ApprovalRecord,role:string,who:string,note:string):ApprovalRecord {
  const reviewer=record.reviewers.find(r=>r.role===role);
  if(record.status!=='In review'||!reviewer||reviewer.status!=='Pending'||!who.trim()||!note.trim()||who.trim()===reviewer.who)return record;
  return approvalEvent({...record,reviewers:record.reviewers.map(r=>r.role===role?{...r,who:who.trim()}:r)},record.owner,`${role} reassigned`,`${reviewer.who} → ${who.trim()} · ${note.trim()}`);
}
export function approvalResubmissionErrors(record:ApprovalRecord,document:ApprovalDocumentClause[],note:string):string[] {
  return [...(record.status!=='Changes requested'?['Only returned documents can be resubmitted.']:[]),...(!note.trim()?['Add a response to the requested changes.']:[]),...(!document.length||document.some(c=>!c.text.trim())?['Every clause needs document wording.']:[]),...(document.length!==record.document.length||document.some(c=>!record.document.some(original=>original.id===c.id))?['Retain every submitted clause.']:[])];
}
export function resubmitApproval(record:ApprovalRecord,document:ApprovalDocumentClause[],note:string):ApprovalRecord {
  if(approvalResubmissionErrors(record,document,note).length)return record;
  const version=record.version+1;
  const resetReviewers=activateCurrentApprovalStage(record.reviewers.map(r=>({...r,status:'Waiting' as const,note:''})),Boolean(record.legalReleaseReady));
  return approvalEvent({...record,status:'In review',startedAt:DEMO_AS_OF,completedAt:undefined,version,document:copyApprovalDocument(document),reviewers:resetReviewers,submissions:[...record.submissions,{version,note:note.trim(),phase:record.phase??'Contract',document:copyApprovalDocument(document),...(record.content?{content:copyContractContent(record.content)}:{})}]},record.owner,'Revised document resubmitted · all reviews reset',note.trim());
}
export function approvalSignatureErrors(record:ApprovalRecord,signers:{name:string;side:string}[]):string[] {
  return [...(record.phase!=='Contract'?['A final supplier-reviewed contract is required before signature.']:[]),...(record.supplierRedliningComplete===false?['Complete supplier redlining before preparing signature.']:[]),...(record.status!=='Approved'||!record.reviewers.length||record.reviewers.some(r=>r.status!=='Approved')?['Every mandatory reviewer must approve the current version.']:[]),...(!record.document.length||record.document.some(c=>!c.text.trim())?['An approved document is required.']:[]),...(signers.filter(s=>s.side==='Buyer').length<2||!signers.some(s=>s.side==='Supplier')||signers.some(s=>!s.name.trim())?['Provide two AB InBev authorised signatories and at least one supplier signatory.']:[])];
}
export function prepareApprovalSignature(record:ApprovalRecord,signers:{name:string;side:string}[]):ApprovalRecord {
  if(approvalSignatureErrors(record,signers).length)return record;
  return approvalEvent({...record,status:'Ready for signature',signers:signers.map(s=>({...s,name:s.name.trim()}))},record.owner,'Signature packet prepared · no envelope sent','Approved copy locked; not executed.');
}
export function approvalLifecycleStage(record:ApprovalRecord):Stage {return record.status==='Ready for signature'?'Signature':record.status==='Changes requested'?'Authoring':'Approval';}

/* ---------- Signature demo ---------- */
export type SignatureStatus='Ready to send'|'Awaiting signatures'|'Declined'|'Voided'|'Executed';
export interface SignatureSigner { id?:string;side:'Buyer'|'Supplier';name:string;email:string;role?:'Entity signatory'|'Legal';entity?:string;status:'Pending'|'Viewed'|'Signed'|'Declined';signedAt:string|null }
export interface SignatureFieldPlacement {
  id:string;recipientId:string;recipientName:string;type:'SignHere'|'InitialHere'|'DateSigned';
  page:'signature-page';table?:'Master Agreement'|'SOW';x:number;y:number;width:number;height:number;required:boolean;
}
export interface SignaturePacket {
  id:string;contractId:string;title:string;supplier:string;entity:string;owner:string;value:number;
  version:number;attempt:number;status:SignatureStatus;approvalSource:'Seeded approved packet'|'Approval record';
  content?: ContractCopy;
  document:ApprovalDocumentClause[];signers:SignatureSigner[];fieldPlacements?:SignatureFieldPlacement[];routing:'Parallel'|'Supplier first'|'Sequential';
  message:string;sentAt:string|null;executionDate:string|null;
  events:{sequence:number;at:string;who:string;action:string;note:string}[];
}
export function signatureEvent(packet:SignaturePacket,who:string,action:string,note:string):SignaturePacket {
  return {...packet,events:[{sequence:packet.events.length+1,at:DEMO_AS_OF,who,action,note},...packet.events]};
}
export function newSignaturePacket(record:ApprovalRecord,attempt=1):SignaturePacket|null {
  if(record.status!=='Ready for signature'||record.reviewers.some(r=>r.status!=='Approved')||!record.reviewers.length||record.signers.filter(s=>s.side==='Buyer').length<2||!record.signers.some(s=>s.side==='Supplier')||!record.document.length)return null;
  const signers:SignatureSigner[]=record.signers.map(s=>({side:s.side==='Buyer'?'Buyer':'Supplier',name:s.name,email:'',status:'Pending',signedAt:null}));
  if(!signers.some(s=>s.side==='Buyer')||!signers.some(s=>s.side==='Supplier'))return null;
  const packet:SignaturePacket={...(record.content?{content:copyContractContent(record.content)}:{}),id:`ENV-${record.id}-${attempt}`,contractId:record.id,title:record.title,supplier:record.supplier,entity:record.entity,owner:record.owner,value:record.value,version:record.version,attempt,status:'Ready to send',approvalSource:'Approval record',document:copyApprovalDocument(record.document),signers,routing:'Supplier first',message:'Please review and sign the approved agreement.',sentAt:null,executionDate:null,events:[]};
  return signatureEvent(packet,record.owner,'Packet prepared',`Approved v${record.version} · simulated e-signature only`);
}
const signaturePlacementSource = SIGNATURES[0]?.contract;
export const DEMO_SIGNATURE_PACKETS:SignaturePacket[]=SIGNATURES.map(({contract:c,sent,signers},i)=>{
  const packet:SignaturePacket={id:`ENV-${c.id}-1`,contractId:c.id,title:c.title,supplier:c.supplier,entity:c.legalEntity,owner:c.procurementOwner,value:c.value,version:c.version,attempt:1,status:'Awaiting signatures',approvalSource:'Seeded approved packet',content:contractCopy(c,[],c.type),document:draftTemplateClauses(c.type).map(d=>({id:d.id,name:d.name,text:d.text,risk:null})),signers:signers.map(s=>({side:s.side==='Buyer'?'Buyer':'Supplier',name:s.name,email:s.side==='Buyer'?`buyer${i+1}@example.com`:`supplier${i+1}@example.com`,status:s.status==='signed'?'Signed':s.status==='viewed'?'Viewed':'Pending',signedAt:s.status==='signed'?sent:null})),routing:'Parallel',message:'Please sign the approved agreement · illustrative packet.',sentAt:sent,executionDate:null,events:[]};
  return signatureEvent(packet,c.procurementOwner,'Packet sent · seeded simulation',`Sent ${sent} · approvals assumed complete for this sample packet`);
}).concat([{
  id:'ENV-SIGNATURE-PLACEMENT-DEMO-1',contractId:'SIGNATURE-PLACEMENT-DEMO',title:signaturePlacementSource?.title??'Signature placement demo',supplier:signaturePlacementSource?.supplier??'Wayne Packaging',entity:signaturePlacementSource?.legalEntity??'Brazil · BEES operating entity (prototype)',owner:signaturePlacementSource?.procurementOwner??'L. Coelho',value:signaturePlacementSource?.value??1000,version:signaturePlacementSource?.version??1,attempt:1,status:'Ready to send',approvalSource:'Seeded approved packet',...(signaturePlacementSource?{content:contractCopy(signaturePlacementSource,[],signaturePlacementSource.type)}:{}),document:draftTemplateClauses(signaturePlacementSource?.type??'MSA').map(d=>({id:d.id,name:d.name,text:d.text,risk:null})),signers:[{id:'supplier-signer',side:'Supplier',name:`${signaturePlacementSource?.supplier??'Wayne Packaging'} – authorised signatory`,email:'supplier1@example.com',status:'Pending',signedAt:null},{id:'buyer-signer',side:'Buyer',name:signaturePlacementSource?.legalEntity??'L. Coelho',email:'',status:'Pending',signedAt:null}],routing:'Supplier first',message:'Signature configuration test only. No email will be sent.',sentAt:null,executionDate:null,events:[{sequence:1,at:DEMO_AS_OF,who:signaturePlacementSource?.procurementOwner??'L. Coelho',action:'Test packet prepared',note:'Demo only · ready for visual field placement'}]
}]);
export function signatureApprovalValid(packet:SignaturePacket,approval?:ApprovalRecord):boolean {
  if(packet.approvalSource==='Seeded approved packet')return !approval;
  return Boolean(approval&&approval.status==='Ready for signature'&&approval.version===packet.version&&approval.reviewers.length&&approval.reviewers.every(r=>r.status==='Approved')&&JSON.stringify(approval.content)===JSON.stringify(packet.content)&&approval.title===packet.title&&approval.supplier===packet.supplier&&approval.entity===packet.entity&&approval.value===packet.value&&approval.document.length===packet.document.length&&approval.document.every((d,i)=>d.id===packet.document[i]?.id&&d.text===packet.document[i]?.text));
}
export function signatureSendErrors(packet:SignaturePacket,approval?:ApprovalRecord):string[] {
  const emails=packet.signers.map(s=>s.email.trim().toLowerCase());
  const supplierSigners=packet.signers.filter(s=>s.side==='Supplier');
  return [...(packet.status!=='Ready to send'?['Only a prepared packet can be sent.']:[]),...(!signatureApprovalValid(packet,approval)?['Current document approval is required before sending.']:[]),...(!packet.document.length||packet.document.some(c=>!c.text.trim())?['The approved document cannot be blank.']:[]),...(packet.signers.filter(s=>s.side==='Buyer').length<2||!supplierSigners.length||packet.signers.some(s=>!s.name.trim()||!/^\S+@\S+\.\S+$/.test(s.email.trim()))?['Choose two AB InBev entity signatories and at least one supplier signatory with valid contact details.']:[]),...(new Set(emails).size!==emails.length?['Each signer must use a different email address.']:[]),...(!packet.message.trim()?['Add a message to the signers.']:[])];
}
export function sendSignaturePacket(packet:SignaturePacket,approval?:ApprovalRecord):SignaturePacket {
  if(signatureSendErrors(packet,approval).length)return packet;
  return signatureEvent({...packet,status:'Awaiting signatures',sentAt:DEMO_AS_OF,signers:packet.signers.map(s=>({...s,name:s.name.trim(),email:s.email.trim()}))},packet.owner,'Envelope sent · simulated','No email or external signature service was contacted.');
}
export function signatureSignerAvailable(packet:SignaturePacket,signerKey:string):boolean {
  if(packet.status!=='Awaiting signatures')return false;
  const signer=packet.signers.find(s=>(s.id??s.side)===signerKey)??packet.signers.find(s=>s.side===signerKey);
  if(!signer)return false;
  if(packet.routing==='Parallel')return true;
  if(packet.routing==='Sequential') {
    const currentIndex=packet.signers.findIndex(s=>s.status!=='Signed');
    const signerIndex=packet.signers.findIndex(s=>(s.id??s.side)===(signer.id??signer.side));
    return currentIndex>=0&&signerIndex===currentIndex;
  }
  const suppliers=packet.signers.filter(s=>s.side==='Supplier');
  return signer.side==='Supplier'||(suppliers.length>0&&suppliers.every(s=>s.status==='Signed'));
}
export function simulateSignatureAction(packet:SignaturePacket,signerKey:string,action:'view'|'sign'|'decline',note='',approval?:ApprovalRecord):SignaturePacket {
  const signerIndex=packet.signers.findIndex(s=>(s.id??s.side)===signerKey);
  const resolvedIndex=signerIndex>=0?signerIndex:packet.signers.findIndex(s=>s.side===signerKey);
  const signer=packet.signers[resolvedIndex];
  if(!signatureApprovalValid(packet,approval)||!signer||!signatureSignerAvailable(packet,signer.id??signer.side)||signer.status==='Signed'||signer.status==='Declined'||action==='decline'&&!note.trim()||action==='view'&&signer.status==='Viewed'||action==='sign'&&signer.status!=='Viewed')return packet;
  const signers=packet.signers.map((s,index)=>index===resolvedIndex?{...s,status:action==='view'?'Viewed' as const:action==='sign'?'Signed' as const:'Declined' as const,signedAt:action==='sign'?DEMO_AS_OF:null}:s);
  const executed=signers.length>=2&&signers.every(s=>s.status==='Signed');
  const next:SignaturePacket={...packet,signers,status:action==='decline'?'Declined':executed?'Executed':'Awaiting signatures',executionDate:executed?DEMO_AS_OF:null};
  const recorded=signatureEvent(next,signer.name,action==='view'?'Document viewed · simulated':action==='sign'?'Signature recorded · simulated':'Signature declined · simulated',note.trim());
  return executed?signatureEvent(recorded,'Connect','Execution complete · demo only','All selected supplier and buyer signers signed the locked copy. No legally binding signature was created.'):recorded;
}
export function voidSignaturePacket(packet:SignaturePacket,reason:string):SignaturePacket {
  if(!['Ready to send','Awaiting signatures','Declined'].includes(packet.status)||packet.signers.some(s=>s.status==='Signed')||!reason.trim())return packet;
  return signatureEvent({...packet,status:'Voided'},packet.owner,'Envelope voided · simulated',reason.trim());
}
export function remindSignaturePacket(packet:SignaturePacket):SignaturePacket {
  if(packet.status!=='Awaiting signatures')return packet;
  return signatureEvent(packet,packet.owner,'Reminder recorded · simulated',`Pending: ${packet.signers.filter(s=>s.status!=='Signed').map(s=>s.name).join(', ')} · no email sent`);
}
export function reissueSignaturePacket(packet:SignaturePacket,approval?:ApprovalRecord):SignaturePacket|null {
  if(!['Voided','Declined'].includes(packet.status)||!signatureApprovalValid(packet,approval))return null;
  const attempt=packet.attempt+1;
  return signatureEvent({...packet,id:`ENV-${packet.contractId}-${attempt}`,attempt,status:'Ready to send',signers:packet.signers.map(s=>({...s,status:'Pending',signedAt:null})),sentAt:null,executionDate:null,events:[]},packet.owner,'Replacement packet prepared',`Replaces ${packet.id} · previous signatures do not carry over`);
}
export function signaturePacketText(packet:SignaturePacket,kind:'document'|'certificate'):string {
  const heading=`CONNECT CONTRACTS · DEMO ONLY · NOT LEGALLY BINDING\n${packet.title}\n${packet.id} · ${packet.contractId} · Approved v${packet.version}\nStatus: ${packet.status}\n`;
  if(kind==='certificate')return `${heading}\nSIMULATED COMPLETION CERTIFICATE\nExecuted: ${packet.executionDate??'Not executed'}\n${packet.signers.map(s=>`${s.side} · ${s.name} · ${s.email} · ${s.status} · ${s.signedAt??'Not signed'}`).join('\n')}\n\nAUDIT\n${packet.events.slice().reverse().map(e=>`#${e.sequence} · ${e.at} · ${e.who} · ${e.action} · ${e.note}`).join('\n')}`;
  return `${heading}\nBetween ${packet.entity} and ${packet.supplier}\nCommitted value: ${packet.value} ${packet.content?.currency??'USD'}\n${contractCopyText(packet.content)}\n\n${packet.document.map(c=>`${c.name}\n${c.text}`).join('\n\n')}\n\nSIGNATURES · SIMULATED\n${packet.signers.map(s=>`${s.side} · ${s.name} · ${s.status} · ${s.signedAt??'Not signed'}`).join('\n')}`;
}
export function signatureContractOverlay(contract:Contract,packets:SignaturePacket[]):Contract {
  const executed=packets.find(p=>p.contractId===contract.id&&p.status==='Executed');
  return executed?{...contract,stage:'Active',executionDate:executed.executionDate,version:executed.version,extensionOption:executed.content?.extensionOption??contract.extensionOption??false,extensionDurationDefined:executed.content?.extensionDurationDefined??contract.extensionDurationDefined??false,extensionMonths:executed.content?.extensionMonths??contract.extensionMonths??null}:contract;
}

/* ---------- Repository demo ---------- */
export interface RepositoryFileRevision { version:number; name:string; mime:string; bytes:number; dataUrl:string; text:string; at:string; note:string }
export interface RepositoryFile { id:string; kind:'Agreement'|'Schedule'|'Supporting file'; revisions:RepositoryFileRevision[] }
export interface RepositoryAmendment { id:string; title:string; reason:string; effectiveDate:string; status:'Draft'|'In review'|'Reviewed'; events:string[] }
export interface RepositoryState {
  id:string; owner:string; businessUnit:string; costCenter:string; confidentiality:'Internal'|'Confidential'; tags:string; notes:string;
  supplierOverride?: string;
  supplierOverrideHistory?: { previous:string; next:string; at:string; by:string; source:string }[];
  reminders?: ContractReminder[];
  supportingDocuments?: NonNullable<AuthoringDraft['supportingDocuments']>;
  archived:boolean; archiveReason:string; files:RepositoryFile[]; amendments:RepositoryAmendment[]; activity:string[];
  workflowWithdrawal?: { at:string; reason:string };
  withdrawalReview?: { at:string; reason:string };
  changes?: ContractChange[];
  renewalActivations?: RenewalActivation[];
  closeOut?: CloseOutRecord;
}
export interface RepositoryRow {
  id:string; title:string; supplier:string; type:string; stage:Stage; value:number; start:string; end:string; owner:string;
  legalEntity:string; businessUnit:string; currency:string; risk:Risk|null; version:number; contract:Contract|null; draft:AuthoringDraft|null;
}
export function repositoryRows(drafts:AuthoringDraft[],approvals:ApprovalRecord[],packets:SignaturePacket[],negotiations:NegotiationSession[]=[],records:RepositoryState[]=[]):RepositoryRow[] {
  const stage=(id:string,fallback:Stage):Stage=>{if(packets.some(p=>p.contractId===id&&p.status==='Executed'))return 'Active';const approval=approvals.find(a=>a.id===id);if(approval)return approvalLifecycleStage(approval);if(negotiations.some(n=>n.id===id&&['In approval','Approved'].includes(n.status)))return 'Approval';const draft=drafts.find(d=>d.id===id);return draft?.status==='Draft'?'Authoring':draft?.status==='Negotiation'?'Negotiation':fallback;};
  const rows:RepositoryRow[] = [...CONTRACTS.map(seed=>{const c=signatureContractOverlay(seed,packets);const draft=drafts.find(item=>item.id===c.id)??null;return {id:c.id,title:draft?.title||c.title,supplier:draft?.supplier||c.supplier,type:c.type,stage:stage(c.id,c.stage),value:draft?Number(draft.value)||0:c.value,start:draft?.start||c.start,end:draft?.end||c.end,owner:draft?.owner||c.owner,legalEntity:draft?.entity||c.legalEntity,businessUnit:draft?.businessUnit||c.businessUnit,currency:draft?.currency??c.currency,risk:c.risk,version:draft?.versions.length??c.version,contract:c,draft};}),...drafts.filter(d=>!CONTRACTS.some(c=>c.id===d.id)).map(d=>({id:d.id,title:d.title,supplier:d.supplierToBeSelected?'Supplier selection in progress':d.supplier,type:d.approvalOnly?'Deal approval':TEMPLATES.find(t=>t.id===d.templateId)?.type??'MSA',stage:stage(d.id,d.status==='Draft'?'Authoring':'Negotiation'),value:Number(d.value)||0,start:d.start,end:d.end,owner:d.owner,legalEntity:d.entity,businessUnit:'Unassigned',currency:d.currency??'USD',risk:null,version:d.versions.length,contract:null,draft:d}))];
  return rows.map(liveRow=>{
    const packet=packets.find(p=>p.contractId===liveRow.id&&p.status==='Executed')??packets.filter(p=>p.contractId===liveRow.id&&p.status!=='Voided').at(-1);
    const row:RepositoryRow=packet?.content?{...liveRow,title:packet.title,supplier:packet.supplier,legalEntity:packet.entity,value:packet.value,owner:packet.owner,start:packet.content.start,end:packet.content.end,currency:packet.content.currency,type:packet.content.type,version:packet.version}:liveRow;
    const applied=(records.find(s=>s.id===row.id)?.changes??[]).filter(c=>c.status==='Applied').slice().sort((a,b)=>a.baseVersion-b.baseVersion);
    const updates=[...applied.map(change=>({baseVersion:change.baseVersion,change,renewal:null})),...(records.find(s=>s.id===row.id)?.renewalActivations??[]).map(renewal=>({baseVersion:renewal.baseVersion,renewal,change:null}))].sort((a,b)=>a.baseVersion-b.baseVersion);
    const updated = updates.reduce<RepositoryRow>((current,update)=>{
      if(update.renewal){const renewal=update.renewal;return {...current,...renewal.terms,stage:'Active',version:renewal.baseVersion+1,contract:current.contract?{...current.contract,...renewal.terms,stage:'Active',version:renewal.baseVersion+1}:null};}
      const change=update.change;
      if(!change)return current;
      const terms=change.kind==='Amendment'?change.terms:{end:change.effectiveDate};
      const nextStage=change.kind==='Termination'?'Terminated' as const:current.stage;
      const version=change.baseVersion+1;
      return {...current,...terms,stage:nextStage,version,contract:current.contract?{...current.contract,...terms,stage:nextStage,version,amendments:current.contract.amendments+(change.kind==='Amendment'?1:0)}:null};
    },row);
    const state = records.find(s => s.id === row.id);
    const supplierUpdated=state?.supplierOverride?{...updated,supplier:state.supplierOverride,contract:updated.contract?{...updated.contract,supplier:state.supplierOverride}:null}:updated;
    if(state?.closeOut?.status === 'Closed' || state?.archived && state.archiveReason.startsWith('Closed out')) return {...supplierUpdated, stage:'Closed', contract:supplierUpdated.contract ? {...supplierUpdated.contract,stage:'Closed'} : null};
    if(state?.workflowWithdrawal && ['Approval','Signature'].includes(supplierUpdated.stage)) return {...supplierUpdated,stage:'Negotiation',contract:supplierUpdated.contract?{...supplierUpdated.contract,stage:'Negotiation'}:null};
    return supplierUpdated;
  });
}
export function newRepositoryState(row:RepositoryRow):RepositoryState {
  const text=`CONNECT CONTRACTS · ILLUSTRATIVE DEMO COPY\n${row.id} · ${row.title}\n${row.supplier}\n${row.contract&&isExecuted(row.contract)?'Seeded execution record; not a legally signed file.':'Working contract copy'}\n\n${(row.draft?.clauses??draftTemplateClauses(row.type)).map(c=>`${c.name}\n${c.text}`).join('\n\n')}`;
  return {id:row.id,owner:row.owner,businessUnit:row.businessUnit,costCenter:row.contract?.costCenter??'',confidentiality:row.contract?.confidentiality??'Internal',tags:row.type,notes:'',archived:false,archiveReason:'',files:[{id:`${row.id}-agreement`,kind:'Agreement',revisions:[{version:1,name:`${row.id}-sample-agreement.txt`,mime:'text/plain',bytes:text.length,dataUrl:'',text,at:DEMO_AS_OF,note:'Illustrative source copy'}]}],amendments:[],activity:['Repository record indexed · demo']};
}
export function repositoryUploadErrors(file:{name:string;size:number}):string[] {
  return [...(!/\.(pdf|docx|xlsx|txt|csv)$/i.test(file.name)?['Choose a PDF, DOCX, XLSX, TXT or CSV file.']:[]),...(file.size<=0?['The file cannot be empty.']:[]),...(file.size>5*1024*1024?['Each demo file must be 5 MB or smaller.']:[])];
}
export function addRepositoryFile(state:RepositoryState,revision:RepositoryFileRevision,kind:RepositoryFile['kind'],fileId?:string):RepositoryState {
  if(state.archived||repositoryUploadErrors({name:revision.name,size:revision.bytes}).length)return state;
  const existing=state.files.find(f=>f.id===fileId);
  if(fileId&&!existing)return state;
  const file:RepositoryFile=existing?{...existing,revisions:[...existing.revisions,{...revision,version:existing.revisions.length+1}]}:{id:`${state.id}-file-${state.files.length+1}`,kind,revisions:[{...revision,version:1}]};
  return {...state,files:existing?state.files.map(f=>f.id===existing.id?file:f):[...state.files,file],activity:[`${existing?'File revision saved':'File added'} · ${revision.name} · ${revision.note}`,...state.activity]};
}
export function repositoryMetadataErrors(state:RepositoryState):string[] {return [...(!state.owner.trim()?['Contract owner is required.']:[]),...(!state.businessUnit.trim()?['Business unit is required.']:[])];}
export function archiveRepository(state:RepositoryState,reason:string):RepositoryState {
  if(!state.archived&&!reason.trim())return state;
  return {...state,archived:!state.archived,archiveReason:state.archived?'':reason.trim(),activity:[state.archived?'Record restored':`Record archived · ${reason.trim()}`,...state.activity]};
}
export function withdrawRepositoryWorkflow(state:RepositoryState,reason:string):RepositoryState {
  if(state.archived||state.workflowWithdrawal||!reason.trim())return state;
  return {...state,workflowWithdrawal:{at:DEMO_AS_OF,reason:reason.trim()},activity:[`Withdrawn from workflow · ${reason.trim()}`,...state.activity]};
}
export function requestWithdrawalReview(state:RepositoryState,reason:string):RepositoryState {
  if(state.archived||!reason.trim())return state;
  return {...state,withdrawalReview:{at:DEMO_AS_OF,reason:reason.trim()},activity:[`Legal and Procurement review requested · ${reason.trim()}`,...state.activity]};
}
export function repositoryAmendmentErrors(row:RepositoryRow,amendment:RepositoryAmendment):string[] {
  return [...(!['Active','Renewal'].includes(row.stage)?['Amendments require an active executed agreement.']:[]),...(!amendment.title.trim()||!amendment.reason.trim()?['Enter an amendment title and change summary.']:[]),...(!/^\d{4}-\d{2}-\d{2}$/.test(amendment.effectiveDate)||!Number.isFinite(Date.parse(amendment.effectiveDate))||amendment.effectiveDate<row.start||amendment.effectiveDate>row.end?['The proposed date must be within the agreement term.']:[])];
}
export function saveRepositoryAmendment(state:RepositoryState,row:RepositoryRow,amendment:RepositoryAmendment):RepositoryState {
  if(state.archived||repositoryAmendmentErrors(row,amendment).length||amendment.status!=='Draft'||state.amendments.some(a=>a.id===amendment.id))return state;
  return {...state,amendments:[{...amendment,events:['Amendment draft recorded']},...state.amendments],activity:[`Amendment drafted · ${amendment.title}`,...state.activity]};
}
export function transitionRepositoryAmendment(state:RepositoryState,id:string,action:'submit'|'review'):RepositoryState {
  const amendment=state.amendments.find(a=>a.id===id);
  if(state.archived||!amendment||action==='submit'&&amendment.status!=='Draft'||action==='review'&&amendment.status!=='In review')return state;
  const status=action==='submit'?'In review' as const:'Reviewed' as const;
  return {...state,amendments:state.amendments.map(a=>a.id===id?{...a,status,events:[`Legal & procurement ${action==='submit'?'review requested':'review complete · simulated'}; separate execution required`,...a.events]}:a),activity:[`Amendment ${status.toLowerCase()} · ${amendment.title}`,...state.activity]};
}

/* ---------- Obligations demo ---------- */
export const OBLIGATION_TYPES = [...OBL_TYPES, 'Spend commitment', 'Performance review', 'Change management', 'Records retention', 'Warranty', 'Regulatory reporting', 'Business continuity', 'Cyber incident notice', 'Acceptance', 'Transition & exit'];
export const OBLIGATION_FREQUENCIES = ['One-time', 'Weekly', 'Monthly', 'Quarterly', 'Semi-annual', 'Annual'] as const;
export type ObligationReview = 'Not submitted' | 'In review' | 'Changes requested' | 'Accepted';
export interface ObligationEvidence { version:number; summary:string; name:string; dataUrl:string; at:string; decision:ObligationReview; reviewNote:string }
export interface ObligationRecord {
  id:string; contract:Pick<RepositoryRow,'id'|'title'|'supplier'|'start'|'end'|'stage'>; type:string; detail:string; clauseRef:string;
  owner:string; reviewer:string; party:string; frequency:string; due:string; originalDue:string; startDate?:string; secondDueDate?:string; pausedAt?:string|null; cancelledAt?:string|null; priority:'Normal'|'High'|'Critical';
  reminders?:ContractReminder[];
  status:string; completed:string|null; evidence:string; review:ObligationReview; revisions:ObligationEvidence[];
  events:{sequence:number; at:string; actor:string; action:string; note:string}[]; parentId:string|null;
}
function obligationEvent(o:ObligationRecord,action:string,note:string,actor=o.owner):ObligationRecord {
  return {...o,events:[{sequence:o.events.length+1,at:new Date().toISOString().slice(0,10),actor,action,note},...o.events]};
}
export const DEMO_OBLIGATIONS:ObligationRecord[] = OBLIGATIONS.map(o=>({...o,reviewer:o.contract.procurementOwner,originalDue:o.due,priority:o.status==='Overdue'?'High':'Normal',review:o.completed?'Accepted':'Not submitted',parentId:null,reminders:[{id:`obligation-due-${o.id}`,kind:'custom',title:`${o.type} due date`,date:o.due,offsets:obligationReminderOffsets(o.frequency),recipients:[o.owner].filter(Boolean),emailEnabled:true,calendarEnabled:true,enabled:!o.completed}],revisions:o.completed?[{version:1,summary:'Seeded acceptance record · illustrative',name:'',dataUrl:'',at:o.completed,decision:'Accepted',reviewNote:'Accepted source evidence · demo'}]:[],events:[{sequence:1,at:DEMO_AS_OF,actor:o.owner,action:'Obligation registered',note:o.clauseRef}]}));
export function obligationReminderOffsets(frequency:string):{amount:number;unit:'days'}[] {
  if(frequency==='Weekly')return [{amount:2,unit:'days'}];
  if(['Quarterly','Semi-annual','Annual'].includes(frequency))return [{amount:45,unit:'days'},{amount:7,unit:'days'}];
  return [{amount:7,unit:'days'}];
}
export function newObligation(id:string,contract:ObligationRecord['contract']):ObligationRecord {
  const due=DEMO_AS_OF<contract.start?contract.start:contract.end&&DEMO_AS_OF>contract.end?contract.end:DEMO_AS_OF;
  return {id,contract,type:'Deliverable',detail:'',clauseRef:'',owner:'',reviewer:'',party:'Supplier',frequency:'One-time',due,originalDue:due,priority:'Normal',status:obligationStatus(due,null),completed:null,evidence:'Not submitted',review:'Not submitted',revisions:[],events:[],parentId:null,reminders:[{id:`obligation-due-${id}`,kind:'custom',title:'Obligation due date',date:due,offsets:obligationReminderOffsets('One-time'),recipients:[],emailEnabled:true,calendarEnabled:true,enabled:true}]};
}
export function obligationErrors(o:ObligationRecord):string[] {
  const validDate=(value:string|undefined)=>Boolean(value&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value);
  const recurring=['Weekly','Monthly','Quarterly','Semi-annual'].includes(o.frequency);
  const dateErrors:string[]=[];
  if(recurring&&!validDate(o.startDate))dateErrors.push('Choose a valid recurrence start date.');
  if(!recurring&&!validDate(o.due))dateErrors.push('Choose a valid due date.');
  if(o.frequency==='Semi-annual'&&!validDate(o.secondDueDate))dateErrors.push('Choose the second annual due date for the semi-annual commitment.');
  const dates=[...(recurring?[o.startDate,o.due,o.secondDueDate]:[o.due])].filter((value):value is string=>Boolean(value));
  if(dates.some(date=>date<o.contract.start||Boolean(o.contract.end)&&date>o.contract.end))dateErrors.push('Obligation dates must fall within the agreement term.');
  if(o.frequency==='Semi-annual'&&o.startDate&&o.secondDueDate&&o.secondDueDate<=o.startDate)dateErrors.push('The second semi-annual date must be after the first.');
  return [...(!['Active','Renewal'].includes(o.contract.stage)?['Select an active executed agreement.']:[]),...(!o.detail.trim()?['Describe the commitment.']:[]),...(!o.owner.trim()?['Assign an accountable owner.']:[]),...(!OBLIGATION_TYPES.includes(o.type)||!OBLIGATION_FREQUENCIES.some(f=>f===o.frequency)||!['Buyer','Supplier'].includes(o.party)?['Choose a valid type, frequency and responsible party.']:[]),...dateErrors];
}
export function saveObligation(o:ObligationRecord,previous?:ObligationRecord,reason=''):ObligationRecord|null {
  if(obligationErrors(o).length||previous&&(previous.completed||previous.cancelledAt||previous.contract.id!==o.contract.id||JSON.stringify([previous.due,previous.startDate,previous.secondDueDate,previous.frequency])!==JSON.stringify([o.due,o.startDate,o.secondDueDate,o.frequency])&&!reason.trim()))return null;
  const due=o.due||o.startDate||'';
  const next={...o,due,originalDue:previous?.originalDue??due,status:o.pausedAt?'Paused':o.cancelledAt?'Cancelled':obligationStatus(due,o.completed)};
  return obligationEvent(next,previous?'Tracking updated':'Obligation registered',reason||o.clauseRef||'No linked clause');
}
export function obligationEvidenceErrors(e:{summary:string;name:string;size:number}):string[] {
  return [...(!e.summary.trim()?['Enter an evidence summary.']:[]),...(e.name?repositoryUploadErrors(e):[])];
}
export function submitObligationEvidence(o:ObligationRecord,e:{summary:string;name:string;size:number;dataUrl:string}):ObligationRecord {
  if(o.completed||o.review==='In review'||obligationEvidenceErrors(e).length)return o;
  const revision:ObligationEvidence={version:o.revisions.length+1,summary:e.summary.trim(),name:e.name,dataUrl:e.dataUrl,at:new Date().toISOString().slice(0,10),decision:'In review',reviewNote:''};
  return obligationEvent({...o,review:'In review',revisions:[...o.revisions,revision],evidence:`v${revision.version} · In review`},'Evidence submitted',revision.summary,o.party==='Supplier'?`${o.contract.supplier} · simulated`:o.owner);
}
export function reviewObligationEvidence(o:ObligationRecord,action:'accept'|'changes',note:string):ObligationRecord {
  if(o.review!=='In review'||!o.revisions.length||!note.trim())return o;
  const accepted=action==='accept';const review=accepted?'Accepted' as const:'Changes requested' as const;
  return obligationEvent({...o,review,completed:accepted?new Date().toISOString().slice(0,10):null,status:accepted?'Done':obligationStatus(o.due,null),evidence:`v${o.revisions.length} · ${review}`,revisions:o.revisions.map((e,i)=>i===o.revisions.length-1?{...e,decision:review,reviewNote:note.trim()}:e)},accepted?'Evidence accepted':'Evidence changes requested',note.trim(),o.reviewer);
}
export function completeObligation(o:ObligationRecord,note='Completed by accountable owner'):ObligationRecord {
  if(o.completed||o.cancelledAt||o.pausedAt)return o;
  return obligationEvent({...o,completed:new Date().toISOString().slice(0,10),status:'Done'},'Obligation completed',note);
}
export function setObligationState(o:ObligationRecord,action:'pause'|'resume'|'cancel',note:string):ObligationRecord {
  if(!note.trim()||action==='pause'&&(o.completed||o.cancelledAt)||action==='resume'&&!o.pausedAt||action==='cancel'&&Boolean(o.cancelledAt))return o;
  const next=action==='pause'?{...o,pausedAt:new Date().toISOString().slice(0,10),status:'Paused'}:action==='resume'?{...o,pausedAt:null,status:obligationStatus(o.due,null)}:{...o,cancelledAt:new Date().toISOString().slice(0,10),status:'Cancelled'};
  return obligationEvent(next,{pause:'Obligation paused',resume:'Obligation resumed',cancel:'Obligation cancelled'}[action],note);
}
export function obligationAction(o:ObligationRecord,action:'remind'|'escalate'|'comment'|'reopen',note:string):ObligationRecord {
  if(!note.trim()||action==='reopen'&&!o.completed||(action==='remind'||action==='escalate')&&o.completed)return o;
  const next=action==='reopen'?{...o,completed:null,status:obligationStatus(o.due,null),review:'Changes requested' as const,evidence:`v${o.revisions.length} · Reopened`}:o;
  return obligationEvent(next,{remind:'Reminder recorded · simulated',escalate:'Escalation recorded · simulated',comment:'Comment added',reopen:'Obligation reopened'}[action],note.trim());
}
export function nextObligation(o:ObligationRecord,records:ObligationRecord[]):ObligationRecord|null {
  if(!o.completed||o.pausedAt||o.cancelledAt||o.frequency==='One-time'||records.some(r=>r.parentId===o.id))return null;
  const intervalDays=o.frequency==='Weekly'?7:0;
  const months={Monthly:1,Quarterly:3,'Semi-annual':6,Annual:12}[o.frequency as 'Monthly'|'Quarterly'|'Semi-annual'|'Annual']??0;
  const addMonths=(value:string,count:number)=>{const source=new Date(`${value}T00:00:00Z`);const day=source.getUTCDate();const target=new Date(Date.UTC(source.getUTCFullYear(),source.getUTCMonth()+count,1));target.setUTCDate(Math.min(day,new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate()));return iso(target);};
  let depth=0;let parentId=o.parentId;let root=o;const seen=new Set<string>();
  while(parentId&&!seen.has(parentId)){seen.add(parentId);const parent=records.find(record=>record.id===parentId);if(!parent)break;root=parent;depth+=1;parentId=parent.parentId;}
  let due='';
  if(intervalDays) { const date=new Date(`${o.due}T00:00:00Z`);date.setUTCDate(date.getUTCDate()+intervalDays);due=iso(date); }
  else if(o.frequency==='Semi-annual'&&depth===0&&o.secondDueDate)due=o.secondDueDate;
  else if(o.frequency==='Semi-annual')due=addMonths(root.startDate||root.due,(depth+1)*6);
  else if(o.frequency==='Annual')due=addMonths(root.due,(depth+1)*12);
  else if(o.startDate||root.startDate)due=addMonths(root.startDate||o.startDate!, (depth+2)*months);
  else due=addMonths(o.due,months);
  if(!due||o.contract.end&&due>o.contract.end)return null;
  const offsets=obligationReminderOffsets(o.frequency);
  const reminders=(o.reminders??[]).map(reminder=>({...reminder,date:due,offsets,enabled:true}));
  return obligationEvent({...o,id:`${o.id}-next`,due,originalDue:due,completed:null,status:obligationStatus(due,null),review:'Not submitted',revisions:[],evidence:'Not submitted',events:[],parentId:o.id,reminders},'Next occurrence registered',`From ${o.id}; no prior evidence carried over`);
}

/* ---------- Renewals & exit demo ---------- */
export const RENEWAL_DECISIONS = ['Renew', 'Renegotiate', 'Exit'] as const;
export type RenewalStatus = 'Not started'|'Assessment'|'In review'|'Changes requested'|'Approved'|'Renewal initiated'|'Exit in progress'|'Closed';
export interface RenewalAssessment {
  owner:string; decision:string; rationale:string; performance:string; continuity:string;
  proposedValue:string; termMonths:string; sourcingPlan:string; lateNoticeException:string;
  terms?: ChangeTerms;
}
export interface RenewalRecord {
  contractId:string; status:RenewalStatus; assessment:RenewalAssessment; version:number;
  reviews:{role:string; status:'Pending'|'Approved'|'Changes requested'; note:string}[];
  snapshots:{version:number; assessment:RenewalAssessment; at:string}[];
  notice:{recipient:string; reference:string; sentOn:string; acknowledged:boolean}|null;
  exitTasks:{id:string; label:string; done:boolean}[]; requestId:string|null;
  events:{sequence:number; action:string; note:string; actor:string; at:string}[];
  baseVersion?: number;
  signature?: {version:number;at:string};
  activation?: {version:number;at:string;contractVersion:number};
}
function renewalEvent(r:RenewalRecord,action:string,note='',actor=r.assessment.owner):RenewalRecord {
  return {...r,events:[{sequence:r.events.length+1,action,note,actor,at:DEMO_AS_OF},...r.events]};
}
export function newRenewal(c:Contract):RenewalRecord {
  return {contractId:c.id,status:'Not started',assessment:{owner:c.procurementOwner,decision:'',rationale:'',performance:'',continuity:'',proposedValue:String(c.value),termMonths:String(c.renewalTermMonths),sourcingPlan:`SP-2027-${c.id}`,lateNoticeException:''},version:0,reviews:[],snapshots:[],notice:null,requestId:null,exitTasks:[{id:'supply',label:'Replacement supply / service continuity confirmed',done:false},{id:'access',label:'Access revoked and data returned / deleted',done:false},{id:'commercial',label:'Final invoices and open commitments reconciled',done:false},{id:'assets',label:'Assets, equipment and knowledge transferred',done:false}],events:[]};
}
export const DEMO_RENEWALS = CONTRACTS.filter(c=>['Active','Renewal'].includes(c.stage)).map(newRenewal);
export function renewalAssessmentErrors(c:Contract,a:RenewalAssessment):string[] {
  const proposedSpend=a.decision==='Exit'?c.value:Number(a.proposedValue);
  const missingDagRule=Boolean(a.decision)&&dagRolesForContract(c,proposedSpend).roles.length===0;
  return [...(!['Active','Renewal'].includes(c.stage)?['An active executed agreement is required.']:[]),...(!a.owner.trim()||!RENEWAL_DECISIONS.some(d=>d===a.decision)?['Assign an owner and choose renew, renegotiate or exit.']:[]),...(!a.rationale.trim()||!a.performance.trim()||!a.continuity.trim()?['Complete the rationale, performance assessment and supply-continuity plan.']:[]),...(a.decision!=='Exit'&&(!a.sourcingPlan.trim()||!Number.isFinite(Number(a.proposedValue))||!a.proposedValue.trim()||Number(a.proposedValue)<0||!/^\d+$/.test(a.termMonths)||Number(a.termMonths)<1)?['Enter a Sourcing Plan reference, non-negative proposed value and positive whole-month term.']:[]),...(a.decision==='Exit'&&c.autoRenew&&renewalNotice(c).days<0&&!a.lateNoticeException.trim()?['The non-renewal notice deadline has passed; record a Legal exception and supplier agreement plan.']:[]),...(missingDagRule?['No matching DAG rule is available for this contract classification.']:[])];
}
export function saveRenewalAssessment(r:RenewalRecord,a:RenewalAssessment):RenewalRecord {
  if(!['Not started','Assessment','Changes requested'].includes(r.status))return r;
  const {signature: _signature,...rest}=r;
  return renewalEvent({...rest,status:'Assessment',reviews:[],assessment:structuredClone(a)},'Assessment saved');
}
export function submitRenewal(r:RenewalRecord,c:Contract):RenewalRecord {
  if(!['Assessment','Changes requested'].includes(r.status)||renewalAssessmentErrors(c,r.assessment).length)return r;
  const roles=dagRolesForContract(c,r.assessment.decision==='Exit'?c.value:Number(r.assessment.proposedValue)).roles;
  if(!roles.length)return r;
  const version=r.version+1;
  return renewalEvent({...r,status:'In review',version,reviews:roles.map(role=>({role,status:'Pending',note:''})),snapshots:[...r.snapshots,{version,assessment:structuredClone(r.assessment),at:DEMO_AS_OF}]},'Decision submitted',`v${version}`);
}
export function reviewRenewal(r:RenewalRecord,role:string,action:'approve'|'changes',note:string):RenewalRecord {
  if(r.status!=='In review'||!note.trim()||!r.reviews.some(v=>v.role===role&&v.status==='Pending'))return r;
  const reviews=r.reviews.map(v=>v.role===role?{...v,status:action==='approve'?'Approved' as const:'Changes requested' as const,note:note.trim()}:v);
  return renewalEvent({...r,reviews,status:action==='changes'?'Changes requested':reviews.every(v=>v.status==='Approved')?'Approved':'In review'},action==='approve'?'Decision approved':'Decision changes requested',note,`${role} reviewer · simulated`);
}
export function renewalRequest(r:RenewalRecord,c:Contract,id:string):DemoRequest|null {
  if(r.status!=='Approved'||r.requestId||!['Renew','Renegotiate'].includes(r.assessment.decision)||renewalAssessmentErrors(c,r.assessment).length)return null;
  const form:RequestForm={...emptyRequest(),title:`${r.assessment.decision==='Renew'?'Renewal':'Renegotiation'} · ${c.title}`,purpose:`Recurring buyer need · ${r.assessment.rationale}\nContinuity: ${r.assessment.continuity}\nProposed term: ${r.assessment.termMonths} months`,kind:'Renewal',type:c.type,supplier:c.supplier,category:c.category,value:isCommercial(c.type)?r.assessment.proposedValue:'0',entity:c.legalEntity,unit:c.businessUnit,costCenter:c.costCenter,neededBy:c.end>=DEMO_AS_OF?c.end:DEMO_AS_OF,sourcingEvent:r.assessment.sourcingPlan,parentId:(c.type==='SOW'||c.type==='DPA')?c.parentId??'':c.id,requester:r.assessment.owner,data:c.gdpr,critical:c.risk==='high',supplierPaper:c.documentOrigin==='Supplier paper'};
  if(requestErrors(form).length)return null;
  return {...makeRequest(form,id),owner:r.assessment.owner,activity:[{message:`Recurring buyer demand from ${r.assessment.sourcingPlan}; source agreement ${c.id}`,actor:r.assessment.owner,at:DEMO_AS_OF},...makeRequest(form,id).activity]};
}
export function handoffRenewal(r:RenewalRecord,request:DemoRequest):RenewalRecord {
  if(r.status!=='Approved'||r.requestId||request.kind!=='Renewal'||!['Renew','Renegotiate'].includes(r.assessment.decision))return r;
  return renewalEvent({...r,status:'Renewal initiated',requestId:request.id},'Renewal intake created',`${request.id} · separate review, drafting and execution required`);
}
export function recordRenewalNotice(r:RenewalRecord,c:Contract,recipient:string,reference:string):RenewalRecord {
  if(r.assessment.decision!=='Exit'||!['Approved','Exit in progress'].includes(r.status)||r.notice||!recipient.trim()||!reference.trim()||renewalAssessmentErrors(c,r.assessment).length)return r;
  return renewalEvent({...r,status:'Exit in progress',notice:{recipient:recipient.trim(),reference:reference.trim(),sentOn:DEMO_AS_OF,acknowledged:false}},'Non-renewal notice recorded · simulated',`${reference}; recipient ${recipient}`);
}
export function renewalFollowup(r:RenewalRecord,action:'remind'|'escalate'|'comment'|'acknowledge'|'start-exit'|'close',note:string,c:Contract):RenewalRecord {
  if(!note.trim()||r.status==='Closed')return r;
  let next=r;
  if(action==='acknowledge') {if(!r.notice||r.notice.acknowledged)return r;next={...r,notice:{...r.notice,acknowledged:true}};}
  if(action==='start-exit') {if(c.autoRenew||r.status!=='Approved'||r.assessment.decision!=='Exit')return r;next={...r,status:'Exit in progress'};}
  if(action==='close') {if(r.status!=='Exit in progress'||!r.exitTasks.every(t=>t.done)||c.autoRenew&&!r.notice?.acknowledged)return r;next={...r,status:'Closed'};}
  return renewalEvent(next,{remind:'Owner reminder · simulated',escalate:'Escalated to Legal & procurement · simulated',comment:'Comment added',acknowledge:'Supplier acknowledgement · simulated','start-exit':'Exit tracking started',close:'Exit plan closed · executed terms unchanged'}[action],note);
}
export function toggleRenewalExitTask(r:RenewalRecord,id:string):RenewalRecord {
  if(r.status!=='Exit in progress'||!r.exitTasks.some(t=>t.id===id))return r;
  const task=r.exitTasks.find(t=>t.id===id);
  return renewalEvent({...r,exitTasks:r.exitTasks.map(t=>t.id===id?{...t,done:!t.done}:t)},'Exit checklist updated',task?.label??'');
}

/* ---------- Intelligence · derived demo reports, not market benchmarks ---------- */
export interface IntelligenceInput {
  drafts:AuthoringDraft[]; approvals:ApprovalRecord[]; signaturePackets:SignaturePacket[];
  negotiations:NegotiationSession[]; repositoryRecords:RepositoryState[];
  obligations:ObligationRecord[]; renewals:RenewalRecord[]; prices:MaterialPrice[];
}
export interface IntelligenceFilter { query:string; category:string; entity:string; owner:string; stage:string }
export const emptyIntelligenceFilter = ():IntelligenceFilter => ({query:'',category:'All',entity:'All',owner:'All',stage:'All'});
export interface IntelligenceFinding {
  id:string; contractId:string; title:string; supplier:string; owner:string;
  kind:'Budget variance'|'Privacy'|'Renewal'|'Obligation'|'Negotiation'|'Approval'|'Signature'|'Payment terms'|'Material price';
  severity:'High'|'Medium'; evidence:string; recommendation:string; amount:number|null;
  sourceId:string; destination:'repository'|'renewals'|'obligations'|'negotiation'|'execution'|'prices';
}
export interface IntelligenceAction { findingId:string; status:'Open'|'Assigned'|'Dismissed'; owner:string; note:string; history:{at:string;status:string;owner:string;note:string}[] }
export function updateIntelligenceAction(findingId:string,status:IntelligenceAction['status'],owner:string,note:string,previous?:IntelligenceAction):IntelligenceAction|null {
  if(!note.trim()||status==='Assigned'&&!owner.trim()||previous&&previous.findingId!==findingId)return null;
  return {findingId,status,owner:owner.trim(),note:note.trim(),history:[{at:DEMO_AS_OF,status,owner:owner.trim(),note:note.trim()},...(previous?.history??[])]};
}
export interface IntelligenceSnapshot { id:string; at:string; name:string; filter:IntelligenceFilter; recordIds:string[]; findings:IntelligenceFinding[]; committed:number; variance:number; brief:string }
export function intelligenceReport(input:IntelligenceInput,filter=emptyIntelligenceFilter()) {
  const rows=repositoryRows(input.drafts,input.approvals,input.signaturePackets,input.negotiations,input.repositoryRecords).map(r=>{
    const metadata=input.repositoryRecords.find(s=>s.id===r.id);
    return {...r,owner:metadata?.owner??r.owner,businessUnit:metadata?.businessUnit??r.businessUnit};
  }).filter(r=>(filter.category==='All'||r.contract?.category===filter.category)&&(filter.entity==='All'||r.legalEntity===filter.entity)&&(filter.owner==='All'||r.owner===filter.owner)&&(filter.stage==='All'||r.stage===filter.stage)&&`${r.id} ${r.title} ${r.supplier}`.toLowerCase().includes(filter.query.toLowerCase()));
  const ids=new Set(rows.map(r=>r.id));
  const executed=rows.filter(r=>isExecuted(r));
  const commercial=executed.filter(r=>isCommercial(r.type)&&r.value>0);
  const active=rows.filter(r=>['Active','Renewal'].includes(r.stage));
  const findings:IntelligenceFinding[]=[];
  const add=(r:RepositoryRow,kind:IntelligenceFinding['kind'],severity:IntelligenceFinding['severity'],evidence:string,recommendation:string,destination:IntelligenceFinding['destination']='repository',sourceId=r.id,amount:number|null=null)=>findings.push({id:`${kind}:${sourceId}`,contractId:r.id,title:r.title,supplier:r.supplier,owner:r.owner,kind,severity,evidence,recommendation,destination,sourceId,amount});
  for(const r of rows) {
    if (r.stage === 'Closed') continue;
    const c=r.contract;
    if(isExecuted(r)&&c?.gdpr&&!c.dpa)add(r,'Privacy','High','Personal-data processing indicated; no signed DPA recorded.','Validate the signed DPA and privacy review with Legal.');
    if(commercial.some(v=>v.id===r.id)&&c) {
      const delta=c.invoiced-c.approvedBudget;
      if(delta>0)add(r,'Budget variance','High',`Invoiced USD ${c.invoiced.toLocaleString('en-US')}; approved budget USD ${c.approvedBudget.toLocaleString('en-US')}.`,'Reconcile invoices, amendments and approved budget; this is not proven rate leakage.','repository',r.id,delta);
      if(c.paymentTerms<BUYER_POLICY.paymentDays)add(r,'Payment terms','Medium',`${c.paymentTerms} calendar days versus illustrative buyer target ${BUYER_POLICY.paymentDays} days.`,'Review the agreed payment exception at the next commercial discussion.');
    }
    if(active.some(v=>v.id===r.id)&&c) {
      const renewal=input.renewals.find(v=>v.contractId===r.id);
      const notice=renewalNotice(c);
      if(notice.days<=BUYER_POLICY.renewalAlertDays&&renewal?.status!=='Closed'&&renewal?.status!=='Renewal initiated'&&!(renewal?.assessment.decision==='Exit'&&renewal.notice))add(r,'Renewal',notice.days<0?'High':'Medium',`${c.autoRenew?'Contractual non-renewal notice':'Internal renewal review'} ${notice.date} · ${notice.days<0?`${-notice.days} days overdue`:`in ${notice.days} days`} · ${renewal?.status??'Not started'}.`,'Assess continuity and commercial options; a decision does not change executed terms.','renewals');
    }
    for(const o of input.obligations.filter(o=>o.contract.id===r.id&&!o.completed)) {
      if(obligationStatus(o.due,null)==='Overdue'||o.review==='Changes requested')add(r,'Obligation','High',`${o.id} · ${o.detail} · due ${o.due} · ${o.review}.`,'Open the commitment, confirm ownership and submit or correct evidence.','obligations',o.id);
    }
    const negotiation=input.negotiations.find(n=>n.id===r.id);
    const pending=negotiation?.clauses.filter(c=>c.decision==='Pending').length??0;
    if(negotiation?.status==='Buyer review'&&pending)add(r,'Negotiation','Medium',`${pending} unresolved clauses · round ${negotiation.round}.`,'Review each supplier change and record a defensible position.','negotiation');
    const approval=input.approvals.find(a=>a.id===r.id);
    if(approval&&['In review','Changes requested'].includes(approval.status))add(r,'Approval','Medium',`${approval.status} · ${approval.reviewers.filter(v=>v.status==='Pending').length} pending reviewers · v${approval.version}.`,'Complete mandatory reviews or revise and resubmit the locked approval copy.','execution');
    const packet=input.signaturePackets.filter(p=>p.contractId===r.id).at(0);
    if(packet&&['Ready to send','Awaiting signatures','Declined'].includes(packet.status))add(r,'Signature','Medium',`${packet.status} · ${packet.signers.filter(s=>s.status==='Signed').length}/${packet.signers.length} signers completed.`,'Review the current packet and approval before following up with signers.','execution');
  }
  const prices=input.prices.filter(p=>ids.has(p.agreementId));
  for(const p of prices) {
    const r=active.find(r=>r.id===p.agreementId);
    if(r&&r.start<=DEMO_AS_OF&&r.end>=DEMO_AS_OF&&!currentMaterialPrice(p))add(r,'Material price','Medium',`${p.material} · no material price valid on ${DEMO_AS_OF}.`,'Maintain a dated material price within the agreement term.','prices',p.id);
  }
  const variance=findings.filter(f=>f.kind==='Budget variance').reduce((sum,f)=>sum+(f.amount??0),0);
  const committed=commercial.reduce((sum,r)=>sum+r.value,0);
  const stages=STAGES.map(stage=>({stage,count:rows.filter(r=>r.stage===stage).length}));
  const suppliers=[...new Set(commercial.map(r=>r.supplier))].map(supplier=>({supplier,count:commercial.filter(r=>r.supplier===supplier).length,value:commercial.filter(r=>r.supplier===supplier).reduce((s,r)=>s+r.value,0)})).sort((a,b)=>b.value-a.value);
  const scopedObligations=input.obligations.filter(o=>ids.has(o.contract.id) && !rows.some(r=>r.id===o.contract.id && r.stage==='Closed'));
  const deviations=input.negotiations.filter(n=>ids.has(n.id)).flatMap(n=>n.clauses).filter(c=>c.proposed!==c.original);
  const negotiationClauses=input.negotiations.filter(n=>ids.has(n.id)).flatMap(n=>n.clauses);
  return {rows,executed,commercial,active,findings:findings.sort((a,b)=>(a.severity==='High'?0:1)-(b.severity==='High'?0:1)||a.id.localeCompare(b.id)),committed,variance,stages,suppliers,prices,scopedObligations,deviations:deviations.length,reviewedClauses:negotiationClauses.length,averagePayment:commercial.filter(r=>r.contract).length?Math.round(commercial.reduce((s,r)=>s+(r.contract?.paymentTerms??0),0)/commercial.filter(r=>r.contract).length):null};
}
export function intelligenceBrief(report:ReturnType<typeof intelligenceReport>):string {
  const high=report.findings.filter(f=>f.severity==='High');
  return [`Portfolio at ${DEMO_AS_OF}: ${report.rows.length} records, ${report.executed.length} executed agreements and USD ${report.committed.toLocaleString('en-US')} total commercial commitments.`,`${high.length} high-priority findings; ${report.findings.length} total source exceptions. Potential invoice-to-budget variance: USD ${report.variance.toLocaleString('en-US')}; reconcile before claiming leakage or savings.`,...high.slice(0,4).map(f=>`${f.contractId} · ${f.kind}: ${f.evidence} Next: ${f.recommendation}`),`Basis: fictional portfolio and current session changes. No external market benchmarks, trailing-12-month supplier spend, invoice-line rates or cycle-time timestamps are available. Savings, uncovered spend and processing-time claims are not established.`].join('\n\n');
}
export function saveIntelligenceSnapshot(report:ReturnType<typeof intelligenceReport>,filter:IntelligenceFilter,name:string,id:string,brief=''):IntelligenceSnapshot|null {
  if(!name.trim())return null;
  return {id,at:DEMO_AS_OF,name:name.trim(),filter:{...filter},recordIds:report.rows.map(r=>r.id),findings:report.findings.map(f=>({...f})),committed:report.committed,variance:report.variance,brief};
}

/* ---------- Console · current-session operational view ---------- */
export interface ConsoleAlert {
  id:string; contractId:string; title:string; supplier:string; owner:string;
  kind:string; severity:'High'|'Medium'; evidence:string; recommendation:string;
  sourceId:string; destination:IntelligenceFinding['destination']|'requests';
  status:IntelligenceAction['status']; note:string;
}
export interface ConsoleDeadline { id:string; contractId:string; title:string; date:string; days:number; kind:'Obligation'|'Renewal'|'Request'; sourceId:string }
export function consoleReport(input:IntelligenceInput & {requests:DemoRequest[];intelligenceActions:IntelligenceAction[]},filter=emptyIntelligenceFilter()) {
  const portfolio=intelligenceReport(input,filter);
  const requests=input.requests.filter(r=>(filter.category==='All'||r.category===filter.category)&&(filter.owner==='All'||r.owner===filter.owner)&&(filter.entity==='All'||r.entity===filter.entity)&&`${r.id} ${r.title} ${r.supplier}`.toLowerCase().includes(filter.query.toLowerCase()));
  const candidates:Omit<ConsoleAlert,'status'|'note'>[]=portfolio.findings.map(f=>({...f}));
  for(const r of requests.filter(r=>['New','Triage','Needs information','In review','Approved'].includes(r.status))) {
    const late=daysUntil(r.neededBy)<0;
    candidates.push({id:`Intake:${r.id}`,contractId:r.id,title:r.title,supplier:r.supplier,owner:r.owner,kind:'Intake',severity:late?'High':'Medium',sourceId:r.id,destination:'requests',evidence:`${r.status} · signature needed ${r.neededBy} · ${r.owner=== 'Unassigned'?'no buyer assigned':r.owner}.`,recommendation:r.status==='Approved'?'Create the contract draft from the approved intake.':r.status==='Needs information'?'Obtain the missing business requirements before review.':r.status==='In review'?'Complete the required intake reviews.':'Assign a buyer and validate scope, supplier and required date.'});
  }
  const alerts:ConsoleAlert[]=candidates.map(f=>{
    const action=input.intelligenceActions.find(a=>a.findingId===f.id);
    return {...f,owner:action?.owner||f.owner,status:action?.status??'Open',note:action?.note??''};
  }).sort((a,b)=>(a.severity==='High'?0:1)-(b.severity==='High'?0:1)||a.id.localeCompare(b.id));
  const deadlines:ConsoleDeadline[]=[
    ...portfolio.scopedObligations.filter(o=>!o.completed).map(o=>({id:o.id,contractId:o.contract.id,title:o.detail,date:o.due,days:daysUntil(o.due),kind:'Obligation' as const,sourceId:o.id})),
    ...portfolio.active.flatMap(r=>{
      if(!r.contract)return [];
      const renewal=input.renewals.find(n=>n.contractId===r.id);
      if(renewal?.status==='Closed'||renewal?.status==='Renewal initiated'||renewal?.assessment.decision==='Exit'&&renewal.notice)return [];
      const notice=renewalNotice(r.contract);
      return [{id:`Renewal:${r.id}`,contractId:r.id,title:r.title,date:notice.date,days:notice.days,kind:'Renewal' as const,sourceId:r.id}];
    }),
    ...requests.filter(r=>!['Draft','Rejected','Withdrawn','In authoring'].includes(r.status)).map(r=>({id:`Request:${r.id}`,contractId:r.id,title:r.title,date:r.neededBy,days:daysUntil(r.neededBy),kind:'Request' as const,sourceId:r.id})),
  ].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
  const activeCommercial=portfolio.active.filter(r=>isCommercial(r.type));
  const activeValue=activeCommercial.reduce((s,r)=>s+r.value,0);
  const pipeline=portfolio.rows.filter(r=>['Request','Authoring','Negotiation','Approval','Signature'].includes(r.stage));
  return {portfolio,requests,alerts,deadlines,activeValue,activeCommercial,pipeline,actionable:alerts.filter(a=>a.status!=='Dismissed'),overdue:deadlines.filter(d=>d.days<0),noticeAlerts:alerts.filter(a=>a.kind==='Renewal'),supplierConcentration:activeValue?[...new Set(activeCommercial.map(r=>r.supplier))].map(supplier=>({supplier,value:activeCommercial.filter(r=>r.supplier===supplier).reduce((s,r)=>s+r.value,0)})).sort((a,b)=>b.value-a.value).map(s=>({...s,share:Math.round(s.value/activeValue*100)})):[]};
}

/* ---------- Supplier relationship demo · stable supplier identity ---------- */
export interface SupplierAction { id:string; title:string; owner:string; due:string; status:'Open'|'Done'; completionNote:string }
export interface SupplierRelationship {
  id:string; owner:string; contact:string; contactRole:string; email:string; headquarters:string;
  status:'Active'|'Under review'|'On hold'; criticality:'Standard'|'Critical'; notes:string;
  actions:SupplierAction[];
  assessments:{version:number;at:string;summary:string;activeValue:number;overdue:number;findings:number}[];
  history:{at:string;action:string;note:string}[];
}
export function newSupplierRelationship(s:typeof SUPPLIER_PROFILES[number]):SupplierRelationship {
  return {id:s.id,owner:s.owner,contact:s.contact,contactRole:s.contactRole,email:s.email,headquarters:s.headquarters,status:'Active',criticality:'Standard',notes:'',actions:[],assessments:[],history:[{at:DEMO_AS_OF,action:'Relationship indexed',note:'Fictional supplier profile; assessments are illustrative.'}]};
}
export function saveSupplierRelationship(previous:SupplierRelationship,changes:Pick<SupplierRelationship,'owner'|'contact'|'contactRole'|'email'|'headquarters'|'status'|'criticality'|'notes'>,reason:string):SupplierRelationship|null {
  if(!changes.owner.trim()||!changes.contact.trim()||!changes.contactRole.trim()||!changes.headquarters.trim()||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(changes.email)||!reason.trim())return null;
  return {...previous,...changes,history:[{at:DEMO_AS_OF,action:'Relationship updated',note:reason.trim()},...previous.history]};
}
export function addSupplierAction(record:SupplierRelationship,action:Pick<SupplierAction,'title'|'owner'|'due'>):SupplierRelationship|null {
  if(!action.title.trim()||!action.owner.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(action.due)||!Number.isFinite(new Date(action.due).getTime()))return null;
  const next={...action,id:`${record.id}-action-${record.actions.length+1}`,status:'Open' as const,completionNote:''};
  return {...record,actions:[...record.actions,next],history:[{at:DEMO_AS_OF,action:'Follow-up opened',note:`${next.title} · ${next.owner} · ${next.due}`},...record.history]};
}
export function completeSupplierAction(record:SupplierRelationship,id:string,note:string):SupplierRelationship|null {
  if(!note.trim()||!record.actions.some(a=>a.id===id&&a.status==='Open'))return null;
  return {...record,actions:record.actions.map(a=>a.id===id?{...a,status:'Done',completionNote:note.trim()}:a),history:[{at:DEMO_AS_OF,action:'Follow-up completed',note:`${id} · ${note.trim()}`},...record.history]};
}
export function supplierWorkspace(name:string,input:IntelligenceInput & {requests:DemoRequest[]}) {
  const report=intelligenceReport(input);
  const contracts=report.rows.filter(r=>r.supplier===name);
  const active=contracts.filter(r=>['Active','Renewal'].includes(r.stage));
  const past=contracts.filter(r=>['Expired','Terminated','Closed'].includes(r.stage));
  const negotiations=contracts.filter(r=>r.stage==='Negotiation');
  const pipeline=contracts.filter(r=>['Request','Authoring','Approval','Signature'].includes(r.stage));
  const obligations=input.obligations.filter(o=>o.contract.supplier===name);
  const paymentValues=active.filter(r=>isCommercial(r.type)&&r.contract).map(r=>r.contract?.paymentTerms??0);
  return {contracts,active,past,negotiations,pipeline,obligations,requests:input.requests.filter(r=>r.supplier===name),prices:input.prices.filter(p=>contracts.some(r=>r.id===p.agreementId)),findings:report.findings.filter(f=>f.supplier===name),renewals:active.flatMap(r=>r.contract?[{contract:r,notice:renewalNotice(r.contract),record:input.renewals.find(n=>n.contractId===r.id)}]:[]).sort((a,b)=>a.notice.days-b.notice.days),activeValue:active.filter(r=>isCommercial(r.type)).reduce((s,r)=>s+r.value,0),value:contracts.filter(r=>isExecuted(r)&&isCommercial(r.type)).reduce((s,r)=>s+r.value,0),invoiced:contracts.filter(r=>isExecuted(r)&&isCommercial(r.type)).reduce((s,r)=>s+(r.contract?.invoiced??0),0),overdue:obligations.filter(o=>!o.completed&&daysUntil(o.due)<0).length,performance:obligations.length?Math.round(obligations.filter(o=>o.completed).length/obligations.length*100):null,payment:paymentValues.length?Math.round(paymentValues.reduce((s,v)=>s+v,0)/paymentValues.length):null};
}
export function saveSupplierAssessment(record:SupplierRelationship,portfolio:ReturnType<typeof supplierWorkspace>,summary:string):SupplierRelationship|null {
  if(!summary.trim())return null;
  const snapshot={version:record.assessments.length+1,at:DEMO_AS_OF,summary,activeValue:portfolio.activeValue,overdue:portfolio.overdue,findings:portfolio.findings.length};
  return {...record,assessments:[snapshot,...record.assessments],history:[{at:DEMO_AS_OF,action:'Assessment saved',note:`v${snapshot.version} · simulated portfolio assessment`},...record.history]};
}
