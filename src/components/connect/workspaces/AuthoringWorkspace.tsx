import { HandshakeLoader } from '@/components/connect/HandshakeLoader';
import { PERSONA_OWNER, personalClause, proposeClause, paymentTiersText } from '@/lib/contract-extras';
import { PaymentTiersEditor } from '@/components/connect/PaymentTiersEditor';
import { usePersona } from "@/components/connect/PersonaContext";
import { canAct, rowsForPersona } from "@/lib/personas";
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { flushSync } from 'react-dom';
import { SearchSelect } from '@/components/connect/SearchSelect';
import { TreeMultiSelect, type TreeSelectGroup } from '@/components/connect/TreeMultiSelect';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Switch } from '@/components/ui/switch';
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
import { PricingVolumeEditor } from '@/components/connect/PricingVolumeEditor';
import { Link } from '@tanstack/react-router';
import { pdfText } from '@/lib/pdf-text';
import { docxText } from '@/lib/docx-text';
import { extractTerms } from '@/lib/lifecycle-gaps';
import { consumeContractCreation } from '@/lib/contract-creation-start';
import { toast } from 'sonner';
import { Pencil, Plus, X, Save, Download, Sparkles, ArrowUp, ArrowDown, RotateCcw, Send, Check, ChevronLeft, ChevronRight, History, Lightbulb, FileText, ExternalLink, MessageSquare, Mail, Clock3, Paperclip, Bold, Italic, Underline, List, ListOrdered, Copy, Users, TriangleAlert } from 'lucide-react';
import { Pill } from '@/components/connect/primitives';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { ShieldCheck, Scale } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { LibraryClausePicker } from '@/components/connect/LibraryClausePicker';
import type { LibraryClause } from '@/data/contracts';
import { CONTRACTS, LEGAL_ENTITIES, CONTRACT_OWNERS, SUPPLIERS, SUPPLIER_PROFILES, TEMPLATES, REQUIRED_CLAUSE_NAMES, RICH_CLAUSE_PREFIX, approvalRoute, approvalEvent, clausePlainText, authoringErrors, authoringFindings, draftContent, draftTemplateClauses, isCommercial, newAuthoringDraft, newNegotiation, saveDraftVersion, sendAuthoringDraft, sendDraftToLegal, validateDraftByLegal, isLegalValidated, suggestedPaymentDays, CURRENCIES, simulateAI, fmtMoney, type ApprovalRecord, type ApprovalRequestField, type ApprovalRequestSummary, type AuthoringDraft, type DraftClause, type NegotiationSession, type SupplierReviewState } from '@/data/contracts';
import { CONTRACT_CATEGORY_GROUPS, CONTRACT_ZONE_GROUPS } from '@/data/contract-setup-options';
import { useRequests } from '@/components/connect/RequestContext';
import { returnDraftToProcurement } from '@/lib/legal-review';
import { addSupplierReviewComment, saveSupplierChange, submitSupplierContribution } from '@/lib/supplier-review';
import abinbevLogo from '@/assets/abinbev-logo.png';
import { DEFAULT_LEGAL_TEMPLATE, readLegalTemplate, type ClauseEffect, type ExtraQuestion, type PublishedLegalTemplate } from '@/data/legal-templates';

const field = 'mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30';
const AUTHORING_LEGAL_ENTITY_GROUPS: TreeSelectGroup[] = [{ id: 'legal-entities', label: 'Legal entities', items: LEGAL_ENTITIES.map(entity => ({ id: entity, label: entity })) }];
const EDITOR_TEAM_GROUPS: TreeSelectGroup[] = [
  { id: 'raw-materials', label: 'Raw Materials', items: ['A. Martins', 'L. Coelho'].map(person => ({ id: person, label: person })) },
  { id: 'packaging', label: 'Packaging Team', items: ['L. Coelho', 'J. Patel'].map(person => ({ id: person, label: person })) },
  { id: 'technology', label: 'Technology', items: ['J. Patel', 'M. Rossi'].map(person => ({ id: person, label: person })) },
];
const STARTER_SCOPE = `The Supplier will provide the services and deliverables described in this section to support [business objective]. Work is limited to the activities, locations, and contract period agreed by the parties.\n\nServices and deliverables\n• [Describe each service, output, or milestone, including quantity and due date.]\n\nAcceptance and performance\n• [Define how the Buyer will review and accept each deliverable, including measurable criteria and response times.]\n\nResponsibilities and exclusions\n• The Buyer will provide [inputs, access, and decisions] by [dates]. Work outside this scope requires written approval and may require a change to the agreement.`;
type SupplierReviewer = { name: string; role: string; email: string; selected: boolean; saveForFuture?: boolean; replacesProfileEmail?: string };

