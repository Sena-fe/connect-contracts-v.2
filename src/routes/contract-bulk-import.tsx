import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, CircleAlert, Copy, Download, FileSpreadsheet, FileText, RotateCw } from 'lucide-react';
import { HandshakeLoader } from '@/components/connect/HandshakeLoader';
import { UploadDropzone } from '@/components/ui/upload-dropzone';
import agentAvatar from '@/assets/ai/connect-contracts-agent-avatar.png';
import { BULK_CONTRACT_TEMPLATE_VERSION, COPILOT_URL, CONTRACT_CREATION_AGENT_INSTRUCTIONS } from '@/data/ai-contract-creation-instructions';
import { Button } from '@/components/ui/button';
import { Pill, PageHeader } from '@/components/connect/primitives';
import { useRequests } from '@/components/connect/RequestContext';
import { consumeAiCreationContext, consumeAiSourceDocument, consumeBulkContractImport, type AiCreationContext } from '@/lib/contract-creation-start';
import { parseBulkContractWorkbook, type BulkImportIssue, type BulkImportPreview } from '@/lib/bulk-contract-import';
import type { AuthoringDraft } from '@/data/contracts';
import { pageHead } from '@/lib/meta';
import { usePersona } from '@/components/connect/PersonaContext';
import { canAct } from '@/lib/personas';
import ExcelJS from 'exceljs';
import { TEMPLATES } from '@/data/contracts';
import { COMPLIANCE_QUESTIONS, RISK_MANAGEMENT_QUESTIONS } from '@/data/dag-reference-data';
import { SYSTEM_CLAUSE_IMPORT_FIELDS } from '@/data/system-clause-templates';

export const Route = createFileRoute('/contract-bulk-import')({
  head: pageHead('Create contract drafts with AI', 'Prepare a Connect Contracts spreadsheet with the Connect Contracts Copilot agent.'),
  validateSearch: (search: Record<string, unknown>): { contractId?: string } => typeof search['contractId'] === 'string' ? { contractId: search['contractId'] } : {},
  component: BulkContractImportPage,
});

type Phase = 'choose' | 'reading' | 'preview' | 'processing' | 'complete' | 'error';
const acceptedFile = (file: File) => file.name.toLocaleLowerCase().endsWith('.xlsx');
const bulkTemplateUrl = `${import.meta.env.BASE_URL}templates/bulk-contract-creation-template.xlsx`;

