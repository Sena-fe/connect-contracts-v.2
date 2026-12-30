import { DEFAULT_SLA, slaItems, type SlaStep } from '@/lib/contract-extras';
import { NOTIFICATION_NOW } from '@/lib/notifications';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { clausesQuery, persistClause } from "@/lib/clauses-db";
import { applyContractChange, changeTerms, type ChangeTerms, type ContractChange } from '@/lib/contract-changes';
import { activateRenewal as applyRenewal, renewalState } from '@/lib/renewal-workspace';
import { repositoryRows, CONTRACTS, TEMPLATES, DEMO_AS_OF, voidSignaturePacket, withdrawRepositoryWorkflow, requestWithdrawalReview, newRepositoryState, newAuthoringDraft, draftTemplateClauses, activateCurrentApprovalStage, nextObligation } from '@/data/contracts';
import type { PriceAdjustment } from '@/lib/lifecycle-gaps';
import { normalizeDagSpendToUsd, resolveDagApprovalRoles } from '@/data/dag-reference-data';
import { closeContractRecord, closeOutState, isClosedContract } from '@/lib/close-out';
import { obligationsFromExecution } from '@/lib/execution-obligations';
import { projectObligations } from '@/lib/obligation-lifecycle';
import { buildDemoLifecycleTracking, emptyLifecycleTracking, recordLifecycleStageCompletion as completeLifecycleStage, recordLifecycleStageStart as startLifecycleStage, type ContractLifecycleStage, type ContractLifecycleTracking, type LifecycleProgressState } from '@/lib/contract-lifecycle';
import { initialSpendTasks, spendTasksForSession, requestForSpendTask, spendNotification, type SpendTask } from '@/lib/spend-risk';
import { type IntelligenceAction, type IntelligenceSnapshot, type SupplierRelationship } from "@/data/contracts";
import { DEMO_PRICE_SHEETS, decideEdition, type PriceSheetRecord, type PriceSheetEdition } from '@/lib/price-sheets';
import { DEMO_OUTLINE_AGREEMENTS, oaNotifications, type OlaAmendmentUpdate, type OutlineAgreement } from '@/lib/outline-agreements';
import {
  DEMO_NOTIFICATIONS,
  NOTIFICATION_KINDS,
  markAllNotificationsRead as markEveryRead,
  type NotificationKind,
  type NotificationRecord,
} from "@/lib/notifications";
import {
  DEMO_RENEWALS,
  type RenewalRecord,
  DEMO_OBLIGATIONS,
  type ObligationRecord,
} from "@/data/contracts";

const SUPPLIER_REVIEW_DEMO_KEY = 'connect-contracts:supplier-review-demo';
const BULK_IMPORTED_DRAFTS_KEY = 'connect-contracts:bulk-import-drafts';
function readBulkImportedDrafts(): AuthoringDraft[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(window.sessionStorage.getItem(BULK_IMPORTED_DRAFTS_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((item): item is AuthoringDraft => Boolean(item && typeof item === 'object' && 'id' in item && 'bulkImportBatchId' in item)) : [];
  } catch { return []; }
}
function writeBulkImportedDrafts(drafts: AuthoringDraft[]) {
  if (typeof window === 'undefined') return;
  try { window.sessionStorage.setItem(BULK_IMPORTED_DRAFTS_KEY, JSON.stringify(drafts.filter(draft => draft.bulkImportBatchId))); } catch { /* Session storage can be unavailable or full. */ }
}
function readSupplierReviewDemoSessions(): NegotiationSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SUPPLIER_REVIEW_DEMO_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((item): item is NegotiationSession => Boolean(item && typeof item === 'object' && 'id' in item && 'supplierReview' in item)) : [];
  } catch { return []; }
}
import {
  DEMO_REQUESTS,
  MATERIAL_PRICES,
  LIBRARY_CLAUSES,
  DEMO_NEGOTIATIONS,
  DEMO_APPROVAL_RECORDS,
  DEMO_SIGNATURE_PACKETS,
  newSignaturePacket,
  newApprovalRecord,
  negotiationSnapshot,
  handoffNegotiation,
  approvalEvent,
  releaseLegalStage,
  type RepositoryState,
  type SignaturePacket,
  type ApprovalRecord,
  type NegotiationSession,
  type LibraryClause,
  type MaterialPrice,
  type DemoRequest,
  type AuthoringDraft,
} from "@/data/contracts";