function ClauseInsertion({ onClick, active = false, affordance = 'Add a New Clause' }: { onClick: () => void; active?: boolean; affordance?: string }) {
  const reveal = active ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0 group-hover/add:translate-y-0 group-hover/add:opacity-100';
  return <div className="group/add relative z-10 -my-1 flex h-3 items-center justify-center"><div className={`absolute inset-x-0 top-1/2 border-t border-primary/50 transition-opacity ${active ? 'opacity-100' : 'opacity-0 group-hover/add:opacity-100 group-focus-within/add:opacity-100'}`} /><button type="button" onClick={onClick} className={`relative inline-flex items-center gap-1 rounded-full border border-primary/40 bg-background px-3 py-1 font-sans text-[11px] font-medium text-primary shadow-sm transition-[transform,opacity,background-color] duration-150 hover:bg-primary-soft focus-visible:translate-y-0 focus-visible:opacity-100 ${reveal}`}><Plus className="size-3" />{affordance}</button></div>;
}
function SupportingDocumentsSection({ documents, onAdd, onRemove, highlightMissing }: {
  documents:NonNullable<AuthoringDraft['supportingDocuments']>;
  onAdd:(category:NonNullable<AuthoringDraft['supportingDocuments']>[number]['category'],files:FileList|null)=>void;
  onRemove:(id:string)=>void;
  highlightMissing:boolean;
}) {
  const optionalCategories=['Supplier emails','Legal emails','Email approvals','Other'] as const;
  const deckCount=documents.filter(file=>file.category==='Negotiation deck').length;
  return <section data-dag-field="negotiation-deck" className={`border-t pt-6 ${highlightMissing&&!deckCount?'rounded-sm bg-unfavorable-soft/30 outline outline-1 outline-unfavorable/70 outline-offset-2':''}`}>
    <h3 className="text-sm font-semibold">Negotiation deck <span className="text-unfavorable">*</span></h3>
    <p className="mt-1 text-xs text-muted-foreground">Required to start early DAG approvals. You can add it during Contract setup.</p>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
      <div><p className="text-sm font-medium">Negotiation Deck</p><p className="text-xs text-muted-foreground">{deckCount?`${deckCount} file${deckCount===1?'':'s'} attached`:'Attach the deck used to align stakeholders.'}</p></div>
      <label className="cursor-pointer rounded-md border px-3 py-2 text-xs font-medium hover:bg-muted focus-within:ring-2 focus-within:ring-ring">{deckCount?'Add another':'Add deck'}<input className="sr-only" type="file" multiple aria-label="Add Negotiation Deck" onChange={event=>{onAdd('Negotiation deck',event.currentTarget.files);event.currentTarget.value='';}}/></label>
    </div>
    <details className="mt-3 rounded-md border px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium">Add other supporting documents <span className="font-normal text-muted-foreground">(optional)</span></summary>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">{optionalCategories.map(category=>{const count=documents.filter(file=>file.category===category).length;return <label key={category} className="flex cursor-pointer items-center justify-between gap-3 rounded-md bg-muted/30 px-3 py-2 text-xs"><span>{category}{count>0&&<span className="ml-2 text-muted-foreground">{count} attached</span>}</span><span className="shrink-0 rounded border bg-background px-2 py-1">Add<input className="sr-only" type="file" multiple aria-label={`Add ${category.toLowerCase()}`} onChange={event=>{onAdd(category,event.currentTarget.files);event.currentTarget.value='';}}/></span></label>;})}</div>
    </details>
    {documents.length>0&&<ul aria-label="Attached supporting documents" className="mt-3 divide-y rounded-md border">{documents.map(file=><li key={file.id} className="flex min-w-0 items-center gap-3 p-2.5"><FileText className="size-4 shrink-0 text-primary"/><span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium">{file.name}</span><span className="text-[11px] text-muted-foreground">{file.category} · {(file.size/1024/1024).toFixed(1)} MB</span></span><Button type="button" size="icon" variant="ghost" className="size-7" aria-label={`Remove ${file.name}`} onClick={()=>onRemove(file.id)}><X className="size-3.5"/></Button></li>)}</ul>}
  </section>;
}
function DraftCompletionOverlay({ draft, templateName, legalPending }: { draft: AuthoringDraft; templateName?: string; legalPending: boolean }) {
  return <div className="fixed inset-0 z-[80] grid place-items-center overflow-hidden bg-background/90 p-3 backdrop-blur-sm animate-in fade-in duration-300 sm:p-6">
    <div className="confetti pointer-events-none absolute inset-0" aria-hidden="true">{Array.from({length:32},(_,i)=><span key={i} style={{left:`${(i*37)%100}%`,background:['#f4c542','#5f9b76','#7b8fbd','#e68170'][i%4],animationDelay:`${7200+(i%8)*90}ms`,animationDuration:'2400ms'}}/>)}</div>
    <section role="status" aria-live="polite" className="relative flex h-[min(920px,calc(100dvh-1.5rem))] w-full max-w-5xl flex-col overflow-hidden rounded-xl border bg-card p-4 shadow-xl animate-in zoom-in-95 duration-500 sm:p-7">
      <header className="flex shrink-0 items-center gap-3 border-b pb-4"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-favorable-soft text-favorable"><Check className="size-5"/></span><div><h2 className="text-xl font-semibold">Draft complete</h2><p className="text-sm text-muted-foreground">Your contract is being prepared for DAG approval.</p></div></header>
      <div className="contract-recap-window my-4 min-h-0 flex-1 overflow-hidden rounded-md border bg-background px-5 sm:px-10"><article className="contract-recap-scroll mx-auto max-w-3xl py-8 text-sm leading-7">
        <div className="border-b pb-5"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">One Connect · Contract draft</p><h1 className="mt-3 font-serif text-2xl font-semibold leading-tight">{draft.title}</h1><p className="mt-2 text-sm text-muted-foreground">{draft.id} · {draft.supplier} · {templateName}</p></div>
        <section className="grid gap-4 border-b py-5 sm:grid-cols-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Supplier</p><p className="mt-1 font-medium">{draft.supplier}</p></div><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Legal entities</p><p className="mt-1 font-medium">{(draft.legalEntities?.length ? draft.legalEntities : [draft.entity]).join(', ')}</p></div><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Effective date</p><p className="mt-1 font-medium">{draft.start || 'Not set'}</p></div><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">End date</p><p className="mt-1 font-medium">{draft.end || 'Not set'}</p></div><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contract value</p><p className="mt-1 font-medium">{draft.currency ?? 'USD'} {fmtAmount(draft.value) || '0'}</p></div><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Governing law</p><p className="mt-1 font-medium">{draft.law}</p></div></section>
        <section className="border-b py-5"><h3 className="font-semibold">Scope and deliverables</h3><p className="mt-2 whitespace-pre-wrap">{clausePlainText(draft.scope)}</p></section>
        <section className="space-y-5 py-5"><h3 className="font-semibold">Contract clauses</h3>{draft.clauses.map((clause,index)=><div key={clause.id}><h4 className="font-semibold">{index+1}. {clause.name}</h4><p className="mt-1 whitespace-pre-wrap">{clausePlainText(clause.text)}</p></div>)}</section>
        {(draft.supportingDocuments?.length??0)>0&&<section className="border-t py-5"><h3 className="font-semibold">Supporting documents</h3><ul className="mt-2 space-y-1">{draft.supportingDocuments?.map(file=><li key={file.id}>{file.category} · {file.name}</li>)}</ul></section>}
      </article></div>
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t pt-4"><div><p className="text-sm font-semibold">Next: DAG approval</p><p className="text-xs text-muted-foreground">Opening the approval workflow…</p></div>{legalPending&&<p className="text-xs text-primary">Legal review remains pending and is recorded in the approval packet.</p>}</footer>
    </section>
  </div>;
}
const STEPS = [
  { id: 'type', title: 'Contract setup', hint: 'Set the agreement type, parties, classification and dates.' },
  { id: 'terms', title: 'Commercial terms', hint: 'Value, dates and law.' },
  { id: 'clauses', title: 'Scope & clauses', hint: 'Describe the work, tune the clauses.' },
  { id: 'legal', title: 'Legal validation', hint: 'Legal checks the saved version before it leaves the company.' },
  { id: 'review', title: 'Supplier pre-review', hint: 'Share the current draft with your supplier or confirm you are ready to proceed.' },
] as const;
type StepId = (typeof STEPS)[number]['id'] | 'supporting';
const REQUIRED_DAG_DOCUMENTS = ['Negotiation deck'] as const;
const fmtAmount = (raw: string) => { if (!raw) return ''; const [i, d] = raw.split('.'); const int = (i ?? '').replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ','); return d !== undefined ? `${int}.${d}` : int; };
const parseAmount = (text: string) => { const clean = text.replace(/[^0-9.]/g, ''); const [i, ...rest] = clean.split('.'); return rest.length ? `${i}.${rest.join('').slice(0, 2)}` : (i ?? ''); };
const TEMPLATE_BLURB: Record<string, string> = { MSA: 'Long-term services framework', SOW: 'Specific project under an MSA', NDA: 'Protect confidential info', DPA: 'Personal-data processing' };
const makeContractName = (supplier: string, type: string, start: string, end: string) => {
  const years = [start.slice(0, 4), end.slice(0, 4)].filter(Boolean).join('–');
  return [supplier || 'New supplier', type, years].filter(Boolean).join(' · ');
};
const endDateAfterMonths = (start: string, months: number) => {
  if (!start) return '';
  const [year, month, day] = start.split('-').map(Number);
  if (!year || !month || !day) return '';
  const targetMonth = month - 1 + months;
  const targetYear = year + Math.floor(targetMonth / 12);
  const normalizedMonth = targetMonth % 12;
  const targetDay = Math.min(day, new Date(targetYear, normalizedMonth + 1, 0).getDate());
  const end = new Date(targetYear, normalizedMonth, targetDay);
  end.setDate(end.getDate() - 1);
  return `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
};

const safeRichHtml = (html: string) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(\/?)([a-z0-9]+)\b[^>]*>/gi, (tag, closing: string, name: string) => {
  const normalized = name.toLowerCase();
  if (!['b', 'strong', 'i', 'em', 'u', 'p', 'br', 'ul', 'ol', 'li'].includes(normalized)) return '';
  return normalized === 'br' ? '<br>' : `<${closing}${normalized}>`;
});
const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;').replace(/'/g, '&#39;');
const clauseHtml = (text: string) => text.startsWith(RICH_CLAUSE_PREFIX)
  ? safeRichHtml(text.slice(RICH_CLAUSE_PREFIX.length))
  : escapeHtml(text).replace(/\n/g, '<br>');
const storeRichClause = (html: string) => `${RICH_CLAUSE_PREFIX}${safeRichHtml(html)}`;
function paginatePreviewClauses<T extends { name: string; text: string }>(clauses: T[], firstPageCapacity: number, pageCapacity = 2400): T[][] {
  const pages: T[][] = [[]];
  let used = 0;
  let capacity = firstPageCapacity;
  for (const clause of clauses) {
    const size = clausePlainText(clause.text).length + clause.name.length + 110;
    if (pages.at(-1)!.length && used + size > capacity) {
      pages.push([]);
      used = 0;
      capacity = pageCapacity;
    } else if (!pages.at(-1)!.length && pages.length === 1 && size > capacity) {
      pages.push([]);
      used = 0;
      capacity = pageCapacity;
    }
    if (pages.at(-1)!.length && used + size > capacity) {
      pages.push([]);
      used = 0;
    }
    pages.at(-1)!.push(clause);
    used += size;
  }
  return pages;
}

function InlineClauseEditor({ title, value, onChange }: { title: string; value: string; onChange: (text: string) => void }) {
  const editorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.innerHTML = clauseHtml(value);
    editor.focus();
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  // The clause is intentionally loaded once: keystrokes update the draft without moving the caret.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const format = (command: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false);
    if (editorRef.current) onChange(storeRichClause(editorRef.current.innerHTML));
  };
  return <div className="clause-editor-enter mt-3 overflow-hidden rounded-md border border-primary/40 bg-background shadow-sm ring-2 ring-primary/15">
    <div className="flex flex-wrap items-center gap-1 border-b bg-muted/30 px-2 py-1.5" aria-label="Text formatting">
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Bold" title="Bold" onMouseDown={event => event.preventDefault()} onClick={() => format('bold')}><Bold /></Button>
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Italic" title="Italic" onMouseDown={event => event.preventDefault()} onClick={() => format('italic')}><Italic /></Button>
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Underline" title="Underline" onMouseDown={event => event.preventDefault()} onClick={() => format('underline')}><Underline /></Button>
      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Bulleted list" title="Bulleted list" onMouseDown={event => event.preventDefault()} onClick={() => format('insertUnorderedList')}><List /></Button>
      <Button type="button" size="icon-sm" variant="ghost" aria-label="Numbered list" title="Numbered list" onMouseDown={event => event.preventDefault()} onClick={() => format('insertOrderedList')}><ListOrdered /></Button>
      <span className="ml-auto text-xs text-muted-foreground">Formatting is saved to the draft</span>
    </div>
    <div ref={editorRef} contentEditable role="textbox" aria-label={`Edit ${title}`} aria-multiline="true" suppressContentEditableWarning onInput={event => onChange(storeRichClause(event.currentTarget.innerHTML))} className="min-h-40 px-4 py-3 font-serif text-sm leading-7 outline-none empty:before:text-muted-foreground empty:before:content-['Write_this_clause…']" />
  </div>;
}

export function AuthoringWorkspace({ requestId, draftId, onOpenSupplierReview, initialStep = 'type', initialClause = '' }: { requestId?: string | undefined; draftId?: string | undefined; onOpenSupplierReview?: (id: string) => void; initialStep?: StepId; initialClause?: string | undefined }) {
  const reactId = useId();
  const { requests, drafts, saveDraft, library, saveClause, saveApproval, approvals, negotiations, saveNegotiation } = useRequests(); const { persona } = usePersona();
  const navigate = useNavigate();
  const me = PERSONA_OWNER[persona] ?? persona;
  const myClauses = library.filter(c => c.owner === me && ['Personal', 'Proposed', 'Rejected', 'Approved'].includes(c.status) && c.activity.some(a => a.startsWith('Saved to my clauses')));
  const saveMine = (c: { name: string; text: string }) => { saveClause(personalClause(`CL-MY-${Date.now()}`, me, c.name, clausePlainText(c.text), draft.templateId ? (TEMPLATES.find(t => t.id === draft.templateId)?.type ?? 'MSA') : 'MSA')); toast.success(`${c.name} saved to my clauses`); };
  const propose = (c: LibraryClause) => { saveClause(proposeClause(c, '')); toast.success(`${c.name} sent to Legal for the shared library`); };
  const approvedLibrary = library.filter(c => c.status === 'Approved');
  const intake = requests.find(r => r.id === requestId && r.status === 'In authoring');
  const [draft, setDraft] = useState<AuthoringDraft>(() => {
    const existing = drafts.find(d => d.id === draftId || (requestId && d.requestId === requestId));
    if (existing) return existing;
    const fresh = newAuthoringDraft(requestId ? `D-${requestId}` : `CW-${reactId.replace(/[^a-z0-9]/gi, '').toUpperCase()}`, intake, approvedLibrary);
    return { ...fresh, owner: me, createdBy: me, contractEditors: [], scope: fresh.scope || STARTER_SCOPE, ...(requestId ? {} : { title: 'New Contract', supplier: '', entity: '', legalEntities: [], value: '', start: '', end: '', businessNeed: '', category: '', subcategory: '', zone: '', country: '', parentSupplier: '', businessUnit: '', costCenter: '', requiredSignatureDate: '', sourcingEvent: '', parentId: '' }) };
  });
  const initialTemplateType = TEMPLATES.find(t => t.id === draft.templateId)?.type ?? 'MSA';
  const [step, setStep] = useState<StepId>(persona === 'Legal' ? 'legal' : initialStep);
  const [titleEdited, setTitleEdited] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [setupErrors, setSetupErrors] = useState<string[]>([]);
  const [templateQuestions, setTemplateQuestions] = useState(() => initialTemplateType === 'MSA' ? DEFAULT_LEGAL_TEMPLATE.questions : []);
  const [legalTemplate, setLegalTemplate] = useState<PublishedLegalTemplate>(DEFAULT_LEGAL_TEMPLATE);
  const [templateAnswers, setTemplateAnswers] = useState<Record<string, string>>({});
  const [supplierProfileName, setSupplierProfileName] = useState<string | null>(null);
  const [editingSupplierContact, setEditingSupplierContact] = useState<string | null>(null);
  const [supplierContactForm, setSupplierContactForm] = useState({ name: '', role: '', email: '' });
  const [legalNote, setLegalNote] = useState('');
  const [supplierMessage, setSupplierMessage] = useState('');
  const [supplierContacts, setSupplierContacts] = useState<SupplierReviewer[]>([]);
  const [newContact, setNewContact] = useState({name:'',role:'',email:''});
  const [addReviewerOpen, setAddReviewerOpen] = useState(false);
  const [rememberReviewer, setRememberReviewer] = useState(true);
  const [supplierLegalAcknowledged, setSupplierLegalAcknowledged] = useState(false);
  const [dagPopoverOpen, setDagPopoverOpen] = useState(false);
  const [dagValidationAttempted, setDagValidationAttempted] = useState(false);
  const [dagNudgeOpen, setDagNudgeOpen] = useState(false);
  const [dagLegalAcknowledged, setDagLegalAcknowledged] = useState(false);
  const [dagSupplierAcknowledged, setDagSupplierAcknowledged] = useState(false);
  const [legalSkipped, setLegalSkipped] = useState(false);
  const [legalSkipAcknowledged, setLegalSkipAcknowledged] = useState(false);
  const [supplierReviewSkipped, setSupplierReviewSkipped] = useState(false);
  const [finished, setFinished] = useState(false);
  const [focusClause, setFocusClause] = useState('');
  const [editingClause, setEditingClause] = useState('');
  const [pendingClauseRemoval, setPendingClauseRemoval] = useState<DraftClause | null>(null);
  const [reviewedClauseIds, setReviewedClauseIds] = useState<Set<string>>(() => new Set());
  const [clauseError, setClauseError] = useState('');
  const [note, setNote] = useState('');
  const [history, setHistory] = useState(false);
  const [abinbevLogoUnavailable, setAbinbevLogoUnavailable] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [findings, setFindings] = useState<ReturnType<typeof authoringFindings> | null>(null);
  const [busy, setBusy] = useState(false);
  const [newClauseName, setNewClauseName] = useState('');
  const [newClauseText, setNewClauseText] = useState('');
  const [creatingNewClause, setCreatingNewClause] = useState(false);
  const [clauseInsertAt, setClauseInsertAt] = useState<number | null>(null);
  const [clauseLibraryOpen, setClauseLibraryOpen] = useState(false);
  const [scopeAiOpen, setScopeAiOpen] = useState(false);
  const [scopeAiPrompt, setScopeAiPrompt] = useState('');
  const [scopeEditorRevision, setScopeEditorRevision] = useState(0);
  const [clauseEditorRevision, setClauseEditorRevision] = useState(0);
  const [confirm, setConfirm] = useState<'legal' | 'supplier' | 'procurement' | 'skipLegal' | 'skipSupplier' | 'dag' | null>(null);
  const docRef = useRef<HTMLDivElement>(null);
  const clauseListRef = useRef<HTMLOListElement>(null);
  const clauseRectsBefore = useRef<Map<string, DOMRect> | null>(null);
  const pendingClauseScrollId = useRef<string | null>(null);
  const supplierContactsRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!requestId || !intake) return; const existing = drafts.find(d => d.requestId === requestId); const next=existing ?? { ...newAuthoringDraft(`D-${requestId}`, intake, approvedLibrary), owner: me, createdBy: me }; setDraft(next); if(!existing)saveDraft(next); }, [requestId, intake?.id]);
  useEffect(() => { if (step === 'clauses' && !draft.scope.trim()) { update({ scope: STARTER_SCOPE }); setScopeEditorRevision(current => current + 1); } }, [step, draft.scope]);
  useLayoutEffect(() => {
    const before = clauseRectsBefore.current;
    if (!before) return;
    clauseRectsBefore.current = null;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nodes = Array.from(clauseListRef.current?.querySelectorAll<HTMLElement>('[data-editor-clause-id]') ?? []);
    for (const node of nodes) {
      const previous = before.get(node.dataset.editorClauseId ?? '');
      if (!previous || reducedMotion) continue;
      const current = node.getBoundingClientRect();
      const deltaY = previous.top - current.top;
      if (Math.abs(deltaY) < 1) continue;
      node.animate([{ transform: `translateY(${deltaY}px)` }, { transform: 'translateY(0px)' }], { duration: 210, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' });
    }
    const scrollId = pendingClauseScrollId.current;
    pendingClauseScrollId.current = null;
    if (scrollId) {
      const target = nodes.find(node => node.dataset.editorClauseId === scrollId);
      target?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
    }
  }, [draft.clauses]);
  useEffect(() => { if (initialClause) { setFocusClause(initialClause); setEditingClause(initialClause); } else if (initialStep === 'clauses') { setFocusClause('scope'); setEditingClause('scope'); } }, [initialClause, initialStep]);
  useEffect(() => { if (!requestId && !draftId && !drafts.some(d => d.id === draft.id)) saveDraft(draft); }, [draft.id, draftId, requestId]);
  const savedDraft = drafts.find(d => d.id === draftId);
  useEffect(() => { if (savedDraft) setDraft(savedDraft); }, [draftId, savedDraft?.versions.length, savedDraft?.status]);
  useEffect(() => { if (!draft.supplier || typeof window === 'undefined') return; const profile=SUPPLIER_PROFILES.find(s=>s.name===draft.supplier); const saved=JSON.parse(window.localStorage.getItem(`connect-contracts:supplier-contacts:${draft.supplier}`)??'[]') as Omit<SupplierReviewer,'selected'>[]; const profileContact=profile&&!saved.some(c=>c.replacesProfileEmail?.toLowerCase()===profile.email.toLowerCase())?[{name:profile.contact,role:profile.contactRole,email:profile.email,saveForFuture:true}]:[]; const contacts=[...profileContact,...saved].filter((c,i,a)=>a.findIndex(x=>x.email.toLowerCase()===c.email.toLowerCase())===i); setSupplierContacts(contacts.map(c=>({...c,selected:true,saveForFuture:true}))); }, [draft.supplier]);
  useEffect(() => { if (!focusClause) return; docRef.current?.querySelector(`[data-clause="${focusClause}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, [focusClause]);
  const template = TEMPLATES.find(t => t.id === draft.templateId);
  const type = template?.type ?? 'MSA';
  const mandatoryTemplateClauseIds = new Set(readLegalTemplate(type, draft.category, draft.subcategory, draft.zone, draft.country).clauses.filter(rule => rule.mandatory).map(rule => rule.libraryClauseId));
  const requiredTemplateClauseCount = new Set([...(REQUIRED_CLAUSE_NAMES[type] ?? []), ...draft.clauses.filter(clause => mandatoryTemplateClauseIds.has(clause.id)).map(clause => clause.name)]).size;
  const selectedEditors = [...new Set(draft.contractEditors ?? [])];
  const legalEntityValues = draft.legalEntities ?? (draft.entity ? [draft.entity] : []);
  useEffect(() => { const published = readLegalTemplate(type, draft.category, draft.subcategory, draft.zone, draft.country); setLegalTemplate(published); setTemplateQuestions(published.questions); setTemplateAnswers({}); }, [type, draft.category, draft.subcategory, draft.zone, draft.country]);
  const categoryScopeMatches = !legalTemplate.categories.length || legalTemplate.categories.includes(`group:${draft.category}`) || legalTemplate.categories.includes(`item:${draft.category}:${draft.subcategory}`);
  const zoneScopeMatches = !legalTemplate.zones.length || legalTemplate.zones.includes('group:GLOBAL') || legalTemplate.zones.includes(`group:${draft.zone}`) || legalTemplate.zones.includes(`item:${draft.zone}:${draft.country}`);
  const templateApplies = categoryScopeMatches && zoneScopeMatches;
  function questionVisible(question: ExtraQuestion, answers = templateAnswers) {
    if (!templateApplies) return false;
    if (!question.showWhen) return true;
    const answer = answers[question.showWhen.questionId] ?? '';
    if (!answer) return false;
    return question.showWhen.answer === 'Any answer' ? true : answer.split(', ').includes(question.showWhen.answer);
  }
  function applyQuestionEffects(answers: Record<string, string>) {
    const activeEffects = templateQuestions.flatMap(question => {
      if (!question.effectsEnabled || !questionVisible(question, answers)) return [];
      const answer = answers[question.id] ?? '';
      return question.clauseEffects.filter(effect => effect.answer === 'Any answer' ? Boolean(answer) : answer.split(', ').includes(effect.answer));
    });
    const managedClauseIds = new Set(templateQuestions.filter(question => question.effectsEnabled).flatMap(question => question.clauseEffects.map(effect => effect.clauseId)).filter(Boolean));
    const byClause = new Map<string, ClauseEffect[]>();
    for (const effect of activeEffects) byClause.set(effect.clauseId, [...(byClause.get(effect.clauseId) ?? []), effect]);
    let nextClauses = [...draft.clauses];
    for (const clauseId of managedClauseIds) {
      const existing = nextClauses.find(clause => clause.id === clauseId);
      const winningEffect = [...(byClause.get(clauseId) ?? [])].sort((left, right) => right.priority - left.priority)[0];
      if (winningEffect?.action === 'Include') {
        const source = library.find(clause => clause.id === clauseId);
        if (!source) continue;
        const text = winningEffect.wording === 'Option A' ? source.fallbacks[0] : winningEffect.wording === 'Option B' ? source.fallbacks[1] : source.standard;
        if (!text) continue;
        if (!existing) nextClauses = [...nextClauses, { id: source.id, name: source.name, text, position: 'Standard', comments: [] }];
        else if (existing.position !== 'Custom') nextClauses = nextClauses.map(clause => clause.id === clauseId ? { ...clause, text, position: 'Standard' } : clause);
      } else if (existing?.position === 'Standard') nextClauses = nextClauses.filter(clause => clause.id !== clauseId);
    }
    update({ clauses: nextClauses });
  }
  useEffect(() => {
    if (templateQuestions.some(question => question.effectsEnabled && question.clauseEffects.length > 0)) {
      applyQuestionEffects(templateAnswers);
    }
  }, [templateApplies, draft.category, draft.subcategory, draft.zone, draft.country]);
  const typeLibrary = approvedLibrary.filter(c => c.contractTypes.includes(type));
  const templateBaseline = draftTemplateClauses(type, approvedLibrary);
  const templateChanges = [
    ...draft.clauses.filter(c => { const original = templateBaseline.find(b => b.name === c.name); return !original || clausePlainText(original.text) !== clausePlainText(c.text); }).map(c => ({ label: c.name, detail: templateBaseline.some(b => b.name === c.name) ? 'Wording edited' : 'Added to this draft' })),
    ...templateBaseline.filter(c => !draft.clauses.some(current => current.name === c.name)).map(c => ({ label: c.name, detail: 'Removed from this draft' })),
  ];
  const legalReviewRequired = draft.origin === 'Supplier paper' || templateChanges.length > 0;
  const commercial = isCommercial(type);
  const latest = draft.versions.at(-1);
  const dirty = !latest || JSON.stringify(draftContent(draft)) !== JSON.stringify(latest.content);
  const currency = draft.currency ?? 'USD';
  const legalOk = isLegalValidated(draft) && !dirty;
  const legalPending = legalReviewRequired && draft.legal?.status === 'In review' && draft.legal.version === draft.versions.length && !dirty;
  const pay = suggestedPaymentDays(draft.supplier);
  const doc = draft;
  const docCurrency = currency;
  const pricingPreviewLength = doc.pricingVolume ? doc.pricingVolume.columns.reduce((total, column) => total + column.label.length, 0) + doc.pricingVolume.rows.flat().reduce((total, cell) => total + cell.length, 0) : 0;
  const firstPageCapacity = Math.max(450, 2450 - 520 - doc.title.length - doc.entity.length - doc.supplier.length - clausePlainText(doc.scope).length - pricingPreviewLength);
  const contractPages = step === 'type' || step === 'terms' ? [[]] : paginatePreviewClauses(doc.clauses, firstPageCapacity);
  const parentAgreements = CONTRACTS.filter(c => c.supplier === draft.supplier && (type === 'SOW' ? c.type === 'MSA' && ['Active', 'Renewal'].includes(c.stage) : c.stage !== 'Request' && c.stage !== 'Authoring'));
  const requiresParentAgreement = ['SOW', 'Amendment'].includes(type);
  const parentAgreementField = <div className="text-sm font-medium sm:col-span-2">Parent agreement{requiresParentAgreement ? <span className="text-unfavorable"> *</span> : <span className="text-xs font-normal text-muted-foreground"> · Optional</span>}<SearchSelect ariaLabel="Parent agreement" placeholder="Search agreements…" className={field} value={draft.parentId} emptyLabel="No parent agreement" options={[{ value: '', label: 'None' }, ...parentAgreements.map(c => ({ value: c.id, label: `${c.id} · ${c.title}` }))]} onChange={v => update({ parentId: v })} /></div>;
  const unavailable = !!requestId && !intake;
  const stepIndex = STEPS.findIndex(s => s.id === step);
  const clauseSequence = ['scope', ...draft.clauses.map(clause => clause.id)];
  const allClausesReviewed = clauseSequence.every(id => reviewedClauseIds.has(id));
  const stepDone: Record<StepId, boolean> = {
    type: !!draft.title.trim() && !!draft.supplier && legalEntityValues.length > 0 && !!draft.owner && !!draft.category && !!draft.subcategory && !!draft.zone && !!draft.start && !!draft.end && draft.end > draft.start && (!['SOW', 'Amendment'].includes(type) || !!draft.parentId),
    terms: !!draft.start && !!draft.end && draft.end > draft.start && (!commercial || Number(draft.value) >= 0),
    clauses: !!clausePlainText(draft.scope).trim() && draft.clauses.length > 0 && draft.clauses.every(c => clausePlainText(c.text).trim()),
    legal: !legalReviewRequired || legalOk || draft.status === 'Negotiation' || Boolean(draft.legalPreReviewSkipped),
    review: draft.status === 'Negotiation' || supplierReviewSkipped || Boolean(draft.supplierReviewSkipped),
    supporting: Boolean(draft.supportingDocuments?.some(document=>document.category==='Negotiation deck')),
  };
  const currentApproval = approvals.find(record => record.id === draft.id);
  const requestApprovalRequirements = [
    { id:'name', label:'Contract name', step:'type' as StepId, missing:!draft.title.trim()||draft.title.trim().toLowerCase()==='new contract' },
    { id:'supplier', label:'Supplier', step:'type' as StepId, missing:!draft.supplier },
    { id:'category', label:'Category and subcategory', step:'type' as StepId, missing:!draft.category||!draft.subcategory },
    { id:'zone', label:'Zone', step:'type' as StepId, missing:!draft.zone },
    { id:'entity', label:'Buyer legal entity', step:'type' as StepId, missing:!(draft.legalEntities?.length ?? (draft.entity?1:0)) },
    { id:'term', label:'Effective and end dates', step:'type' as StepId, missing:!draft.start||!draft.end||draft.end<=draft.start },
    ...(['SOW','Amendment'].includes(type)?[{id:'parent',label:'Parent agreement',step:'type' as StepId,missing:!draft.parentId}]:[]),
    ...templateQuestions.filter(q=>q.required&&questionVisible(q)).map(q=>({id:`question-${q.id}`,label:q.label,step:'type' as StepId,missing:!templateAnswers[q.id]?.trim()})),
    ...(commercial?[
      {id:'value',label:'Committed value',step:'terms' as StepId,missing:!Number(draft.value)||Number(draft.value)<=0},
      {id:'payment',label:'Payment terms',step:'terms' as StepId,missing:!draft.paymentDays||Number(draft.paymentDays)<=0},
    ]:[]),
    { id:'negotiation-deck', label:'Negotiation Deck', step:'type' as StepId, missing:!draft.supportingDocuments?.some(document=>document.category==='Negotiation deck') },
  ].filter(requirement=>requirement.missing);
  const dagFieldError = (id:string) => dagValidationAttempted&&requestApprovalRequirements.some(requirement=>requirement.id===id) ? 'rounded-sm bg-unfavorable-soft/40 outline outline-1 outline-unfavorable/70 outline-offset-2' : '';
  const notProvidedYet = 'Not provided yet';
  const requestFieldValue = (value:string|number|null|undefined, empty=notProvidedYet) => String(value??'').trim() || empty;
  const requestPricingRows = draft.pricingVolume?.rows.map(row=>row.map((cell,index)=>`${draft.pricingVolume?.columns[index]?.label??`Column ${index+1}`}: ${requestFieldValue(cell)}`).join(' · ')).filter(row=>row.split(' · ').some(cell=>!cell.endsWith(`: ${notProvidedYet}`))) ?? [];
  const requestPricingTable = !draft.pricingVolume ? 'Not added yet' : requestPricingRows.length ? `Added · ${requestPricingRows.join(' | ')}` : 'Added · no line items provided yet';
  const requestSupportingFiles = draft.supportingDocuments?.filter(file=>file.category!=='Negotiation deck').map(file=>`${file.category}: ${file.name}`).join(' · ') || notProvidedYet;
  const requestPreviewFields:ApprovalRequestField[] = [
    {section:'Step 1 · Contract Setup',label:'Agreement type',value:requestFieldValue(template?.name??type)},
    {section:'Step 1 · Contract Setup',label:'Contract name',value:requestFieldValue(draft.title==='New contract'?'':draft.title)},
    {section:'Step 1 · Contract Setup',label:'Supplier',value:requestFieldValue(draft.supplier)},
    {section:'Step 1 · Contract Setup',label:'Category',value:requestFieldValue(draft.category)},
    {section:'Step 1 · Contract Setup',label:'Subcategory',value:requestFieldValue(draft.subcategory)},
    {section:'Step 1 · Contract Setup',label:'Zone',value:requestFieldValue(draft.zone)},
    {section:'Step 1 · Contract Setup',label:'Country (optional)',value:requestFieldValue(draft.country)},
    {section:'Step 1 · Contract Setup',label:'Buyer legal entities',value:requestFieldValue(draft.legalEntities?.join(', ')||draft.entity)},
    {section:'Step 1 · Contract Setup',label:'Contract owner',value:requestFieldValue(draft.owner)},
    {section:'Step 1 · Contract Setup',label:'Additional editors (optional)',value:requestFieldValue(draft.contractEditors?.join(', '))},
    {section:'Step 1 · Contract Setup',label:'Business unit',value:requestFieldValue(draft.businessUnit)},
    {section:'Step 1 · Contract Setup',label:'Cost center',value:requestFieldValue(draft.costCenter)},
    {section:'Step 1 · Contract Setup',label:'Parent agreement',value:requiresParentAgreement?requestFieldValue(draft.parentId):'Not applicable'},
    {section:'Step 1 · Contract Setup',label:'Parent supplier / group (optional)',value:requestFieldValue(draft.parentSupplier)},
    {section:'Step 1 · Contract Setup',label:'Effective date',value:requestFieldValue(draft.start)},
    {section:'Step 1 · Contract Setup',label:'End date',value:requestFieldValue(draft.end)},
    {section:'Step 1 · Contract Setup',label:'Required signature date (optional)',value:requestFieldValue(draft.requiredSignatureDate)},
    {section:'Step 1 · Contract Setup',label:'Source event reference (optional)',value:requestFieldValue(draft.sourcingEvent)},
    {section:'Step 1 · Contract Setup',label:'Document source',value:draft.origin==='Supplier paper'?'Supplier paper':'Our paper'},
    {section:'Step 1 · Contract Setup',label:'Business need (optional)',value:requestFieldValue(draft.businessNeed)},
    {section:'Step 1 · Contract Setup',label:'Negotiation Deck',value:requestFieldValue(draft.supportingDocuments?.filter(file=>file.category==='Negotiation deck').map(file=>file.name).join(', '))},
    {section:'Step 1 · Contract Setup',label:'Other supporting documents',value:requestSupportingFiles},
    ...(templateApplies?templateQuestions.filter(questionVisible).map(question=>({section:'Step 1 · Contract Setup',label:question.label,value:requestFieldValue(templateAnswers[question.id])})):[]),
    {section:'Step 2 · Commercial Terms',label:'Committed value',value:commercial?(Number(draft.value)>0?`${currency} ${fmtAmount(draft.value)}`:notProvidedYet):'Not applicable'},
    {section:'Step 2 · Commercial Terms',label:'Currency',value:commercial?requestFieldValue(currency):'Not applicable'},
    {section:'Step 2 · Commercial Terms',label:'Payment structure',value:commercial?(draft.paymentTiers?.mode==='installments'?'Instalments':draft.paymentTiers?.mode==='early-payment'?'Early-payment discount':'Single term'):'Not applicable'},
    {section:'Step 2 · Commercial Terms',label:'Payment terms',value:commercial?requestFieldValue(draft.paymentTiers?paymentTiersText(draft.paymentTiers):draft.paymentDays?`${draft.paymentDays} days`:''): 'Not applicable'},
    {section:'Step 2 · Commercial Terms',label:'Pricing table',value:requestPricingTable},
    {section:'Step 2 · Commercial Terms',label:'Governing law',value:requestFieldValue(draft.law)},
    {section:'Step 2 · Commercial Terms',label:'Supplier processes personal data',value:draft.personalData?'Yes':'No'},
  ];
  const custom = draft.clauses.filter(c => c.position === 'Custom').length;
  const hints: string[] = [
    ...(Number(draft.value) >= 1_000_000 && commercial ? ['Above $1M — Finance approval will be added automatically.'] : []),
    ...(draft.personalData ? ['Personal data involved — add Data Protection and plan a DPA.'] : []),
    ...(draft.origin === 'Supplier paper' ? ['Supplier paper — Legal will review deviations from your playbook.'] : []),
    ...(custom ? [`${custom} custom clause${custom > 1 ? 's' : ''} — these need Legal review.`] : []),
    ...(['SOW', 'Amendment'].includes(type) && !draft.parentId ? ['Choose the agreement this contract is based on.'] : []),
  ];
  const validationDestination: StepId = errors.some(error => /scope|clause/i.test(error)) ? 'clauses' : errors.some(error => /date|value|payment|committed/i.test(error)) ? 'terms' : 'type';
  const validationDestinationTitle = STEPS.find(item => item.id === validationDestination)?.title ?? 'Contract setup';
  const validationSummary = (audience: 'Legal' | 'supplier' | 'DAG') => errors.length > 0 && <div role="alert" aria-live="assertive" className="space-y-3 rounded-md border border-unfavorable/30 bg-unfavorable-soft p-4 text-sm">
    <div><p className="font-semibold">{audience === 'Legal' ? 'This draft is not ready to send to Legal.' : audience === 'supplier' ? 'This draft is not ready to send to the supplier.' : 'The DAG packet is not ready to submit.'}</p><p className="mt-1 text-muted-foreground">{audience === 'Legal' ? 'Review the items below, then send the email again.' : audience === 'supplier' ? 'Fix these details or choose a supplier contact, then try again.' : 'Add the required Negotiation Deck before submitting.'}</p></div>
    <ul className="list-disc space-y-1 pl-5">{errors.map(error => <li key={error}>{error}</li>)}</ul>
    {audience !== 'DAG' && <Button type="button" size="sm" variant="outline" onClick={() => { if (audience === 'supplier' && errors.some(error => /contact|email/i.test(error))) supplierContactsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); else goToStep(validationDestination); setErrors([]); }}>{audience === 'supplier' && errors.some(error => /contact|email/i.test(error)) ? 'Review supplier contacts' : `Review ${validationDestinationTitle.toLowerCase()}`}</Button>}
  </div>;
  function update(patch: Partial<AuthoringDraft>) {
    const next = { ...draft, ...patch, status: 'Draft' as const };
    if (Object.hasOwn(patch, 'clauses') || Object.hasOwn(patch, 'templateId') || Object.hasOwn(patch, 'origin')) next.legalPreReviewNotRequired = false;
    if (Object.hasOwn(patch, 'entity') && !Object.hasOwn(patch, 'country')) {
      const country = /Brasil/i.test(next.entity) ? 'Brazil' : /Europe/i.test(next.entity) ? 'Germany' : /\(US\)/i.test(next.entity) ? 'United States' : '';
      next.country = country;
      next.zone = country === 'Brazil' ? 'SAZ' : country === 'United States' ? 'NAZ' : country ? 'EUR' : '';
    }
    if (Object.hasOwn(patch, 'category') && !Object.hasOwn(patch, 'subcategory')) next.subcategory = '';
    if (!titleEdited && !Object.hasOwn(patch, 'title') && ['supplier', 'templateId', 'start', 'end'].some(key => Object.hasOwn(patch, key))) {
      next.title = makeContractName(next.supplier, TEMPLATES.find(t => t.id === next.templateId)?.type ?? 'MSA', next.start, next.end);
    }
    setDraft(next);
    saveDraft(next);
    setFindings(null); setErrors([]); setSetupErrors([]);
  }
  function copyAgreement(id: string) {
    const source = CONTRACTS.find(c => c.id === id); if (!source) return;
    const template = TEMPLATES.find(t => t.type === source.type) ?? TEMPLATES[0];
    const country = /Brazil/i.test(source.legalEntity) ? 'Brazil' : /Germany|Europe/i.test(source.legalEntity) ? 'Germany' : /United Kingdom|UK/i.test(source.legalEntity) ? 'United Kingdom' : /US|United States/i.test(source.legalEntity) ? 'United States' : '';
    const zone = country === 'Brazil' ? 'SAZ' : country === 'United States' ? 'NAZ' : country ? 'EUR' : '';
    const title = makeContractName(source.supplier, source.type, source.start, source.end);
    setTitleEdited(false);
    update({ templateId: template?.id ?? 'T-MSA', supplier: source.supplier, entity: source.legalEntity, legalEntities: [source.legalEntity], parentId: source.parentId ?? '', title, value: String(source.value), currency: source.currency, start: source.start, end: source.end, law: source.law, category: source.category, subcategory: source.subcategory, country, zone, businessUnit: source.businessUnit, costCenter: source.costCenter, sourcingEvent: source.sourcingEvent, clauses: draftTemplateClauses(source.type, approvedLibrary), sourceName: '', origin: 'Buyer template' });
    setSetupErrors([]);
    toast.success('Agreement details copied. Review them before continuing.');
  }
  async function readAgreementFile(file: File) {
    setExtracting(true);
    try {
      const body = /\.pdf$/i.test(file.name) || file.type === 'application/pdf' ? await pdfText(file) : /\.docx$/i.test(file.name) ? await docxText(file) : await file.text();
      if (!body.trim()) { toast.error('No readable text was found. Enter the details manually.'); return; }
      const terms = extractTerms(file.name, body);
      const template = TEMPLATES.find(t => t.type.toLowerCase() === terms.type.toLowerCase());
      const supplier = SUPPLIERS.find(name => name.toLowerCase() === terms.supplier.toLowerCase()) ?? '';
      const next = { ...draft, sourceName: file.name, supplier: supplier || draft.supplier, templateId: template?.id ?? draft.templateId, value: terms.value || draft.value, start: terms.start || draft.start, end: terms.end || draft.end, law: terms.law || draft.law, paymentDays: terms.paymentDays || draft.paymentDays, clauses: template ? draftTemplateClauses(template.type, approvedLibrary) : draft.clauses, status: 'Draft' as const };
      next.title = titleEdited && terms.title ? terms.title : makeContractName(next.supplier, TEMPLATES.find(t => t.id === next.templateId)?.type ?? 'MSA', next.start, next.end);
      setDraft(next);saveDraft(next);
      setTitleEdited(false);
      setSetupErrors([]);
      setErrors([]);
      toast.success('Suggested details were extracted. Review each field before continuing.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The file could not be read. Enter the details manually.');
    } finally { setExtracting(false); }
  }
  useEffect(() => {
    const starter = consumeContractCreation();
    if (!starter) return;
    if (starter.kind === 'copy') copyAgreement(starter.contractId);
    else void readAgreementFile(starter.file);
  }, []);
  function openClauseLibraryAt(index: number) { setClauseInsertAt(index); setCreatingNewClause(false); setClauseLibraryOpen(true); }
  function addNewClause() {
    const name = newClauseName.trim();
    if (!name || !clausePlainText(newClauseText).trim()) return;
    const id = `CUSTOM-${Date.now()}`;
    const clause: DraftClause = { id, name, text: newClauseText.trim(), position: 'Custom', comments: [] };
    const index = Math.max(0, Math.min(clauseInsertAt ?? draft.clauses.length, draft.clauses.length));
    update({ clauses: [...draft.clauses.slice(0, index), clause, ...draft.clauses.slice(index)] });
    setClauseInsertAt(null); setNewClauseName(''); setNewClauseText(''); setCreatingNewClause(false); setClauseLibraryOpen(false);
    setFocusClause(id); setEditingClause(id);
    toast.success(`${name} added to this draft`);
  }
  function applyFromLibrary(c: LibraryClause, text: string, position: 'Standard' | 'Fallback') {
    if (draft.clauses.some(d => d.id === c.id)) editClause(c.id, { text, position });
    else {
      const index = Math.max(0, Math.min(clauseInsertAt ?? draft.clauses.length, draft.clauses.length));
      update({ clauses: [...draft.clauses.slice(0, index), { id: c.id, name: c.name, text, position, comments: [] }, ...draft.clauses.slice(index)] });
    }
    setClauseInsertAt(null); setFocusClause(c.id); if (step === 'clauses') setEditingClause(c.id);
    toast.success(`${c.name} · ${position} wording from library`);
  }
  function editClause(id: string, patch: Partial<DraftClause>) { update({ clauses: draft.clauses.map(c => c.id === id ? { ...c, ...patch } : c) }); }
  function captureClauseRects() {
    return new Map<string, DOMRect>(Array.from(clauseListRef.current?.querySelectorAll<HTMLElement>('[data-editor-clause-id]') ?? [], node => [node.dataset.editorClauseId ?? '', node.getBoundingClientRect()] as const));
  }
  function move(index: number, direction: number) {
    const list = [...draft.clauses]; const a = list[index]; const b = list[index + direction]; if (!a || !b) return;
    clauseRectsBefore.current = captureClauseRects(); pendingClauseScrollId.current = a.id;
    list[index] = b; list[index + direction] = a; update({ clauses: list });
  }
  async function removePendingClause() {
    const clause = pendingClauseRemoval;
    if (!clause) return;
    if (mandatoryTemplateClauseIds.has(clause.id) || (REQUIRED_CLAUSE_NAMES[type] ?? []).includes(clause.name)) { setPendingClauseRemoval(null); toast.error('This clause is mandatory in the selected template and cannot be removed.'); return; }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const row = clauseListRef.current?.querySelector<HTMLElement>(`[data-editor-clause-id="${CSS.escape(clause.id)}"]`);
    const nextIndex = draft.clauses.findIndex(item => item.id === clause.id);
    const nextFocus = draft.clauses[nextIndex + 1]?.id ?? draft.clauses[nextIndex - 1]?.id ?? 'scope';
    clauseRectsBefore.current = captureClauseRects(); pendingClauseScrollId.current = nextFocus === 'scope' ? null : nextFocus;
    setPendingClauseRemoval(null);
    if (row && !reducedMotion) {
      try { await row.animate([{ opacity: 1, transform: 'scale(1) translateY(0px)', filter: 'blur(0px)' }, { opacity: 0, transform: 'scale(0.98) translateY(-3px)', filter: 'blur(1px)' }], { duration: 165, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' }).finished; }
      catch { /* The row may be interrupted by navigation. */ }
    } else if (row) {
      try { await row.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, fill: 'forwards' }).finished; }
      catch { /* The row may be interrupted by navigation. */ }
    }
    update({ clauses: draft.clauses.filter(item => item.id !== clause.id) });
    setFocusClause(nextFocus); setEditingClause(nextFocus === 'scope' ? 'scope' : nextFocus); setClauseError('');
  }
  function pickTemplate(id: string) {
    const selected = TEMPLATES.find(item => item.id === id);
    if (!selected) return;
    const approved = approvedLibrary.filter(clause => clause.contractTypes.includes(selected.type));
    const published = readLegalTemplate(selected.type, draft.category, draft.subcategory, draft.zone, draft.country);
    const categoriesMatch = !published.categories.length || published.categories.includes(`group:${draft.category}`) || published.categories.includes(`item:${draft.category}:${draft.subcategory}`);
    const zonesMatch = !published.zones.length || published.zones.includes('group:GLOBAL') || published.zones.includes(`group:${draft.zone}`) || published.zones.includes(`item:${draft.zone}:${draft.country}`);
    const ruleMatches = (rule: PublishedLegalTemplate['clauses'][number]) => {
      if (rule.appliesWhen.field === 'Always') return true;
      const value = rule.appliesWhen.value ?? '';
      return rule.appliesWhen.field === 'Category'
        ? value === `group:${draft.category}` || value === `item:${draft.category}:${draft.subcategory}`
        : value === 'group:GLOBAL' || value === `group:${draft.zone}` || value === `item:${draft.zone}:${draft.country}`;
    };
    const conditionalClauseIds = new Set(published.questions.filter(question => question.effectsEnabled).flatMap(question => question.clauseEffects.map(effect => effect.clauseId)).filter(clauseId => !published.clauses.some(rule => rule.libraryClauseId === clauseId && rule.mandatory)));
    const clauses = published.configured && categoriesMatch && zonesMatch
      ? published.clauses.filter(rule => ruleMatches(rule) && !conditionalClauseIds.has(rule.libraryClauseId)).flatMap(rule => {
        const clause = approved.find(item => item.id === rule.libraryClauseId);
        return clause ? [{ id: clause.id, name: clause.name, text: clause.standard, position: 'Standard' as const, comments: [] }] : [];
      })
      : draftTemplateClauses(selected.type, approved);
    update({ templateId: selected.id, clauses, value: isCommercial(selected.type) ? draft.value : '0' });
  }
  function save() { const saved = saveDraftVersion(draft, note); saveDraft(saved); setDraft(saved); setNote(''); toast.success(`Draft v${saved.versions.length} saved`); return saved; }
  function ask(kind: 'legal' | 'supplier') {
    const issues = authoringErrors(draft);
    if (kind === 'supplier' && !supplierContacts.some(contact => contact.selected)) issues.push('Select at least one supplier contact before sending the draft.');
    setErrors(issues);
    if (issues.length || unavailable) {
      if (kind === 'supplier' && !supplierContacts.some(contact => contact.selected)) supplierContactsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (kind === 'supplier') setSupplierLegalAcknowledged(false);
    setConfirm(kind);
  }
  function requestLegalSkip() { setLegalSkipAcknowledged(false); setConfirm('skipLegal'); }
  async function sendLegal() {
    const saved = dirty ? saveDraftVersion(draft, note || 'Legal review copy') : draft;
    const sentDraft = sendDraftToLegal({ ...saved, legalPreReviewSkipped: false });
    const sent = legalNote.trim() ? { ...sentDraft, activity: [`Message to Legal: ${legalNote.trim()}`, ...sentDraft.activity] } : sentDraft;
    saveDraft(sent); setDraft(sent); setNote(''); setLegalNote(''); toast.success(`Email to Legal sent · v${sent.versions.length} · simulated`);
    setLegalSkipped(false); setStep('review');
  }
  function addSupplierContact() {
    if (!newContact.name.trim() || !newContact.role.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newContact.email)) {
      setErrors([!newContact.name.trim() ? 'Enter the contact name.' : !newContact.role.trim() ? 'Enter the contact role.' : 'Enter a valid email address, such as name@company.com.']);
      return;
    }
    setErrors([]);
    if(supplierContacts.some(contact=>contact.email.toLowerCase()===newContact.email.trim().toLowerCase())) { setErrors(['This reviewer is already on the supplier contact list.']); return; }
    const contact: SupplierReviewer = {...newContact,email:newContact.email.trim(),name:newContact.name.trim(),selected:true,saveForFuture:rememberReviewer};
    const next=[...supplierContacts,contact]; setSupplierContacts(next); if(rememberReviewer) persistSupplierContacts(next);
    setNewContact({name:'',role:'',email:''});
    setRememberReviewer(true); setAddReviewerOpen(false);
  }
  function persistSupplierContacts(contacts = supplierContacts) {
    if (typeof window === 'undefined') return;
    const key=`connect-contracts:supplier-contacts:${draft.supplier}`;
    const saved=contacts.filter(c=>c.saveForFuture && !SUPPLIER_PROFILES.find(p=>p.name===draft.supplier&&p.email.toLowerCase()===c.email.toLowerCase()&&!c.replacesProfileEmail)).map(({name,role,email,replacesProfileEmail})=>({name,role,email,...(replacesProfileEmail?{replacesProfileEmail}:{})}));
    window.localStorage.setItem(key,JSON.stringify(saved));
  }
  function saveSupplierContactEdit() {
    if (!supplierContactForm.name.trim() || !supplierContactForm.role.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supplierContactForm.email)) {
      toast.error(!supplierContactForm.name.trim() ? 'Enter the reviewer name.' : !supplierContactForm.role.trim() ? 'Enter the reviewer role.' : 'Enter a valid email address.'); return;
    }
    const current=supplierContacts.find(contact=>contact.email===editingSupplierContact); if(!current) return;
    const profile=SUPPLIER_PROFILES.find(item=>item.name===draft.supplier);
    const replacesProfileEmail=current.replacesProfileEmail ?? (profile?.email.toLowerCase()===current.email.toLowerCase()?profile.email:undefined);
    const updated={...current,...supplierContactForm,saveForFuture:true,...(replacesProfileEmail?{replacesProfileEmail}:{})};
    if(supplierContacts.some(contact=>contact.email.toLowerCase()===supplierContactForm.email.trim().toLowerCase()&&contact.email!==editingSupplierContact)) { toast.error('Another supplier reviewer already uses this email.'); return; }
    const next=supplierContacts.map(contact=>contact.email===editingSupplierContact?{...updated,email:updated.email.trim()}:contact); setSupplierContacts(next); persistSupplierContacts(next);
    setEditingSupplierContact(null); toast.success('Reviewer profile updated for this supplier.');
  }
  function sendSupplier() {
    const recipients=supplierContacts.filter(c=>c.selected);
    if (!recipients.length) { setErrors(['Select at least one supplier contact before sending the draft.']); supplierContactsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const saved=dirty?saveDraftVersion(draft,'Supplier pre-review'):draft;
    const legalBypass=legalReviewRequired&&!legalOk;
    const legalNotRequired=!legalReviewRequired;
    const shared=sendAuthoringDraft({ ...saved, supplierReviewSkipped: false, ...(legalBypass?{legalPreReviewSkipped:true}:{}), ...(legalNotRequired?{legalPreReviewNotRequired:true}:{}) }, { legalValidationAcknowledged: legalBypass && supplierLegalAcknowledged, legalValidationRequired: legalReviewRequired });
    if(shared.status!=='Negotiation') { toast.error('Confirm the Legal notice before sending this draft.'); return; }
    const reviewerList=recipients.map((person,index)=>({id:`reviewer-${shared.id}-${index}-${person.email.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,name:person.name,role:person.role,email:person.email,status:'Invited' as const}));
    const sharedWithMessage={...shared,supplierReviewers:reviewerList,activity:[...(supplierMessage.trim()?[`Supplier pre-review message: ${supplierMessage.trim()}`]:[]),...shared.activity]};
    const existing=negotiations.find(item=>item.id===shared.id);
    const base=existing??newNegotiation(sharedWithMessage);
    const supplierReview:SupplierReviewState={phase:'Supplier review',inviteActive:true,round:1,closed:false,recipients:reviewerList,changes:[],comments:[],activity:['Supplier review invitation created · simulated']};
    const nextSession:NegotiationSession={...base,title:sharedWithMessage.title,supplier:sharedWithMessage.supplier,status:'Awaiting supplier',supplierReview,activity:['Supplier review invitation created · simulated',...base.activity]};
    persistSupplierContacts(); saveDraft(sharedWithMessage); saveNegotiation(nextSession); setDraft(sharedWithMessage);
    window.setTimeout(() => {
      const reviewer=reviewerList[0];
      if (!reviewer) return;
      const liability=nextSession.clauses.find(item=>item.name.toLowerCase().includes('limitation of liability'));
      const payment=nextSession.clauses.find(item=>item.name.toLowerCase().includes('payment terms'));
      const termination=nextSession.clauses.find(item=>item.name.toLowerCase().includes('termination for convenience'));
      const demoRequests=[
        ...(liability?[{clause:liability,kind:'Remove' as const,proposed:'',request:'We would like to remove this limitation. Could you suggest an alternative that works for both parties?',comment:'We are concerned about the current liability position and would appreciate an approved alternative.'}]:[]),
        ...(payment?[{clause:payment,kind:'Edit' as const,proposed:payment.original.replace(/sixty \(60\)/i,'ninety (90)'),request:'Could we extend the invoice payment period to 90 days?',comment:'Our internal payment process needs a little more time.'}]:[]),
        ...(termination?[{clause:termination,kind:'Edit' as const,proposed:termination.original.replace(/ninety \(90\)/i,'thirty (30)'),request:'We would prefer a 30-day notice period for termination for convenience.',comment:'A shorter notice period gives us more flexibility to plan capacity.'}]:[]),
      ];
      if (!demoRequests.length) return;
      let demoSession=nextSession;
      for (const item of demoRequests) {
        demoSession=saveSupplierChange(demoSession,{clauseId:item.clause.id,clauseName:item.clause.name,reviewerId:reviewer.id,reviewerName:reviewer.name,kind:item.kind,original:item.clause.original,proposed:item.proposed,comment:item.request});
        demoSession=addSupplierReviewComment(demoSession,{clauseId:item.clause.id,clauseName:item.clause.name,authorId:reviewer.id,authorName:reviewer.name,text:item.comment});
      }
      demoSession=submitSupplierContribution(demoSession,reviewer.id);
      saveNegotiation(demoSession);
      toast.success(`${reviewer.name} submitted ${demoRequests.length} supplier proposals · demo`);
    },2800);
    setSupplierReviewSkipped(false); setErrors([]); setStep('review');
    setSupplierLegalAcknowledged(false); setSupplierMessage('');
    toast.success(`Draft shared with ${recipients.length} supplier contact${recipients.length===1?'':'s'} · simulated`);
  }
  function addSupportingFiles(category: NonNullable<AuthoringDraft['supportingDocuments']>[number]['category'], files: FileList | null) {
    if (!files?.length) return;
    const additions = Array.from(files).map((file, index) => ({ id: `${Date.now()}-${index}-${file.name}`, name: file.name, category, type: file.type || 'Unknown file type', size: file.size, file }));
    const next = { ...draft, supportingDocuments: [...(draft.supportingDocuments ?? []), ...additions], noSupportingDocuments: false };
    setDraft(next);saveDraft(next);
    setErrors([]);
    toast.success(`${additions.length} supporting document${additions.length === 1 ? '' : 's'} added`);
  }
  function removeSupportingDocument(id: string) {
    const next = { ...draft, supportingDocuments: (draft.supportingDocuments ?? []).filter(document => document.id !== id) };
    setDraft(next);saveDraft(next);
  }
  function openDagDetails() {
    saveDraft(draft);
    if(currentApproval)saveApproval(currentApproval);
    void navigate({to:'/approvals-signature',search:{contractId:draft.id,step:'approvals'}});
  }
  function startRequestApprovals() {
    setDagValidationAttempted(true);
    if(requestApprovalRequirements.length){setDagPopoverOpen(true);return;}
    if(currentApproval){setDagPopoverOpen(false);return;}
    const roles=approvalRoute({value:Number(draft.value)||0,data:draft.personalData,critical:draft.category==='IT & Software',supplierPaper:draft.origin==='Supplier paper'}).filter(role=>!role.startsWith('Legal'));
    const reviewers=[
      ...roles.map(role=>({role,who:role==='Business owner'?draft.owner:role==='Procurement'?'L. Coelho':role==='Finance'?'J. Patel':role==='Privacy'?'Privacy counsel':'IT Risk',status:'Pending' as const,note:''})),
      {role:'Legal · final review',who:'S. Kim',status:'Waiting' as const,note:'Released after all earlier approvals and the supplier-reviewed final contract.'},
    ];
    const requestSummary:ApprovalRequestSummary={
      contractType:template?.name??type,
      supplier:draft.supplier,
      legalEntities:(draft.legalEntities?.length?draft.legalEntities:[draft.entity]).join(', '),
      category:[draft.category,draft.subcategory].filter(Boolean).join(' · ')||notProvidedYet,
      zone:[draft.zone,draft.country].filter(Boolean).join(' · ')||notProvidedYet,
      value:commercial?(Number(draft.value)>0?`${currency} ${fmtAmount(draft.value)}`:notProvidedYet):'Not applicable',
      term:`${draft.start} to ${draft.end}`,
      paymentTerms:commercial?requestFieldValue(draft.paymentTiers?paymentTiersText(draft.paymentTiers):draft.paymentDays?`${draft.paymentDays} days`:''):'Not applicable',
      paperType:draft.origin==='Supplier paper'?'Supplier paper':'Our paper',
      negotiationDeck:requestFieldValue(draft.supportingDocuments?.filter(file=>file.category==='Negotiation deck').map(file=>file.name).join(', ')),
      fields:requestPreviewFields,
    };
    const basis={origin:draft.origin,supplier:draft.supplier,value:draft.value,start:draft.start,end:draft.end,category:draft.category??'',subcategory:draft.subcategory??'',zone:draft.zone??'',paymentDays:draft.paymentDays};
    const base:ApprovalRecord={id:draft.id,title:draft.title,supplier:draft.supplier,value:Number(draft.value)||0,entity:requestSummary.legalEntities,owner:draft.owner,source:'Contract',status:'In review',reason:'Early approvals started from a contract request. The final contract will be added after supplier review.',version:1,phase:'Request',requestSummary,approvalBasis:basis,legalReleaseReady:false,document:[],reviewers,events:[],submissions:[{version:1,note:'Contract request · early DAG approvals',phase:'Request',requestSummary,document:[]}],supportingDocuments:draft.supportingDocuments??[],signers:[]};
    const record=approvalEvent(base,draft.owner,'Contract request submitted for early DAG approvals','The final contract will follow after supplier review. Legal is held until the final copy is ready.');
    saveDraft(draft);saveApproval(record);setDagPopoverOpen(false);toast.success('Early DAG approvals started · Legal will follow the supplier-reviewed contract');
  }
  function finishDraft() {
    const saved = dirty ? saveDraftVersion(draft, 'Ready for DAG approval') : draft;
    const roles = ['Business owner','Procurement','Legal'];
    const document = saved.clauses.map(c=>({id:c.id,name:c.name,text:clausePlainText(c.text),risk:null}));
    const legalPending = legalReviewRequired && !isLegalValidated(saved);
    const supplierPending = !saved.supplierPreReviewApproved;
    const acknowledgements = [
      ...(legalPending ? [{ action:'Legal review pending acknowledged', note:'Buyer acknowledged that Legal has not validated this version before DAG submission.' }] : []),
      ...(supplierPending ? [{ action:'Supplier approval pending acknowledged', note:'Buyer acknowledged that Supplier has not approved this draft before DAG submission.' }] : []),
    ];
    const noteText = [legalPending?'Legal review pending at DAG handoff.':'',supplierPending?'Supplier approval pending at DAG handoff.':'',legalSkipped || saved.legalPreReviewSkipped?'Legal pre-review skipped; Legal may still assess the contract during DAG.':'',supplierReviewSkipped || saved.supplierReviewSkipped ? 'Supplier pre-review skipped after confirming supplier alignment.':'',supplierMessage.trim()].filter(Boolean).join(' · ');
    const approvalDraft = { ...saved, ...(!legalReviewRequired?{legalPreReviewNotRequired:true}:{}), ...(acknowledgements.length?{activity:[...acknowledgements.map(event=>`${event.action} by ${saved.owner} · simulated`), ...saved.activity]}:{}) };
    const record: ApprovalRecord = { id:saved.id,title:saved.title,supplier:saved.supplier,value:Number(saved.value)||0,entity:(saved.legalEntities?.length?saved.legalEntities:[saved.entity]).join(', '),owner:saved.owner,source:'Contract',status:'In review',reason:noteText||'Contract submitted for DAG approval',version:Math.max(1,saved.versions.length),document,reviewers:roles.map(role=>({role,who:role==='Legal'?'S. Kim':saved.owner,status:'Pending' as const,note:''})),events:acknowledgements.slice().reverse().map((event,index)=>({sequence:acknowledgements.length-index,who:saved.owner,action:event.action,note:event.note,version:Math.max(1,saved.versions.length)})),submissions:[{version:Math.max(1,saved.versions.length),note:noteText||'Ready for DAG approval',document}],supportingDocuments: saved.supportingDocuments ?? [],signers:[]};
    saveDraft(approvalDraft); saveApproval(record);
    persistSupplierContacts();
    setDraft(approvalDraft); setFinished(true);
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(()=>void navigate({to:'/approvals-signature',search:{contractId:saved.id,step:'approvals'}}),reducedMotion?1800:10400);
  }
  async function review() { setBusy(true); setFindings(await simulateAI(authoringFindings(draft))); setBusy(false); }
  function exportDocument() {
    const pricingVolumeText = draft.pricingVolume ? `\n\nPricing & volume\n${draft.pricingVolume.columns.map(column => column.label).join(' | ')}\n${draft.pricingVolume.rows.map(row => row.join(' | ')).join('\n')}` : '';
    const text = `${draft.title}\n${draft.id} · ${template?.name}\n${(draft.legalEntities?.length ? draft.legalEntities : [draft.entity]).join(', ')} / ${draft.supplier}` + "\n" + `Contract owner: ${draft.owner}` + "\n" + `Editors: ${[...(draft.createdBy && draft.createdBy !== draft.owner ? [draft.createdBy] : []), ...(draft.contractEditors ?? [])].join(', ') || draft.owner}\nEffective: ${draft.start} · End: ${draft.end}\nCommitted value: ${commercial ? fmtAmount(draft.value) : '0'} ${currency}\nPayment terms: ${draft.paymentTiers ? paymentTiersText(draft.paymentTiers) : `${draft.paymentDays} days`}\nLegal: ${!legalReviewRequired ? 'pre-review not required; approved wording unchanged' : legalOk ? `validated v${draft.legal?.version}` : 'not validated'}\nScope: ${clausePlainText(draft.scope)}\nParent agreement: ${draft.parentId || 'None'}\nGoverning law: ${draft.law}${pricingVolumeText}\n\n${draft.clauses.map((c, i) => `${i + 1}. ${c.name}\n${clausePlainText(c.text)}`).join('\n\n')}\n\nDRAFT · Fictional presentation document · Not executed`;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = `${draft.id}-draft.txt`; a.click(); URL.revokeObjectURL(url);
  }
  const hl = (s: StepId) => (step === s ? 'rounded bg-primary-soft/70 px-1 -mx-1 transition-colors' : 'transition-colors');
  function continueStep() {
    if (step === 'supporting') return;
    if (step === 'type') {
      const issues = [
        ...(!draft.supplier ? ['Select a supplier.'] : []),
        ...(!(draft.legalEntities?.length ?? (draft.entity ? 1 : 0)) ? ['Select at least one legal entity.'] : []),
        ...(!draft.owner ? ['Choose a contract owner.'] : []),
        ...(!draft.category ? ['Select a category.'] : []),
        ...(!draft.subcategory ? ['Select a subcategory.'] : []),
        ...(!draft.zone ? ['Select a zone.'] : []),
        ...(!draft.start || !draft.end || draft.end <= draft.start ? ['Enter an end date later than the effective date.'] : []),
        ...(['SOW', 'Amendment'].includes(type) && !draft.parentId ? ['Select the required parent agreement.'] : []),
        ...templateQuestions.filter(q => q.required && questionVisible(q) && !templateAnswers[q.id]?.trim()).map(q => `Answer the required question: ${q.label}.`),
      ];
      setSetupErrors(issues);
      if (issues.length) toast.info('Some required details are still missing. You can continue now, but add them before sending the contract for approval.');
    }
    const nextStep = STEPS[stepIndex + 1]?.id ?? 'review';
    if(step==='terms'&&!currentApproval){setDagNudgeOpen(true);return;}
    goToStep(nextStep);
  }

  function goToStep(next: StepId, clauseId?: string, editSelected = false) {
    if (next === 'legal' && !legalReviewRequired) {
      const nextDraft=draft.legalPreReviewNotRequired?draft:{...draft,legalPreReviewNotRequired:true,legalPreReviewSkipped:false,activity:[`Legal pre-review not required: no changes to the approved Legal template or clauses · simulated`,...draft.activity]};
      if(nextDraft!==draft){saveDraft(nextDraft);setDraft(nextDraft);}
      setLegalSkipped(false); setErrors([]); setStep('review');
      return;
    }
    if (next === 'review' && legalReviewRequired && !legalOk && !legalSkipped && !draft.legalPreReviewSkipped) {
      requestLegalSkip();
      return;
    }
    const apply = () => {
      setStep(next);
      if (next === 'clauses') {
        const target = clauseId ?? 'scope';
        setFocusClause(target);
        setEditingClause(editSelected || target === 'scope' ? target : '');
      } else {
        setFocusClause('');
        setEditingClause('');
      }
    };
    const isCanvasTransition = next !== step && (next === 'clauses' || step === 'clauses');
    const viewDocument = document as Document & { startViewTransition?: (callback: () => void) => unknown };
    if (isCanvasTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && viewDocument.startViewTransition) {
      viewDocument.startViewTransition(() => flushSync(apply));
      return;
    }
    apply();
  }


  function finishCurrentClause() {
    const currentId = focusClause || 'scope';
    const currentIndex = clauseSequence.indexOf(currentId);
    const currentText = currentId === 'scope'
      ? clausePlainText(draft.scope)
      : clausePlainText(draft.clauses.find(clause => clause.id === currentId)?.text ?? '');
    if (!currentText.trim()) {
      setClauseError(currentId === 'scope' ? 'Add the contract scope before marking it done.' : 'Add wording or remove this clause before continuing.');
      setEditingClause(currentId);
      return;
    }
    setClauseError('');
    setReviewedClauseIds(current => new Set(current).add(currentId));
    const nextId = clauseSequence[currentIndex + 1];
    if (nextId) {
      setFocusClause(nextId);
      setEditingClause(nextId);
      return;
    }
    setFocusClause('');
    setEditingClause('');
  }

  const canvasMode = step === 'clauses';
  const requestPreview = step === 'type' || step === 'terms';
  return <div className="space-y-5">
    {finished && <DraftCompletionOverlay draft={draft} templateName={template?.name} legalPending={legalReviewRequired && !legalOk}/>}
    <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2"><Pill tone="neutral">CW Number</Pill><span className="font-semibold tabular-nums">{draft.id}</span><Pill tone={currentApproval?.phase==='Request'||draft.status === 'Negotiation' ? 'primary' : 'neutral'}>{currentApproval?.phase==='Request'?'Request in DAG':draft.status === 'Negotiation' ? 'Supplier review' : 'Draft'}</Pill><span aria-live="polite" className="text-xs text-muted-foreground">{dirty ? 'Unsaved changes' : `Saved · v${draft.versions.length}`}</span></div>
      <div className="flex items-center gap-2">
        {currentApproval ? <><div aria-label="DAG reviewer status; select a status to open the full DAG" className="flex items-center gap-1.5">{currentApproval.reviewers.map(reviewer=>{const description=`${reviewer.role} · ${reviewer.status.toLowerCase()}`;const dotClass=`grid size-6 place-items-center rounded-full text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${reviewer.status==='Approved'?'bg-favorable':reviewer.status==='Changes requested'?'bg-unfavorable':'bg-primary text-primary-foreground'}`;const dotIcon=reviewer.status==='Approved'?<Check className="size-3.5"/>:reviewer.status==='Changes requested'?<X className="size-3.5"/>:<Clock3 className="size-3.5"/>;return reviewer.status==='Waiting'&&reviewer.role.startsWith('Legal')?<HoverCard key={reviewer.role} openDelay={120} closeDelay={120}><HoverCardTrigger asChild><button type="button" aria-label={`Open ${description} in DAG details`} title={`${description} · open the full DAG`} onClick={openDagDetails} className="grid size-6 place-items-center rounded-sm text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><TriangleAlert className="size-4"/></button></HoverCardTrigger><HoverCardContent align="end" className="w-80 space-y-2"><p className="text-sm font-semibold">Legal is waiting for the final draft</p><p className="text-xs leading-5 text-muted-foreground">Legal will receive this stage after the supplier has reviewed the final draft and Legal has completed its pre-review. Complete the final draft in Step 3, then return it for approval.</p><Button type="button" size="sm" variant="outline" className="w-full" onClick={()=>goToStep('clauses')}>Go to Step 3 · finalize draft<ChevronRight className="size-4"/></Button></HoverCardContent></HoverCard>:<button key={reviewer.role} type="button" aria-label={`Open ${description} in DAG details`} title={`${description} · open the full DAG`} onClick={openDagDetails} className={dotClass}>{dotIcon}</button>;})}</div><Button type="button" size="sm" variant="outline" onClick={openDagDetails}>View DAG details<ExternalLink className="size-3.5"/></Button></> : <Popover open={dagPopoverOpen} onOpenChange={open=>{setDagPopoverOpen(open);if(open)setDagValidationAttempted(true);}}><PopoverTrigger asChild><Button size="sm" className="bg-[#f4c542] text-[#20242b] hover:bg-[#e7b934]"><Send className="size-4"/>Start DAG approval</Button></PopoverTrigger><PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] space-y-3 p-4"><div><h3 className="text-sm font-semibold">Start approvals before the contract is complete</h3><p className="mt-1 text-xs text-muted-foreground">Procurement, Business and any required Finance or risk reviewers can start now. Legal waits for the supplier-reviewed final contract.</p></div>{requestApprovalRequirements.length?<><p className="text-sm font-medium text-unfavorable">Complete these required fields first:</p><ul className="space-y-1.5">{requestApprovalRequirements.map(requirement=><li key={requirement.id}><button type="button" className="text-left text-sm text-unfavorable underline decoration-dotted underline-offset-2" onClick={()=>{setDagPopoverOpen(false);goToStep(requirement.step);window.setTimeout(()=>{const target=document.querySelector<HTMLElement>(`[data-dag-field="${requirement.id}"]`);target?.scrollIntoView({behavior:'smooth',block:'center'});target?.querySelector<HTMLElement>('input,button,textarea,[role="combobox"]')?.focus();},80);}}>{requirement.label}</button></li>)}</ul><Button type="button" size="sm" className="w-full" disabled>Start approvals</Button></>:<><p className="text-sm text-favorable">Required request details and the Negotiation Deck are ready.</p><Button type="button" size="sm" className="w-full bg-[#f4c542] text-[#20242b] hover:bg-[#e7b934]" onClick={startRequestApprovals}>Start approvals</Button></>}</PopoverContent></Popover>}
        <Button size="sm" variant="ghost" onClick={() => setHistory(true)}><History className="size-4" />History</Button>
      </div>
    </header>
    {!canvasMode && intake && <div className="rounded-md border-l-4 border-primary bg-primary-soft/40 p-3 text-sm"><b>From request {intake.id}</b> · {intake.supplier} · needed by {intake.neededBy}<p className="text-xs text-muted-foreground">{intake.purpose}</p></div>}
    {!canvasMode && unavailable && <div className="rounded-md bg-unfavorable-soft p-3 text-sm">This request must finish intake review before drafting.</div>}
    {!canvasMode && draft.status === 'Negotiation' && <div className="flex items-center justify-between border-y py-3 text-sm"><span className="font-medium">Supplier review in progress</span><Button size="sm" variant="outline" onClick={()=>onOpenSupplierReview?.(draft.id)}>Open supplier review</Button></div>}
    {!canvasMode && draft.legal?.status === 'Changes proposed' && <div className="border-l-4 border-primary bg-primary-soft/40 p-3 text-sm"><strong>Legal returned v{draft.legal.version} to Procurement</strong><p className="mt-1 whitespace-pre-wrap">{draft.legal.note}</p></div>}
    <nav aria-label="Contract creation steps">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        {STEPS.map((s, i) => <li key={s.id} className="min-w-0"><button type="button" aria-current={step === s.id ? 'step' : undefined} onClick={() => goToStep(s.id)} className={`flex min-h-14 w-full items-center gap-2.5 rounded-md border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${step === s.id ? 'border-primary bg-primary-soft/50 shadow-sm' : 'hover:bg-muted'}`}>
          <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${stepDone[s.id] ? 'bg-favorable text-primary-foreground' : step === s.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{stepDone[s.id] ? <Check className="size-3.5" /> : i + 1}</span>
          <span className="min-w-0"><span className="block text-[10px] leading-4 text-muted-foreground">Step {i + 1}</span><span className="block truncate text-xs font-semibold">{s.title}</span></span>
        </button></li>)}
      </ol>
    </nav>
    <div className="grid items-start gap-6 lg:grid-cols-2">
    {/* LEFT · guided builder */}
    <div className="min-w-0">
      <section className="rounded-lg border bg-card p-5 shadow-sm">
        <h2 className="text-lg font-semibold">{STEPS[stepIndex]?.title}</h2>
        <p className="mb-5 text-sm text-muted-foreground">{STEPS[stepIndex]?.hint}</p>
        {extracting && <p role="status" className="-mt-3 mb-4 text-xs text-muted-foreground">Reading document and extracting suggested details…</p>}
        {step === 'type' && draft.sourceName && !extracting && <p className="-mt-3 mb-4 rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">Started from <span className="font-medium text-foreground">{draft.sourceName}</span>. Review any extracted values before continuing.</p>}

        {step === 'type' && <div className="space-y-7">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{TEMPLATES.map(t => <button key={t.id} type="button" onClick={() => pickTemplate(t.id)} aria-pressed={draft.templateId === t.id} className={`min-h-16 rounded-md border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${draft.templateId === t.id ? 'border-primary bg-primary-soft/50' : 'hover:border-foreground/30 hover:bg-muted'}`}><span className="block text-sm font-semibold">{t.type}</span><span className="mt-0.5 block text-xs text-muted-foreground">{TEMPLATE_BLURB[t.type] ?? t.name}</span></button>)}</div>
          <section className="border-t pt-5">
            <h3 className="text-sm font-semibold">Template classification</h3>
            <p className="mt-1 text-xs text-muted-foreground">Select one subcategory and a zone. Country is optional.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div data-dag-field="category" className={dagFieldError('category')}><TreeMultiSelect label="Category & subcategory" emptyLabel="Select a subcategory" groups={CONTRACT_CATEGORY_GROUPS} value={draft.category && draft.subcategory ? [`item:${draft.category}:${draft.subcategory}`] : []} singleItemSelection allowGroupSelection={false} onApply={selection => { const child = selection.find(item => item.startsWith('item:')); const [category = '', subcategory = ''] = child ? child.slice(5).split(':') : ['', '']; update({ category, subcategory }); }} /></div>
              <div data-dag-field="zone" className={dagFieldError('zone')}><TreeMultiSelect label="Zone & country" emptyLabel="Select a zone" groups={CONTRACT_ZONE_GROUPS} value={draft.zone ? [draft.country ? `item:${draft.zone}:${draft.country}` : `group:${draft.zone}`] : []} onApply={selection => { const child = selection.find(item => item.startsWith('item:')); const [zone = '', country = ''] = child ? child.slice(5).split(':') : [selection.find(item => item.startsWith('group:'))?.slice(6) ?? '']; update({ zone, country }); }} /></div>
            </div>
          </section>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div data-dag-field="supplier" className={`text-sm font-medium ${dagFieldError('supplier')}`}>Supplier <span className="text-unfavorable">*</span><SearchSelect ariaLabel="Supplier" placeholder="Search suppliers…" className={field} value={draft.supplier} options={SUPPLIERS} onChange={v => update({ supplier: v, parentId: '' })} renderOptionAction={option => {
                const profile = SUPPLIER_PROFILES.find(s => s.name === option.value);
                return profile ? <button type="button" onClick={() => setSupplierProfileName(profile.name)} className="shrink-0 rounded px-2 py-1.5 text-xs font-medium text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">View profile<ExternalLink className="ml-1 inline size-3" /></button> : null;
              }} /></div>
              {requiresParentAgreement && <div data-dag-field="parent" className={dagFieldError('parent')}>{parentAgreementField}</div>}
              <div className="text-sm font-medium">Parent supplier / group<SearchSelect ariaLabel="Parent supplier group" placeholder="Search supplier groups…" className={field} value={draft.parentSupplier ?? ''} emptyLabel="No parent supplier" options={SUPPLIERS} onChange={v => update({ parentSupplier: v })} /></div>
              <div data-dag-field="entity" className={`text-sm font-medium ${dagFieldError('entity')}`}>Our legal entities <span className="text-unfavorable">*</span><TreeMultiSelect label="Legal entities" emptyLabel="Select legal entities" groups={AUTHORING_LEGAL_ENTITY_GROUPS} value={legalEntityValues.map(entity => `item:legal-entities:${entity}`)} onApply={selection => { const entities = selection.includes('group:legal-entities') ? [...LEGAL_ENTITIES] : selection.filter(item => item.startsWith('item:legal-entities:')).map(item => item.slice('item:legal-entities:'.length)); update({ entity: entities[0] ?? '', legalEntities: entities, country: draft.country, zone: draft.zone }); }} /></div>
            </div>

          <section className="border-t pt-6">
            <h3 className="text-sm font-semibold">Ownership</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div className="text-sm font-medium">Business unit<SearchSelect ariaLabel="Business unit" placeholder="Search business units…" className={field} value={draft.businessUnit ?? ''} options={[...new Set(CONTRACTS.map(c => c.businessUnit).filter(Boolean))]} onChange={v => update({ businessUnit: v })} /></div>
              <div className="text-sm font-medium">Cost center<SearchSelect ariaLabel="Cost center" placeholder="Search cost centers…" className={field} value={draft.costCenter ?? ''} options={[...new Set(CONTRACTS.map(c => c.costCenter).filter(Boolean))]} onChange={v => update({ costCenter: v })} /></div>
            </div>
          </section>

          <section className="border-t pt-6">
            <h3 className="text-sm font-semibold">Contract ownership</h3>
            <p className="mt-1 text-xs text-muted-foreground">The owner always has edit access. You stay on as an editor if you assign ownership to someone else.</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div><p className="text-sm font-medium">Contract owner <span className="text-unfavorable">*</span></p><SearchSelect ariaLabel="Contract owner" placeholder="Search colleagues…" className={`${field} h-11`} value={draft.owner} options={[...new Set([...CONTRACT_OWNERS, draft.owner].filter(Boolean))]} onChange={owner => { update({ owner }); toast.success(`${owner} assigned as contract owner`); }} /></div>
              <div><p className="text-sm font-medium">Additional editors</p><TreeMultiSelect label="Additional editors" showLabelInTrigger={false} triggerClassName="mt-1" emptyLabel="Choose people" groups={EDITOR_TEAM_GROUPS} value={EDITOR_TEAM_GROUPS.flatMap(group => group.items.filter(person => selectedEditors.includes(person.id)).map(person => `item:${group.id}:${person.id}`))} onApply={selection => { const editors = [...new Set(EDITOR_TEAM_GROUPS.flatMap(group => selection.includes(`group:${group.id}`) ? group.items.map(person => person.id) : group.items.filter(person => selection.includes(`item:${group.id}:${person.id}`)).map(person => person.id)))]; update({ contractEditors: editors }); if (editors.length) toast.success('Editor access updated'); }} /></div>
            </div>
          </section>

          <section className="border-t pt-6">
            <h3 className="text-sm font-semibold">Agreement period & references</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label data-dag-field="term" className={`text-sm font-medium ${dagFieldError('term')}`}>Effective date <span className="text-unfavorable">*</span><input type="date" className={field} value={draft.start} onChange={e => update({ start: e.target.value })} /></label>
              <div data-dag-field="term" className={`min-w-0 text-sm font-medium ${dagFieldError('term')}`}><label htmlFor="contract-end-date">End date <span className="text-unfavorable">*</span></label><div className="mt-1 flex min-w-0 items-center gap-2"><input id="contract-end-date" type="date" className={`${field} mt-0 min-w-0 flex-1`} value={draft.end} onChange={e => update({ end: e.target.value })} /><div className="flex shrink-0 gap-1" role="group" aria-label="Set contract duration">{[12, 24, 36].map(months => <button key={months} type="button" disabled={!draft.start} aria-pressed={draft.end === endDateAfterMonths(draft.start, months)} onClick={() => update({ end: endDateAfterMonths(draft.start, months) })} className={`h-11 rounded-md border px-2 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${draft.end === endDateAfterMonths(draft.start, months) ? 'border-primary bg-primary-soft text-foreground' : 'text-muted-foreground hover:bg-muted'}`}>{months} mo</button>)}</div></div></div>
              <label className="text-sm font-medium">Required signature date <span className="text-xs font-normal text-muted-foreground">Optional</span><input type="date" className={field} value={draft.requiredSignatureDate ?? ''} onChange={e => update({ requiredSignatureDate: e.target.value })} /></label>
              <label className="text-sm font-medium">Source event reference <span className="text-xs font-normal text-muted-foreground">Optional</span><Input className="mt-1" value={draft.sourcingEvent ?? ''} onChange={e => update({ sourcingEvent: e.target.value })} placeholder="e.g. sourcing event ID" /></label>
              {type !== 'MSA' && !requiresParentAgreement && parentAgreementField}
            </div>
          </section>

          <section className="border-t pt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-sm font-semibold">Document source</h3><span className="text-xs text-muted-foreground">Choose whose paper the draft uses.</span></div>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">{(['Buyer template', 'Supplier paper'] as const).map(o => <button key={o} type="button" aria-pressed={draft.origin === o} onClick={() => update({ origin: o })} className={`rounded-md border px-3 py-2 ${draft.origin === o ? 'border-foreground bg-foreground text-background' : 'hover:bg-muted'}`}>{o === 'Buyer template' ? 'Our paper' : 'Supplier paper'}</button>)}</div>
            <label className="mt-4 block text-sm font-medium">Business need <span className="text-xs font-normal text-muted-foreground">Optional</span><textarea className={`${field} min-h-20 resize-y`} value={draft.businessNeed ?? ''} onChange={e => update({ businessNeed: e.target.value })} placeholder="Why does the business need this agreement?" /></label>
          </section>

          <section className="border-t pt-6">
            <h3 className="text-sm font-semibold">Contract name</h3>
            <p className="mt-1 text-xs text-muted-foreground">Generated from supplier, type and agreement dates. You can change it at any time.</p>
            <div data-dag-field="name" className={`mt-3 flex gap-2 ${dagFieldError('name')}`}><Input aria-label="Contract name" className="min-w-0" value={draft.title} onChange={e => { setTitleEdited(true); update({ title: e.target.value }); }} /><Button type="button" variant="outline" size="icon" aria-label="Regenerate contract name" title="Regenerate contract name" onClick={() => { setTitleEdited(false); update({ title: makeContractName(draft.supplier, type, draft.start, draft.end) }); }}><RotateCcw className="size-4" /></Button></div>
          </section>
          <SupportingDocumentsSection documents={draft.supportingDocuments??[]} onAdd={addSupportingFiles} onRemove={removeSupportingDocument} highlightMissing={dagValidationAttempted}/>
          {templateQuestions.length > 0 && <section className="border-t pt-6"><h3 className="text-sm font-semibold">Additional contract details</h3><div className="mt-4 space-y-4">{!templateApplies ? <p className="rounded-sm border border-dashed p-3 text-xs text-muted-foreground">No additional questions apply to the selected category and zone.</p> : templateQuestions.filter(questionVisible).map(question => <div key={question.id} data-dag-field={`question-${question.id}`} className={`grid gap-2 border-b pb-4 last:border-0 ${dagFieldError(`question-${question.id}`)}`}><label className="text-sm font-medium">{question.label}{question.required && <span className="text-unfavorable"> *</span>}</label>{question.type === 'Yes / no' ? <div className="flex gap-2">{['Yes', 'No'].map(answer => <button key={answer} type="button" aria-pressed={templateAnswers[question.id] === answer} onClick={() => { const nextAnswers = { ...templateAnswers, [question.id]: answer }; setTemplateAnswers(nextAnswers); applyQuestionEffects(nextAnswers); }} className={`rounded-sm border px-3 py-1.5 text-sm ${templateAnswers[question.id] === answer ? 'border-primary bg-primary-soft' : 'hover:bg-muted'}`}>{answer}</button>)}</div> : ['Single choice', 'Multiple choice'].includes(question.type) ? <div className="flex flex-wrap gap-2">{question.options.filter(Boolean).map(option => { const selected = question.type === 'Multiple choice' ? (templateAnswers[question.id] ?? '').split(', ').includes(option) : templateAnswers[question.id] === option; return <button key={option} type="button" aria-pressed={selected} onClick={() => { const current = (templateAnswers[question.id] ?? '').split(', ').filter(Boolean); const value = question.type === 'Multiple choice' ? (current.includes(option) ? current.filter(item => item !== option) : [...current, option]).join(', ') : option; const nextAnswers = { ...templateAnswers, [question.id]: value }; setTemplateAnswers(nextAnswers); applyQuestionEffects(nextAnswers); }} className={`rounded-sm border px-3 py-1.5 text-sm ${selected ? 'border-primary bg-primary-soft' : 'hover:bg-muted'}`}>{option}</button>; })}</div> : null}</div>)}</div></section>}          {setupErrors.length > 0 && <div role="status" className="rounded-md border bg-muted/40 p-3 text-sm"><p className="font-medium">Some required details are still missing</p><p className="mt-1 text-xs text-muted-foreground">You can continue for now. Add these details before sending the contract for approval.</p><ul className="mt-1 list-inside list-disc text-xs text-muted-foreground">{setupErrors.map(e => <li key={e}>{e}</li>)}</ul></div>}
        </div>}

        {step === 'terms' && <div className="space-y-5">
          {commercial ? <div className="grid gap-4 sm:grid-cols-2">
            <div data-dag-field="value" className={`text-sm font-medium ${dagFieldError('value')}`}>Committed value<div className="mt-1"><InputGroup className="h-10"><InputGroupAddon className="border-r"><label className="sr-only" htmlFor="contract-currency">Currency</label><select id="contract-currency" aria-label="Currency" className="bg-transparent text-sm outline-none" value={currency} onChange={e => update({ currency: e.target.value })}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></InputGroupAddon><InputGroupInput aria-label="Committed value" inputMode="decimal" value={fmtAmount(draft.value)} onChange={e => update({ value: parseAmount(e.target.value) })} placeholder="0.00" className="text-right tabular-nums" /></InputGroup></div><span className="mt-1 block text-xs text-muted-foreground">{fmtMoney(Number(draft.value) || 0)} {currency}</span></div>
            <div data-dag-field="payment" className={`text-sm font-medium ${dagFieldError('payment')}`}>Payment terms<div className="mt-1"><InputGroup className="h-10"><InputGroupInput aria-label="Payment terms in days" inputMode="numeric" value={draft.paymentDays} onChange={e => update({ paymentDays: e.target.value.replace(/[^0-9]/g, '') })} placeholder="Number of days"/><InputGroupAddon align="inline-end"><InputGroupText>days</InputGroupText></InputGroupAddon></InputGroup></div>{draft.paymentDays !== String(pay.days) ? <button type="button" onClick={() => update({ paymentDays: String(pay.days) })} className="mt-1 inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-normal hover:underline"><Lightbulb className="size-3" />Suggested for {pay.category}: {pay.days} days</button> : <span className="mt-1 block text-xs font-normal text-favorable">Matches {pay.category} suggestion</span>}</div>
          </div> : <p className="rounded-md bg-muted p-3 text-sm">A {type} has no committed value — just dates and law.</p>}
          {commercial && <PaymentTiersEditor value={draft.paymentTiers} onChange={v => update({ paymentTiers: v })} />}
          {commercial && <div className="space-y-4 rounded-md border p-4">
            <label className="flex items-start gap-3"><Switch checked={!!draft.pricingVolume} onCheckedChange={enabled => update({ pricingVolume: enabled ? draft.pricingVolume ?? { columns: [{ id: 'item', label: 'Item' }, { id: 'price', label: 'Unit price' }, { id: 'volume', label: 'Volume' }], rows: [['', '', '']] } : undefined })} aria-label="Add a pricing table"/><span><span className="block text-sm font-medium">Add pricing table</span><span className="mt-0.5 block text-xs font-normal text-muted-foreground">Include item pricing and volume details in this agreement.</span></span></label>
            {draft.pricingVolume && <PricingVolumeEditor value={draft.pricingVolume} onChange={v => update({ pricingVolume: v })} />}
          </div>}
          <div className="text-sm font-medium">Governing law<div className="mt-1 flex flex-wrap gap-1">{['England and Wales', 'New York', 'Illinois'].map(law => <button key={law} type="button" onClick={() => update({ law, clauses: draft.clauses.map(c => c.name === 'Governing Law' ? { ...c, text: `This Agreement is governed by the laws of ${law}.`, position: law === 'England and Wales' ? 'Standard' : 'Fallback' } : c) })} className={`rounded-full border px-3 py-1 text-sm ${draft.law === law ? 'border-foreground bg-foreground text-background' : 'hover:bg-muted'}`}>{law}</button>)}</div></div>
          <label className="flex items-center gap-2 rounded-md border p-3 text-sm"><input type="checkbox" checked={draft.personalData} onChange={e => update({ personalData: e.target.checked })} />The supplier will process personal data</label>
        </div>}

        {step === 'clauses' && <div className="space-y-5">
          <section className="rounded-md border bg-background p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><label className="text-sm font-semibold">Scope / deliverables</label><div className="flex items-center gap-2">
              <Popover open={scopeAiOpen} onOpenChange={setScopeAiOpen}><PopoverTrigger asChild><Button type="button" size="sm" variant="outline"><Sparkles className="size-4" />Edit with AI</Button></PopoverTrigger><PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] space-y-3">
                <div><h3 className="text-sm font-semibold">Describe the change</h3><p className="mt-1 text-xs text-muted-foreground">Tell the contract assistant what to clarify, add, or simplify in this scope.</p></div>
                <Textarea value={scopeAiPrompt} onChange={event => setScopeAiPrompt(event.target.value)} placeholder="For example: add monthly reporting and define a 5-day acceptance window." rows={4} aria-label="Instructions for editing the scope" />
                <p className="text-xs text-muted-foreground">AI suggestions are not connected in this prototype yet. Your instructions will not change the contract text.</p>
                <div className="flex justify-end"><Button type="button" size="sm" disabled={!scopeAiPrompt.trim()} onClick={() => { setScopeAiOpen(false); toast.info('Your instruction is ready for the contract AI connection. The draft was not changed.'); }}>Save instructions</Button></div>
              </PopoverContent></Popover>
              {focusClause === 'scope' ? <Button type="button" size="sm" onClick={finishCurrentClause}><Check className="size-4" />Done</Button> : <Button type="button" size="sm" variant="ghost" onClick={() => { setFocusClause('scope'); setEditingClause('scope'); }}><Pencil className="size-4" />Edit</Button>}
            </div></div>
            <p className="mb-2 text-xs text-muted-foreground">Starter wording · tailor the deliverables and acceptance criteria for this agreement.</p>
            {focusClause === 'scope' ? <InlineClauseEditor key={`scope-${scopeEditorRevision}`} title="Scope / deliverables" value={draft.scope} onChange={text => { setClauseError(''); update({ scope: text }); }} /> : <p className="whitespace-pre-wrap rounded-md bg-muted/30 px-4 py-3 text-sm">{clausePlainText(draft.scope)}</p>}
            {clauseError && focusClause === 'scope' && <p role="alert" className="mt-2 text-xs text-unfavorable">{clauseError}</p>}
          </section>
          <ClauseInsertion active={focusClause === 'scope'} onClick={() => openClauseLibraryAt(0)} />
          <section aria-labelledby="clauses-heading">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <div><h3 id="clauses-heading" className="text-base font-semibold">Contract clauses</h3><p className="mt-1 text-sm text-muted-foreground">{draft.clauses.length} clauses · {requiredTemplateClauseCount} required by this template</p></div>
              <Button type="button" onClick={() => openClauseLibraryAt(draft.clauses.length)}><Plus className="size-4" />Add a New Clause</Button>
            </div>
            <ol ref={clauseListRef} className="space-y-2">{draft.clauses.map((c, i) => {
              const required = mandatoryTemplateClauseIds.has(c.id) || (REQUIRED_CLAUSE_NAMES[type] ?? []).includes(c.name);
              const approved = approvedLibrary.find(item => item.id === c.id && item.contractTypes.includes(type));
              const selected = focusClause === c.id;
              return <Fragment key={c.id}><li data-editor-clause-id={c.id} className={`rounded-md border bg-card p-3 ${selected ? 'border-primary/50 shadow-sm' : ''}`}>
                <div className="flex items-start gap-3">
                  <span className="pt-2 text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                  <button type="button" aria-pressed={selected} className={`min-w-0 flex-1 text-left ${selected ? 'text-primary' : ''}`} onClick={() => { setFocusClause(c.id); setEditingClause(c.id); setClauseError(''); }}>
                    <span className="flex flex-wrap items-center gap-2"><span className="font-medium">{c.name}</span>{required && <span className="inline-flex items-center gap-1 rounded-sm bg-primary-soft px-2 py-0.5 text-xs font-medium"><ShieldCheck className="size-3" />Required</span>}<Pill tone={c.position === 'Custom' ? 'unfavorable' : c.position === 'Fallback' ? 'primary' : 'neutral'}>{c.position === 'Custom' ? 'Edited' : c.position}</Pill></span>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Move ${c.name} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Move ${c.name} down`} disabled={i === draft.clauses.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></Button>
                    <Button type="button" variant={editingClause === c.id ? 'secondary' : 'ghost'} size="icon" className="size-8" aria-label={editingClause === c.id ? `Stop editing ${c.name}` : `Edit ${c.name}`} title={editingClause === c.id ? 'Stop editing' : 'Edit clause'} aria-pressed={editingClause === c.id} onClick={() => { setFocusClause(c.id); setEditingClause(current => current === c.id ? '' : c.id); setClauseError(''); }}><Pencil className="size-4" /></Button>
                    {selected && <Button type="button" size="sm" className="h-8 bg-favorable px-2.5 text-primary-foreground hover:bg-favorable/90" onClick={finishCurrentClause}><Check className="size-4" />Done</Button>}
                    <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Remove ${c.name}`} title={required ? 'Required by this template' : 'Remove clause'} disabled={required} onClick={() => setPendingClauseRemoval(c)}><X className="size-4" /></Button>
                  </div>
                </div>
                {editingClause === c.id && <InlineClauseEditor key={`${c.id}-${clauseEditorRevision}`} title={c.name} value={c.text} onChange={text => { setClauseError(''); editClause(c.id, { text, position: 'Custom' }); }} />}
                {selected && approved && <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3"><span className="mr-1 text-xs text-muted-foreground">Approved wording</span><Button type="button" size="sm" variant={c.position === 'Standard' ? 'secondary' : 'outline'} disabled={c.position === 'Standard'} onClick={() => { editClause(c.id, { text: approved.standard, position: 'Standard' }); setEditingClause(c.id); setClauseEditorRevision(current => current + 1); }}>Standard{c.position === 'Standard' ? ' · In use' : ''}</Button>{approved.fallbacks.map((fallback, index) => { const active = c.position === 'Fallback' && c.text === fallback; return <Button key={index} type="button" size="sm" variant={active ? 'secondary' : 'outline'} disabled={active} onClick={() => { editClause(c.id, { text: fallback, position: 'Fallback' }); setEditingClause(c.id); setClauseEditorRevision(current => current + 1); }}>Option {index + 1}{active ? ' · In use' : ''}</Button>; })}</div>}
                {clauseError && selected && <p role="alert" className="mt-2 text-xs text-unfavorable">{clauseError}</p>}
              </li><li className="list-none"><ClauseInsertion active={selected} onClick={() => openClauseLibraryAt(i + 1)} /></li></Fragment>;
            })}</ol>
            <Button type="button" variant="outline" className="mt-3 h-12 w-full border-dashed text-sm" onClick={() => openClauseLibraryAt(draft.clauses.length)}><Plus className="size-4" />Add a New Clause</Button>
          </section>

          <Sheet open={clauseLibraryOpen} onOpenChange={setClauseLibraryOpen}>
            <SheetContent side="right" className="flex w-[min(760px,calc(100vw-12px))] sm:max-w-[760px] flex-col gap-0 overflow-y-auto p-0 sm:w-[min(760px,calc(100vw-24px))]">
              <div className="border-b px-6 py-5 pr-14"><SheetTitle>Clause library</SheetTitle><SheetDescription className="mt-1">Search approved wording for {type} contracts. Add the standard language or an approved fallback.</SheetDescription></div>
              <div className="flex-1 overflow-y-auto p-5">{creatingNewClause ? <div className="mx-auto max-w-2xl space-y-4"><div><h3 className="text-lg font-semibold">Create a New Clause</h3><p className="mt-1 text-sm text-muted-foreground">Add wording to this contract. You can save it to My clauses after drafting.</p></div><label className="block text-sm font-medium">Clause name<Input autoFocus className="mt-1" value={newClauseName} onChange={event => setNewClauseName(event.target.value)} placeholder="e.g. Service credits" /></label><label className="block text-sm font-medium">Clause text<textarea className={`${field} min-h-48 resize-y`} value={newClauseText} onChange={event => setNewClauseText(event.target.value)} placeholder="Write the clause wording…" /></label><div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setCreatingNewClause(false)}>Cancel</Button><Button type="button" disabled={!newClauseName.trim() || !newClauseText.trim()} onClick={addNewClause}><Plus className="size-4" />Add to contract</Button></div></div> : <LibraryClausePicker library={typeLibrary} mine={myClauses} onPropose={propose} clauses={draft.clauses} onCreateNew={() => setCreatingNewClause(true)} onUse={(clause, wording, position) => { applyFromLibrary(clause, wording, position); setClauseLibraryOpen(false); }} title="Approved clauses" />}</div>
            </SheetContent>
          </Sheet>
        </div>}

        {step === 'legal' && <div className="space-y-5">
          {!legalReviewRequired ? <div className="space-y-4"><div className="flex items-center gap-3 rounded-lg border border-favorable/30 bg-favorable-soft px-4 py-4 text-sm font-medium"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-background text-favorable"><Check className="size-5"/></span><span>No changes to the approved Legal template or clauses. A Legal pre-review isn’t needed.</span></div><div className="flex justify-end"><Button onClick={() => goToStep('review')}>Continue to Supplier review<ChevronRight className="size-4"/></Button></div></div> : <>{templateChanges.length === 0 ? <div className="flex items-center gap-3 rounded-lg border border-favorable/30 bg-favorable-soft px-4 py-4 text-sm font-medium"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-background text-favorable"><Check className="size-5"/></span><span>No changes to the approved Legal template</span></div> : <div className="overflow-hidden rounded-lg border"><div className="border-b bg-muted/40 px-4 py-3 text-sm font-semibold">Template changes</div><div className="divide-y">{templateChanges.map(change => <div key={`${change.label}-${change.detail}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm"><span className="font-medium">{change.label}</span><span className="text-right text-xs text-muted-foreground">{change.detail}</span></div>)}</div></div>}
          {legalOk && <div className="flex items-center gap-2 text-sm font-medium text-favorable"><ShieldCheck className="size-4"/>Legal validation complete</div>}
          {legalPending && <section aria-label="Legal review status" className="space-y-3 rounded-lg border bg-muted/20 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary"><Mail className="size-4"/></span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">Legal review requested · v{draft.legal?.version}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">Legal Reviewer received the request. The Legal team has not reviewed it yet.</p>
                  <a className="mt-1 inline-block break-all text-xs text-primary underline-offset-4 hover:underline" href="mailto:legal.reviewer@example.com">legal.reviewer@example.com</a>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-medium text-primary"><span className="size-1.5 rounded-full bg-primary"/>Awaiting review</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <p className="text-xs text-muted-foreground">Legal Reviewer or another member of the Legal team can complete the review.</p>
              <div className="flex items-center gap-1">
                <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => toast.info('Reminder email prepared for Legal Reviewer · sending is simulated in this prototype.')}><Mail className="size-3.5"/>Email reminder</Button>
                <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => toast.info('Teams reminder prepared for Legal Reviewer · sending is simulated in this prototype.')}><MessageSquare className="size-3.5"/>Teams</Button>
              </div>
            </div>
            {canAct(persona, 'draft.validateLegal') && <div className="flex justify-end border-t pt-2"><Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-muted-foreground" onClick={() => { const done=validateDraftByLegal({ ...draft, legalPreReviewSkipped: false }); saveDraft(done); setDraft(done); setLegalSkipped(false); toast.success(`Legal validated v${done.legal?.version}`); }}><ShieldCheck className="size-3"/>Mark review complete</Button></div>}
          </section>}
          {validationSummary('Legal')}
          <div className="flex flex-wrap justify-end gap-2"><Button disabled={unavailable || legalPending || legalOk} onClick={() => ask('legal')}><Send className="size-4" />{legalPending ? 'Sent to Legal' : legalOk ? 'Validated' : 'Send to Legal'}</Button>{!legalOk && <Button variant="outline" onClick={requestLegalSkip}>Skip Legal</Button>}</div></>}
        </div>}

        {step === 'review' && <div className="space-y-5">
          <div ref={supplierContactsRef} className="divide-y rounded-md border">{supplierContacts.map((contact,index)=>{const initials=contact.name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase();return <div key={`${contact.email}-${index}`} className="flex min-w-0 items-center gap-3 p-3"><Checkbox id={`supplier-reviewer-${index}`} checked={contact.selected} onCheckedChange={checked=>{setSupplierContacts(items=>items.map((item,i)=>i===index?{...item,selected:checked===true}:item));setErrors([]);}} aria-label={`Select ${contact.name} to review`}/><span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary">{initials}</span><label htmlFor={`supplier-reviewer-${index}`} className="min-w-0 flex-1 cursor-pointer"><span className="block truncate text-sm font-medium">{contact.name} <span className="font-normal text-muted-foreground">· {contact.role}</span></span><span className="block truncate text-xs text-muted-foreground">{contact.email}</span></label><Button type="button" size="icon" variant="ghost" className="size-8 shrink-0" aria-label={`Edit ${contact.name}'s supplier profile`} title="Edit reviewer profile" onClick={()=>{setSupplierContactForm({name:contact.name,role:contact.role,email:contact.email});setEditingSupplierContact(contact.email);}}><Pencil className="size-4"/></Button></div>})}{!supplierContacts.length&&<p className="p-3 text-sm text-muted-foreground">No saved contacts yet. Add a reviewer to choose who should receive this draft.</p>}</div>
          {!addReviewerOpen ? <Button type="button" variant="outline" className="w-full justify-center" onClick={()=>setAddReviewerOpen(true)}><Plus className="size-4"/>Add reviewer</Button> : <section className="space-y-4 rounded-lg border bg-muted/20 p-4"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Add reviewer</h3><Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Close add reviewer" onClick={()=>{setAddReviewerOpen(false);setNewContact({name:'',role:'',email:''});}}><X className="size-4"/></Button></div><div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-xs font-medium">Full name<Input value={newContact.name} onChange={e=>setNewContact(v=>({...v,name:e.target.value}))} placeholder="e.g. Alex Morgan"/></label><label className="grid gap-1 text-xs font-medium">Role<Select value={newContact.role} onValueChange={role=>setNewContact(v=>({...v,role}))}><SelectTrigger aria-label="Reviewer role"><SelectValue placeholder="Select a role"/></SelectTrigger><SelectContent><SelectItem value="Account director">Account director</SelectItem><SelectItem value="Commercial contact">Commercial contact</SelectItem><SelectItem value="Legal representative">Legal representative</SelectItem><SelectItem value="Authorized signatory">Authorized signatory</SelectItem><SelectItem value="Other">Other</SelectItem></SelectContent></Select></label><label className="grid gap-1 text-xs font-medium sm:col-span-2">Email address<Input type="email" value={newContact.email} onChange={e=>setNewContact(v=>({...v,email:e.target.value}))} placeholder="name@company.com"/></label></div><label className="flex cursor-pointer items-start gap-2 text-xs text-muted-foreground"><Checkbox checked={rememberReviewer} onCheckedChange={checked=>setRememberReviewer(checked===true)} className="mt-0.5"/><span>Save this person as a reviewer for this supplier for future reviews and signatures.</span></label><div className="flex justify-end gap-2 border-t pt-3"><Button type="button" size="sm" variant="outline" onClick={()=>{setAddReviewerOpen(false);setNewContact({name:'',role:'',email:''});}}>Cancel</Button><Button type="button" size="sm" onClick={addSupplierContact}>Add reviewer</Button></div></section>}
          {draft.status === 'Negotiation' && (() => { const reviewSession=negotiations.find(item=>item.id===draft.id); const review=reviewSession?.supplierReview; const changes=review?.changes.filter(change=>change.round===review.round)??[]; const comments=review?.comments.filter(item=>item.round===review.round&&item.audience==='Supplier-visible')??[]; const supplierLink=`${window.location.origin}/supplier-review/${encodeURIComponent(draft.id)}`; return <section className="space-y-4 rounded-lg border bg-card p-4 shadow-sm" aria-label="Supplier review summary"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2"><Users className="size-4 text-primary"/><h3 className="font-semibold">Supplier Review</h3><Pill tone={review?.phase==='In DAG'?'neutral':'primary'}>{review?.phase==='In DAG'?'DAG started':review?.phase??'Invitation ready'}</Pill></div><p className="mt-1 text-sm text-muted-foreground">{review?.recipients.length??draft.supplierReviewers?.length??0} invited reviewer{(review?.recipients.length??draft.supplierReviewers?.length??0)===1?'':'s'} · invitation stays active until DAG starts.</p></div><div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" onClick={async()=>{try{await navigator.clipboard.writeText(supplierLink);toast.success('Supplier link copied');}catch{toast.error('Could not copy the supplier link');}}}><Copy className="size-4"/>Copy supplier link</Button><Button type="button" size="sm" onClick={()=>onOpenSupplierReview?.(draft.id)}>Open supplier review<ExternalLink className="size-4"/></Button></div></div>
            <div className="grid gap-2 sm:grid-cols-2">{(review?.recipients??draft.supplierReviewers??[]).map(person=><div key={person.id} className="flex items-center justify-between gap-2 rounded-md bg-muted/40 px-3 py-2"><span className="min-w-0"><span className="block truncate text-sm font-medium">{person.name}</span><span className="block truncate text-xs text-muted-foreground">{person.email}</span></span><Pill tone={person.status==='Submitted'?'favorable':person.status==='Reviewing'?'primary':'neutral'}>{person.status}</Pill></div>)}</div>
            <div className="rounded-md border border-dashed p-3 text-sm">{!changes.length&&!comments.length?<span className="text-muted-foreground">No supplier changes or comments yet.</span>:<div className="space-y-2"><p className="font-medium">{changes.length} proposed change{changes.length===1?'':'s'} · {comments.length} comment{comments.length===1?'':'s'}</p>{changes.slice(0,3).map(change=><p key={change.id} className="text-xs text-muted-foreground"><strong className="text-foreground">{change.clauseName}</strong> · {change.kind} proposed by {change.reviewerName} · {change.status}</p>)}{comments.slice(-2).map(comment=><p key={comment.id} className="text-xs text-muted-foreground"><strong className="text-foreground">{comment.authorName}</strong> · {comment.clauseName}: {comment.text}</p>)}</div>}</div>
          </section>; })()}
          {legalReviewRequired && !legalOk && <div className="flex items-start gap-3 rounded-md border border-primary/40 bg-primary-soft/50 p-3 text-sm"><Clock3 className="mt-0.5 size-4 shrink-0 text-primary"/><div><p className="font-semibold">Legal has not validated this version.</p><p className="mt-0.5 text-xs text-muted-foreground">We are waiting for Legal review. You can still send the draft to the supplier after acknowledging this in the email step.</p></div></div>}
          {validationSummary('supplier')}
          <div className="flex justify-end gap-2">{draft.status === 'Negotiation' ? <p className="text-xs text-muted-foreground">Legal joins DAG after the supplier-reviewed final contract is handed off.</p> : <><Button onClick={()=>ask('supplier')}><Send className="size-4"/>Send to Supplier</Button><Button variant="outline" onClick={()=>setConfirm('skipSupplier')}>Skip supplier pre-review</Button></>}</div>
        </div>}

        {step === 'supporting' && <div className="space-y-5">
          <p className="text-sm text-muted-foreground">Negotiation deck and Supplier emails are required. All other supporting documents are optional.</p>
          <div className="grid gap-3 sm:grid-cols-2">{(['Negotiation deck', 'Supplier emails', 'Legal emails', 'Email approvals', 'Other'] as const).map(category => {const required=REQUIRED_DAG_DOCUMENTS.includes(category as typeof REQUIRED_DAG_DOCUMENTS[number]);const attached=draft.supportingDocuments?.filter(file=>file.category===category).length??0;return <div key={category} className="flex min-w-0 items-center justify-between gap-3 rounded-md border p-3"><div className="min-w-0"><p className="flex flex-wrap items-center gap-2 text-sm font-medium">{category}<span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${required?'bg-primary-soft text-primary':'bg-muted text-muted-foreground'}`}>{required?'Required':'Optional'}</span></p><p className="mt-1 text-xs text-muted-foreground">{category === 'Negotiation deck' ? 'PowerPoint presentation used during negotiation' : category === 'Supplier emails' ? 'Email correspondence with the supplier' : category === 'Legal emails' ? 'Legal review and guidance' : category === 'Email approvals' ? 'Approvals received by email' : 'Additional supporting evidence'}</p>{attached>0&&<p className="mt-1 text-xs font-medium text-favorable">{attached} file{attached===1?'':'s'} attached</p>}</div><label className="shrink-0 cursor-pointer rounded-md border px-3 py-2 text-xs font-medium hover:bg-muted focus-within:ring-2 focus-within:ring-ring">{attached?'Add more':'Add files'}<input className="sr-only" type="file" multiple aria-label={`Add ${category.toLowerCase()}`} onChange={event => { addSupportingFiles(category, event.currentTarget.files); event.currentTarget.value = ''; }}/></label></div>})}</div>
          {(draft.supportingDocuments?.length ?? 0) > 0 && <section aria-label="Attached supporting documents"><h3 className="mb-2 text-sm font-semibold">Added to DAG packet</h3><ul className="divide-y rounded-md border">{draft.supportingDocuments?.map(file => <li key={file.id} className="flex min-w-0 items-center gap-3 p-3"><FileText className="size-4 shrink-0 text-primary"/><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{file.name}</span><span className="text-xs text-muted-foreground">{file.category} · {(file.size / 1024 / 1024).toFixed(1)} MB</span></span><Button type="button" size="icon" variant="ghost" aria-label={`Remove ${file.name}`} onClick={() => removeSupportingDocument(file.id)}><X className="size-4"/></Button></li>)}</ul></section>}
          {validationSummary('DAG')}
        </div>}

        <div className="mt-6 flex items-center justify-between border-t pt-4">
          <Button variant="ghost" disabled={stepIndex === 0} onClick={() => goToStep(STEPS[stepIndex - 1]?.id ?? 'type')}><ChevronLeft className="size-4" />Back</Button>
          {step === 'supporting' ? <Button onClick={continueStep}>Submit to DAG<ChevronRight className="size-4" /></Button> : stepIndex < STEPS.length - 1 && !['legal','review'].includes(step) && <Button onClick={continueStep}>Next<ChevronRight className="size-4" /></Button>}
        </div>
      </section>

      {!requestPreview && !canvasMode && hints.length > 0 && <aside className="mt-4 rounded-lg border bg-card p-4"><div className="mb-2 flex items-center gap-2 text-sm font-semibold"><Lightbulb className="size-4 text-primary" />Connect suggests</div><ul className="space-y-1 text-sm text-muted-foreground">{hints.map(h => <li key={h}>• {h}</li>)}</ul></aside>}
    </div>

    {/* RIGHT · live contract */}
    <div className="min-w-0 lg:sticky lg:top-[92px] lg:h-[calc(100vh-110px)]">
      <div style={{ viewTransitionName: 'contract-preview' }} className="flex h-full flex-col overflow-hidden rounded-lg border bg-muted/40">
        <div className="flex items-center gap-2 border-b bg-card px-4 py-2 text-xs">
          <FileText className="size-4" /><span className="font-semibold">{requestPreview ? 'Approval Request' : 'Live contract'}</span>
          {canvasMode && <div className="ml-auto flex items-center gap-2"><Button type="button" size="sm" variant="outline" onClick={() => goToStep('terms')}><ChevronLeft className="size-4" />Previous step</Button><Button type="button" size="sm" variant="default" onClick={() => goToStep('legal')}>Next step<ChevronRight className="size-4" /></Button></div>}
          {legalOk && <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-favorable-soft px-2 py-0.5 font-medium text-favorable"><ShieldCheck className="size-3" />Legal validated</span>}
        </div>
        <div ref={docRef} className="flex-1 overflow-y-auto p-4 sm:p-8">
          {canvasMode && allClausesReviewed && <div role="status" className="mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-lg border border-favorable/30 bg-favorable-soft px-4 py-3 font-sans text-sm"><span className="inline-flex items-center gap-2 font-medium"><Check className="size-4 text-favorable" />All clauses reviewed</span><Button type="button" size="sm" onClick={() => goToStep('legal')}>Continue to Legal validation<ChevronRight className="size-4" /></Button></div>}
          {contractPages.map((pageClauses, pageIndex) => {
            const firstPage = pageIndex === 0;
            const lastPage = pageIndex === contractPages.length - 1;
            const clauseOffset = contractPages.slice(0, pageIndex).reduce((total, page) => total + page.length, 0);
            return <article key={pageIndex} aria-label={`Contract preview page ${pageIndex + 1}`} className="mx-auto mb-6 flex min-h-[842px] w-full max-w-[595px] flex-col rounded-sm border border-border/70 bg-white px-8 py-9 font-serif text-[13px] leading-relaxed text-[#20242b] shadow-md sm:px-12">
              <header className="mb-7 flex min-h-12 items-center border-b pb-4 font-sans">
                {abinbevLogoUnavailable ? <span role="img" aria-label="AB InBev" className="text-lg font-bold tracking-tight text-[#20242b]">AB InBev</span> : <img src={abinbevLogo} alt="AB InBev" className="h-8 max-w-40 object-contain object-left" onError={() => setAbinbevLogoUnavailable(true)} />}
              </header>
              {firstPage && (requestPreview ? <section className="space-y-5 font-sans">
                <div className="rounded-md border-2 border-dashed border-[#d9aa22] bg-[#fff8df] p-4"><p className="text-xs font-bold uppercase tracking-wider text-[#705400]">Approval request</p><h2 className="mt-2 font-serif text-2xl font-bold">{doc.title || 'Approval request'}</h2><p className="mt-2 text-sm leading-6">Request to engage <b>{draft.supplier || notProvidedYet}</b>. Relevant business, procurement, finance and other applicable reviewers can start now.</p></div>
                {['Step 1 · Contract Setup','Step 2 · Commercial Terms'].map(section=><section key={section} className="rounded-sm border px-4 py-3"><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{section}</h3><dl className="grid grid-cols-2 gap-x-5 text-sm">{requestPreviewFields.filter(item=>item.section===section).map(item=><div key={item.label} className="border-t py-2"><dt className="text-xs text-muted-foreground">{item.label}</dt><dd className="mt-1 whitespace-pre-wrap break-words font-medium">{item.value}</dd></div>)}</dl></section>)}
                <p className="border-t pt-3 text-[11px] leading-5 text-muted-foreground">The final contract draft will be attached after supplier review for Legal approval and final signature.</p>
              </section> : <>
                <p role="heading" aria-level={2} className={`mt-0 text-center text-2xl font-bold leading-tight ${hl('type')}`}>{doc.title || 'Untitled agreement'}</p>
                <p className={`mt-6 ${hl('type')}`}>This agreement is made between <b>{(doc.legalEntities?.length ? doc.legalEntities : [doc.entity]).join(', ')}</b> (“Buyer”) and <b>{doc.supplier}</b> (“Supplier”){doc.parentId && <> under master agreement <b>{doc.parentId}</b></>}.</p>
                <p className={`mt-3 ${hl('terms')}`}>It is effective from <b>{doc.start || '—'}</b> until <b>{doc.end || '—'}</b>{commercial && <>, with a committed value of <b>{fmtAmount(doc.value)} {docCurrency}</b> payable {doc.paymentTiers ? <b>as follows: {paymentTiersText(doc.paymentTiers)}</b> : <>within <b>{doc.paymentDays} days</b></>}</>}, and is governed by the laws of <b>{doc.law}</b>.{doc.personalData && ' The Supplier will process personal data on the Buyer’s behalf.'}</p>
                {doc.pricingVolume && <section className="mt-6 break-inside-avoid">
                  <h2 className="mb-2 text-sm font-bold">Pricing & volume</h2>
                  <table className="w-full border-collapse text-left text-[11px] leading-snug">
                    <thead><tr>{doc.pricingVolume.columns.map(column => <th key={column.id} className="border border-foreground/30 bg-muted/60 px-2 py-1.5 font-bold">{column.label || '—'}</th>)}</tr></thead>
                    <tbody>{doc.pricingVolume.rows.length ? doc.pricingVolume.rows.map((row, rowIndex) => <tr key={rowIndex}>{doc.pricingVolume?.columns.map((column, columnIndex) => <td key={column.id} className="border border-foreground/25 px-2 py-1.5">{row[columnIndex] || '—'}</td>)}</tr>) : <tr><td colSpan={doc.pricingVolume.columns.length} className="border border-foreground/25 px-2 py-2 text-muted-foreground">No pricing rows added.</td></tr>}</tbody>
                  </table>
                </section>}
                <div className="mt-6 flex items-center justify-between gap-3 font-sans"><h2 className={`text-sm font-bold uppercase tracking-wide ${hl('clauses')}`}>Scope</h2>{reviewedClauseIds.has('scope') && <span className="inline-flex items-center gap-1 text-xs font-medium text-favorable"><Check className="size-4" />Reviewed</span>}</div>
                <section data-clause="scope" className={`group relative mt-1 rounded px-3 py-2 transition-all ${canvasMode && focusClause === 'scope' ? 'bg-primary-soft/40 ring-1 ring-primary/30' : canvasMode ? 'hover:bg-muted/40' : ''}`} onClick={() => { if (canvasMode) { setFocusClause('scope'); setEditingClause('scope'); } }}>
                  <div className={`whitespace-pre-wrap ${hl('clauses')}`} dangerouslySetInnerHTML={{ __html: clauseHtml(doc.scope) || '<span class="text-muted-foreground">Describe the scope…</span>' }} />
                </section>
              </>)}
              {!requestPreview && pageClauses.map((c, localIndex) => {
                const i = clauseOffset + localIndex;
                const selected = focusClause === c.id && step === 'clauses';
                const required = mandatoryTemplateClauseIds.has(c.id) || (REQUIRED_CLAUSE_NAMES[type] ?? []).includes(c.name);
                return <section key={c.id} data-clause={c.id} onClick={() => { if (canvasMode) { setFocusClause(c.id); setEditingClause(c.id); } }} className={`group relative -mx-3 mt-2 break-inside-avoid scroll-mt-8 rounded px-3 py-2 transition-all duration-300 ease-out ${selected ? 'bg-primary-soft/50 shadow-sm ring-2 ring-primary/50' : canvasMode ? 'hover:bg-muted/50' : 'cursor-pointer hover:bg-muted/60'}`}>
                  <div className="flex items-start gap-2">
                    <h3 className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-sm font-bold">{i + 1}. {c.name}{required && canvasMode && <span className="rounded bg-primary-soft px-1.5 py-0.5 font-sans text-[10px] font-medium">Required</span>}{c.position !== 'Standard' && <span className={`rounded px-1.5 font-sans text-[10px] font-medium ${c.position === 'Custom' ? 'bg-unfavorable-soft text-unfavorable' : 'bg-primary-soft'}`}>{c.position === 'Custom' ? 'Edited' : c.position}</span>}{c.comments.length > 0 && <MessageSquare className="size-3 text-muted-foreground" />}</h3>
                    {canvasMode && reviewedClauseIds.has(c.id) && <span className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-favorable"><Check className="size-4" />Reviewed</span>}
                  </div>
                  <div className="mt-1 whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: clauseHtml(c.text) || '<span class="text-muted-foreground">Write this clause…</span>' }} />
                  {selected && c.comments.map((text, index) => <p key={index} className="mt-2 rounded bg-background/70 p-2 font-sans text-xs"><span className="font-semibold">L. Coelho:</span> {text}</p>)}
                </section>;
              })}
              {lastPage && canvasMode && <div className="mt-5 flex justify-between border-t pt-4 font-sans"><Button type="button" variant="outline" onClick={() => goToStep('terms')}><ChevronLeft className="size-4" />Previous step</Button><Button type="button" variant="default" onClick={() => goToStep('legal')}>Next step: Legal validation<ChevronRight className="size-4" /></Button></div>}
              {lastPage && !requestPreview && <div className="mt-10 grid grid-cols-2 gap-8 text-xs text-muted-foreground"><div className="border-t pt-2">For {(doc.legalEntities?.length ? doc.legalEntities : [doc.entity]).join(', ')}</div><div className="border-t pt-2">For {doc.supplier}</div></div>}
              <footer className="mt-auto flex justify-end border-t pt-3 font-sans text-[10px] text-muted-foreground">Page {pageIndex + 1} of {contractPages.length}</footer>
            </article>;
          })}
          <p className="mt-3 text-center text-[11px] text-muted-foreground">{requestPreview?'Request details reflect the information available so far; open fields are marked “Not provided yet”.':'Fictional presentation document · edits are made in the clause editor.'}</p>
        </div>
      </div>
    </div>
    </div>

    <AlertDialog open={dagNudgeOpen} onOpenChange={setDagNudgeOpen}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>You can start DAG approvals now</AlertDialogTitle><AlertDialogDescription>Procurement, Finance, Business and other applicable reviewers can begin with the request details you have entered. Legal joins only after the supplier has reviewed the final contract and that final draft is added for Legal approval and signature.</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><Button type="button" variant="outline" onClick={()=>{setDagNudgeOpen(false);goToStep('clauses');}}>Continue to Step 3</Button><Button type="button" className="bg-[#f4c542] text-[#20242b] hover:bg-[#e7b934]" onClick={()=>{setDagNudgeOpen(false);setDagValidationAttempted(true);setDagPopoverOpen(true);}}>Start DAG approval</Button></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
    <AlertDialog open={!!confirm} onOpenChange={o => !o && setConfirm(null)}><AlertDialogContent className="max-h-[90vh] overflow-y-auto">
      <AlertDialogHeader><AlertDialogTitle>{confirm === 'dag' ? 'Submit this contract to DAG?' : confirm === 'procurement' ? 'Return proposal to Procurement?' : confirm === 'legal' ? 'Send Legal review email?' : confirm === 'skipLegal' ? 'Skip Legal pre-review?' : confirm === 'skipSupplier' ? 'Proceed without supplier pre-review?' : `Send to ${draft.supplier}?`}</AlertDialogTitle>
      <AlertDialogDescription>{confirm === 'dag' ? 'Legal remains on hold until the supplier-reviewed final contract is ready.' : confirm === 'procurement' ? 'Your proposed changes and note will be saved for Procurement. This does not validate the contract or send a message outside this demo.' : confirm === 'legal' ? `${dirty ? 'A new version will be saved and' : `Version ${draft.versions.length} will be`} added to the Legal review queue. Review the email preview before confirming. Sending is simulated in this prototype.` : confirm === 'skipLegal' ? 'Continue without waiting for a pre-DAG Legal response. Legal can still assess the contract during DAG approval and request changes. Coordinate with Legal if an early review is needed.' : confirm === 'skipSupplier' ? `Continue only if ${draft.supplier} is aligned with the terms in this draft. Legal will stay on hold until the final contract has completed supplier review.` : `The current contract draft will be shared with ${draft.supplier}. Sending is simulated in this prototype.`}</AlertDialogDescription></AlertDialogHeader>
      {confirm === 'legal' && <div className="mt-3 overflow-hidden rounded-lg border bg-background shadow-sm">
        <div className="bg-[#f4c542] px-5 py-4 text-[#20242b]"><div className="flex items-center justify-between gap-3"><span className="text-sm font-extrabold tracking-tight">ONE CONNECT</span><span className="text-[10px] font-semibold tracking-wide">AB INBEV · CONTRACTS</span></div><h3 className="mt-4 text-lg font-bold">Legal review requested</h3><p className="mt-1 text-sm">A contract draft is ready for your review.</p></div>
        <div className="space-y-3 p-5 text-sm"><div className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2"><p><span className="font-medium text-foreground">To</span> · Legal Reviewer · legal.reviewer@example.com</p><p><span className="font-medium text-foreground">From</span> · {draft.owner}</p></div><div className="border-t pt-3"><p className="text-xs font-medium text-muted-foreground">Subject</p><p className="mt-1 font-semibold">Legal review · {draft.id} · {draft.title}</p></div><div className="rounded-md bg-muted/40 p-3"><p>Hello Legal Reviewer,</p><p className="mt-2">Please review this draft for {draft.supplier} before it moves to supplier review.</p><p className="mt-2">Contract: <span className="font-medium">{draft.title}</span><br/>CW Number: <span className="font-medium">{draft.id}</span><br/>Supplier: <span className="font-medium">{draft.supplier}</span></p><p className="mt-2">{templateChanges.length ? 'Template changes included for review:' : 'No changes from the approved Legal template were detected.'}</p>{templateChanges.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">{templateChanges.map(change => <li key={`${change.label}-${change.detail}`}><span className="font-medium">{change.label}</span> · {change.detail}</li>)}</ul>}{legalNote.trim() && <p className="mt-3 border-t pt-3"><span className="font-medium">Message from {draft.owner}:</span><br/>{legalNote}</p>}</div><div className="flex items-center gap-3 rounded-md border bg-background p-3"><span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary-soft text-primary"><FileText className="size-4"/></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{draft.title}.pdf</span><span className="text-xs text-muted-foreground">Contract draft · CW {draft.id} · attached to this email</span></span><Paperclip className="size-4 text-muted-foreground"/></div><label className="block text-sm font-medium">Add a message for Legal <span className="font-normal text-muted-foreground">(optional)</span><textarea autoFocus className={`${field} min-h-20 resize-y`} rows={3} value={legalNote} onChange={e=>setLegalNote(e.target.value)} placeholder="Add context for the Legal review…"/></label><p className="text-[11px] text-muted-foreground">Email preview · sending is simulated in this prototype</p></div>
      </div>}
      {confirm === 'supplier' && <div className="mt-3 overflow-hidden rounded-lg border bg-background shadow-sm">
        <div className="bg-[#f4c542] px-5 py-4 text-[#20242b]"><div className="flex items-center justify-between gap-3"><span className="text-sm font-extrabold tracking-tight">ONE CONNECT</span><span className="text-[10px] font-semibold tracking-wide">AB INBEV · CONTRACTS</span></div><h3 className="mt-4 text-lg font-bold">Contract review requested</h3><p className="mt-1 text-sm">Open the secure review link to view the contract and share comments.</p></div>
        <div className="space-y-3 p-5 text-sm">
          {legalReviewRequired && !legalOk && <div className="space-y-3 rounded-md border border-primary/40 bg-primary-soft/50 p-3"><div className="flex items-start gap-2"><Clock3 className="mt-0.5 size-4 shrink-0 text-primary"/><p><span className="font-semibold">Legal has not validated this version.</span> We are still waiting for review. Do you want to send it to the supplier before Legal validation?</p></div><label className="flex cursor-pointer items-start gap-2 border-t border-primary/20 pt-3 text-xs"><Checkbox checked={supplierLegalAcknowledged} onCheckedChange={checked=>setSupplierLegalAcknowledged(checked===true)} className="mt-0.5"/><span>I understand that Legal has not reviewed this draft and may request changes later. I acknowledge the risk and want to proceed.</span></label></div>}
          <div className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2"><p><span className="font-medium text-foreground">To</span> · {supplierContacts.filter(contact=>contact.selected).map(contact=>`${contact.name} <${contact.email}>`).join(', ')}</p><p><span className="font-medium text-foreground">From</span> · {draft.owner}</p></div>
          <div className="border-t pt-3"><p className="text-xs font-medium text-muted-foreground">Subject</p><p className="mt-1 font-semibold">Contract review · {draft.id} · {draft.title}</p></div>
          <div className="rounded-md bg-muted/40 p-3"><p>Hello {supplierContacts.filter(contact=>contact.selected).map(contact=>contact.name.split(/\s+/)[0]).join(', ') || draft.supplier},</p><p className="mt-2">Please review the contract draft and share your comments or proposed changes with us. Use the secure link below to open the document and add your review.</p><p className="mt-2">Contract: <span className="font-medium">{draft.title}</span><br/>CW Number: <span className="font-medium">{draft.id}</span><br/>Supplier: <span className="font-medium">{draft.supplier}</span></p>{supplierMessage.trim()&&<p className="mt-3 border-t pt-3"><span className="font-medium">Message from {draft.owner}:</span><br/>{supplierMessage}</p>}</div>
          <a href={`${window.location.origin}/supplier-review/${encodeURIComponent(draft.id)}`} className="flex items-center gap-3 rounded-md border border-primary/30 bg-primary-soft/30 p-3 text-primary hover:bg-primary-soft/60"><span className="grid size-9 shrink-0 place-items-center rounded-md bg-background"><ExternalLink className="size-4"/></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Open contract and add comments</span><span className="block truncate text-xs">Secure supplier review · CW {draft.id}</span></span></a>
          <label className="block text-sm font-medium">Message to supplier <span className="font-normal text-muted-foreground">(optional)</span><textarea autoFocus className={`${field} min-h-20 resize-y`} rows={3} value={supplierMessage} onChange={e=>setSupplierMessage(e.target.value)} placeholder="Add a message to accompany the draft…"/></label>
          <p className="text-[11px] text-muted-foreground">Email preview · sending is simulated in this prototype</p>
        </div>
      </div>}
      {confirm === 'skipLegal' && <div className="mt-3 space-y-3 rounded-lg border border-primary/40 bg-primary-soft/50 p-4"><div className="flex items-start gap-2 text-sm"><Clock3 className="mt-0.5 size-4 shrink-0 text-primary"/><p><span className="font-semibold">Legal has not validated this draft.</span> Legal may still review it during DAG and request changes.</p></div><label className="flex cursor-pointer items-start gap-2 border-t border-primary/20 pt-3 text-xs"><Checkbox checked={legalSkipAcknowledged} onCheckedChange={checked=>setLegalSkipAcknowledged(checked===true)} className="mt-0.5"/><span>I understand Legal has not completed the pre-review, and I want to continue without it.</span></label></div>}
      {confirm === 'dag' && <div className="mt-3 space-y-3">
        {legalReviewRequired && !isLegalValidated(draft) && <div className="space-y-3 rounded-lg border border-primary/40 bg-primary-soft/50 p-4"><div className="flex items-start gap-2 text-sm"><Clock3 className="mt-0.5 size-4 shrink-0 text-primary"/><p><span className="font-semibold">{draft.legal?.status === 'In review' ? 'Legal is still reviewing this version.' : 'Legal has not validated this version.'}</span> You can submit to DAG while Legal review remains outstanding.</p></div><label className="flex cursor-pointer items-start gap-2 border-t border-primary/20 pt-3 text-xs"><Checkbox checked={dagLegalAcknowledged} onCheckedChange={checked=>setDagLegalAcknowledged(checked===true)} className="mt-0.5"/><span>I acknowledge that Legal has not completed its review and want to continue to DAG.</span></label></div>}
        {!draft.supplierPreReviewApproved && <div className="space-y-3 rounded-lg border border-primary/40 bg-primary-soft/50 p-4"><div className="flex items-start gap-2 text-sm"><Clock3 className="mt-0.5 size-4 shrink-0 text-primary"/><p><span className="font-semibold">Supplier approval is still pending.</span> The supplier has not approved this draft. You can submit to DAG while their response is outstanding.</p></div><label className="flex cursor-pointer items-start gap-2 border-t border-primary/20 pt-3 text-xs"><Checkbox checked={dagSupplierAcknowledged} onCheckedChange={checked=>setDagSupplierAcknowledged(checked===true)} className="mt-0.5"/><span>I acknowledge that the supplier has not approved the draft and want to continue to DAG.</span></label></div>}
      </div>}
      <AlertDialogFooter><AlertDialogCancel>Go back</AlertDialogCancel><AlertDialogAction disabled={(confirm === 'skipLegal' && !legalSkipAcknowledged) || (confirm === 'supplier' && legalReviewRequired && !legalOk && !supplierLegalAcknowledged) || (confirm === 'dag' && ((legalReviewRequired && !isLegalValidated(draft) && !dagLegalAcknowledged) || (!draft.supplierPreReviewApproved && !dagSupplierAcknowledged)))} onClick={() => { const k = confirm; setConfirm(null); if (k === 'dag') finishDraft(); else if (k === 'procurement') { const returned = returnDraftToProcurement(draft, legalNote); saveDraft(returned); setDraft(returned); setLegalNote(''); toast.success('Proposal returned to Procurement · simulated'); } else if (k === 'legal') void sendLegal(); else if (k === 'skipLegal') { const next = { ...draft, legalPreReviewSkipped: true, activity: [`Legal pre-review explicitly skipped by ${draft.owner}; Legal may still review during DAG · simulated`, ...draft.activity] }; saveDraft(next); setDraft(next); setLegalSkipped(true); setErrors([]); setStep('review'); } else if (k === 'skipSupplier') { const next = { ...draft, supplierReviewSkipped: true, activity: [`Supplier pre-review skipped by ${draft.owner} after confirming supplier alignment · simulated`, ...draft.activity] }; saveDraft(next); setDraft(next); setSupplierReviewSkipped(true); setErrors([]); setStep('review'); } else if(k==='supplier') sendSupplier(); }}>{confirm === 'dag' ? 'Acknowledge and submit to DAG' : confirm === 'procurement' ? 'Return to Procurement' : confirm === 'legal' ? 'Send email to Legal' : confirm === 'skipLegal' ? 'Acknowledge and skip Legal' : confirm === 'skipSupplier' ? 'Proceed without supplier pre-review' : 'Send to Supplier'}</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
    <AlertDialog open={pendingClauseRemoval !== null} onOpenChange={open => { if (!open) setPendingClauseRemoval(null); }}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>Remove this clause?</AlertDialogTitle><AlertDialogDescription>{pendingClauseRemoval ? `Remove “${pendingClauseRemoval.name}” from this draft? You can add it again from the clause library.` : 'Remove this clause from the draft?'}</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><AlertDialogCancel>Keep clause</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={event => { event.preventDefault(); void removePendingClause(); }}>Remove clause</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
    <Sheet open={editingSupplierContact !== null} onOpenChange={open => { if (!open) setEditingSupplierContact(null); }}><SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg"><div className="space-y-5 pt-4"><div className="flex items-center gap-3"><span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary">{supplierContactForm.name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</span><div><SheetTitle>{supplierContactForm.name || 'Reviewer profile'}</SheetTitle><SheetDescription>{supplierContactForm.role} · {draft.supplier}</SheetDescription></div></div><p className="text-sm text-muted-foreground">Update this reviewer’s contact information for future contract reviews with this supplier.</p><label className="grid gap-1 text-sm font-medium">Email address<Input autoFocus type="email" value={supplierContactForm.email} onChange={event=>setSupplierContactForm(form=>({...form,email:event.target.value}))}/></label><div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="outline" onClick={()=>setEditingSupplierContact(null)}>Cancel</Button><Button type="button" onClick={saveSupplierContactEdit}><Save className="size-4"/>Save profile</Button></div></div></SheetContent></Sheet>
    <Sheet open={supplierProfileName !== null} onOpenChange={open => { if (!open) setSupplierProfileName(null); }}><SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">{supplierProfileName && (() => { const profile = SUPPLIER_PROFILES.find(item => item.name === supplierProfileName); const contracts = CONTRACTS.filter(item => item.supplier === supplierProfileName); const initials = supplierProfileName.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase(); return <div className="space-y-5 pt-4"><SheetTitle className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-full bg-primary-soft text-sm text-primary">{initials}</span>{supplierProfileName}</SheetTitle><SheetDescription>Supplier profile · staying in contract setup</SheetDescription>{profile && <div className="grid grid-cols-2 gap-3 text-sm"><div className="rounded-md border p-3"><span className="text-muted-foreground">Category</span><p className="mt-1 font-medium">{profile.category}</p></div><div className="rounded-md border p-3"><span className="text-muted-foreground">Headquarters</span><p className="mt-1 font-medium">{profile.headquarters}</p></div><div className="rounded-md border p-3"><span className="text-muted-foreground">Contact</span><p className="mt-1 font-medium">{profile.contact}</p></div><div className="rounded-md border p-3"><span className="text-muted-foreground">Relationship owner</span><p className="mt-1 font-medium">{profile.owner}</p></div></div>}<section><h3 className="mb-2 text-sm font-semibold">Existing contracts</h3><div className="divide-y rounded-md border">{contracts.map(item => <div key={item.id} className="p-3"><p className="font-medium">{item.title}</p><p className="mt-1 text-xs text-muted-foreground">{item.id} · {item.type} · {item.stage}</p></div>)}</div></section></div>; })()}</SheetContent></Sheet>
    <Sheet open={history} onOpenChange={setHistory}><SheetContent className="overflow-y-auto"><SheetTitle>Versions & activity</SheetTitle><SheetDescription>Restore an earlier version into the working draft.</SheetDescription>
      <div className="mt-4 space-y-3">{[...draft.versions].reverse().map(v => <div key={v.version} className="border-b pb-3"><div className="text-sm font-semibold">v{v.version} · {v.note}</div><Button variant="link" size="sm" className="px-0" onClick={() => { update(v.content); setHistory(false); toast.info(`Restored v${v.version}`); }}>Restore</Button></div>)}{!draft.versions.length && <p className="text-sm text-muted-foreground">No versions saved yet.</p>}</div>
      <h3 className="mt-6 text-sm font-semibold">Activity</h3><ul className="mt-2 space-y-1 text-xs text-muted-foreground">{draft.activity.map((a, i) => <li key={i}>{a}</li>)}</ul>
    </SheetContent></Sheet>
  </div>;
}