function BulkContractImportPage() {
  const navigate = useNavigate();
  const { saveDraft, drafts } = useRequests();
  const search = Route.useSearch();
  const { persona } = usePersona();
  const inputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>('choose');
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<BulkImportPreview | null>(null);
  const [fatalError, setFatalError] = useState('');
  const [createdDrafts, setCreatedDrafts] = useState<AuthoringDraft[]>([]);
  const [processingIndex, setProcessingIndex] = useState(0);
  const [sourceDocument, setSourceDocument] = useState<File | null>(null);
  const [sourceDocumentRequested, setSourceDocumentRequested] = useState(false);
  const [aiContext, setAiContext] = useState<AiCreationContext | null>(null);
  const [promptCopied, setPromptCopied] = useState(false);
  const hasBlockingIssues = Boolean(preview?.issues.some(issue => issue.severity !== 'warning') || (aiContext?.draft && preview && preview.drafts.length !== 1));
  const issueCount = preview?.issues.filter(issue => issue.severity !== 'warning').length ?? 0;

  async function readFile(file: File) {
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
      const result = await parseBulkContractWorkbook(file, { canCreateCustomClauses: canAct(persona, 'clause.edit') });
      setPreview(result);
      setPhase('preview');
    } catch {
      setFatalError('We could not read this workbook. Check that it is a valid .xlsx file based on the current template.');
      setPhase('error');
    }
  }

  useEffect(() => {
    const stagedFile = consumeBulkContractImport();
    if (stagedFile) void readFile(stagedFile);
    const stagedDocument = consumeAiSourceDocument();
    if (stagedDocument) setSourceDocument(stagedDocument);
    const context = consumeAiCreationContext();
    if (context) {
      setAiContext(context);
      setSourceDocumentRequested(Boolean(context.sourceDocumentRequested));
    } else if (search.contractId) {
      const matchingDraft = drafts.find(draft => draft.id === search.contractId);
      if (matchingDraft) setAiContext({ draft: matchingDraft });
    }
    // A staged browser File is intentionally consumed once for this route.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drafts, search.contractId]);

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.currentTarget.value = '';
    if (selected) void readFile(selected);
  }
  function openAiAgent() {
    window.open(COPILOT_URL, '_blank', 'noopener,noreferrer');
  }
  async function copyAgentPrompt() {
    const documentInstruction = sourceDocument
      ? `\n\nThe user has a source document named “${sourceDocument.name}”. Ask them to attach that document in this AI chat and extract its supported contract facts into the current Connect Contracts Excel template. Do not assume Connect can transfer the selected file automatically.`
      : sourceDocumentRequested ? '\n\nThe user is starting from a contract document. Ask them to attach their PDF or Word file in this AI chat, then use it to fill the Connect Contracts template. Do not invent missing details.' : '';
    try {
      const contractInstruction = aiContext?.draft
        ? `\n\nCURRENT CONTRACT WORKSPACE\nThis workbook is for the existing contract ${aiContext.draft.id} (“${aiContext.draft.title}”). Keep the current information in its row and fill or correct only what the user asks. Return exactly one populated contract row. Do not create a second contract. The user will upload the workbook here to update this same draft.`
        : '';
      await navigator.clipboard.writeText(`${CONTRACT_CREATION_AGENT_INSTRUCTIONS}${contractInstruction}${documentInstruction}`);
      setPromptCopied(true);
      window.setTimeout(() => setPromptCopied(false), 2200);
    } catch {
      setFatalError('Clipboard access is unavailable. Download the AI Instructions sheet from the template and copy the prompt from there.');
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
      const draft = aiContext.draft;
      const type = TEMPLATES.find(template => template.id === draft.templateId)?.type ?? 'MSA';
      const values: Record<string, string | number> = {
        'Contract Type': type,
        'Document Source': draft.origin === 'Supplier paper' ? 'Supplier paper' : 'Buyer template',
        'NDA Direction': draft.ndaDirection ?? '',
        'Contract Name': draft.title,
        'Category': draft.category ?? '',
        'Subcategory': draft.subcategory ?? '',
        'Zone': draft.zone ?? '',
        'Country': draft.country ?? '',
        'Collaboration Model': draft.collaborationModel ?? '',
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
        const clause = draft.clauses.find(item => item.name.toLocaleLowerCase() === field.key.toLocaleLowerCase());
        const included = field.key === 'Pricing Table' ? Boolean(draft.pricingVolume) : field.key === 'Rebate' ? Boolean(clause || draft.rebateTerms) : Boolean(clause);
        values[field.header] = included ? 'Yes' : 'No';
        if (field.key === 'Rebate' && clause) values['Rebate Clause Text'] = clause.text;
      });
      draft.clauses.filter(clause => clause.position === 'Custom' && !SYSTEM_CLAUSE_IMPORT_FIELDS.some(field => field.key.toLocaleLowerCase() === clause.name.toLocaleLowerCase()) && clause.name !== 'Scope and Deliverables').forEach((clause, index) => {
        values[`Custom Clause ${index + 1} Name`] = clause.name;
        values[`Custom Clause ${index + 1} Text`] = clause.text;
      });
      const headers = new Map<string, number>();
      sheet.getRow(3).eachCell((cell, column) => headers.set(String(cell.value ?? '').trim(), column));
      for (const [header, value] of Object.entries(values)) {
        const column = headers.get(header);
        if (column) sheet.getRow(4).getCell(column).value = value;
      }
      sheet.getRow(4).commit();
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const href = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = href;
      anchor.download = `Connect-Contracts-${draft.id}.xlsx`;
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
      const baseClauses = [...base.clauses];
      for (const incoming of imported.clauses) {
        const existingIndex = baseClauses.findIndex(clause => clause.name.toLocaleLowerCase() === incoming.name.toLocaleLowerCase());
        if (incoming.name.toLocaleLowerCase() === 'rebate' && existingIndex >= 0) baseClauses[existingIndex] = { ...baseClauses[existingIndex]!, text: incoming.text };
        else if (existingIndex < 0) baseClauses.push(incoming);
      }
      const updated: AuthoringDraft = {
        ...base,
        title: imported.title,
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
        category: imported.category ?? base.category ?? '',
        subcategory: imported.subcategory ?? base.subcategory ?? '',
        zone: imported.zone ?? base.zone ?? '',
        country: imported.country ?? base.country ?? '',
        ...(imported.collaborationModel ? { collaborationModel: imported.collaborationModel } : {}),
        ...(imported.ndaDirection ? { ndaDirection: imported.ndaDirection } : {}),
        complianceAnswers: imported.complianceAnswers ?? base.complianceAnswers ?? {},
        riskAnswers: imported.riskAnswers ?? base.riskAnswers ?? {},
        ...(imported.rebateTerms ? { rebateTerms: imported.rebateTerms } : {}),
        ...(imported.pricingVolume ? { pricingVolume: imported.pricingVolume } : {}),
        clauses: baseClauses,
        activity: [`Updated from AI-assisted Excel for CW ${base.id}`, ...base.activity],
      };
      saveDraft(updated);
      setCreatedDrafts([updated]);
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
    const url = `${import.meta.env.BASE_URL}contract-creation?contractId=${encodeURIComponent(draft.id)}&step=authoring`;
    window.open(url, '_blank');
  }

  const issueGroups = useMemo(() => {
    const map = new Map<number, BulkImportIssue[]>();
    for (const issue of preview?.issues ?? []) map.set(issue.row, [...(map.get(issue.row) ?? []), issue]);
    return [...map.entries()];
  }, [preview]);

  return <main className="mx-auto min-h-[calc(100vh-5rem)] w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
    <Button variant="ghost" size="small" onClick={() => void navigate({ to: '/repository' })} className="mb-4 -ml-2"><ArrowLeft className="size-4" />Back to Contracts</Button>
    <PageHeader title={aiContext?.draft ? 'Continue this contract with AI' : 'Create a contract with AI'} description={aiContext?.draft ? `Add to ${aiContext.draft.id}. The file starts with the details already entered.` : 'Download a file, ask the Connect Contracts Copilot agent to fill it in, then upload it here.'} />

    {phase === 'choose' && <section className="mt-7 overflow-hidden rounded-xl border bg-background">
      <div className="grid lg:grid-cols-[.82fr_1.18fr]">
        <section aria-labelledby="ai-creation-hero-title" className="flex min-h-[470px] flex-col items-center bg-amber-100 px-6 py-7 text-center dark:bg-amber-950/35 sm:min-h-[520px] lg:min-h-full lg:px-8">
          <span className="rounded-full border border-amber-900/15 bg-white/70 px-3 py-1 text-xs font-semibold text-amber-950 dark:border-amber-100/20 dark:bg-black/20 dark:text-amber-100">AI Assisted</span>
          <h2 id="ai-creation-hero-title" className="mt-4 max-w-sm text-2xl font-semibold leading-tight text-amber-950 dark:text-amber-50">Your Next Contract Starts Here</h2>
          <img src={`${import.meta.env.BASE_URL}illustrations/ai-contract-creation.png`} alt="Two colleagues use AI to prepare a contract in Excel." className="mt-5 w-full max-w-[520px] flex-1 object-contain" />
        </section>
        <div className="space-y-6 p-5 sm:p-7">
          <div><h2 className="text-lg font-semibold">Follow these 3 steps</h2><p className="mt-1 text-sm text-muted-foreground">Get the file, ask an AI helper to fill it in, then bring it back here.</p></div>
          {sourceDocument && <div className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2 text-sm"><FileText className="size-4 shrink-0 text-muted-foreground"/><span className="min-w-0 truncate">Source document selected: <strong>{sourceDocument.name}</strong></span></div>}
          <div className="space-y-5">
            <div className="flex items-start gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">1</span><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">Get your Excel file</h3><p className="mt-0.5 text-xs text-muted-foreground">{aiContext?.draft ? 'We have already filled in the details you entered.' : 'Download the Excel file. It shows the Copilot agent what to fill in.'}</p>{!aiContext?.draft && <p className="mt-1 text-[11px] text-muted-foreground">Template version {BULK_CONTRACT_TEMPLATE_VERSION}</p>}<Button className="mt-2" size="small" variant="outline" onClick={() => aiContext?.draft ? void downloadCurrentTemplate() : undefined} asChild={aiContext?.draft ? false : true}>{aiContext?.draft ? <><Download className="size-4"/>Download filled template</> : <a href={bulkTemplateUrl} download><Download className="size-4"/>Download template</a>}</Button></div></div>
            <div className="flex items-start gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">2</span><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">Ask Copilot to help</h3><p className="mt-0.5 text-xs leading-5 text-muted-foreground">Copy the prompt, open the Connect Contracts Copilot agent, and attach the Excel file. {sourceDocumentRequested || sourceDocument ? 'If you have a contract document, attach it too.' : 'You can attach a contract document too.'}</p>{(sourceDocumentRequested || sourceDocument) && <div className="mt-2"><UploadDropzone ariaLabel="Choose the contract document for AI assistance" title={sourceDocument?.name ?? 'Choose a PDF or Word contract'} description="Attach this file to the Copilot chat yourself" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" multiple={false} onFiles={files => { const selected = files?.[0]; if (selected) setSourceDocument(selected); }} /></div>}<div className="mt-2 flex flex-wrap gap-2"><Button type="button" size="small" variant="secondary" onClick={() => void copyAgentPrompt()}><Copy className="size-4"/>{promptCopied ? 'Prompt copied' : 'Copy the Prompt'}</Button><Button type="button" size="small" variant="tertiary" onClick={openAiAgent}><img src={agentAvatar} alt="" className="size-5 rounded-full object-cover"/>Open Copilot Agent<ArrowRight className="size-3.5"/></Button></div></div></div>
            <div className="flex items-start gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">3</span><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">Bring the generated file back</h3><p className="mb-2 mt-0.5 text-xs text-muted-foreground">Upload the Excel file your assistant made for you.</p><UploadDropzone ariaLabel="Upload the Excel file generated by your AI assistant" title="Choose the generated .xlsx file" description="or drag and drop it here" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" multiple={false} onFiles={files => { const selected = files?.[0]; if (selected) void readFile(selected); }} /><input ref={inputRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={handleFile} /></div></div>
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
        <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-2.5 font-medium">Excel row</th><th className="px-4 py-2.5 font-medium">Contract name</th><th className="px-4 py-2.5 font-medium">Type</th><th className="px-4 py-2.5 font-medium">Category</th><th className="px-4 py-2.5 font-medium">Spend</th><th className="px-4 py-2.5 font-medium">Status</th></tr></thead><tbody className="divide-y">{preview.drafts.map((draft, index) => { const row = preview.sourceRows[index]; return <tr key={draft.id}><td className="px-4 py-3 text-muted-foreground">{row}</td><td className="px-4 py-3 font-medium">{draft.title}</td><td className="px-4 py-3">{draft.templateId.replace('T-', '')}</td><td className="px-4 py-3">{[draft.category, draft.subcategory].filter(Boolean).join(' · ') || 'Complete in Connect'}</td><td className="px-4 py-3">{draft.noCommittedValue ? 'No committed value' : draft.value ? `${draft.currency} ${Number(draft.value).toLocaleString()}` : 'Complete in Connect'}</td><td className="px-4 py-3"><Pill>Draft</Pill></td></tr>; })}</tbody></table></div>
      </section>
      {issueGroups.length > 0 && <section className="mt-5 rounded-lg border border-amber-500/40 bg-amber-50/50 p-4 dark:bg-amber-950/10"><h3 className="flex items-center gap-2 text-sm font-semibold"><CircleAlert className="size-4 text-amber-600" />Review spreadsheet issues</h3><ul className="mt-3 space-y-2">{issueGroups.map(([row, issues]) => <li key={row} className="text-sm"><span className="font-medium">Row {row}:</span> {issues.map(issue => <span key={`${issue.column}-${issue.message}`} className={issue.severity === 'warning' ? 'text-muted-foreground' : 'text-destructive'}>{issue.column} — {issue.message} </span>)}</li>)}</ul><p className="mt-3 text-xs text-muted-foreground">Correct the highlighted cells in Excel and replace the file. No drafts have been saved yet.</p></section>}
      <p className="mt-4 text-xs text-muted-foreground">Supplier and parent supplier, legal entity, agreement owner, Business Owner, legal questions and Project Evidence remain to be completed in Connect.</p>
    </>}

    {phase === 'processing' && <section role="status" className="mt-8 flex min-h-80 flex-col items-center justify-center gap-5 rounded-lg border bg-background p-6 text-center"><HandshakeLoader size="lg" label="Creating your contract drafts…" caption /><div className="w-full max-w-sm"><div className="h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${Math.max(8, Math.round(processingIndex / (preview?.drafts.length || 1) * 100))}%` }} /></div><p className="mt-2 text-xs text-muted-foreground">Saving draft {Math.max(1, processingIndex)} of {preview?.drafts.length ?? 0}</p></div></section>}

    {phase === 'complete' && <>
      <section className="mt-6 rounded-lg border bg-background p-5"><div className="flex items-start gap-3"><span className="mt-0.5 grid size-8 place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"><Check className="size-4" /></span><div><h2 className="font-semibold">{aiContext?.draft ? 'Contract updated' : `${createdDrafts.length} ${createdDrafts.length === 1 ? 'draft created' : 'drafts created'}`}</h2><p className="mt-1 text-sm text-muted-foreground">{aiContext?.draft ? `${aiContext.draft.id} has been updated with the information from your Excel file.` : 'They are saved in Contracts. Open each one to add the supplier, owners, remaining setup details and supporting documents.'}</p></div></div></section>
      <section className="mt-5 space-y-2">{createdDrafts.map(draft => <article key={draft.id} className="rounded-lg border bg-background px-4 py-3"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><FileText className="size-4 shrink-0 text-muted-foreground" /><div className="min-w-0"><p className="truncate text-sm font-medium">{draft.title}</p><p className="mt-0.5 text-xs text-muted-foreground">{draft.id} · {draft.templateId.replace('T-', '')}</p></div></div><div className="flex items-center gap-3"><Pill>Draft</Pill><Button size="small" variant="outline" onClick={() => openDraft(draft)}>Open draft<ArrowRight className="size-4" /></Button></div></div>{draft.importedPendingClauses?.length ? <div className="mt-3 rounded-md border border-amber-500/40 bg-amber-50/50 px-3 py-2 text-xs dark:bg-amber-950/10"><p className="font-medium text-amber-900 dark:text-amber-200">Custom clauses retained from Excel</p><p className="mt-1 text-muted-foreground">Your current role cannot add custom clauses, so these were kept with the imported draft but not attached to the contract: {draft.importedPendingClauses.map(clause => clause.name).join(', ')}.</p></div> : null}</article>)}</section>
      <div className="mt-6 flex flex-wrap gap-3">{aiContext?.draft ? <Button onClick={() => openDraft(createdDrafts[0]!)}>Open updated contract<ArrowRight className="size-4"/></Button> : <Button onClick={() => void navigate({ to: '/repository' })}>Go to Contracts</Button>}<Button variant="outline" onClick={() => { setPhase('choose'); setPreview(null); setFileName(''); }}>Import another workbook</Button></div>
    </>}
  </main>;
}
