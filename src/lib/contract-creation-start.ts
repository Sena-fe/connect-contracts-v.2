import { CONTRACTS, draftTemplateClauses, newAuthoringDraft, TEMPLATES, type AuthoringDraft, type Clause, type ContractType, type DraftContent } from '@/data/contracts';
import { collaborationModelFor } from '@/data/dag-reference-data';

export type ContractCreationStarter =
  | { kind: 'copy'; contractId: string }
  | { kind: 'related'; contractId: string; contractType: ContractType; renewal?: boolean }
  | { kind: 'upload'; file: globalThis.File };

let pendingStarter: ContractCreationStarter | null = null;

export function newRelatedContractDraft(sourceId: string, contractType: ContractType, library: Clause[] = [], renewal = false): AuthoringDraft | null {
  const source = CONTRACTS.find(contract => contract.id === sourceId);
  if (!source) return null;
  const template = TEMPLATES.find(item => item.type === contractType);
  if (!template) return null;
  const addMonths = (value: string, months: number) => {
    if (!value) return value;
    const [year = 1970, month = 1, day = 1] = value.split('-').map(Number);
    const result = new Date(Date.UTC(year, month - 1 + months, 1));
    const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
    result.setUTCDate(Math.min(day, lastDay));
    return result.toISOString().slice(0, 10);
  };
  const end = renewal ? addMonths(source.end, source.renewalTermMonths || 12) : source.end;
  const country = source.country || (/Brazil/i.test(source.legalEntity) ? 'Brazil' : /Germany|Europe/i.test(source.legalEntity) ? 'Germany' : /United Kingdom|UK/i.test(source.legalEntity) ? 'United Kingdom' : /US|United States/i.test(source.legalEntity) ? 'USA' : '');
  const zone = source.zone || (country === 'Brazil' ? 'SAZ' : country === 'USA' || country === 'United States' ? 'NAZ' : country ? 'EUR' : '');
  const id = `D-${Date.now().toString(36).toUpperCase()}`;
  const base = newAuthoringDraft(id, undefined, library);
  const dates = source.start && end ? `${source.start}–${end}` : source.start || end;
  return {
    ...base,
    title: [source.supplier || (source.parentSupplier ? source.parentSupplier : 'New supplier'), contractType, dates, zone].filter(Boolean).join(' · '),
    templateId: template.id,
    supplier: source.supplier,
    entity: source.legalEntity,
    legalEntities: source.legalEntities ?? [source.legalEntity],
    parentId: source.id,
    origin: source.documentOrigin,
    value: String(source.value),
    paymentDays: String(source.paymentTerms),
    currency: source.currency,
    valueBasis: source.dagValueBasis,
    paymentTermMethod: source.paymentTermMethod,
    paymentRunFrequency: source.paymentRunFrequency,
    collaborationModel: (source.collaborationModel ?? collaborationModelFor(country, source.subcategory)) as AuthoringDraft['collaborationModel'],
    parentSupplier: source.parentSupplier ?? '',
    sapOutlineAgreement: Boolean(source.supplier),
    start: source.start,
    end,
    law: source.law,
    category: source.category,
    subcategory: source.subcategory,
    country,
    zone,
    businessUnit: source.businessUnit,
    costCenter: source.costCenter,
    sourcingEvent: source.sourcingEvent,
    businessNeed: source.businessNeed ?? '',
    businessNeedManuallyEdited: Boolean(source.businessNeed),
    personalData: source.gdpr,
    termType: source.termType,
    renewalTermMonths: source.renewalTermMonths || 12,
    terminationNoticeDays: String(source.terminationNoticeDays),
    clauses: draftTemplateClauses(contractType, library),
    sourceName: '',
    status: 'Draft',
    requestId: null,
    owner: source.owner,
    createdBy: source.owner,
    versions: [],
    activity: [renewal ? `Renewal amendment created from ${source.id}; end date extended by ${source.renewalTermMonths || 12} months` : `Linked ${contractType} draft created from ${source.id}; approvals and signatures reset`],
  };
}

export function stageContractCreation(starter: ContractCreationStarter) {
  pendingStarter = starter;
}

export function consumeContractCreation(): ContractCreationStarter | null {
  const starter = pendingStarter;
  pendingStarter = null;
  return starter;
}

let pendingBulkImport: File | null = null;
export type AiCreationFlow = 'creation' | 'supplier-paper' | 'word-redlining';
export type AiCreationContext = {
  draft?: AuthoringDraft;
  sourceDocumentRequested?: boolean;
  createdWithCopilot?: boolean;
  flow?: AiCreationFlow;
  baselineExportId?: string;
  baselineVersion?: number;
  baselineContent?: DraftContent;
};
let pendingAiCreationContext: AiCreationContext | null = null;

export function stageBulkContractImport(file: File) {
  pendingBulkImport = file;
  pendingAiCreationContext = null;
}

export function consumeBulkContractImport() {
  const file = pendingBulkImport;
  pendingBulkImport = null;
  return file;
}

let pendingAiSourceDocument: File | null = null;

export function stageAiSourceDocument(file: File) {
  pendingAiSourceDocument = file;
}

export function consumeAiSourceDocument() {
  const file = pendingAiSourceDocument;
  pendingAiSourceDocument = null;
  return file;
}

export function stageAiCreationContext(context: AiCreationContext) {
  pendingAiCreationContext = context;
}

export function consumeAiCreationContext(): AiCreationContext | null {
  const context = pendingAiCreationContext;
  pendingAiCreationContext = null;
  return context;
}