function contractDraftForDemo(contract: (typeof CONTRACTS)[number], demoTask: NonNullable<AuthoringDraft['demoTask']>): AuthoringDraft {
  const base=newAuthoringDraft(contract.id);
  return {...base,title:contract.title,templateId:TEMPLATES.find(item=>item.type===contract.type)?.id??base.templateId,supplier:contract.supplier,supplierCode:contract.supplierCode,entity:contract.legalEntity,legalEntities:[contract.legalEntity],parentId:contract.parentId??'',value:String(contract.value),start:contract.start,end:contract.end,law:contract.law,paymentDays:String(contract.paymentTerms),personalData:contract.gdpr,category:contract.category,subcategory:contract.subcategory,zone:contract.zone??'',country:contract.country??'',collaborationModel:contract.collaborationModel,businessNeed:contract.businessNeed??'',businessUnit:contract.businessUnit,costCenter:contract.costCenter,origin:contract.documentOrigin==='Supplier paper'?'Supplier paper':'Buyer template',status:contract.stage==='Negotiation'?'Negotiation':'Draft',clauses:draftTemplateClauses(contract.type),demoTask,activity:[`Supplier catalog seed · SAP ${contract.supplierCode??'code unavailable'} · ${demoTask}`]};
}
function lifecycleProgressForStage(stage: string): LifecycleProgressState {
  if (stage === 'Authoring' || stage === 'Request') return 'Drafting';
  if (stage === 'Negotiation') return 'Redlining';
  if (stage === 'Approval') return 'DAG';
  if (stage === 'Signature') return 'Signing';
  return 'Completed';
}
function lifecycleProgressForDraft(draft: AuthoringDraft): LifecycleProgressState {
  if (draft.demoTask === 'approvals') return 'DAG';
  if (draft.demoTask === 'review' || draft.status === 'Negotiation') return 'Redlining';
  return 'Drafting';
}
function demoDocument(id:string,name:string,category:NonNullable<AuthoringDraft['supportingDocuments']>[number]['category']) {
  return {id,name,category,type:'application/pdf',size:384000};
}
const setupDemoDraft:AuthoringDraft={...contractDraftForDemo(CONTRACTS[2]!,'setup'),id:'CW-DEMO-SETUP',title:`New agreement · ${CONTRACTS[2]!.supplier}`,activity:['Supplier catalog seed · setup']};
const supportingDemoDraft:AuthoringDraft={...contractDraftForDemo(CONTRACTS[3]!,'supporting'),id:'CW-DEMO-SUPPORT',title:`Supporting documents · ${CONTRACTS[3]!.supplier}`,supportingDocuments:[demoDocument('CW-DEMO-SUPPORT-EVIDENCE','Project scope.pdf','Project Evidence'),demoDocument('CW-DEMO-SUPPORT-EMAIL','Supplier proposal.pdf','Supplier emails')]};
const clausesDemoDraft:AuthoringDraft={...contractDraftForDemo(CONTRACTS[4]!,'clauses'),id:'CW-DEMO-CLAUSES',title:`Commercial clauses · ${CONTRACTS[4]!.supplier}`,value:String(CONTRACTS[4]!.value),pricingVolume:{columns:[{id:'service',label:'Service'},{id:'rate',label:'Rate'},{id:'units',label:'Units'}],rows:[['Contracted services','$12,500','12']]}};
const reviewDemoDraft:AuthoringDraft={...contractDraftForDemo(CONTRACTS[6]!,'review'),id:'CW-DEMO-REVIEW',title:`Supplier redlining · ${CONTRACTS[6]!.supplier}`,status:'Negotiation',legalPreReviewNotRequired:true,supplierPreReviewApproved:true,supportingDocuments:[demoDocument('CW-DEMO-REVIEW-EVIDENCE','Supplier markup.pdf','Project Evidence')]};
const existingWorkflowDrafts=CONTRACTS.filter(contract=>['Authoring','Negotiation','Approval','Signature'].includes(contract.stage)).map(contract=>contractDraftForDemo(contract,contract.stage==='Negotiation'?'review':contract.stage==='Approval'||contract.stage==='Signature'?'approvals':'setup'));
const demoDagDraft:AuthoringDraft={...contractDraftForDemo(CONTRACTS[11]!,'approvals'),id:'CW-DEMO-DAG',title:`DAG approval · ${CONTRACTS[11]!.supplier}`,supportingDocuments:[demoDocument('CW-DEMO-DAG-EVIDENCE','Business case.pdf','Project Evidence')]};
const dagAndReviewDemoDraft:AuthoringDraft={...contractDraftForDemo(CONTRACTS[13]!,'approvals'),id:'CW-DEMO-DAG-REVIEW',title:`Amendment in DAG · ${CONTRACTS[13]!.supplier}`,supportingDocuments:[demoDocument('CW-DEMO-DAG-REVIEW-EVIDENCE','Amendment rationale.pdf','Project Evidence')]};
const DEMO_WORKFLOW_DRAFTS=[setupDemoDraft,supportingDemoDraft,clausesDemoDraft,reviewDemoDraft,demoDagDraft,dagAndReviewDemoDraft,...existingWorkflowDrafts];
const demoDagFields=[
  {section:'Contract setup',label:'Agreement type',value:'Master Agreement'},
  {section:'Contract setup',label:'Supplier',value:demoDagDraft.supplier},
  {section:'Contract setup',label:'Zone',value:demoDagDraft.zone??''},
  {section:'Contract setup',label:'Country',value:demoDagDraft.country??''},
  {section:'Contract setup',label:'Category',value:demoDagDraft.category??''},
  {section:'Contract setup',label:'Subcategory',value:demoDagDraft.subcategory??''},
  {section:'Contract setup',label:'Collaboration Model',value:demoDagDraft.collaborationModel??''},
  {section:'Contract setup',label:'Business need',value:demoDagDraft.businessNeed??''},
  {section:'Commercial terms',label:'Committed value',value:`USD ${Number(demoDagDraft.value).toLocaleString('en-US')}`},
  {section:'Commercial terms',label:'Payment terms',value:`${demoDagDraft.paymentDays} days`},
  {section:'Commercial terms',label:'Cost center',value:demoDagDraft.costCenter},
  {section:'Supporting documents',label:'Project Evidence',value:'Business case.pdf'},
];
const demoDagSummary={contractType:'Master Agreement',supplier:demoDagDraft.supplier,legalEntities:demoDagDraft.entity,category:`${demoDagDraft.category} · ${demoDagDraft.subcategory}`,zone:`${demoDagDraft.zone} · ${demoDagDraft.country}`,value:`USD ${Number(demoDagDraft.value).toLocaleString('en-US')}`,term:`${demoDagDraft.start} to ${demoDagDraft.end}`,paymentTerms:`${demoDagDraft.paymentDays} days`,paperType:'Buyer template',negotiationDeck:'Business case.pdf',fields:demoDagFields};
const demoDagRoute=resolveDagApprovalRoles({category:demoDagDraft.category??'',subcategory:demoDagDraft.subcategory??'',zone:demoDagDraft.zone??'',country:demoDagDraft.country??'',collaborationModel:demoDagDraft.collaborationModel??'',valueUsd:normalizeDagSpendToUsd(Number(demoDagDraft.value)||0,'USD','Total value',demoDagDraft.start,demoDagDraft.end),paymentDays:demoDagDraft.paymentDays,contractEntity:demoDagDraft.entity,hierarchicalType:'Master Agreement',templateAnswers:demoDagDraft.templateQuestionAnswers??{},approvalQuestions:{dataPrivacy:demoDagDraft.personalData?'Yes':'No',riskManagement:''}});
const demoDagReviewers=demoDagRoute.stages.flatMap(stage=>stage.roles.map(role=>({role,step:stage.step,who:'Approver to be assigned',status:role.toLocaleLowerCase().includes('legal')||stage.step!==demoDagRoute.stages[0]?.step?'Waiting' as const:'Pending' as const,note:''})));
const DEMO_WORKFLOW_APPROVAL:ApprovalRecord={id:demoDagDraft.id,title:demoDagDraft.title,supplier:demoDagDraft.supplier,value:Number(demoDagDraft.value)||0,entity:demoDagDraft.entity,owner:demoDagDraft.owner,source:'Contract',status:'In review',reason:demoDagRoute.ruleIds.join(' · ')||'DAG roles resolved from the selected rule.',version:1,phase:'Request',approvalOnly:false,requestSummary:demoDagSummary,approvalBasis:{origin:demoDagDraft.origin,supplier:demoDagDraft.supplier,value:demoDagDraft.value,start:demoDagDraft.start,end:demoDagDraft.end,category:demoDagDraft.category??'',subcategory:demoDagDraft.subcategory??'',zone:demoDagDraft.zone??'',paymentDays:demoDagDraft.paymentDays,businessNeed:demoDagDraft.businessNeed??'',...(demoDagDraft.collaborationModel?{collaborationModel:demoDagDraft.collaborationModel}:{})},legalReleaseReady:false,document:[],reviewers:demoDagReviewers,events:[],submissions:[{version:1,note:'Contract request · DAG roles resolved from the selected rule',phase:'Request',requestSummary:demoDagSummary,document:[]}],supportingDocuments:demoDagDraft.supportingDocuments??[],signers:[]};
const DAG_AND_REVIEW_DEMO_APPROVAL:ApprovalRecord={...DEMO_WORKFLOW_APPROVAL,id:dagAndReviewDemoDraft.id,title:dagAndReviewDemoDraft.title,requestSummary:{...demoDagSummary,supplier:dagAndReviewDemoDraft.supplier},supportingDocuments:dagAndReviewDemoDraft.supportingDocuments??[]};

