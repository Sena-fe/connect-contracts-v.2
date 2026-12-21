import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, CircleAlert, Copy, Download, ExternalLink, FileSpreadsheet, FileText, RotateCw } from 'lucide-react';
import { HandshakeLoader } from '@/components/connect/HandshakeLoader';
import { UploadDropzone } from '@/components/ui/upload-dropzone';
import { BULK_CONTRACT_TEMPLATE_VERSION, COPILOT_URL } from '@/data/ai-contract-creation-instructions';
import { Button } from '@/components/ui/button';
import { Pill, PageHeader } from '@/components/connect/primitives';
import { useRequests } from '@/components/connect/RequestContext';
import { consumeAiCreationContext, consumeAiSourceDocument, consumeBulkContractImport, type AiCreationContext } from '@/lib/contract-creation-start';
import { parseBulkContractWorkbook, type BulkImportIssue, type BulkImportPreview } from '@/lib/bulk-contract-import';
import { draftContent, draftTemplateClauses, newNegotiation, saveDraftVersion, type AuthoringDraft, type DraftContent, type NegotiationSession, type SupplierReviewChange, type WordClauseChange, type WordReturnImport } from '@/data/contracts';
import { pageHead } from '@/lib/meta';
import { usePersona } from '@/components/connect/PersonaContext';
import { canAct } from '@/lib/personas';
import ExcelJS from 'exceljs';
import { TEMPLATES } from '@/data/contracts';
import { COMPLIANCE_QUESTIONS, RISK_MANAGEMENT_QUESTIONS } from '@/data/dag-reference-data';
import { SYSTEM_CLAUSE_IMPORT_FIELDS, SYSTEM_CLAUSE_TEMPLATES } from '@/data/system-clause-templates';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export const Route = createFileRoute('/contract-bulk-import')({
  head: pageHead('Create contract drafts with AI', 'Use the instructions and master data in the latest Connect Contracts workbook with Microsoft Copilot Chat.'),
  validateSearch: (search: Record<string, unknown>): { contractId?: string } => typeof search['contractId'] === 'string' ? { contractId: search['contractId'] } : {},
  component: BulkContractImportPage,
});

type Phase = 'choose' | 'reading' | 'preview' | 'processing' | 'complete' | 'error';
const acceptedFile = (file: File) => file.name.toLocaleLowerCase().endsWith('.xlsx');
const bulkTemplateUrl = `${import.meta.env.BASE_URL}templates/bulk-contract-creation-template.xlsx`;
const COPILOT_PROMPTS = [
  { id: 'single', title: 'Create one contract', subtitle: 'Start with a description and build the draft together.', prompt: 'Help me create one contract draft using the attached current Connect Contracts Excel template. Follow the full AI Instructions sheet, ask me to describe the contract first, propose Scope & Deliverables, adapt selected standard clauses, and complete Pricing Table lines if selected. Ask grouped Compliance and Risk questions. Validate all values against Master Data. Create supported obligations automatically, tell me what you added, and let me ask you to remove any. When required and applicable fields are complete, return the .xlsx automatically.' },
  { id: 'multiple', title: 'Create several contracts', subtitle: 'Turn one description or source into separate drafts.', prompt: 'Help me create multiple contract drafts using the attached current Connect Contracts Excel template. Follow the full AI Instructions sheet, ask me to describe each agreement, and create one Contract Creation row per draft. Validate every selection against Master Data and link Pricing Table lines to the correct row. Create supported obligations automatically, tell me what you added, and let me ask you to remove any. Ask only about essential gaps, then return the completed .xlsx automatically.' },
  { id: 'document', title: 'Create from a document', subtitle: 'Extract facts, then confirm scope and open questions.', prompt: 'Use the attached contract document to prepare a draft in the attached current Connect Contracts Excel template. Follow the full AI Instructions sheet. Extract supported facts, draft Scope & Deliverables, adapt selected standard clauses, and ask focused questions for essential gaps. Create supported obligations automatically, tell me what you added, and let me ask you to remove any. Validate Master Data and dates; return the completed .xlsx when required and applicable data is complete. Do not assume legal approval.' },
  { id: 'clauses', title: 'Review clauses and obligations', subtitle: 'Adapt standards and track recurring commitments.', prompt: 'Help prepare this contract in the attached current Connect Contracts Excel template. Follow the full AI Instructions sheet. Show the standard clause checklist together and adapt only selected standard wording; do not duplicate standard clauses as custom. Review scope and clauses for real recurring commitments. Create the supported obligations directly in the workbook and tell me what you added; I can ask you to remove any. Infer due dates, responsible party and priority from the agreement when supported, and ask only for essential missing information such as an accountable owner email. Ask grouped Compliance and Risk questions. Return the completed .xlsx automatically when required and applicable information is confirmed.' },
  { id: 'update', title: 'Update an existing draft', subtitle: 'Continue the prefilled row without losing its details.', prompt: 'Help me update the existing contract represented by the prefilled row in the attached current Connect Contracts Excel template. Follow the full AI Instructions sheet and preserve values unless I ask to change them. Do not set a contract name; Connect generates it. Create supported obligations automatically, tell me what you added, and let me ask you to remove any. Ask focused questions only for essential missing details, validate Master Data, and return the updated .xlsx automatically when complete.' },
];
const SUPPLIER_PAPER_PROMPT = {
  id: 'supplier-paper', title: 'Extract a Supplier Paper', subtitle: 'Compare the attached supplier contract with the prefilled Connect workbook.',
  prompt: 'Use the attached Supplier Paper as the source document and the prefilled Connect Contracts workbook as the system baseline. Follow the workbook’s AI Instructions and Possible Errors sheet. Extract only supported facts, update the structured setup, spend, dates, payment term and other available fields, and fill legal entities only when the document clearly identifies them. Keep existing clause names exact. Adapt each existing clause to match the Supplier Paper; if absent, write exactly Removed in its Text cell, including required clauses (Connect will flag the Legal deviation). Do not duplicate listed standard clauses as custom. Add only genuinely new supplier provisions as Custom Clauses. Detect real recurring commitments and create supported obligations directly in the workbook without asking for approval one by one. Infer the first due date from the effective date and cadence, responsible party from the clause, and priority from urgency and risk. Use an accountable-owner email only when stated or clearly identified; ask for it if essential and unavailable. Tell the user what you created and that they can ask you to remove any obligation. Check every item in Possible Errors before returning the completed workbook.'
};
const WORD_REDLINING_PROMPT = {
  id: 'word-redlining', title: 'Compare a returned Word document', subtitle: 'Compare the attached revision with the selected Connect version.',
  prompt: 'Compare the attached supplier-revised Word document with the baseline values and clauses already filled into this Connect Contracts workbook. The workbook represents the selected version sent to the supplier. Follow its AI Instructions and Possible Errors sheet. Keep clause names exact, preserve unchanged values, and update only fields or clause wording changed in the returned document. For a removed clause, write exactly Removed in its Text cell. Adapt existing standard clause rows (including Payment Terms, Rebate, spend-related and Legal clauses); do not duplicate standard clauses as custom. Put genuinely new wording in a new Custom Clause Name/Text pair. Update structured fields (spend and currency, dates, payment term, due-date basis and payment-run frequency) wherever supported; report ambiguous changes instead of guessing. Detect real recurring commitments and create supported obligations directly in the workbook without asking for approval one by one. Infer first due date from effective date and cadence, responsible party from the clause, and priority from urgency and risk. Use an owner email only when supported; ask if essential and unavailable. Tell the user what you created and that they may ask you to remove any. Before returning the workbook, check Possible Errors and verify every changed clause is represented once.'
};