const RequestContext = createContext<{
  priceSheets: PriceSheetRecord[];
  outlineAgreements: OutlineAgreement[];
  saveOutlineAgreement: (oa: OutlineAgreement) => void;
  applyOlaAmendmentTerms: (amendmentId: string) => boolean;
  applyOlaAmendmentUpdate: (oaId: string, amendmentId: string, spendAllocation: number) => boolean;
  savePriceSheet: (sheet: PriceSheetRecord) => void;
  supplierRelationships: SupplierRelationship[];
  saveSupplierRelationship: (record: SupplierRelationship) => void;
  intelligenceActions: IntelligenceAction[];
  saveIntelligenceAction: (action: IntelligenceAction) => void;
  intelligenceSnapshots: IntelligenceSnapshot[];
  saveIntelligenceSnapshot: (snapshot: IntelligenceSnapshot) => void;
  renewals: RenewalRecord[];
  saveRenewal: (record: RenewalRecord) => void;
  activateRenewal: (record: RenewalRecord) => boolean;
  requests: DemoRequest[];
  spendTasks: SpendTask[];
  startSpendRequest: (taskId: string) => string | undefined;
  saveRequest: (request: DemoRequest) => void;
  drafts: AuthoringDraft[];
  lifecycleTracking: Record<string, ContractLifecycleTracking>;
  recordLifecycleStageStart: (contractId: string, stage: ContractLifecycleStage, occurredAt?: string, actor?: string) => void;
  recordLifecycleStageCompletion: (contractId: string, stage: ContractLifecycleStage, occurredAt?: string, actor?: string) => void;
  saveDraft: (draft: AuthoringDraft) => void;
  discardDraft: (id: string) => void;
  permanentlyDeleteArchivedDraft: (id: string) => boolean;
  withdrawContractWorkflow: (id: string, reason: string) => 'withdrawn' | 'signed' | 'unavailable';
  requestSignedWithdrawalReview: (id: string, reason: string) => boolean;
  prices: MaterialPrice[];
  editions: PriceSheetEdition[];
  saveEdition: (e: PriceSheetEdition) => void;
  decidePriceEdition: (id: string, decision: 'approve' | 'reject', note: string, reviewer: string) => boolean;
  savePrice: (price: MaterialPrice) => void;
  removePrice: (id: string) => void;
  slaTargets: Record<SlaStep, number>;
  setSlaTargets: (t: Record<SlaStep, number>) => void;
  library: LibraryClause[];
  saveClause: (clause: LibraryClause) => void;
  negotiations: NegotiationSession[];
  saveNegotiation: (session: NegotiationSession) => void;
  submitNegotiation: (id: string, sessionOverride?: NegotiationSession) => boolean;
  approvals: ApprovalRecord[];
  saveApproval: (record: ApprovalRecord) => void;
  signaturePackets: SignaturePacket[];
  saveSignaturePacket: (packet: SignaturePacket) => void;
  priceAdjustments: PriceAdjustment[];
  savePriceAdjustment: (a: PriceAdjustment) => void;
  importContract: (draft: AuthoringDraft, packet: SignaturePacket) => void;
  repositoryRecords: RepositoryState[];
  saveRepositoryRecord: (record: RepositoryState) => void;
  closeContract: (id: string, actor: string) => boolean;
  activateContractChange: (change: ContractChange) => boolean;
  obligations: ObligationRecord[];
  saveTrackedObligation: (record: ObligationRecord) => void;
  deleteTrackedObligation: (id: string) => void;
  notifications: NotificationRecord[];
  saveNotification: (record: NotificationRecord) => void;
  markAllNotificationsRead: () => void;
  notificationPrefs: NotificationKind[];
  saveNotificationPref: (kind: NotificationKind, enabled: boolean) => void;
  processLog: import("@/lib/process-center").ProcessLog;
  recordProcess: (id: string, label: string) => void;
} | null>(null);

export function RequestProvider({ children }: { children: ReactNode }) {
  const migratedPortfolioSeed = useRef(false);
  useEffect(() => {
    const versionKey = 'connect-contracts:portfolio-seed-version';
    if (window.localStorage.getItem(versionKey) === '2') return;
    migratedPortfolioSeed.current = true;
    window.sessionStorage.removeItem(BULK_IMPORTED_DRAFTS_KEY);
    window.localStorage.removeItem(SUPPLIER_REVIEW_DEMO_KEY);
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith('connect-contracts:contract-summary:v1:')) window.localStorage.removeItem(key);
    }
    window.localStorage.setItem(versionKey, '2');
  }, []);
  const [priceSheets, setPriceSheets] = useState(DEMO_PRICE_SHEETS);
  const [outlineAgreements, setOutlineAgreements] = useState<OutlineAgreement[]>(DEMO_OUTLINE_AGREEMENTS);
  const saveOutlineAgreement = (oa: OutlineAgreement) => setOutlineAgreements(cur => cur.some(a => a.id === oa.id) ? cur.map(a => a.id === oa.id ? oa : a) : [oa, ...cur]);
  const applyOlaAmendmentUpdate = (oaId: string, amendmentId: string, spendAllocation: number) => {
    const oa = outlineAgreements.find(item => item.id === oaId);
    const update = oa?.amendmentUpdates?.find(item => item.amendmentId === amendmentId && item.status === 'Pending');
    if (!oa || !update || !update.termsApplied || !Number.isFinite(spendAllocation)) return false;
    const alreadyAllocated = outlineAgreements.flatMap(item => item.amendmentUpdates ?? []).filter(item => item.amendmentId === amendmentId && item.status === 'Applied').reduce((sum, item) => sum + (item.spendAllocation ?? 0), 0);
    const proposedTotal = alreadyAllocated + spendAllocation;
    if (Math.sign(spendAllocation) !== 0 && Math.sign(spendAllocation) !== Math.sign(update.spendDelta) || Math.abs(proposedTotal) > Math.abs(update.spendDelta) + 0.005 || oa.targetValue + spendAllocation < 0) return false;
    const nextUpdate = { ...update, status: 'Applied' as const, spendAllocation };
    const next: OutlineAgreement = {
      ...oa,
      targetValue: oa.targetValue + spendAllocation,
      amendmentUpdates: (oa.amendmentUpdates ?? []).map(item => item.amendmentId === amendmentId ? nextUpdate : item),
      syncStatus: 'Pending SAP',
      history: [{ at: update.signedAt, by: 'Contract amendment', text: `${amendmentId} spend allocation confirmed${spendAllocation ? ` · ${spendAllocation > 0 ? '+' : ''}${fmtMoney(spendAllocation)} allocated` : ' · no spend change allocated'}` }, ...oa.history],
    };
    saveOutlineAgreement(next);
    return true;
  };
  const applyOlaAmendmentTerms = (amendmentId: string) => {
    const pending = outlineAgreements.flatMap(agreement => agreement.amendmentUpdates ?? []).find(update => update.amendmentId === amendmentId && update.status === 'Pending' && !update.termsApplied);
    if (!pending) return false;
    setOutlineAgreements(current => current.map(agreement => {
      if (agreement.contractId !== pending.parentContractId) return agreement;
      const matching = agreement.amendmentUpdates?.find(update => update.amendmentId === amendmentId);
      if (!matching || matching.status !== 'Pending') return agreement;
      return {
        ...agreement,
        start: pending.start,
        end: pending.end,
        paymentTerms: pending.paymentTerms,
        paymentRunFrequency: pending.paymentRunFrequency,
        syncStatus: 'Pending SAP',
        amendmentUpdates: (agreement.amendmentUpdates ?? []).map(update => update.amendmentId !== amendmentId ? update : { ...update, termsApplied: true, ...(Math.abs(update.spendDelta) < 0.005 ? { status: 'Applied' as const, spendAllocation: 0 } : {}) }),
        history: [{ at: pending.signedAt, by: 'Contract amendment', text: `${amendmentId} dates and payment terms applied to all linked OLAs` }, ...agreement.history],
      };
    }));
    return true;
  };
  const queueOlaAmendmentUpdates = (amendmentId: string, parentContractId: string, signedAt: string, before: ChangeTerms, terms: ChangeTerms) => {
    const linked = outlineAgreements.filter(agreement => agreement.contractId === parentContractId);
    const spendDelta = terms.value - before.value;
    const paymentTerms = `${terms.paymentTermMethod ?? 'Net'} ${terms.paymentTerms}`;
    const paymentChanged = paymentTerms !== `${before.paymentTermMethod ?? 'Net'} ${before.paymentTerms}` || terms.paymentRunFrequency !== before.paymentRunFrequency;
    if (!linked.length || !(terms.start !== before.start || terms.end !== before.end || paymentChanged || Math.abs(spendDelta) > 0.005)) return;
    const termsChanged = terms.start !== before.start || terms.end !== before.end || paymentChanged;
    const update: OlaAmendmentUpdate = { amendmentId, parentContractId, signedAt, beforeStart: before.start, beforeEnd: before.end, beforePaymentTerms: `${before.paymentTermMethod ?? 'Net'} ${before.paymentTerms}`, beforePaymentRunFrequency: before.paymentRunFrequency, start: terms.start, end: terms.end, paymentTerms, paymentRunFrequency: terms.paymentRunFrequency, spendDelta, currency: terms.currency, status: 'Pending', termsApplied: !termsChanged };
    setOutlineAgreements(current => current.map(agreement => agreement.contractId !== parentContractId ? agreement : { ...agreement, amendmentUpdates: [...(agreement.amendmentUpdates ?? []).filter(item => item.amendmentId !== amendmentId), update] }));
  };
  const savePriceSheet = (sheet: PriceSheetRecord) => setPriceSheets(current => [sheet, ...current.filter(s => s.id !== sheet.id)]);
  const [supplierRelationships, setSupplierRelationships] = useState<SupplierRelationship[]>([]);
  const saveSupplierRelationship = (record: SupplierRelationship) => setSupplierRelationships(current => [record,...current.filter(s=>s.id!==record.id)]);
  const [intelligenceActions, setIntelligenceActions] = useState<IntelligenceAction[]>([]);
  const saveIntelligenceAction = (action: IntelligenceAction) =>
    setIntelligenceActions((current) => [
      action,
      ...current.filter((a) => a.findingId !== action.findingId),
    ]);
  const [intelligenceSnapshots, setIntelligenceSnapshots] = useState<IntelligenceSnapshot[]>([]);
  const saveIntelligenceSnapshot = (snapshot: IntelligenceSnapshot) =>
    setIntelligenceSnapshots((current) => [snapshot, ...current]);
  const [renewals, setRenewals] = useState(DEMO_RENEWALS);
  const saveRenewal = (record: RenewalRecord) =>
    setRenewals((current) => [
      record,
      ...current.filter((r) => r.contractId !== record.contractId),
    ]);
  const [obligations, setObligations] = useState(DEMO_OBLIGATIONS);
  const saveTrackedObligation = (record: ObligationRecord) => setObligations((current) => {
    const previous = current.find(item => item.id === record.id);
    const withoutCurrent = current.filter(item => item.id !== record.id);
    const next = !previous?.completed && record.completed ? nextObligation(record, withoutCurrent) : null;
    let descendants = new Set<string>([record.id]);
    let changed = true;
    while (changed) { changed = false; for (const item of current) if (item.parentId && descendants.has(item.parentId) && !descendants.has(item.id)) { descendants.add(item.id); changed = true; } }
    const stateChanged = previous && (previous.pausedAt !== record.pausedAt || previous.cancelledAt !== record.cancelledAt);
    const updatedOthers = withoutCurrent.map(item => {
      if (!stateChanged || !descendants.has(item.id)) return item;
      if (record.cancelledAt) return { ...item, cancelledAt: record.cancelledAt, status: 'Cancelled' };
      if (record.pausedAt) return { ...item, pausedAt: record.pausedAt, status: 'Paused' };
      return { ...item, pausedAt: null, status: item.completed ? 'Done' : 'Upcoming' };
    });
    return [record, ...(next ? [next] : []), ...updatedOthers];
  });
  const deleteTrackedObligation = (id: string) => setObligations(current => {
    const removed = new Set([id]); let changed = true;
    while (changed) { changed = false; for (const item of current) if (item.parentId && removed.has(item.parentId) && !removed.has(item.id)) { removed.add(item.id); changed = true; } }
    return current.filter(item => !removed.has(item.id));
  });
  const [notificationRecords, setNotifications] = useState(DEMO_NOTIFICATIONS);
  const [spendSeeds] = useState(() => initialSpendTasks(repositoryRows([], DEMO_APPROVAL_RECORDS, DEMO_SIGNATURE_PACKETS, DEMO_NEGOTIATIONS)));
  const saveNotification = (record: NotificationRecord) =>
    setNotifications((current) => [record, ...current.filter(n => n.id !== record.id)]);
  const markAllNotificationsRead = () => setNotifications(markEveryRead(notifications));
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationKind[]>([...NOTIFICATION_KINDS]);
  const saveNotificationPref = (kind: NotificationKind, enabled: boolean) =>
    setNotificationPrefs((current) =>
      enabled ? [...new Set<NotificationKind>([...current, kind])] : current.filter((k) => k !== kind),
    );
  const [processLog, setProcessLog] = useState<import("@/lib/process-center").ProcessLog>({});
  const recordProcess = (id: string, label: string) => setProcessLog((cur) => ({ ...cur, [id]: { label, at: new Date().toISOString() } }));
  const [requests, setRequests] = useState(DEMO_REQUESTS);
  const [repositoryRecords, setRepositoryRecords] = useState<RepositoryState[]>([]);
  const saveRepositoryRecord = (record: RepositoryState) =>
    setRepositoryRecords((current) => [record, ...current.filter((r) => r.id !== record.id)]);
  const [negotiations, setNegotiations] = useState(DEMO_NEGOTIATIONS);
  const supplierReviewStorageReady = useRef(false);
  const saveNegotiation = (session: NegotiationSession) => {
    setNegotiations(current => current.some(item => item.id === session.id) ? current.map(item => item.id === session.id ? session : item) : [session, ...current]);
    if (supplierReviewStorageReady.current && session.supplierReview && typeof window !== 'undefined') {
      const shared = readSupplierReviewDemoSessions().filter(item => item.id !== session.id);
      window.localStorage.setItem(SUPPLIER_REVIEW_DEMO_KEY, JSON.stringify([...shared, session]));
    }
    if (session.supplierReview) recordLifecycleStageStart(session.id, 'Redlining');
  };
  useEffect(() => {
    const stored = readSupplierReviewDemoSessions();
    if (stored.length) setNegotiations(current => stored.reduce((next, session) => next.some(item => item.id === session.id) ? next.map(item => item.id === session.id ? session : item) : [session, ...next], current));
    supplierReviewStorageReady.current = true;
    const syncSupplierReview = (event: StorageEvent) => {
      if (event.key !== SUPPLIER_REVIEW_DEMO_KEY) return;
      const shared = readSupplierReviewDemoSessions();
      setNegotiations(current => shared.reduce((next, session) => next.some(item => item.id === session.id) ? next.map(item => item.id === session.id ? session : item) : [session, ...next], current));
    };
    window.addEventListener('storage', syncSupplierReview);
    return () => window.removeEventListener('storage', syncSupplierReview);
  }, []);
  const [library, setLibrary] = useState(LIBRARY_CLAUSES);
  const savedClauses = useQuery(clausesQuery);
  useEffect(() => {
    if (!savedClauses.data?.length) return;
    const byId = new Map(savedClauses.data.map(clause => [clause.id, clause]));
    LIBRARY_CLAUSES.forEach(clause => { if (!byId.has(clause.id)) byId.set(clause.id, clause); });
    setLibrary([...byId.values()]);
  }, [savedClauses.data]);
  const saveClause = (clause: LibraryClause) => {
    setLibrary((current) =>
      current.some((c) => c.id === clause.id)
        ? current.map((c) => (c.id === clause.id ? clause : c))
        : [clause, ...current],
    );
    persistClause(clause).catch(() => toast.error("Clause change could not be saved. It is kept for this session only."));
  };
  const [prices, setPrices] = useState(MATERIAL_PRICES);
  const savePrice = (price: MaterialPrice) =>
    setPrices((current) => (current.some((p) => p.id === price.id) ? current.map((p) => (p.id === price.id ? price : p)) : [...current, price]));
  const [editions, setEditions] = useState<PriceSheetEdition[]>([]);
  const saveEdition = (e: PriceSheetEdition) => setEditions(c => [e, ...c.filter(x => x.id !== e.id)]);
  const decidePriceEdition = (id: string, decision: 'approve' | 'reject', note: string, reviewer: string) => {
    const e = editions.find(x => x.id === id); if (!e) return false;
    const result = decideEdition(e, decision, note, reviewer, prices);
    if (result.edition === e) return false;
    if (result.prices) setPrices(result.prices);
    saveEdition(result.edition); return true;
  };
  const removePrice = (id: string) => setPrices((current) => current.filter((p) => p.id !== id));
  const [slaTargets, setSlaTargets] = useState<Record<SlaStep, number>>(DEFAULT_SLA);
  const [drafts, setDrafts] = useState<AuthoringDraft[]>(() => {
    const imported = readBulkImportedDrafts();
    return [...imported, ...DEMO_WORKFLOW_DRAFTS.filter(draft => !imported.some(item => item.id === draft.id))];
  });
  useEffect(() => {
    if (migratedPortfolioSeed.current) {
      setDrafts(DEMO_WORKFLOW_DRAFTS);
      writeBulkImportedDrafts([]);
    }
  }, []);
  const [lifecycleTracking, setLifecycleTracking] = useState<Record<string, ContractLifecycleTracking>>(() => {
    const seededContracts = CONTRACTS.map(contract => ({ id: contract.id, progress: lifecycleProgressForStage(contract.stage) }));
    const seededDrafts = DEMO_WORKFLOW_DRAFTS.map(draft => ({ id: draft.id, progress: lifecycleProgressForDraft(draft) }));
    const seeded = Object.fromEntries([...seededContracts, ...seededDrafts].map(item => [item.id, buildDemoLifecycleTracking(item.id, item.progress, `${DEMO_AS_OF}T12:00:00.000Z`)]));
    return seeded;
  });
  const updateLifecycleTracking = (contractId: string, stage: ContractLifecycleStage, action: 'started' | 'completed', occurredAt = new Date().toISOString(), actor?: string) => {
    setLifecycleTracking(current => {
      const existing = current[contractId] ?? emptyLifecycleTracking(contractId, occurredAt);
      const updated = action === 'started'
        ? startLifecycleStage(existing, stage, occurredAt, 'system', actor)
        : completeLifecycleStage(existing, stage, occurredAt, 'system', actor);
      const next = { ...current, [contractId]: updated };
      return next;
    });
  };
  const recordLifecycleStageStart = (contractId: string, stage: ContractLifecycleStage, occurredAt?: string, actor?: string) => updateLifecycleTracking(contractId, stage, 'started', occurredAt, actor);
  const recordLifecycleStageCompletion = (contractId: string, stage: ContractLifecycleStage, occurredAt?: string, actor?: string) => updateLifecycleTracking(contractId, stage, 'completed', occurredAt, actor);
  const [approvalOverrides, setApprovalOverrides] = useState<ApprovalRecord[]>([approvalEvent(DEMO_WORKFLOW_APPROVAL,DEMO_WORKFLOW_APPROVAL.owner,'Contract request submitted for early DAG approvals','The final contract will follow after supplier review.'),approvalEvent(DAG_AND_REVIEW_DEMO_APPROVAL,DAG_AND_REVIEW_DEMO_APPROVAL.owner,'DAG started · supplier and rule-selected reviews active',`${demoDagReviewers.filter(reviewer=>reviewer.status==='Pending').length} rule-selected approvals are pending.`)]);
  const submitNegotiation = (id: string, sessionOverride?: NegotiationSession) => {
    const session = sessionOverride ?? negotiations.find(s => s.id === id);
    if (!session || editions.some(e => e.contractId === id && ['Draft', 'Submitted'].includes(e.status))) return false;
    const next = handoffNegotiation(session);
    if (next === session) return false;
    const draft = drafts.find(d => d.id === id);
    const generated = newApprovalRecord(next, draft, prices);
    const earlyApproval = approvalOverrides.find(record => record.id === id && record.phase === 'Request');
    let approval = generated;
    if (earlyApproval) {
      const normalizedSpend= draft&&!draft.noCommittedValue ? normalizeDagSpendToUsd(Number(String(draft.value).replace(/,/g,''))||0,draft.currency??'USD',draft.valueBasis,draft.start,draft.end) : 0;
      const basis = draft ? { origin:draft.origin, supplier:draft.supplier, value:normalizedSpend>0?String(normalizedSpend):'', start:draft.start, end:draft.end, category:draft.category ?? '', subcategory:draft.subcategory ?? '', zone:draft.zone ?? '', paymentDays:draft.paymentDays, ...(draft.paymentRunFrequency?{paymentRunFrequency:draft.paymentRunFrequency}:{}), ...(draft.supplierToBeSelected!==undefined?{supplierToBeSelected:draft.supplierToBeSelected}:{}), businessNeed:draft.businessNeed ?? '', ...(draft.noCommittedValue!==undefined?{noCommittedValue:draft.noCommittedValue}:{}), collaborationModel:draft.collaborationModel??'', valueBasis:draft.valueBasis??'', complianceAnswers:{...(draft.complianceAnswers??{})}, riskAnswers:{...(draft.riskAnswers??{})}, templateQuestionAnswers:{...(draft.templateQuestionAnswers??{})} } : undefined;
      const fields = earlyApproval.approvalBasis?.supplierToBeSelected ? ['origin','value','start','end','category','subcategory','zone','paymentDays','paymentRunFrequency','businessNeed','noCommittedValue','collaborationModel','valueBasis','complianceAnswers','riskAnswers','templateQuestionAnswers'] as const : ['origin','supplier','value','start','end','category','subcategory','zone','paymentDays','paymentRunFrequency','businessNeed','noCommittedValue','collaborationModel','valueBasis','complianceAnswers','riskAnswers','templateQuestionAnswers'] as const;
      const materialChange = Boolean(basis && earlyApproval.approvalBasis && fields.some(field => JSON.stringify(basis[field]) !== JSON.stringify(earlyApproval.approvalBasis?.[field])));
      const finalReviewers = generated.reviewers.map(reviewer => {
        const prior = earlyApproval.reviewers.find(item => item.role === reviewer.role);
        return prior ? {...reviewer,who:prior.who,status:materialChange?'Waiting' as const:prior.status,note:materialChange?'':prior.note} : reviewer;
      });
      const stagedReviewers=activateCurrentApprovalStage(finalReviewers,Boolean(generated.legalReleaseReady));
      const version = earlyApproval.version + 1;
      const resetNote = materialChange ? 'Mandatory request fields changed; earlier approvals were reset.' : earlyApproval.approvalBasis?.supplierToBeSelected && draft?.supplier ? 'Project and spend approvals retained; supplier-specific review follows.' : 'Earlier approvals retained for the supplier-reviewed version.';
      approval = releaseLegalStage({
        ...generated,
        source:'Contract',
        phase:'Contract',
        ...(earlyApproval.requestSummary ? { requestSummary:earlyApproval.requestSummary } : {}),
        ...(basis ? { approvalBasis:basis } : {}),
        version,
        ...(generated.legalReleaseReady !== undefined ? { legalReleaseReady:generated.legalReleaseReady } : {}),
        status:'In review',
        reason:`Contract version submitted. Legal may review in parallel with supplier redlining. ${resetNote}`,
        reviewers:stagedReviewers,
        submissions:[...earlyApproval.submissions,{version,note:`Supplier-reviewed final contract · ${resetNote}`,phase:'Contract',document:generated.document,...(generated.content?{content:generated.content}:{})}],
        events:earlyApproval.events,
        supportingDocuments:draft?.supportingDocuments ?? [],
        signers:[],
      });
      approval = approvalEvent(approval, earlyApproval.owner, materialChange ? 'Contract version submitted · prior approvals reset' : 'Contract version submitted · request approvals retained', resetNote);
    } else {
      approval = releaseLegalStage({ ...generated, supportingDocuments:draft?.supportingDocuments ?? [] });
    }
    saveNegotiation(next);
    setApprovalOverrides(current => [approval, ...current.filter(a => a.id !== id)]);
    return true;
  };
  const derivedApprovals = [
    ...DEMO_APPROVAL_RECORDS,
    ...negotiations
      .filter((s) => ["In approval", "Approved"].includes(s.status))
      .map((s) =>
        newApprovalRecord(
          s,
          drafts.find((d) => d.id === s.id),
          prices,
        ),
      ),
  ];
  const approvals = [
    ...approvalOverrides,
    ...derivedApprovals.filter((r) => !approvalOverrides.some((a) => a.id === r.id)),
  ];
  const [signatureOverrides, setSignatureOverrides] = useState<SignaturePacket[]>([]);
  const preparedPackets = approvals
    .filter((r) => r.status === "Ready for signature")
    .flatMap((r) => {
      const packet = newSignaturePacket(r);
      return packet ? [packet] : [];
    });
  const signaturePackets = [
    ...signatureOverrides,
    ...[...preparedPackets, ...DEMO_SIGNATURE_PACKETS].filter(
      (p) => !signatureOverrides.some((s) => s.id === p.id),
    ),
  ];
  const [priceAdjustments, setPriceAdjustments] = useState<PriceAdjustment[]>([]);
  const savePriceAdjustment = (a: PriceAdjustment) => setPriceAdjustments(c => [a, ...c.filter(x => x.id !== a.id)]);
  const importContract = (draft: AuthoringDraft, packet: SignaturePacket) => { saveDraft(draft); saveSignaturePacket(packet, draft.end, draft.start); };
  const saveSignaturePacket = (packet: SignaturePacket, knownEnd?: string, knownStart?: string) => {
    setSignatureOverrides((current) => [packet, ...current.filter((s) => s.id !== packet.id)]);
    if (packet.status === 'Ready to send') recordLifecycleStageStart(packet.contractId, 'Sign');
    if (packet.status === "Executed") {
      recordLifecycleStageCompletion(packet.contractId, 'Sign');
      recordLifecycleStageStart(packet.contractId, 'SAP setup');
      const authoringDraft = drafts.find((d) => d.id === packet.contractId);
      const source = authoringDraft ?? CONTRACTS.find((c) => c.id === packet.contractId);
      const end = knownEnd || source?.end || "";
      const start = knownStart || source?.start || "";
      setObligations((current) => [...obligationsFromExecution(packet, current, end, start, authoringDraft), ...current]);
      const isRenewalDraft = Boolean(authoringDraft?.activity.some(item => /^Renewal amendment created from /i.test(item)));
      const isLinkedAmendment = Boolean(authoringDraft?.parentId && !isRenewalDraft && TEMPLATES.find(template => template.id === authoringDraft.templateId)?.type === 'Amendment' && packet.content);
      if (isLinkedAmendment && authoringDraft) {
        const parent = repositoryRows(drafts, approvals, signaturePackets, negotiations, repositoryRecords).find(row => row.id === authoringDraft.parentId);
        if (parent) {
          const priorState = repositoryRecords.find(record => record.id === parent.id) ?? newRepositoryState(parent);
          const duplicate = priorState.changes?.some(change => change.id === packet.contractId && change.status === 'Applied');
          if (!duplicate) {
            const before = changeTerms(parent);
            const days = Number(authoringDraft.paymentDays);
            const termType = authoringDraft.termType ?? before.termType;
            const terms = {
              ...before,
              value: Number(authoringDraft.value) || 0,
              start: authoringDraft.start || before.start,
              end: termType === 'Perpetual' ? '' : authoringDraft.end || before.end,
              paymentTerms: Number.isFinite(days) && days >= 0 ? days : before.paymentTerms,
              paymentTermMethod: authoringDraft.paymentTermMethod ?? before.paymentTermMethod,
              paymentRunFrequency: authoringDraft.paymentRunFrequency ?? before.paymentRunFrequency,
              currency: (authoringDraft.currency || before.currency) as typeof before.currency,
              law: authoringDraft.law || before.law,
              autoRenew: termType === 'Automatic Renewal',
              termType,
              renewalTermMonths: authoringDraft.renewalTermMonths ?? before.renewalTermMonths,
              renewalLimit: authoringDraft.renewalLimit ?? before.renewalLimit,
            };
            const applied: ContractChange = {
              id: packet.contractId, contractId: parent.id, kind: 'Amendment', status: 'Applied',
              title: authoringDraft.title || `Amendment · ${parent.id}`,
              reason: `Executed amendment ${packet.contractId}`,
              effectiveDate: packet.executionDate || DEMO_AS_OF,
              baseVersion: parent.version, before, terms,
              obligations: obligations.filter(item => item.contract.id === parent.id),
              baselineObligations: obligations.filter(item => item.contract.id === parent.id),
              legalApproved: true, procurementApproved: true, signed: true,
              noticeDate: '', noticeReference: '', noticeWaiver: false,
              events: [{ at: packet.executionDate || DEMO_AS_OF, action: 'Amendment signed and applied', note: `Updated parent agreement ${parent.id} immediately on execution. Revised term: ${terms.start} → ${terms.end || 'Perpetual'}.` }],
            };
            saveRepositoryRecord({ ...priorState, changes: [applied, ...(priorState.changes ?? []).filter(change => change.id !== applied.id)], activity: [`Amendment ${packet.contractId} executed · parent ${parent.id} updated immediately · v${parent.version + 1}`, ...priorState.activity] });
            setDrafts(current => current.map(draft => draft.id !== parent.id ? draft : { ...draft, value: String(terms.value), start: terms.start, end: terms.end, paymentDays: String(terms.paymentTerms), paymentTermMethod: terms.paymentTermMethod, paymentRunFrequency: terms.paymentRunFrequency, currency: terms.currency, law: terms.law, termType: terms.termType, renewalTermMonths: terms.renewalTermMonths, renewalLimit: terms.renewalLimit, activity: [`Amendment ${packet.contractId} applied on execution`, ...draft.activity] }));
            queueOlaAmendmentUpdates(packet.contractId, parent.id, packet.executionDate || DEMO_AS_OF, before, terms);
          }
        }
      }
    }
  };
  const saveApproval = (record: ApprovalRecord) => {
    setApprovalOverrides((current) => [record, ...current.filter((a) => a.id !== record.id)]);
    recordLifecycleStageStart(record.id, 'DAG');
    if (record.source === "Negotiation")
      setNegotiations((current) =>
        current.map((s) => {
          if (s.id !== record.id) return s;
          const revised = s.clauses.some(
            (c) => record.document.find((d) => d.id === c.id)?.text !== c.resolved,
          );
          const next: NegotiationSession = {
            ...s,
            status:
              record.status === "Approved" || record.status === "Ready for signature"
                ? "Approved"
                : "In approval",
            reviews: record.reviewers.map((r) => ({
              role: r.role,
              approved: r.status === "Approved",
            })),
            clauses: s.clauses.map((c) => ({
              ...c,
              resolved: record.document.find((d) => d.id === c.id)?.text ?? c.resolved,
            })),
            activity: [record.events[0]?.action ?? "Approval updated", ...s.activity],
          };
          return revised
            ? {
                ...next,
                snapshots: [
                  ...s.snapshots,
                  negotiationSnapshot(
                    next,
                    "Buyer",
                    `Approval revision v${record.version} · ${record.events[0]?.note ?? ""}`,
                  ),
                ],
              }
            : next;
        }),
      );
  };
  const saveDraft = (draft: AuthoringDraft) => {
    setDrafts(current => {
      const next = [draft, ...current.filter(d => d.id !== draft.id)];
      if (draft.bulkImportBatchId || current.some(item => item.id === draft.id && item.bulkImportBatchId)) writeBulkImportedDrafts(next);
      return next;
    });
    if (!lifecycleTracking[draft.id]) recordLifecycleStageStart(draft.id, 'Draft');
    if (draft.status === 'Negotiation') recordLifecycleStageStart(draft.id, 'Redlining');
    setPriceSheets(current => current.some(s => s.contractId === draft.id) ? current : [...current, {
      id: `PS-${draft.id}`, contractId: draft.id, title: `${draft.title} · Price sheet`,
      applicability: `Materials and services under ${draft.id}`, dueDate: draft.end,
    }]);
  };
  const discardDraft = (id: string) => {
    setDrafts(current => {
      const next = current.filter(draft => draft.id !== id);
      if (current.some(draft => draft.id === id && draft.bulkImportBatchId)) writeBulkImportedDrafts(next);
      return next;
    });
    setPriceSheets(current => current.filter(sheet => sheet.contractId !== id));
  };
  const permanentlyDeleteArchivedDraft = (id: string) => {
    const draft = drafts.find(d => d.id === id);
    const record = repositoryRecords.find(r => r.id === id);
    if (!draft || draft.status !== 'Draft' || !record?.archived) return false;
    setDrafts(current => current.filter(d => d.id !== id));
    setRepositoryRecords(current => current.filter(r => r.id !== id));
    setPriceSheets(current => current.filter(sheet => sheet.contractId !== id));
    return true;
  };
  const withdrawContractWorkflow = (id: string, reason: string) => {
    const rows = repositoryRows(drafts, approvals, signaturePackets, negotiations, repositoryRecords);
    const row = rows.find(r => r.id === id);
    if (!row || !['Approval', 'Signature'].includes(row.stage) || !reason.trim()) return 'unavailable' as const;
    const packet = signaturePackets.filter(p => p.contractId === id && p.status !== 'Voided').at(-1);
    if (packet?.signers.some(s => s.status === 'Signed')) return 'signed' as const;
    if (packet) saveSignaturePacket(voidSignaturePacket(packet, reason));
    const state = repositoryRecords.find(r => r.id === id) ?? newRepositoryState(row);
    saveRepositoryRecord(withdrawRepositoryWorkflow(state, reason));
    return 'withdrawn' as const;
  };
  const requestSignedWithdrawalReview = (id: string, reason: string) => {
    const rows = repositoryRows(drafts, approvals, signaturePackets, negotiations, repositoryRecords);
    const row = rows.find(r => r.id === id);
    const hasSigned = signaturePackets.some(p => p.contractId === id && p.signers.some(s => s.status === 'Signed'));
    if (!row || row.stage !== 'Signature' || !hasSigned) return false;
    const state = repositoryRecords.find(r => r.id === id) ?? newRepositoryState(row);
    saveRepositoryRecord(requestWithdrawalReview(state, reason));
    return true;
  };
  const saveRequest = (request: DemoRequest) =>
    setRequests((current) =>
      current.some((r) => r.id === request.id)
        ? current.map((r) => (r.id === request.id ? request : r))
        : [request, ...current],
    );
  const activateContractChange = (change: ContractChange) => {
    const row = repositoryRows(drafts, approvals, signaturePackets, negotiations, repositoryRecords).find(r => r.id === change.contractId);
    const state = repositoryRecords.find(s => s.id === change.contractId);
    const stored = state?.changes?.find(c => c.id === change.id);
    if (!row || !state || !stored || JSON.stringify(stored) !== JSON.stringify(change)) return false;
    const result = applyContractChange(stored, row, state, obligations);
    if (!result) return false;
    saveRepositoryRecord(result.state);
    setObligations(result.obligations);
    if (stored.kind === 'Amendment') queueOlaAmendmentUpdates(stored.id, row.id, DEMO_AS_OF, stored.before, stored.terms);
    return true;
  };
  const closeContract = (id: string, actor: string) => {
    const rows = repositoryRows(drafts, approvals, signaturePackets, negotiations, repositoryRecords);
    const row = rows.find(r => r.id === id);
    if (!row || isClosedContract(id, repositoryRecords)) return false;
    const result = closeContractRecord(row, closeOutState(row, repositoryRecords), projectObligations(obligations, rows, repositoryRecords), actor);
    if (!result) return false;
    saveRepositoryRecord(result);
    return true;
  };
  const activateRenewal = (record:RenewalRecord) => {
    const stored=renewals.find(r=>r.contractId===record.contractId);
    const row=repositoryRows(drafts,approvals,signaturePackets,negotiations,repositoryRecords).find(r=>r.id===record.contractId);
    if(!row||!stored||JSON.stringify(stored)!==JSON.stringify(record))return false;
    const result=applyRenewal(stored,row,renewalState(row,repositoryRecords),obligations);
    if(!result)return false;
    saveRepositoryRecord(result.state);setObligations(result.obligations);saveRenewal(result.renewal);return true;
  };
  const spendTasks = spendTasksForSession(spendSeeds, repositoryRows(drafts, approvals, signaturePackets, negotiations, repositoryRecords), requests);
  const spendNotices = spendTasks.filter(t => t.status !== 'Covered').map(t => ({ ...spendNotification(t), read: notificationRecords.find(n => n.id === `NTF-${t.id}`)?.read ?? false }));
  const slaNotices = slaItems(requests, signaturePackets, slaTargets, DEMO_AS_OF).filter(i => i.state === 'Breached').map(i => ({ id: `NTF-SLA-${i.id}`, kind: (i.step === 'request' ? 'Request' : 'Signature') as NotificationRecord['kind'], title: `${i.label} SLA breached · ${i.id}`, body: `${i.title} · ${i.days} days open, target ${i.target} days`, at: new Date(NOTIFICATION_NOW).toISOString(), read: notificationRecords.find(n => n.id === `NTF-SLA-${i.id}`)?.read ?? false, target: (i.step === 'request' ? 'requests' : 'execution') as NotificationRecord['target'], tone: 'unfavorable' as const, ...(i.contractId ? { contractId: i.contractId } : { requestId: i.id }) }));
  const clauseNotices = library.filter(c => /^(Approved for everyone|Rejected) by/.test(c.activity[0] ?? '')).map(c => ({ id: `NTF-SLA-CL-${c.id}`, kind: 'System' as NotificationRecord['kind'], title: `Clause ${c.status === 'Approved' ? 'approved for the library' : 'rejected'} · ${c.name}`, body: c.activity[0] ?? '', at: new Date(NOTIFICATION_NOW).toISOString(), read: notificationRecords.find(n => n.id === `NTF-SLA-CL-${c.id}`)?.read ?? false, target: 'clauses' as NotificationRecord['target'], contractId: c.id, tone: (c.status === 'Approved' ? 'favorable' : 'unfavorable') as NotificationRecord['tone'] }));
  const editionNotices = editions.filter(e => e.status !== 'Draft').map(e => ({ id: `NTF-SLA-ED-${e.id}-${e.status}`, kind: 'Price sheet' as NotificationRecord['kind'], title: e.status === 'Submitted' ? `Price sheet to approve · ${e.contractId} v${e.version}` : `Price sheet ${e.status === 'Approved' ? 'approved and applied' : 'rejected'} · ${e.contractId} v${e.version}`, body: e.history[0] ?? '', at: new Date(NOTIFICATION_NOW).toISOString(), read: notificationRecords.find(n => n.id === `NTF-SLA-ED-${e.id}-${e.status}`)?.read ?? false, target: 'prices' as NotificationRecord['target'], contractId: e.contractId, tone: (e.status === 'Rejected' ? 'unfavorable' : e.status === 'Approved' ? 'favorable' : 'neutral') as NotificationRecord['tone'] }));
  const oaNotices = oaNotifications(outlineAgreements).map(({ oaId, ...n }) => ({ ...n, contractId: oaId, target: 'outline' as NotificationRecord['target'], at: new Date(NOTIFICATION_NOW).toISOString(), read: notificationRecords.find(r => r.id === n.id)?.read ?? false }));
  const notifications = [...oaNotices, ...spendNotices, ...slaNotices, ...clauseNotices, ...editionNotices, ...notificationRecords.filter(n => !n.taskId && !n.id.startsWith('NTF-SLA-'))].filter(n => !('contractId' in n) || !n.contractId || !isClosedContract(n.contractId, repositoryRecords));
  const startSpendRequest = (taskId: string) => {
    const task = spendTasks.find(t => t.id === taskId && t.status !== 'Covered');
    if (!task) return undefined;
    const request = requestForSpendTask(task, requests);
    saveRequest(request);
    return request.id;
  };
  return (
    <RequestContext.Provider
      value={{
        priceSheets,
        outlineAgreements,
        saveOutlineAgreement,
        applyOlaAmendmentTerms,
        applyOlaAmendmentUpdate,
        savePriceSheet,
        priceAdjustments,
        savePriceAdjustment,
        importContract,
        supplierRelationships,
        saveSupplierRelationship,
        intelligenceActions,
        saveIntelligenceAction,
        intelligenceSnapshots,
        saveIntelligenceSnapshot,
        renewals,
        saveRenewal,
        activateRenewal,
        requests,
        spendTasks,
        startSpendRequest,
        saveRequest,
        drafts,
        lifecycleTracking,
        recordLifecycleStageStart,
        recordLifecycleStageCompletion,
        saveDraft,
        discardDraft,
        permanentlyDeleteArchivedDraft,
        withdrawContractWorkflow,
        requestSignedWithdrawalReview,
        prices,
        editions,
        saveEdition,
        decidePriceEdition,
        savePrice,
        removePrice,
        slaTargets,
        setSlaTargets,
        library,
        saveClause,
        negotiations,
        saveNegotiation,
        submitNegotiation,
        approvals,
        saveApproval,
        signaturePackets,
        saveSignaturePacket,
        repositoryRecords,
        saveRepositoryRecord,
        closeContract,
        activateContractChange,
        obligations: projectObligations(obligations, repositoryRows(drafts, approvals, signaturePackets, negotiations, repositoryRecords), repositoryRecords),
        saveTrackedObligation,
        deleteTrackedObligation,
        notifications,
        saveNotification,
        markAllNotificationsRead,
        notificationPrefs,
        saveNotificationPref,
        processLog,
        recordProcess,
      }}
    >
      {children}
    </RequestContext.Provider>
  );
}

export function useRequests() {
  const context = useContext(RequestContext);
  if (!context) throw new Error("Requests must be rendered within RequestProvider");
  return context;
}