function BulkContractImportPage() {
  const navigate = useNavigate();
  const { saveDraft, saveNegotiation, negotiations, drafts } = useRequests();
  const search = Route.useSearch();
  const { persona } = usePersona();
  const inputRef = useRef<HTMLInputElement>(null);
  const initializedRef = useRef(false);
  const [phase, setPhase] = useState<Phase>('choose');
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<BulkImportPreview | null>(null);
  const [fatalError, setFatalError] = useState('');
  const [createdDrafts, setCreatedDrafts] = useState<AuthoringDraft[]>([]);
  const [processingIndex, setProcessingIndex] = useState(0);
  const [sourceDocument, setSourceDocument] = useState<File | null>(null);
  const [aiContext, setAiContext] = useState<AiCreationContext | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState<string | null>(null);
  const hasBlockingIssues = Boolean(preview?.issues.some(issue => issue.severity !== 'warning') || (aiContext?.draft && preview && preview.drafts.length !== 1));
  const issueCount = preview?.issues.filter(issue => issue.severity !== 'warning').length ?? 0;
  const specializedPrompt = aiContext?.flow === 'supplier-paper' ? SUPPLIER_PAPER_PROMPT : aiContext?.flow === 'word-redlining' ? WORD_REDLINING_PROMPT : null;
  const activePrompts = specializedPrompt ? [specializedPrompt] : COPILOT_PROMPTS;

  async function readFile(file: File, context: AiCreationContext | null = aiContext) {
    setFileName(file.name);
    setPreview(null);
    setCreatedDrafts([]);
    setFatalError('');
    if (!acceptedFile(file)) {
      setFatalError('Upload the .xlsx template. CSV and legacy .xls files are not supported.');
      setPhase('error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFatalError('This workbook is over 10 MB. Remove unused images or extra rows and try again.');
      setPhase('error');
      return;
    }
    setPhase('reading');
    try {
      const result = await parseBulkContractWorkbook(file, {
        canCreateCustomClauses: canAct(persona, 'clause.edit'),
        createdWithCopilot: Boolean(context?.createdWithCopilot),
        ...(context?.draft && context.flow !== 'creation' ? { existingDraft: context.draft, allowClauseUpdates: true } : {}),
      });
      setPreview(result);
      setPhase('preview');
    } catch {
      setFatalError('We could not read this workbook. Check that it is a valid .xlsx file based on the current template.');
      setPhase('error');
    }
  }

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    const context = consumeAiCreationContext();
    if (context) {
      setAiContext(context);
    } else if (search.contractId) {
      const matchingDraft = drafts.find(draft => draft.id === search.contractId);
      if (matchingDraft) setAiContext({ draft: matchingDraft });
    }
    const stagedFile = consumeBulkContractImport();
    if (stagedFile) void readFile(stagedFile, context);
    const stagedDocument = consumeAiSourceDocument();
    if (stagedDocument) setSourceDocument(stagedDocument);
    // A staged browser File is intentionally consumed once for this route.
    // The context and staged files belong to this route entry and are consumed once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.currentTarget.value = '';
    if (selected) void readFile(selected);
  }
  function openCopilot() {
    window.open(COPILOT_URL, '_blank', 'noopener,noreferrer');
  }
  async function copyCopilotPrompt(prompt: typeof COPILOT_PROMPTS[number]) {
    try {
      await navigator.clipboard.writeText(prompt.prompt);
      setCopiedPrompt(prompt.id);
      window.setTimeout(() => setCopiedPrompt(current => current === prompt.id ? null : current), 2200);
    } catch {
      setFatalError('Could not copy the prompt. Check clipboard access and try again.');
    }
  }

  async function downloadCurrentTemplate() {
    if (!aiContext?.draft) return;
    try {
      const response = await fetch(bulkTemplateUrl);
      if (!response.ok) throw new Error('Template unavailable');
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await response.arrayBuffer());
      const sheet = workbook.getWorksheet('Contract Creation');
      if (!sheet) throw new Error('Template sheet missing');
      const draft = aiContext.baselineContent ? { ...aiContext.draft, ...aiContext.baselineContent, id: aiContext.draft.id } as AuthoringDraft : aiContext.draft;
      const type = TEMPLATES.find(template => template.id === draft.templateId)?.type ?? 'MSA';
      const values: Record<string, string | number> = {
        'Contract Type': type,
        'Document Source': draft.origin === 'Supplier paper' ? 'Supplier paper' : 'Buyer template',
        'NDA Direction': draft.ndaDirection ?? '',
        'Parent Agreement CWID': draft.parentId ?? '',
        'Category': draft.category ?? '',
        'Subcategory': draft.subcategory ?? '',
        'Zone': draft.zone ?? '',
        'Country': draft.country ?? '',
        'Collaboration Model': draft.collaborationModel ?? '',
        'Agreement Coverage': draft.sapOutlineAgreement ? 'Direct Buying' : 'Framework',
        'Business Owner Email': draft.businessOwnerEmail ?? '',
        'Business Need': draft.businessNeed ?? '',
        'Scope & Deliverables': draft.scope ?? '',
        'Buyer Legal Entity 1': (draft.legalEntities ?? (draft.entity ? [draft.entity] : []))[0] ?? '',
        'Buyer Legal Entity 2': (draft.legalEntities ?? [])[1] ?? '',
        'Buyer Legal Entity 3': (draft.legalEntities ?? [])[2] ?? '',
        'Notice Deadline': draft.end && draft.terminationNoticeDays ? new Date(Date.parse(`${draft.end}T00:00:00Z`) - Number(draft.terminationNoticeDays) * 86400000).toISOString().slice(0, 10) : '',
        'Required Signature Date': draft.requiredSignatureDate ?? '',
        'Extension Option': draft.extensionOption ? 'Yes' : 'No',
        'Extension Duration (months)': draft.extensionOption ? draft.extensionMonths ?? '' : '',
        'Effective Date': draft.start,
        'Duration (months)': draft.start && draft.end ? Math.max(1, (new Date(`${draft.end}T00:00:00Z`).getUTCFullYear() - new Date(`${draft.start}T00:00:00Z`).getUTCFullYear()) * 12 + new Date(`${draft.end}T00:00:00Z`).getUTCMonth() - new Date(`${draft.start}T00:00:00Z`).getUTCMonth()) : '',
        'End Date': draft.end,
        'Spend Amount': draft.value,
        'Currency': draft.currency ?? 'USD',
        'Spend Basis': draft.valueBasis ?? '',
        'No Committed Value': draft.noCommittedValue ? 'Yes' : 'No',
        'Payment Term (days)': draft.paymentDays ?? '',
        'Payment Due Date Basis': draft.paymentTermMethod ?? '',
        'Payment Run Frequency': draft.paymentRunFrequency ?? '',
      };
      COMPLIANCE_QUESTIONS.forEach((question, index) => { values[`C${String(index + 1).padStart(2, '0')}`] = draft.complianceAnswers?.[question.id] ?? ''; });
      RISK_MANAGEMENT_QUESTIONS.forEach((_, index) => { const answer = draft.riskAnswers?.[`risk-${index + 1}`]; values[`R${String(index + 1).padStart(2, '0')}`] = answer === '1' ? 'Yes' : answer === '0.5' ? 'Partly' : answer === '0' ? 'No' : ''; });
      SYSTEM_CLAUSE_IMPORT_FIELDS.forEach(field => {
        const standardName = field.key === 'Rebate' || field.key === 'Pricing Table' ? field.key : SYSTEM_CLAUSE_TEMPLATES[field.key]?.name;
        const clause = draft.clauses.find(item => item.name.toLocaleLowerCase() === (standardName ?? field.key).toLocaleLowerCase());
        const included = field.key === 'Pricing Table' ? Boolean(draft.pricingVolume) : field.key === 'Rebate' ? Boolean(clause || draft.rebateTerms) : Boolean(clause);
        values[field.header] = included ? 'Yes' : 'No';
        if (field.key === 'Rebate' && clause) values['Rebate Clause Text'] = clause.text;
        if (standardName && standardName !== 'Rebate' && standardName !== 'Pricing Table' && clause) values[`${standardName} Clause Text`] = clause.text;
      });
      const clauseSlots = aiContext.flow === 'supplier-paper' || aiContext.flow === 'word-redlining'
        ? draft.clauses.filter(clause => clause.name !== 'Scope and Deliverables')
        : draft.clauses.filter(clause => clause.position === 'Custom' && !SYSTEM_CLAUSE_IMPORT_FIELDS.some(field => field.key.toLocaleLowerCase() === clause.name.toLocaleLowerCase()) && clause.name !== 'Scope and Deliverables');
      clauseSlots.forEach((clause, index) => {
        values[`Custom Clause ${index + 1} Name`] = clause.name;
        values[`Custom Clause ${index + 1} Text`] = clause.text;
      });
      draft.obligationSuggestions?.slice(0, 5).forEach((obligation, index) => {
        const slot = index + 1;
        values[`Obligation ${slot} Type`] = obligation.type;
        values[`Obligation ${slot} Commitment`] = obligation.detail;
        values[`Obligation ${slot} Source Clause`] = obligation.clauseName ?? '';
        values[`Obligation ${slot} Responsible Party`] = obligation.party;
        values[`Obligation ${slot} Accountable Owner`] = obligation.owner ?? '';
        values[`Obligation ${slot} Frequency`] = obligation.frequency;
        values[`Obligation ${slot} Due Date`] = obligation.due;
        values[`Obligation ${slot} Priority`] = obligation.priority;
      });
      const headers = new Map<string, number>();
      sheet.getRow(3).eachCell((cell, column) => headers.set(String(cell.value ?? '').trim(), column));
      const slotCount = clauseSlots.length;
      for (let index = 3; index <= slotCount; index += 1) {
        const nameHeader = `Custom Clause ${index} Name`;
        const textHeader = `Custom Clause ${index} Text`;
        if (headers.has(nameHeader) && headers.has(textHeader)) continue;
        const nameColumn = sheet.getRow(3).cellCount + 1;
        const nameCell = sheet.getRow(3).getCell(nameColumn);
        nameCell.value = nameHeader;
        nameCell.style = { ...sheet.getRow(3).getCell(Math.max(1, headers.get('Custom Clause 1 Name') ?? 1)).style };
        const textCell = sheet.getRow(3).getCell(nameColumn + 1);
        textCell.value = textHeader;
        textCell.style = { ...sheet.getRow(3).getCell(Math.max(1, headers.get('Custom Clause 1 Text') ?? 1)).style };
        sheet.getRow(2).getCell(nameColumn).value = 'For this contract update, keep the clause name exact. Write Removed in Text only when the clause is absent from the source document.';
        sheet.getRow(2).getCell(nameColumn + 1).value = 'Use exact text Removed to remove a clause; otherwise enter the complete wording.';
        headers.set(nameHeader, nameColumn);
        headers.set(textHeader, nameColumn + 1);
      }
      for (const [header, value] of Object.entries(values)) {
        const column = headers.get(header);
        if (column) sheet.getRow(4).getCell(column).value = value;
      }
      sheet.getRow(4).commit();
      const pricingSheet = workbook.getWorksheet('Pricing Table');
      if (pricingSheet && draft.pricingVolume) {
        const pricingHeaders = new Map<string, number>();
        pricingSheet.getRow(3).eachCell((cell, column) => pricingHeaders.set(String(cell.value ?? '').trim(), column));
        const columnIds = ['item', 'description', 'unit', 'currency', 'price', 'volume', 'notes'];
        const outputNames = ['Line Item', 'Description', 'Unit', 'Currency', 'Unit Price', 'Volume', 'Notes'];
        draft.pricingVolume.rows.forEach((line, index) => {
          const row = pricingSheet.getRow(index + 4);
          const rowValues: Record<string, string | number> = { 'Contract Creation Row': 4 };
          columnIds.forEach((id, columnIndex) => { const sourceIndex = draft.pricingVolume!.columns.findIndex(column => column.id === id); rowValues[outputNames[columnIndex]!] = sourceIndex >= 0 ? line[sourceIndex] ?? '' : ''; });
          for (const [header, value] of Object.entries(rowValues)) { const column = pricingHeaders.get(header); if (column) row.getCell(column).value = value; }
        });
      }
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const href = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = href;
      anchor.download = `Connect-Contracts-${draft.id}${aiContext.flow === 'word-redlining' ? '-redline' : aiContext.flow === 'supplier-paper' ? '-supplier-paper' : ''}.xlsx`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch {
      setFatalError('We could not prepare the filled template. Try downloading the blank template and add the details again.');
    }
  }

  async function createDrafts() {
    if (!preview?.drafts.length || hasBlockingIssues) return;
    setPhase('processing');
    setProcessingIndex(0);
    await new Promise(resolve => window.setTimeout(resolve, 650));
    if (aiContext?.draft) {
      const imported = preview.drafts[0];
      if (!imported || preview.drafts.length !== 1) { setFatalError('This file must contain exactly one contract row to update the current draft.'); setPhase('error'); return; }
      const base = aiContext.draft;
      const baseClauses = aiContext.flow === 'supplier-paper' || aiContext.flow === 'word-redlining'
        ? imported.clauses
        : [...base.clauses];
      if (aiContext.flow !== 'supplier-paper' && aiContext.flow !== 'word-redlining') {
        for (const incoming of imported.clauses) {
          const existingIndex = baseClauses.findIndex(clause => clause.name.toLocaleLowerCase() === incoming.name.toLocaleLowerCase());
          if (incoming.name.toLocaleLowerCase() === 'rebate' && existingIndex >= 0) baseClauses[existingIndex] = { ...baseClauses[existingIndex]!, text: incoming.text };
          else if (existingIndex < 0) baseClauses.push(incoming);
        }
      }
      const updated: AuthoringDraft = {
        ...base,
        title: base.title,
        templateId: base.origin === 'No contract' ? base.templateId : imported.templateId,
        origin: base.origin,
        value: imported.value,
        currency: imported.currency ?? base.currency ?? 'USD',
        ...(imported.valueBasis ? { valueBasis: imported.valueBasis } : {}),
        noCommittedValue: imported.noCommittedValue ?? base.noCommittedValue ?? false,
        spendReviewed: imported.spendReviewed ?? base.spendReviewed ?? false,
        start: imported.start,
        end: imported.end,
        paymentDays: imported.paymentDays,
        ...(imported.paymentTermMethod ? { paymentTermMethod: imported.paymentTermMethod } : {}),
        ...(imported.paymentRunFrequency ? { paymentRunFrequency: imported.paymentRunFrequency } : {}),
        ...(imported.paymentTermsClause ? { paymentTermsClause: imported.paymentTermsClause } : {}),
        parentId: imported.parentId || base.parentId,
        category: imported.category ?? base.category ?? '',
        subcategory: imported.subcategory ?? base.subcategory ?? '',
        zone: imported.zone ?? base.zone ?? '',
        country: imported.country ?? base.country ?? '',
        ...(imported.collaborationModel ? { collaborationModel: imported.collaborationModel } : {}),
        ...(imported.ndaDirection ? { ndaDirection: imported.ndaDirection } : {}),
        ...(imported.legalEntities?.length ? { legalEntities: imported.legalEntities, entity: imported.legalEntities[0] ?? base.entity } : {}),
        ...(imported.businessOwnerEmail ? { businessOwnerEmail: imported.businessOwnerEmail, businessOwnerName: imported.businessOwnerName, businessOwners: imported.businessOwners } : {}),
        ...(imported.businessNeed ? { businessNeed: imported.businessNeed } : {}),
        requiredSignatureDate: imported.requiredSignatureDate || base.requiredSignatureDate || '',
        terminationNoticeDays: imported.terminationNoticeDays || base.terminationNoticeDays || '',
        extensionOption: imported.extensionOption ?? base.extensionOption ?? false,
        extensionDurationDefined: imported.extensionDurationDefined ?? base.extensionDurationDefined ?? false,
        extensionMonths: imported.extensionMonths ?? base.extensionMonths ?? null,
        complianceAnswers: imported.complianceAnswers ?? base.complianceAnswers ?? {},
        riskAnswers: imported.riskAnswers ?? base.riskAnswers ?? {},
        obligationSuggestions: imported.obligationSuggestions ?? base.obligationSuggestions ?? [],
        ...(aiContext.flow === 'supplier-paper' || aiContext.flow === 'word-redlining'
          ? { rebateTerms: imported.rebateTerms, pricingVolume: imported.pricingVolume }
          : { ...(imported.rebateTerms ? { rebateTerms: imported.rebateTerms } : {}), ...(imported.pricingVolume ? { pricingVolume: imported.pricingVolume } : {}) }),
        clauses: baseClauses,
        activity: [`${aiContext.flow === 'supplier-paper' ? 'Supplier Paper extracted with Copilot' : aiContext.flow === 'word-redlining' ? 'Supplier Word changes reconciled with Copilot' : 'Updated from AI-assisted Excel'} · CW ${base.id}`, ...base.activity],
      };
      let saved = updated;
      if (aiContext.flow === 'word-redlining') {
        const baseline = aiContext.baselineContent ?? draftContent(base);
        const importId = `word-return-${base.id}-${Date.now()}`;
        const changes: WordClauseChange[] = [];
        const normalizeName = (name: string) => name.trim().toLocaleLowerCase().replace(/\s+/g, ' ');
        const beforeByName = new Map(baseline.clauses.map(clause => [normalizeName(clause.name), clause]));
        const afterByName = new Map(updated.clauses.map(clause => [normalizeName(clause.name), clause]));
        if (baseline.scope !== updated.scope) changes.push({ id: 'ai-scope', kind: 'Modified', clauseId: 'scope', clauseName: 'Scope & Deliverables', originalText: baseline.scope, proposedText: updated.scope, resolution: 'Pending', owner: 'Buyer' });
        for (const name of new Set([...beforeByName.keys(), ...afterByName.keys()])) {
          const before = beforeByName.get(name);
          const after = afterByName.get(name);
          if (before?.text === after?.text) continue;
          const clauseName = after?.name ?? before?.name ?? 'Custom clause';
          const legal = Boolean(before?.position === 'Standard' || before?.position === 'Fallback' || draftTemplateClauses(base.templateId).some(clause => normalizeName(clause.name) === name));
          const clauseId = after?.id ?? before?.id;
          changes.push({ id: `ai-clause-${changes.length + 1}`, kind: !before ? 'Added' : !after ? 'Removed' : 'Modified', ...(clauseId ? { clauseId } : {}), clauseName, originalText: before?.text ?? '', proposedText: after?.text ?? '', resolution: 'Pending', ...(legal ? { owner: 'Legal' as const } : { owner: 'Buyer' as const }) });
        }
        const addFieldChange = (field: NonNullable<WordClauseChange['structuredField']>, label: string, before: unknown, after: unknown) => {
          const oldValue = String(before ?? ''); const newValue = String(after ?? '');
          if (oldValue === newValue) return;
          changes.push({ id: `ai-field-${field}-${changes.length + 1}`, kind: 'Modified', clauseId: field === 'paymentDays' || field === 'paymentTermMethod' || field === 'paymentRunFrequency' ? 'payment-terms' : `field-${field}`, clauseName: label, originalText: oldValue || 'Not set', proposedText: newValue || 'Not set', structuredField: field, structuredValue: newValue, resolution: 'Pending', owner: 'Buyer' });
        };
        addFieldChange('value', 'Contract Spend', baseline.value, updated.value);
        addFieldChange('currency', 'Currency', baseline.currency, updated.currency);
        addFieldChange('valueBasis', 'Spend basis', baseline.valueBasis, updated.valueBasis);
        addFieldChange('effectiveDate', 'Effective Date', baseline.start, updated.start);
        addFieldChange('endDate', 'End Date', baseline.end, updated.end);
        addFieldChange('paymentDays', 'Payment term', baseline.paymentDays, updated.paymentDays);
        addFieldChange('paymentTermMethod', 'Payment due date basis', baseline.paymentTermMethod, updated.paymentTermMethod);
        addFieldChange('paymentRunFrequency', 'Payment run frequency', baseline.paymentRunFrequency, updated.paymentRunFrequency);
        addFieldChange('paymentStructure', 'Payment structure', baseline.paymentTiers?.mode ?? 'single-term', updated.paymentTiers?.mode ?? 'single-term');
        const serializePaymentTiers = (tiers: DraftContent['paymentTiers']) => tiers ? `mode=${tiers.mode}; ${tiers.tiers.map(tier => `${tier.label} | ${tier.percent} | ${tier.days}`).join('; ')}` : '';
        addFieldChange('paymentTiers', 'Payment schedule', serializePaymentTiers(baseline.paymentTiers), serializePaymentTiers(updated.paymentTiers));
        addFieldChange('termType', 'Term type', baseline.termType, updated.termType);
        addFieldChange('renewalTermMonths', 'Renewal term', baseline.renewalTermMonths, updated.renewalTermMonths);
        addFieldChange('renewalLimit', 'Renewal limit', baseline.renewalLimit, updated.renewalLimit);
        addFieldChange('terminationNoticeDays', 'Termination notice', baseline.terminationNoticeDays, updated.terminationNoticeDays);
        addFieldChange('law', 'Governing law', baseline.law, updated.law);
        addFieldChange('legalEntities', 'Buyer legal entities', (baseline.legalEntities ?? []).join(', ') || baseline.entity, (updated.legalEntities ?? []).join(', ') || updated.entity);
        addFieldChange('parentId', 'Parent Agreement CWID', baseline.parentId, updated.parentId);
        const importedReturn: WordReturnImport = { id: importId, fileName: sourceDocument?.name ?? 'Supplier revised Word document', uploadedAt: new Date().toISOString(), baselineExportId: aiContext.baselineExportId ?? 'selected-connect-version', changes, status: 'Needs review' };
        const existingSession = negotiations.find(item => item.id === base.id);
        const recipients = base.supplierReviewers?.length ? base.supplierReviewers : existingSession?.supplierReview?.recipients.length ? existingSession.supplierReview.recipients : [{ id: `word-supplier-${base.id}`, name: 'Supplier reviewer', role: 'Supplier reviewer', email: 'supplier@example.com', status: 'Submitted' as const }];
        const reviewer = recipients[0]!;
        const round = (existingSession?.supplierReview?.round ?? 0) + 1;
        const reviewChanges = changes.map(change => {
          const structuredField = change.structuredField;
          const termKey: SupplierReviewChange['termKey'] = structuredField === 'value' ? 'value' : structuredField === 'effectiveDate' ? 'effectiveDate' : structuredField === 'endDate' ? 'endDate' : undefined;
          return { id: `${round}-${reviewer.id}-${change.id}`, round, clauseId: change.clauseId ?? change.id, clauseName: change.clauseName, reviewerId: reviewer.id, reviewerName: reviewer.name, kind: change.kind === 'Modified' ? 'Edit' as const : change.kind === 'Removed' ? 'Remove' as const : 'Add' as const, original: change.originalText, proposed: change.proposedText, comment: `Copilot-assisted Word review · compared with selected Connect version`, status: change.owner === 'Legal' ? 'Legal review' as const : 'Needs buyer' as const, sourceWordImportId: importId, sourceWordChangeId: change.id, ...(change.owner === 'Legal' ? { assignedTo: 'Legal' as const, assignmentStatus: 'Open' as const } : {}), ...(structuredField ? { structuredField } : {}), ...(change.structuredValue !== undefined ? { structuredValue: change.structuredValue } : {}), ...(termKey ? { target: 'Term' as const, termKey } : {}) };
        });
        const sessionBase: NegotiationSession = existingSession ?? newNegotiation(base);
        const sessionClauses = sessionBase.clauses.map(clause => {
          const change = changes.find(item => item.clauseId === clause.id || normalizeName(item.clauseName) === normalizeName(clause.name));
          return change ? { ...clause, proposed: change.proposedText, resolved: '', decision: 'Pending' as const } : clause;
        });
        for (const change of changes.filter(item => item.kind === 'Added')) if (!sessionClauses.some(clause => normalizeName(clause.name) === normalizeName(change.clauseName))) sessionClauses.push({ id: change.clauseId ?? change.id, name: change.clauseName, original: '', proposed: change.proposedText, resolved: '', decision: 'Pending', risk: null, guidance: 'New clause imported from supplier Word', comments: [] });
        const nextSession: NegotiationSession = { ...sessionBase, title: base.title, supplier: base.supplier, value: Number(base.value) || 0, status: 'Buyer review', round, clauses: sessionClauses, activity: [`Supplier returned ${importedReturn.fileName} · Copilot compared it with Connect v${aiContext.baselineVersion ?? 'selected'}`, ...sessionBase.activity], supplierReview: { phase: 'Buyer review', inviteActive: true, round, closed: false, recipients: recipients.map(person => ({ ...person, status: 'Submitted' })), changes: reviewChanges, comments: [], activity: [`Supplier returned ${importedReturn.fileName} · Copilot-assisted comparison`] } };
        saved = saveDraftVersion({ ...updated, wordRedlining: { ...(base.wordRedlining ?? { exports: [], imports: [] }), imports: [...(base.wordRedlining?.imports ?? []), importedReturn], externalCopyOutstanding: false } }, 'Copilot-assisted supplier Word review imported');
        saveNegotiation(nextSession);
      } else if (aiContext.flow === 'supplier-paper') {
        saved = { ...updated, legalPreReviewNotRequired: false, legalPreReviewSkipped: false };
      }
      saveDraft(saved);
      setCreatedDrafts([saved]);
      setProcessingIndex(1);
      setPhase('complete');
      return;
    }
    for (let index = 0; index < preview.drafts.length; index += 1) {
      const draft = preview.drafts[index];
      if (!draft) continue;
      saveDraft(draft);
      setProcessingIndex(index + 1);
      if (preview.drafts.length <= 8 || index % 20 === 19) await new Promise(resolve => window.setTimeout(resolve, preview.drafts.length <= 8 ? 80 : 12));
    }
    setCreatedDrafts(preview.drafts);
    setPhase('complete');
  }

  function openDraft(draft: AuthoringDraft) {
    const nextStep = aiContext?.flow === 'word-redlining' || aiContext?.flow === 'supplier-paper' ? 'review' : 'authoring';
    const url = `${import.meta.env.BASE_URL}contract-creation?contractId=${encodeURIComponent(draft.id)}&step=${nextStep}`;
    window.open(url, '_blank');
  }

  const issueGroups = useMemo(() => {
    const map = new Map<string, BulkImportIssue[]>();
    for (const issue of preview?.issues ?? []) {
      const key = `${issue.sheet ?? 'Contract Creation'}:${issue.row}`;
      map.set(key, [...(map.get(key) ?? []), issue]);
    }
    return [...map.entries()];
  }, [preview]);

  return <main className="mx-auto min-h-[calc(100vh-5rem)] w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
    <Button variant="ghost" size="small" onClick={() => aiContext?.draft ? void navigate({ to: '/contract-creation', search: { contractId: aiContext.draft.id, step: aiContext.flow === 'word-redlining' ? 'review' : 'authoring' } }) : void navigate({ to: '/repository' })} className="mb-4 -ml-2"><ArrowLeft className="size-4" />{aiContext?.draft ? 'Back to this contract' : 'Back to Contracts'}</Button>
    <PageHeader title={aiContext?.flow === 'supplier-paper' ? 'Fill a Supplier Paper with Copilot' : aiContext?.flow === 'word-redlining' ? 'Review a returned Word file' : aiContext?.draft ? 'Update this contract with Copilot' : 'Create a contract with Copilot'} description={aiContext?.flow === 'supplier-paper' ? `Fill the workbook for ${aiContext.draft?.id}, then bring it back here.` : aiContext?.flow === 'word-redlining' ? `Update ${aiContext.draft?.id} using the selected Connect version and the supplier’s Word file.` : aiContext?.draft ? `Update ${aiContext.draft.id} with Copilot, then bring the workbook back here.` : 'Use the workbook and Copilot to prepare your contract draft.'} />

    {phase === 'choose' && <section className="mt-7 overflow-hidden rounded-xl border bg-background">
      <div className="grid lg:grid-cols-[.82fr_1.18fr]">
        <section aria-labelledby="ai-creation-hero-title" className="flex min-h-[470px] flex-col items-center bg-amber-100 px-6 py-7 text-center dark:bg-amber-950/35 sm:min-h-[520px] lg:min-h-full lg:px-8">
          <span className="rounded-full border border-amber-900/15 bg-white/70 px-3 py-1 text-xs font-semibold text-amber-950 dark:border-amber-100/20 dark:bg-black/20 dark:text-amber-100">AI Assisted</span>
          <h2 id="ai-creation-hero-title" className="mt-4 max-w-sm text-2xl font-semibold leading-tight text-amber-950 dark:text-amber-50">Your Next Contract Starts Here</h2>
          <img src={`${import.meta.env.BASE_URL}illustrations/ai-contract-creation.png`} alt="Two colleagues use AI to prepare a contract in Excel." className="mt-5 w-full max-w-[520px] flex-1 object-contain" />
        </section>
        <div className="space-y-6 p-5 sm:p-7">
          <div><h2 className="text-lg font-semibold">{aiContext?.flow === 'supplier-paper' ? 'Use Copilot to fill the workbook' : aiContext?.flow === 'word-redlining' ? 'Use Copilot to compare both versions' : 'Three steps to prepare your draft'}</h2><p className="mt-1 text-sm text-muted-foreground">{aiContext?.flow === 'word-redlining' ? 'Attach the selected Connect version and the supplier’s revised Word file.' : aiContext?.flow === 'supplier-paper' ? 'Attach the workbook and the Supplier Paper in Copilot.' : 'Download the workbook, ask Copilot to fill it in, then upload it here.'}</p></div>
          {sourceDocument && <div className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2 text-sm"><FileText className="size-4 shrink-0 text-muted-foreground"/><span className="min-w-0 truncate">Attach this document in Copilot too: <strong>{sourceDocument.name}</strong></span></div>}
          <div className="space-y-5">
            <div className="flex items-start gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">1</span><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">{aiContext?.flow === 'supplier-paper' ? 'Download the filled template' : aiContext?.flow === 'word-redlining' ? 'Download the selected version' : 'Download the Excel template'}</h3><p className="mt-0.5 text-xs text-muted-foreground">{aiContext?.flow === 'word-redlining' ? `Connect v${aiContext.baselineVersion ?? ''} is your comparison copy.` : aiContext?.draft ? 'Your current contract details are already filled in.' : 'The workbook includes the fields and instructions Copilot needs.'}</p>{!aiContext?.draft && <p className="mt-1 text-[11px] text-muted-foreground">Template version {BULK_CONTRACT_TEMPLATE_VERSION}</p>}<Button className="mt-2" size="small" variant="outline" onClick={() => aiContext?.draft ? void downloadCurrentTemplate() : undefined} asChild={aiContext?.draft ? false : true}>{aiContext?.draft ? <><Download className="size-4"/>Download filled template</> : <a href={bulkTemplateUrl} download><Download className="size-4"/>Download template</a>}</Button></div></div>
            <div className="flex items-start gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">2</span><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">Copy the prompt and open Copilot</h3><p className="mt-0.5 text-xs leading-5 text-muted-foreground">{aiContext?.flow === 'supplier-paper' ? 'In Copilot, attach both the Excel template and the Supplier Paper. Paste the prompt so Copilot can fill in the contract.' : aiContext?.flow === 'word-redlining' ? 'In Copilot, attach both the Excel template and the supplier’s revised Word file. Paste the prompt to compare them.' : 'Copy a prompt, open Copilot, and attach the Excel file. For a document-based draft, attach that document too.'}</p><div className="mt-2 flex flex-wrap gap-2">{specializedPrompt ? <Button type="button" size="small" variant={copiedPrompt === specializedPrompt.id ? 'secondary' : 'outline'} onClick={() => void copyCopilotPrompt(specializedPrompt)}>{copiedPrompt === specializedPrompt.id ? <><Check className="size-4"/>Prompt copied</> : <><Copy className="size-4"/>Copy the prompt</>}</Button> : <Popover><PopoverTrigger asChild><Button type="button" size="small" variant="outline"><Copy className="size-4"/>Choose and copy a prompt</Button></PopoverTrigger><PopoverContent align="start" side="bottom" className="w-[min(28rem,calc(100vw-2rem))] p-0"><div className="border-b px-4 py-3"><h3 className="text-sm font-semibold">Choose a prompt for Copilot</h3><p className="mt-1 text-xs text-muted-foreground">Copy it, then paste it into Copilot Chat.</p></div><div className="max-h-[min(65vh,28rem)] overflow-y-auto p-2">{activePrompts.map(prompt => <div key={prompt.id} className="flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-muted/50"><div className="min-w-0 flex-1"><p className="text-sm font-medium">{prompt.title}</p><p className="mt-0.5 text-xs leading-4 text-muted-foreground">{prompt.subtitle}</p></div><Button type="button" size="xSmall" variant={copiedPrompt === prompt.id ? 'secondary' : 'tertiary'} className="shrink-0 shadow-none" onClick={() => void copyCopilotPrompt(prompt)}>{copiedPrompt === prompt.id ? <><Check className="size-3.5"/>Copied</> : <><Copy className="size-3.5"/>Copy</>}</Button></div>)}</div></PopoverContent></Popover>}<Button type="button" size="small" variant="secondary" onClick={openCopilot}><ExternalLink className="size-4"/>Open Copilot<ArrowRight className="size-3.5"/></Button></div></div></div>
            <div className="flex items-start gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">3</span><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">Bring back the completed Excel file</h3><p className="mb-2 mt-0.5 text-xs text-muted-foreground">Upload Copilot’s completed workbook to update this contract.</p><UploadDropzone ariaLabel="Upload the Excel file generated by Copilot" title="Choose the generated .xlsx file" description="or drag and drop it here" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" multiple={false} onFiles={files => { const selected = files?.[0]; if (selected) void readFile(selected); }} /><input ref={inputRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={handleFile} /></div></div>
          </div>
          {fatalError && <p role="alert" className="text-sm text-destructive">{fatalError}</p>}
          {aiContext?.draft && <p className="text-xs text-muted-foreground">This file will update <strong className="font-medium text-foreground">{aiContext.draft.id}</strong>, not create another contract.</p>}
        </div>
      </div>
    </section>}

    {phase === 'reading' && <section role="status" className="mt-8 flex min-h-72 items-center justify-center rounded-lg border bg-background"><HandshakeLoader size="lg" label="Reading your contract rows…" caption /></section>}

    {phase === 'error' && <section className="mt-8 rounded-lg border border-destructive/40 bg-background p-6"><div className="flex items-start gap-3"><CircleAlert className="mt-0.5 size-5 text-destructive" /><div><h2 className="font-semibold">This file could not be imported</h2><p className="mt-1 text-sm text-muted-foreground">{fatalError}</p></div></div><div className="mt-5 flex gap-3"><Button onClick={() => inputRef.current?.click()}>Choose another file</Button><Button variant="outline" asChild><a href={bulkTemplateUrl} download>Download template</a></Button></div><input ref={inputRef} type="file" accept=".xlsx" className="sr-only" onChange={handleFile} /></section>}

    {phase === 'preview' && preview && <>
      <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-background p-4">
        <div className="flex items-start gap-3"><FileSpreadsheet className="mt-1 size-5 text-primary" /><div><h2 className="font-semibold">Review imported rows</h2><p className="mt-1 text-sm text-muted-foreground">{fileName} · {preview.drafts.length} ready to create · {issueCount} blocking {issueCount === 1 ? 'issue' : 'issues'}{preview.issues.filter(issue => issue.severity === 'warning').length ? ` · ${preview.issues.filter(issue => issue.severity === 'warning').length} warnings` : ''}</p></div></div>
        <div className="flex gap-2"><Button variant="outline" onClick={() => inputRef.current?.click()}><RotateCw className="size-4" />Replace file</Button><Button disabled={!preview.drafts.length || hasBlockingIssues} onClick={() => void createDrafts()}>{aiContext?.draft ? 'Update this contract' : `Create ${preview.drafts.length} drafts`}<ArrowRight className="size-4" /></Button></div>
        <input ref={inputRef} type="file" accept=".xlsx" className="sr-only" onChange={handleFile} />
      </section>
      {aiContext?.draft && preview.drafts.length !== 1 && <p role="alert" className="mt-3 rounded-md border border-amber-500/50 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">This file is for {aiContext.draft.id}. Keep only one contract row so it updates the right draft.</p>}
      <section className="mt-5 overflow-hidden rounded-lg border bg-background">
        <div className="flex items-center justify-between border-b px-4 py-3"><h3 className="text-sm font-semibold">{aiContext?.draft ? 'Contract to update' : 'Contracts in this file'}</h3><p className="text-xs text-muted-foreground">{aiContext?.draft ? 'This row updates the current draft' : 'Only drafts will be created'}</p></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-2.5 font-medium">Excel row</th><th className="px-4 py-2.5 font-medium">Contract name</th><th className="px-4 py-2.5 font-medium">Type</th><th className="px-4 py-2.5 font-medium">Category</th><th className="px-4 py-2.5 font-medium">Spend</th><th className="px-4 py-2.5 font-medium">Obligations</th><th className="px-4 py-2.5 font-medium">Status</th></tr></thead><tbody className="divide-y">{preview.drafts.map((draft, index) => { const row = preview.sourceRows[index]; return <tr key={draft.id}><td className="px-4 py-3 text-muted-foreground">{row}</td><td className="px-4 py-3 font-medium">{draft.title}</td><td className="px-4 py-3">{draft.templateId.replace('T-', '')}</td><td className="px-4 py-3">{[draft.category, draft.subcategory].filter(Boolean).join(' · ') || 'Complete in Connect'}</td><td className="px-4 py-3">{draft.noCommittedValue ? 'No committed value' : draft.value ? `${draft.currency} ${Number(draft.value).toLocaleString()}` : 'Complete in Connect'}</td><td className="px-4 py-3">{draft.obligationSuggestions?.length ? `${draft.obligationSuggestions.length} confirmed` : 'None added'}</td><td className="px-4 py-3"><Pill>Draft</Pill></td></tr>; })}</tbody></table></div>
      </section>
      {issueGroups.length > 0 && <section className="mt-5 rounded-lg border border-amber-500/40 bg-amber-50/50 p-4 dark:bg-amber-950/10"><h3 className="flex items-center gap-2 text-sm font-semibold"><CircleAlert className="size-4 text-amber-600" />Review spreadsheet issues</h3><ul className="mt-3 space-y-2">{issueGroups.map(([key, issues]) => { const [sheetName, row] = key.split(':'); return <li key={key} className="text-sm"><span className="font-medium">{sheetName} · row {row}:</span> {issues.map(issue => <span key={`${issue.column}-${issue.message}`} className={issue.severity === 'warning' ? 'text-muted-foreground' : 'text-destructive'}>{issue.column} — {issue.message} </span>)}</li>; })}</ul><p className="mt-3 text-xs text-muted-foreground">Correct the highlighted cells in Excel and replace the file. No drafts have been saved yet.</p></section>}
      <p className="mt-4 text-xs text-muted-foreground">Supplier and parent supplier, legal entity, agreement owner, Business Owner, legal questions and Project Evidence remain to be completed in Connect.</p>
    </>}

    {phase === 'processing' && <section role="status" className="mt-8 flex min-h-80 flex-col items-center justify-center gap-5 rounded-lg border bg-background p-6 text-center"><HandshakeLoader size="lg" label="Creating your contract drafts…" caption /><div className="w-full max-w-sm"><div className="h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${Math.max(8, Math.round(processingIndex / (preview?.drafts.length || 1) * 100))}%` }} /></div><p className="mt-2 text-xs text-muted-foreground">Saving draft {Math.max(1, processingIndex)} of {preview?.drafts.length ?? 0}</p></div></section>}

    {phase === 'complete' && <>
      <section className="mt-6 rounded-lg border bg-background p-5"><div className="flex items-start gap-3"><span className="mt-0.5 grid size-8 place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"><Check className="size-4" /></span><div><h2 className="font-semibold">{aiContext?.flow === 'supplier-paper' ? 'Supplier Paper details imported' : aiContext?.flow === 'word-redlining' ? 'Supplier changes imported' : aiContext?.draft ? 'Contract updated' : `${createdDrafts.length} ${createdDrafts.length === 1 ? 'draft created' : 'drafts created'}`}</h2><p className="mt-1 text-sm text-muted-foreground">{aiContext?.flow === 'word-redlining' ? `${aiContext.draft?.id} now has the Copilot-extracted changes. Review the imported fields and clause redlines in the shared review.` : aiContext?.flow === 'supplier-paper' ? `${aiContext.draft?.id} now contains the details and clauses extracted from the Supplier Paper. Legal review is required for supplier-paper wording and removed standards.` : aiContext?.draft ? `${aiContext.draft.id} has been updated with the information from your Excel file.` : 'They are saved in Contracts. Open each one to add the supplier, owners, remaining setup details and supporting documents.'}</p></div></div></section>
      <section className="mt-5 space-y-2">{createdDrafts.map(draft => <article key={draft.id} className="rounded-lg border bg-background px-4 py-3"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><FileText className="size-4 shrink-0 text-muted-foreground" /><div className="min-w-0"><p className="truncate text-sm font-medium">{draft.title}</p><p className="mt-0.5 text-xs text-muted-foreground">{draft.id} · {draft.templateId.replace('T-', '')}</p></div></div><div className="flex items-center gap-3"><Pill>Draft</Pill><Button size="small" variant="outline" onClick={() => openDraft(draft)}>Open draft<ArrowRight className="size-4" /></Button></div></div>{draft.importedPendingClauses?.length ? <div className="mt-3 rounded-md border border-amber-500/40 bg-amber-50/50 px-3 py-2 text-xs dark:bg-amber-950/10"><p className="font-medium text-amber-900 dark:text-amber-200">Custom clauses retained from Excel</p><p className="mt-1 text-muted-foreground">Your current role cannot add custom clauses, so these were kept with the imported draft but not attached to the contract: {draft.importedPendingClauses.map(clause => clause.name).join(', ')}.</p></div> : null}</article>)}</section>
      <div className="mt-6 flex flex-wrap gap-3">{aiContext?.draft ? <Button onClick={() => openDraft(createdDrafts[0]!)}>{aiContext.flow === 'word-redlining' ? 'Review imported changes' : aiContext.flow === 'supplier-paper' ? 'Review Supplier Paper' : 'Open updated contract'}<ArrowRight className="size-4"/></Button> : <Button onClick={() => void navigate({ to: '/repository' })}>Go to Contracts</Button>}<Button variant="outline" onClick={() => { setPhase('choose'); setPreview(null); setFileName(''); }}>Import another workbook</Button></div>
    </>}
  </main>;
}
