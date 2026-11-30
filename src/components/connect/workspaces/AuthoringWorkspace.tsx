import { HandshakeLoader } from '@/components/connect/HandshakeLoader';
import { PERSONA_OWNER, personalClause, proposeClause, paymentTiersText } from '@/lib/contract-extras';
import { PaymentTiersEditor } from '@/components/connect/PaymentTiersEditor';
import { usePersona } from "@/components/connect/PersonaContext";
import { canAct, rowsForPersona } from "@/lib/personas";
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { flushSync } from 'react-dom';
import { SearchSelect } from '@/components/connect/SearchSelect';
import { TreeMultiSelect, type TreeSelectGroup } from '@/components/connect/TreeMultiSelect';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
import { PricingVolumeEditor } from '@/components/connect/PricingVolumeEditor';
import { Link } from '@tanstack/react-router';
import { pdfText } from '@/lib/pdf-text';
import { docxText } from '@/lib/docx-text';
import { extractTerms } from '@/lib/lifecycle-gaps';
import { consumeContractCreation } from '@/lib/contract-creation-start';
import { toast } from 'sonner';
import { Pencil, Plus, X, Save, Download, Sparkles, ArrowUp, ArrowDown, RotateCcw, Send, Check, ChevronLeft, ChevronRight, History, Lightbulb, FileText, ExternalLink, MessageSquare, Bold, Italic, Underline, List, ListOrdered, Volume2, VolumeX, Play } from 'lucide-react';
import { Pill } from '@/components/connect/primitives';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { ShieldCheck, Scale } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { LibraryClausePicker } from '@/components/connect/LibraryClausePicker';
import type { LibraryClause } from '@/data/contracts';
import { CONTRACTS, CATEGORIES, SUBCATEGORIES, LEGAL_ENTITIES, SUPPLIERS, SUPPLIER_PROFILES, TEMPLATES, REQUIRED_CLAUSE_NAMES, RICH_CLAUSE_PREFIX, clausePlainText, authoringErrors, authoringFindings, draftContent, draftTemplateClauses, isCommercial, newAuthoringDraft, saveDraftVersion, sendAuthoringDraft, sendDraftToLegal, validateDraftByLegal, isLegalValidated, suggestedPaymentDays, CURRENCIES, simulateAI, fmtMoney, type ApprovalRecord, type AuthoringDraft, type DraftClause } from '@/data/contracts';
import { useRequests } from '@/components/connect/RequestContext';
import { returnDraftToProcurement } from '@/lib/legal-review';

const field = 'mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30';

function ClauseInsertion({ onClick, active = false, affordance = 'Add a New Clause' }: { onClick: () => void; active?: boolean; affordance?: string }) {
  const reveal = active ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0 group-hover/add:translate-y-0 group-hover/add:opacity-100';
  return <div className="group/add relative z-10 -my-1 flex h-3 items-center justify-center"><div className={`absolute inset-x-0 top-1/2 border-t border-primary/50 transition-opacity ${active ? 'opacity-100' : 'opacity-0 group-hover/add:opacity-100 group-focus-within/add:opacity-100'}`} /><button type="button" onClick={onClick} className={`relative inline-flex items-center gap-1 rounded-full border border-primary/40 bg-background px-3 py-1 font-sans text-[11px] font-medium text-primary shadow-sm transition-[transform,opacity,background-color] duration-150 hover:bg-primary-soft focus-visible:translate-y-0 focus-visible:opacity-100 ${reveal}`}><Plus className="size-3" />{affordance}</button></div>;
}
const STEPS = [
  { id: 'type', title: 'Contract setup', hint: 'Set the agreement type, parties, classification and dates.' },
  { id: 'terms', title: 'Commercial terms', hint: 'Value, dates and law.' },
  { id: 'clauses', title: 'Scope & clauses', hint: 'Describe the work, tune the clauses.' },
  { id: 'legal', title: 'Legal validation', hint: 'Legal checks the saved version before it leaves the company.' },
  { id: 'review', title: 'Send to supplier', hint: 'Share the Legal-validated version.' },
] as const;
const CLAUSE_TOUR = [
  { title: 'Start with Scope', target: 'scope', text: 'Start with Scope. Describe the work and deliverables in this contract. Select Done when you are ready to review the clauses.' },
  { title: 'Review the clauses', target: 'first-clause', text: 'These clauses follow the wording recommended by Legal. You can edit the text here. Changes to approved wording are flagged for Legal review.' },
  { title: 'Move through the workflow', target: 'workflow-controls', text: 'Use Previous step to return to Commercial terms, or Next step to continue to Legal validation. You can also add a new clause at any time.' },
  { title: 'Add or create a clause', target: 'insert-clause', text: 'Use Add a New Clause between sections to browse the approved library, choose standard or fallback wording, or create a custom clause.' },
] as const;
type StepId = (typeof STEPS)[number]['id'];
const fmtAmount = (raw: string) => { if (!raw) return ''; const [i, d] = raw.split('.'); const int = (i ?? '').replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ','); return d !== undefined ? `${int}.${d}` : int; };
const parseAmount = (text: string) => { const clean = text.replace(/[^0-9.]/g, ''); const [i, ...rest] = clean.split('.'); return rest.length ? `${i}.${rest.join('').slice(0, 2)}` : (i ?? ''); };
const TEMPLATE_BLURB: Record<string, string> = { MSA: 'Long-term services framework', SOW: 'Specific project under an MSA', NDA: 'Protect confidential info', DPA: 'Personal-data processing', SaaS: 'Software subscription', Supply: 'Goods & materials supply' };
const ZONES = ['SAZ', 'NAZ', 'MAZ', 'APAC', 'AFR', 'EUR'];
const COUNTRIES = ['Brazil', 'Germany', 'United Kingdom', 'United States'];
const AUTHORING_CATEGORY_GROUPS: TreeSelectGroup[] = CATEGORIES.map(category => ({ id: category, label: category, items: (SUBCATEGORIES[category] ?? []).map(subcategory => ({ id: subcategory, label: subcategory })) }));
const AUTHORING_ZONE_GROUPS: TreeSelectGroup[] = [
  { id: 'SAZ', label: 'SAZ', items: [{ id: 'Brazil', label: 'Brazil' }] },
  { id: 'NAZ', label: 'NAZ', items: [{ id: 'United States', label: 'United States' }] },
  { id: 'MAZ', label: 'MAZ', items: [] },
  { id: 'APAC', label: 'APAC', items: [] },
  { id: 'AFR', label: 'AFR', items: [] },
  { id: 'EUR', label: 'EUR', items: [{ id: 'Germany', label: 'Germany' }, { id: 'United Kingdom', label: 'United Kingdom' }] },
];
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

function InlineClauseEditor({ title, value, onChange, onClose }: { title: string; value: string; onChange: (text: string) => void; onClose: () => void }) {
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
  return <div className="mt-3 overflow-hidden rounded-md border border-primary/40 bg-background shadow-sm ring-2 ring-primary/15">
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
    <div className="flex justify-end border-t px-2 py-2"><Button type="button" size="sm" variant="ghost" onClick={event => { event.stopPropagation(); onClose(); }}><X />Close editor</Button></div>
  </div>;
}

export function AuthoringWorkspace({ requestId, draftId, onNegotiate, initialStep = 'type', initialClause = '' }: { requestId?: string | undefined; draftId?: string | undefined; onNegotiate?: (id: string) => void; initialStep?: StepId; initialClause?: string }) {
  const reactId = useId();
  const { requests, drafts, saveDraft, library, saveClause, saveApproval } = useRequests(); const { persona } = usePersona();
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
    return requestId ? fresh : { ...fresh, title: 'New contract', supplier: '', entity: '', value: '', start: '', end: '', scope: '', businessNeed: '', category: '', subcategory: '', zone: '', country: '', parentSupplier: '', businessUnit: '', costCenter: '', requiredSignatureDate: '', sourcingEvent: '', parentId: '' };
  });
  const [step, setStep] = useState<StepId>(persona === 'Legal' ? 'legal' : initialStep);
  const [titleEdited, setTitleEdited] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [setupErrors, setSetupErrors] = useState<string[]>([]);
  const [supplierProfileName, setSupplierProfileName] = useState<string | null>(null);
  const [legalNote, setLegalNote] = useState('');
  const [supplierMessage, setSupplierMessage] = useState('');
  const [supplierContacts, setSupplierContacts] = useState<{name:string;role:string;email:string;selected:boolean}[]>([]);
  const [newContact, setNewContact] = useState({name:'',role:'',email:''});
  const [legalSkipped, setLegalSkipped] = useState(false);
  const [finished, setFinished] = useState(false);
  const [focusClause, setFocusClause] = useState('');
  const [editingClause, setEditingClause] = useState('');
  const [reviewedClauseIds, setReviewedClauseIds] = useState<Set<string>>(() => new Set());
  const [clauseError, setClauseError] = useState('');
  const [clauseTourOpen, setClauseTourOpen] = useState(false);
  const [clauseTourIndex, setClauseTourIndex] = useState(0);
  const [clauseTourMuted, setClauseTourMuted] = useState(false);
  const [note, setNote] = useState('');
  const [history, setHistory] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [findings, setFindings] = useState<ReturnType<typeof authoringFindings> | null>(null);
  const [busy, setBusy] = useState(false);
  const [newClauseName, setNewClauseName] = useState('');
  const [newClauseText, setNewClauseText] = useState('');
  const [creatingNewClause, setCreatingNewClause] = useState(false);
  const [clauseInsertAt, setClauseInsertAt] = useState<number | null>(null);
  const [clauseLibraryOpen, setClauseLibraryOpen] = useState(false);
  const [confirm, setConfirm] = useState<'legal' | 'supplier' | 'procurement' | 'skipLegal' | 'skipSupplier' | null>(null);
  const docRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!requestId || !intake) return; const existing = drafts.find(d => d.requestId === requestId); setDraft(existing ?? newAuthoringDraft(`D-${requestId}`, intake, approvedLibrary)); }, [requestId, intake?.id]);
  useEffect(() => { if (initialClause) { setFocusClause(initialClause); setEditingClause(initialClause); } else if (initialStep === 'clauses') { setFocusClause('scope'); setEditingClause('scope'); } }, [initialClause, initialStep]);
  useEffect(() => { if (!requestId && !draftId && !drafts.some(d => d.id === draft.id)) saveDraft(draft); }, [draft.id, draftId, requestId]);
  const savedDraft = drafts.find(d => d.id === draftId);
  useEffect(() => { if (savedDraft) setDraft(savedDraft); }, [draftId, savedDraft?.versions.length, savedDraft?.status]);
  useEffect(() => { if (!draft.supplier || typeof window === 'undefined') return; const profile=SUPPLIER_PROFILES.find(s=>s.name===draft.supplier); const saved=JSON.parse(window.localStorage.getItem(`connect-contracts:supplier-contacts:${draft.supplier}`)??'[]') as {name:string;role:string;email:string}[]; const contacts=[...(profile?[{name:profile.contact,role:profile.contactRole,email:profile.email}]:[]),...saved].filter((c,i,a)=>a.findIndex(x=>x.email.toLowerCase()===c.email.toLowerCase())===i); setSupplierContacts(contacts.map(c=>({...c,selected:true}))); }, [draft.supplier]);
  useEffect(() => { if (!focusClause) return; docRef.current?.querySelector(`[data-clause="${focusClause}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, [focusClause]);
  const template = TEMPLATES.find(t => t.id === draft.templateId);
  const type = template?.type ?? 'MSA';
  const typeLibrary = approvedLibrary.filter(c => c.contractTypes.includes(type));
  const templateBaseline = draftTemplateClauses(type, approvedLibrary);
  const templateChanges = [
    ...draft.clauses.filter(c => { const original = templateBaseline.find(b => b.name === c.name); return !original || clausePlainText(original.text) !== clausePlainText(c.text); }).map(c => ({ label: c.name, detail: templateBaseline.some(b => b.name === c.name) ? 'Wording edited' : 'Added to this draft' })),
    ...templateBaseline.filter(c => !draft.clauses.some(current => current.name === c.name)).map(c => ({ label: c.name, detail: 'Removed from this draft' })),
  ];
  const commercial = isCommercial(type);
  const latest = draft.versions.at(-1);
  const dirty = !latest || JSON.stringify(draftContent(draft)) !== JSON.stringify(latest.content);
  const currency = draft.currency ?? 'USD';
  const legalOk = isLegalValidated(draft) && !dirty;
  const legalPending = draft.legal?.status === 'In review' && draft.legal.version === draft.versions.length && !dirty;
  const pay = suggestedPaymentDays(draft.supplier);
  const doc = draft;
  const docCurrency = currency;
  const parentAgreements = CONTRACTS.filter(c => c.supplier === draft.supplier && (type === 'SOW' ? c.type === 'MSA' && ['Active', 'Renewal'].includes(c.stage) : c.stage !== 'Request' && c.stage !== 'Authoring'));
  const unavailable = !!requestId && !intake;
  const stepIndex = STEPS.findIndex(s => s.id === step);
  const clauseSequence = ['scope', ...draft.clauses.map(clause => clause.id)];
  const allClausesReviewed = clauseSequence.every(id => reviewedClauseIds.has(id));
  const stepDone: Record<StepId, boolean> = {
    type: !!draft.title.trim() && !!draft.supplier && !!draft.entity && !!draft.category && !!draft.subcategory && !!draft.zone && !!draft.start && !!draft.end && draft.end > draft.start && (!['SOW', 'Amendment'].includes(type) || !!draft.parentId),
    terms: !!draft.start && !!draft.end && draft.end > draft.start && (!commercial || Number(draft.value) >= 0),
    clauses: !!clausePlainText(draft.scope).trim() && draft.clauses.length > 0 && draft.clauses.every(c => clausePlainText(c.text).trim()),
    legal: legalOk || draft.status === 'Negotiation',
    review: draft.status === 'Negotiation',
  };
  const custom = draft.clauses.filter(c => c.position === 'Custom').length;
  const hints: string[] = [
    ...(Number(draft.value) >= 1_000_000 && commercial ? ['Above $1M — Finance approval will be added automatically.'] : []),
    ...(draft.personalData ? ['Personal data involved — add Data Protection and plan a DPA.'] : []),
    ...(draft.origin === 'Supplier paper' ? ['Supplier paper — Legal will review deviations from your playbook.'] : []),
    ...(custom ? [`${custom} custom clause${custom > 1 ? 's' : ''} — these need Legal review.`] : []),
    ...(['SOW', 'Amendment'].includes(type) && !draft.parentId ? ['Choose the agreement this contract is based on.'] : []),
  ];
  function update(patch: Partial<AuthoringDraft>) {
    setDraft(d => {
      const next = { ...d, ...patch, status: 'Draft' as const };
      if (Object.hasOwn(patch, 'entity') && !Object.hasOwn(patch, 'country')) {
        const country = /Brasil/i.test(next.entity) ? 'Brazil' : /Europe/i.test(next.entity) ? 'Germany' : /\(US\)/i.test(next.entity) ? 'United States' : '';
        next.country = country;
        next.zone = country === 'Brazil' ? 'SAZ' : country === 'United States' ? 'NAZ' : country ? 'EUR' : '';
      }
      if (Object.hasOwn(patch, 'category') && !Object.hasOwn(patch, 'subcategory')) next.subcategory = '';
      if (!titleEdited && !Object.hasOwn(patch, 'title') && ['supplier', 'templateId', 'start', 'end'].some(key => Object.hasOwn(patch, key))) {
        next.title = makeContractName(next.supplier, TEMPLATES.find(t => t.id === next.templateId)?.type ?? 'MSA', next.start, next.end);
      }
      return next;
    });
    setFindings(null); setErrors([]); setSetupErrors([]);
  }
  function copyAgreement(id: string) {
    const source = CONTRACTS.find(c => c.id === id); if (!source) return;
    const template = TEMPLATES.find(t => t.type === source.type) ?? TEMPLATES[0];
    const country = /Brazil/i.test(source.legalEntity) ? 'Brazil' : /Germany|Europe/i.test(source.legalEntity) ? 'Germany' : /United Kingdom|UK/i.test(source.legalEntity) ? 'United Kingdom' : /US|United States/i.test(source.legalEntity) ? 'United States' : '';
    const zone = country === 'Brazil' ? 'SAZ' : country === 'United States' ? 'NAZ' : country ? 'EUR' : '';
    const title = makeContractName(source.supplier, source.type, source.start, source.end);
    setTitleEdited(false);
    update({ templateId: template?.id ?? 'T-MSA', supplier: source.supplier, entity: source.legalEntity, parentId: source.parentId ?? '', title, value: String(source.value), currency: source.currency, start: source.start, end: source.end, law: source.law, category: source.category, subcategory: source.subcategory, country, zone, businessUnit: source.businessUnit, costCenter: source.costCenter, sourcingEvent: source.sourcingEvent, clauses: draftTemplateClauses(source.type, approvedLibrary), sourceName: '', origin: 'Buyer template' });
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
      setDraft(current => {
        const next = { ...current, sourceName: file.name, supplier: supplier || current.supplier, templateId: template?.id ?? current.templateId, value: terms.value || current.value, start: terms.start || current.start, end: terms.end || current.end, law: terms.law || current.law, paymentDays: terms.paymentDays || current.paymentDays, clauses: template ? draftTemplateClauses(template.type, approvedLibrary) : current.clauses, status: 'Draft' as const };
        next.title = titleEdited && terms.title ? terms.title : makeContractName(next.supplier, TEMPLATES.find(t => t.id === next.templateId)?.type ?? 'MSA', next.start, next.end);
        return next;
      });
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
  function openClauseLibraryAt(index: number) { closeClauseTour(); setClauseInsertAt(index); setCreatingNewClause(false); setClauseLibraryOpen(true); }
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
  function move(index: number, direction: number) { const list = [...draft.clauses]; const a = list[index]; const b = list[index + direction]; if (!a || !b) return; list[index] = b; list[index + direction] = a; update({ clauses: list }); }
  function pickTemplate(id: string) { const t = TEMPLATES.find(t => t.id === id); if (t) update({ templateId: t.id, clauses: draftTemplateClauses(t.type, approvedLibrary.filter(c => c.contractTypes.includes(t.type))), value: isCommercial(t.type) ? draft.value : '0' }); }
  function save() { const saved = saveDraftVersion(draft, note); saveDraft(saved); setDraft(saved); setNote(''); toast.success(`Draft v${saved.versions.length} saved`); return saved; }
  function ask(kind: 'legal' | 'supplier') { const issues = authoringErrors(draft); setErrors(issues); if (issues.length || unavailable) return; setConfirm(kind); }
  function emailLegal() {
    const subject=encodeURIComponent(`Pre-review · ${draft.id} · ${draft.title}`);
    const body=encodeURIComponent(`Contract: ${draft.title} (${draft.id})\nSupplier: ${draft.supplier}\n\n${legalNote.trim()||'Please review the contract changes.'}`);
    window.location.href=`mailto:?subject=${subject}&body=${body}`;
  }
  async function sendLegal() {
    const saved = dirty ? saveDraftVersion(draft, legalNote.trim() || note || 'Legal review copy') : draft;
    const sent = sendDraftToLegal(saved); saveDraft(sent); setDraft(sent); setNote(''); toast.success(`v${sent.versions.length} sent to Legal · simulated`);
    setStep('review');
  }
  function addSupplierContact() {
    if (!newContact.name.trim() || !newContact.role.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newContact.email)) return;
    setSupplierContacts(current => [...current, {...newContact,selected:true}]);
    setNewContact({name:'',role:'',email:''});
  }
  function persistSupplierContacts() {
    if (typeof window === 'undefined') return;
    const key=`connect-contracts:supplier-contacts:${draft.supplier}`;
    const prior=JSON.parse(window.localStorage.getItem(key)??'[]') as {name:string;role:string;email:string}[];
    const additions=supplierContacts.filter(c=>c.selected&&!SUPPLIER_PROFILES.find(p=>p.name===draft.supplier&&p.email.toLowerCase()===c.email.toLowerCase())).map(({name,role,email})=>({name,role,email}));
    window.localStorage.setItem(key,JSON.stringify([...prior,...additions.filter(c=>!prior.some(p=>p.email.toLowerCase()===c.email.toLowerCase()))]));
  }
  function sendSupplier() {
    const recipients=supplierContacts.filter(c=>c.selected);
    if (!recipients.length) { toast.error('Select at least one supplier contact.'); return; }
    const saved=dirty?saveDraftVersion(draft,'Supplier pre-review'):draft;
    const shared=sendAuthoringDraft(saved);
    if(shared.status!=='Negotiation') { toast.error('Legal must validate this version before supplier pre-review.'); return; }
    const sharedWithMessage={...shared,activity:supplierMessage.trim()?[`Supplier pre-review message: ${supplierMessage.trim()}`,...shared.activity]:shared.activity};
    persistSupplierContacts(); saveDraft(sharedWithMessage); setDraft(sharedWithMessage);
    toast.success(`Draft shared with ${recipients.length} supplier contact${recipients.length===1?'':'s'} · simulated`);
  }
  function finishDraft() {
    const saved = dirty ? saveDraftVersion(draft, 'Ready for DAG approval') : draft;
    const roles = ['Business owner','Procurement','Legal'];
    const document = saved.clauses.map(c=>({id:c.id,name:c.name,text:clausePlainText(c.text),risk:null}));
    const noteText = [legalSkipped?'Legal pre-review acknowledged; formal Legal review remains in DAG.':'',supplierMessage.trim()].filter(Boolean).join(' · ');
    const record: ApprovalRecord = { id:saved.id,title:saved.title,supplier:saved.supplier,value:Number(saved.value)||0,entity:saved.entity,owner:saved.owner,source:'Contract',status:'In review',reason:noteText||'Contract submitted for DAG approval',version:Math.max(1,saved.versions.length),document,reviewers:roles.map(role=>({role,who:role==='Legal'?'S. Kim':saved.owner,status:'Pending' as const,note:''})),events:[],submissions:[{version:Math.max(1,saved.versions.length),note:noteText||'Ready for DAG approval',document}],signers:[]};
    saveDraft(saved); saveApproval(record);
    persistSupplierContacts();
    setDraft(saved); setFinished(true);
    window.setTimeout(()=>void navigate({to:'/approvals-signature',search:{contractId:saved.id,step:'approvals'}}),2200);
  }
  async function review() { setBusy(true); setFindings(await simulateAI(authoringFindings(draft))); setBusy(false); }
  function exportDocument() {
    const pricingVolumeText = draft.pricingVolume ? `\n\nPricing & volume\n${draft.pricingVolume.columns.map(column => column.label).join(' | ')}\n${draft.pricingVolume.rows.map(row => row.join(' | ')).join('\n')}` : '';
    const text = `${draft.title}\n${draft.id} · ${template?.name}\n${draft.entity} / ${draft.supplier}\nEffective: ${draft.start} · End: ${draft.end}\nCommitted value: ${commercial ? fmtAmount(draft.value) : '0'} ${currency}\nPayment terms: ${draft.paymentTiers ? paymentTiersText(draft.paymentTiers) : `${draft.paymentDays} days`}\nLegal: ${legalOk ? `validated v${draft.legal?.version}` : 'not validated'}\nScope: ${clausePlainText(draft.scope)}\nParent agreement: ${draft.parentId || 'None'}\nGoverning law: ${draft.law}${pricingVolumeText}\n\n${draft.clauses.map((c, i) => `${i + 1}. ${c.name}\n${clausePlainText(c.text)}`).join('\n\n')}\n\nDRAFT · Fictional presentation document · Not executed`;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = `${draft.id}-draft.txt`; a.click(); URL.revokeObjectURL(url);
  }
  const hl = (s: StepId) => (step === s ? 'rounded bg-primary-soft/70 px-1 -mx-1 transition-colors' : 'transition-colors');
  function continueStep() {
    if (step === 'type') {
      const issues = [
        ...(!draft.supplier ? ['Select a supplier.'] : []),
        ...(!draft.entity ? ['Select your legal entity.'] : []),
        ...(!draft.category ? ['Select a category.'] : []),
        ...(!draft.subcategory ? ['Select a subcategory.'] : []),
        ...(!draft.zone ? ['Select a zone.'] : []),
        ...(!draft.start || !draft.end || draft.end <= draft.start ? ['Enter an end date later than the effective date.'] : []),
        ...(['SOW', 'Amendment'].includes(type) && !draft.parentId ? ['Select the required parent agreement.'] : []),
      ];
      setSetupErrors(issues);
      if (issues.length) toast.info('Some required details are still missing. You can continue now, but add them before sending the contract for approval.');
    }
    goToStep(STEPS[stepIndex + 1]?.id ?? 'review');
  }

  function goToStep(next: StepId, clauseId?: string, editSelected = false) {
    const apply = () => {
      setStep(next);
      if (next === 'clauses') {
        const target = clauseId ?? 'scope';
        setFocusClause(target);
        setEditingClause(editSelected || target === 'scope' ? target : '');
        setClauseTourIndex(0);
        setClauseTourOpen(true);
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

  function speakClauseTour(index: number) {
    if (clauseTourMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(CLAUSE_TOUR[index]?.text ?? '');
    utterance.lang = 'en-US';
    utterance.rate = 0.96;
    window.speechSynthesis.speak(utterance);
  }
  function moveClauseTour(direction: number) {
    const next = Math.max(0, Math.min(CLAUSE_TOUR.length - 1, clauseTourIndex + direction));
    setClauseTourIndex(next);
    const target = CLAUSE_TOUR[next]?.target;
    if (target === 'scope') { setFocusClause('scope'); setEditingClause('scope'); }
    else if (target === 'first-clause' && draft.clauses[0]) { setFocusClause(draft.clauses[0].id); setEditingClause(draft.clauses[0].id); }
    speakClauseTour(next);
  }
  function closeClauseTour() { setClauseTourOpen(false); if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel(); }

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
  return <div className="grid gap-6 lg:grid-cols-2">
    {finished && <div className="fixed inset-0 z-[80] grid place-items-center overflow-hidden bg-background/85 p-6 backdrop-blur-sm animate-in fade-in duration-300"><div className="confetti pointer-events-none absolute inset-0" aria-hidden="true">{Array.from({length:24},(_,i)=><span key={i} style={{left:`${(i*37)%100}%`,background:['#f4c542','#5f9b76','#7b8fbd','#e68170'][i%4],animationDelay:`${(i%8)*70}ms`}}/>)}</div><div role="status" aria-live="polite" className="relative w-full max-w-lg rounded-xl border bg-card p-8 text-center shadow-xl animate-in zoom-in-95 duration-500"><div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-favorable-soft text-favorable"><Check className="size-6"/></div><h2 className="text-2xl font-semibold">Draft complete</h2><p className="mt-2 text-sm text-muted-foreground">{draft.title} is ready for DAG approval.</p><div className="my-5 h-28 overflow-hidden rounded-md border bg-background p-3 text-left"><div className="contract-recap-scroll text-xs leading-5"><p className="font-semibold">{draft.title}</p><p>{draft.id} · {draft.supplier} · {template?.name}</p><p className="mt-2">Scope · {clausePlainText(draft.scope)}</p>{draft.clauses.map((clause,index)=><p key={clause.id} className="mt-2"><b>{index+1}. {clause.name}</b><br/>{clausePlainText(clause.text)}</p>)}</div></div><p className="font-medium">Next: DAG approval</p><p className="mt-1 text-xs text-muted-foreground">Opening the approval workflow…</p>{!legalOk&&<p className="mt-2 text-xs text-unfavorable">Legal pre-review was skipped. Legal review remains required in DAG.</p>}</div></div>}
    {/* LEFT · guided builder */}
    <div className={`min-w-0 ${canvasMode ? 'lg:col-span-2' : ''}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div className="flex items-center gap-2"><Pill tone="neutral">CW Number</Pill><span className="font-semibold tabular-nums">{draft.id}</span><Pill tone={draft.status === 'Negotiation' ? 'primary' : 'neutral'}>{draft.status === 'Negotiation' ? 'In review' : 'Draft'}</Pill><span className="text-xs text-muted-foreground">{dirty ? 'Unsaved changes' : `Saved · v${draft.versions.length}`}</span></div>
        <Button size="sm" variant="ghost" onClick={() => setHistory(true)}><History className="size-4" />History</Button>
      </div>
      {!canvasMode && intake && <div className="mb-4 rounded-md border-l-4 border-primary bg-primary-soft/40 p-3 text-sm"><b>From request {intake.id}</b> · {intake.supplier} · needed by {intake.neededBy}<p className="text-xs text-muted-foreground">{intake.purpose}</p></div>}
      {!canvasMode && unavailable && <div className="mb-4 rounded-md bg-unfavorable-soft p-3 text-sm">This request must finish intake review before drafting.</div>}
      {!canvasMode && draft.status === 'Negotiation' && <div className="mb-4 flex items-center justify-between border-y py-3 text-sm"><span className="font-medium">Supplier review in progress</span><Button size="sm" variant="outline" onClick={()=>onNegotiate?.(draft.id)}>Open review</Button></div>}
      {!canvasMode && draft.legal?.status === 'Changes proposed' && <div className="mb-4 border-l-4 border-primary bg-primary-soft/40 p-3 text-sm"><strong>Legal returned v{draft.legal.version} to Procurement</strong><p className="mt-1 whitespace-pre-wrap">{draft.legal.note}</p></div>}

      <ol className="mb-5 grid grid-cols-5 gap-2" aria-label="Builder steps">
        {STEPS.map((s, i) => <li key={s.id}><button type="button" onClick={() => goToStep(s.id)} className={`w-full rounded-md border px-2 py-2 text-left transition ${step === s.id ? 'border-primary bg-primary-soft/50 shadow-sm' : 'hover:bg-muted'}`}>
          <span className={`mb-1 flex size-6 items-center justify-center rounded-full text-xs font-bold ${stepDone[s.id] ? 'bg-favorable text-primary-foreground' : step === s.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{stepDone[s.id] ? <Check className="size-3.5" /> : i + 1}</span>
          <span className="block truncate text-xs font-semibold">{s.title}</span>
        </button></li>)}
      </ol>

      <section className={`rounded-lg border bg-card p-5 shadow-sm ${canvasMode ? 'hidden' : ''}`}>
        <h2 className="text-lg font-semibold">{STEPS[stepIndex]?.title}</h2>
        <p className="mb-5 text-sm text-muted-foreground">{STEPS[stepIndex]?.hint}</p>
        {extracting && <p role="status" className="-mt-3 mb-4 text-xs text-muted-foreground">Reading document and extracting suggested details…</p>}
        {step === 'type' && draft.sourceName && !extracting && <p className="-mt-3 mb-4 rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">Started from <span className="font-medium text-foreground">{draft.sourceName}</span>. Review any extracted values before continuing.</p>}

        {step === 'type' && <div className="space-y-7">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{TEMPLATES.map(t => <button key={t.id} type="button" onClick={() => pickTemplate(t.id)} aria-pressed={draft.templateId === t.id} className={`min-h-16 rounded-md border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${draft.templateId === t.id ? 'border-primary bg-primary-soft/50' : 'hover:border-foreground/30 hover:bg-muted'}`}><span className="block text-sm font-semibold">{t.type}</span><span className="mt-0.5 block text-xs text-muted-foreground">{TEMPLATE_BLURB[t.type] ?? t.name}</span></button>)}</div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="text-sm font-medium">Supplier <span className="text-unfavorable">*</span><SearchSelect ariaLabel="Supplier" placeholder="Search suppliers…" className={field} value={draft.supplier} options={SUPPLIERS} onChange={v => update({ supplier: v, parentId: '' })} renderOptionAction={option => {
                const profile = SUPPLIER_PROFILES.find(s => s.name === option.value);
                return profile ? <button type="button" onClick={() => setSupplierProfileName(profile.name)} className="shrink-0 rounded px-2 py-1.5 text-xs font-medium text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">View profile<ExternalLink className="ml-1 inline size-3" /></button> : null;
              }} /></div>
              <div className="text-sm font-medium">Parent supplier / group<SearchSelect ariaLabel="Parent supplier group" placeholder="Search supplier groups…" className={field} value={draft.parentSupplier ?? ''} emptyLabel="No parent supplier" options={SUPPLIERS} onChange={v => update({ parentSupplier: v })} /></div>
              <div className="text-sm font-medium">Our legal entity <span className="text-unfavorable">*</span><SearchSelect ariaLabel="Our legal entity" placeholder="Search legal entities…" className={field} value={draft.entity} options={LEGAL_ENTITIES} onChange={v => update({ entity: v })} /></div>
            </div>

          <section className="border-t pt-6">
            <h3 className="text-sm font-semibold">Classification & ownership</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2 grid gap-3 sm:grid-cols-2">
                <TreeMultiSelect label="Category & subcategory" emptyLabel="Select a category" groups={AUTHORING_CATEGORY_GROUPS} value={draft.category ? [draft.subcategory ? `item:${draft.category}:${draft.subcategory}` : `group:${draft.category}`] : []} onApply={selection => { const child = selection.find(item => item.startsWith('item:')); const [category = '', subcategory = ''] = child ? child.slice(5).split(':') : [selection.find(item => item.startsWith('group:'))?.slice(6) ?? '']; update({ category, subcategory }); }} />
                <TreeMultiSelect label="Zone & country" emptyLabel="Select a zone" groups={AUTHORING_ZONE_GROUPS} value={draft.zone ? [draft.country ? `item:${draft.zone}:${draft.country}` : `group:${draft.zone}`] : []} onApply={selection => { const child = selection.find(item => item.startsWith('item:')); const [zone = '', country = ''] = child ? child.slice(5).split(':') : [selection.find(item => item.startsWith('group:'))?.slice(6) ?? '']; update({ zone, country }); }} />
              </div>
              <div className="text-sm font-medium">Business unit<SearchSelect ariaLabel="Business unit" placeholder="Search business units…" className={field} value={draft.businessUnit ?? ''} options={[...new Set(CONTRACTS.map(c => c.businessUnit).filter(Boolean))]} onChange={v => update({ businessUnit: v })} /></div>
              <div className="text-sm font-medium">Cost center<SearchSelect ariaLabel="Cost center" placeholder="Search cost centers…" className={field} value={draft.costCenter ?? ''} options={[...new Set(CONTRACTS.map(c => c.costCenter).filter(Boolean))]} onChange={v => update({ costCenter: v })} /></div>
            </div>
          </section>

          <section className="border-t pt-6">
            <h3 className="text-sm font-semibold">Agreement period & references</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">Effective date <span className="text-unfavorable">*</span><input type="date" className={field} value={draft.start} onChange={e => update({ start: e.target.value })} /></label>
              <div className="min-w-0 text-sm font-medium"><label htmlFor="contract-end-date">End date <span className="text-unfavorable">*</span></label><div className="mt-1 flex min-w-0 items-center gap-2"><input id="contract-end-date" type="date" className={`${field} mt-0 min-w-0 flex-1`} value={draft.end} onChange={e => update({ end: e.target.value })} /><div className="flex shrink-0 gap-1" role="group" aria-label="Set contract duration">{[12, 24, 36].map(months => <button key={months} type="button" disabled={!draft.start} aria-pressed={draft.end === endDateAfterMonths(draft.start, months)} onClick={() => update({ end: endDateAfterMonths(draft.start, months) })} className={`h-11 rounded-md border px-2 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${draft.end === endDateAfterMonths(draft.start, months) ? 'border-primary bg-primary-soft text-foreground' : 'text-muted-foreground hover:bg-muted'}`}>{months} mo</button>)}</div></div></div>
              <label className="text-sm font-medium">Required signature date <span className="text-xs font-normal text-muted-foreground">Optional</span><input type="date" className={field} value={draft.requiredSignatureDate ?? ''} onChange={e => update({ requiredSignatureDate: e.target.value })} /></label>
              <label className="text-sm font-medium">Source event reference <span className="text-xs font-normal text-muted-foreground">Optional</span><Input className="mt-1" value={draft.sourcingEvent ?? ''} onChange={e => update({ sourcingEvent: e.target.value })} placeholder="e.g. sourcing event ID" /></label>
              <div className="text-sm font-medium sm:col-span-2">Parent agreement{['SOW', 'Amendment'].includes(type) ? <span className="text-unfavorable"> *</span> : <span className="text-xs font-normal text-muted-foreground"> · Optional</span>}<SearchSelect ariaLabel="Parent agreement" placeholder="Search agreements…" className={field} value={draft.parentId} emptyLabel="No parent agreement" options={[{ value: '', label: 'None' }, ...parentAgreements.map(c => ({ value: c.id, label: `${c.id} · ${c.title}` }))]} onChange={v => update({ parentId: v })} /></div>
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
            <div className="mt-3 flex gap-2"><Input aria-label="Contract name" className="min-w-0" value={draft.title} onChange={e => { setTitleEdited(true); update({ title: e.target.value }); }} /><Button type="button" variant="outline" size="icon" aria-label="Regenerate contract name" title="Regenerate contract name" onClick={() => { setTitleEdited(false); update({ title: makeContractName(draft.supplier, type, draft.start, draft.end) }); }}><RotateCcw className="size-4" /></Button></div>
          </section>
          {setupErrors.length > 0 && <div role="status" className="rounded-md border bg-muted/40 p-3 text-sm"><p className="font-medium">Some required details are still missing</p><p className="mt-1 text-xs text-muted-foreground">You can continue for now. Add these details before sending the contract for approval.</p><ul className="mt-1 list-inside list-disc text-xs text-muted-foreground">{setupErrors.map(e => <li key={e}>{e}</li>)}</ul></div>}
        </div>}

        {step === 'terms' && <div className="space-y-5">
          {commercial ? <div className="grid gap-4 sm:grid-cols-2">
            <div className="text-sm font-medium">Committed value<div className="mt-1"><InputGroup className="h-10"><InputGroupAddon className="border-r"><label className="sr-only" htmlFor="contract-currency">Currency</label><select id="contract-currency" aria-label="Currency" className="bg-transparent text-sm outline-none" value={currency} onChange={e => update({ currency: e.target.value })}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></InputGroupAddon><InputGroupInput aria-label="Committed value" inputMode="decimal" value={fmtAmount(draft.value)} onChange={e => update({ value: parseAmount(e.target.value) })} placeholder="0.00" className="text-right tabular-nums" /></InputGroup></div><span className="mt-1 block text-xs text-muted-foreground">{fmtMoney(Number(draft.value) || 0)} {currency}</span></div>
            <div className="text-sm font-medium">Payment terms<div className="mt-1"><InputGroup className="h-10"><InputGroupInput aria-label="Payment terms in days" inputMode="numeric" value={draft.paymentDays} onChange={e => update({ paymentDays: e.target.value.replace(/[^0-9]/g, '') })} placeholder="Number of days"/><InputGroupAddon align="inline-end"><InputGroupText>days</InputGroupText></InputGroupAddon></InputGroup></div>{draft.paymentDays !== String(pay.days) ? <button type="button" onClick={() => update({ paymentDays: String(pay.days) })} className="mt-1 inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-normal hover:underline"><Lightbulb className="size-3" />Suggested for {pay.category}: {pay.days} days</button> : <span className="mt-1 block text-xs font-normal text-favorable">Matches {pay.category} suggestion</span>}</div>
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
          <label className="block text-sm font-medium">Scope / deliverables<textarea rows={4} className={`${field} min-h-24 resize-y`} value={draft.scope} onChange={e => update({ scope: e.target.value })} placeholder="Describe the work, outcomes and responsibilities covered by this agreement." /></label>
          <section aria-labelledby="clauses-heading">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <div><h3 id="clauses-heading" className="text-base font-semibold">Contract clauses</h3><p className="mt-1 text-sm text-muted-foreground">{draft.clauses.length} clauses · {REQUIRED_CLAUSE_NAMES[type]?.length ?? 0} required by this template</p></div>
              <Button type="button" onClick={() => openClauseLibraryAt(draft.clauses.length)}><Plus className="size-4" />Add clause</Button>
            </div>
            <ol className="space-y-2">{draft.clauses.map((c, i) => {
              const required = (REQUIRED_CLAUSE_NAMES[type] ?? []).includes(c.name);
              return <li key={c.id} className="rounded-md border bg-card p-3">
                <div className="flex items-start gap-3">
                  <span className="pt-2 text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                  <button type="button" aria-pressed={focusClause === c.id} className={`min-w-0 flex-1 text-left ${focusClause === c.id ? 'text-primary' : ''}`} onClick={() => setFocusClause(c.id)}>
                    <span className="flex flex-wrap items-center gap-2"><span className="font-medium">{c.name}</span>{required && <span className="inline-flex items-center gap-1 rounded-sm bg-primary-soft px-2 py-0.5 text-xs font-medium"><ShieldCheck className="size-3" />Required</span>}<Pill tone={c.position === 'Custom' ? 'unfavorable' : c.position === 'Fallback' ? 'primary' : 'neutral'}>{c.position === 'Custom' ? 'Edited' : c.position}</Pill></span>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Move ${c.name} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Move ${c.name} down`} disabled={i === draft.clauses.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></Button>
                    <Button type="button" variant={editingClause === c.id ? 'secondary' : 'ghost'} size="icon" className="size-8" aria-label={`Edit ${c.name} in live contract`} title="Edit text in live contract" aria-pressed={editingClause === c.id} onClick={() => { setFocusClause(c.id); setEditingClause(c.id); }}><Pencil className="size-4" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Remove ${c.name}`} title={required ? 'Required by this template' : 'Remove clause'} disabled={required} onClick={() => update({ clauses: draft.clauses.filter(d => d.id !== c.id) })}><X className="size-4" /></Button>
                  </div>
                </div>
              </li>;
            })}</ol>
            <Button type="button" variant="outline" className="mt-3 h-12 w-full border-dashed text-sm" onClick={() => openClauseLibraryAt(draft.clauses.length)}><Plus className="size-4" />Add clause</Button>
          </section>

          <Sheet open={clauseLibraryOpen} onOpenChange={setClauseLibraryOpen}>
            <SheetContent side="right" className="flex w-[min(760px,calc(100vw-12px))] sm:max-w-[760px] flex-col gap-0 overflow-y-auto p-0 sm:w-[min(760px,calc(100vw-24px))]">
              <div className="border-b px-6 py-5 pr-14"><SheetTitle>Clause library</SheetTitle><SheetDescription className="mt-1">Search approved wording for {type} contracts. Add the standard language or an approved fallback.</SheetDescription></div>
              <div className="flex-1 overflow-y-auto p-5">{creatingNewClause ? <div className="mx-auto max-w-2xl space-y-4"><div><h3 className="text-lg font-semibold">Create a New Clause</h3><p className="mt-1 text-sm text-muted-foreground">Add wording to this contract. You can save it to My clauses after drafting.</p></div><label className="block text-sm font-medium">Clause name<Input autoFocus className="mt-1" value={newClauseName} onChange={event => setNewClauseName(event.target.value)} placeholder="e.g. Service credits" /></label><label className="block text-sm font-medium">Clause text<textarea className={`${field} min-h-48 resize-y`} value={newClauseText} onChange={event => setNewClauseText(event.target.value)} placeholder="Write the clause wording…" /></label><div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setCreatingNewClause(false)}>Cancel</Button><Button type="button" disabled={!newClauseName.trim() || !newClauseText.trim()} onClick={addNewClause}><Plus className="size-4" />Add to contract</Button></div></div> : <LibraryClausePicker library={typeLibrary} mine={myClauses} onPropose={propose} clauses={draft.clauses} onCreateNew={() => setCreatingNewClause(true)} onUse={(clause, wording, position) => { applyFromLibrary(clause, wording, position); setClauseLibraryOpen(false); }} title="Approved clauses" />}</div>
            </SheetContent>
          </Sheet>
        </div>}

        {step === 'legal' && <div className="space-y-5">
          <div><h3 className="text-base font-semibold">Changes from the approved template</h3><p className="mt-1 text-sm text-muted-foreground">Legal will review these changes with the contract.</p></div>
          <div className="divide-y rounded-md border">{templateChanges.length ? templateChanges.map(change => <div key={`${change.label}-${change.detail}`} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"><span className="font-medium">{change.label}</span><span className="text-right text-xs text-muted-foreground">{change.detail}</span></div>) : <p className="p-3 text-sm text-muted-foreground">No template wording changes detected.</p>}</div>
          {legalOk && <p className="rounded-md bg-favorable-soft p-3 text-sm"><ShieldCheck className="mr-2 inline size-4" />Legal validated this version.</p>}
          {!legalOk && <p className="text-sm text-muted-foreground">{legalPending ? 'Legal has this version for review.' : 'This version has not been validated by Legal.'}</p>}
          <label className="block text-sm font-medium">Message to Legal<textarea className={`${field} min-h-24 resize-y`} rows={4} value={legalNote} onChange={e => setLegalNote(e.target.value)} placeholder="Explain the changes or add context for Legal…" /></label>
          {errors.length > 0 && <div role="alert" className="rounded-md bg-unfavorable-soft p-3 text-sm">{errors.map(e => <p key={e}>{e}</p>)}</div>}
          {canAct(persona, 'draft.validateLegal') && <Button className="w-full" disabled={!legalPending} onClick={() => { const done=validateDraftByLegal(draft); saveDraft(done); setDraft(done); toast.success(`Legal validated v${done.legal?.version}`); }}><ShieldCheck className="size-4"/>{legalOk?'Validated':legalPending?'Mark Legal review complete':'Waiting for a Legal submission'}</Button>}
          <div className="flex flex-wrap justify-between gap-2"><Button variant="outline" onClick={emailLegal}>Email Legal</Button><Button variant="outline" onClick={() => { window.open('https://teams.microsoft.com/', '_blank', 'noopener,noreferrer'); }}>Message on Teams</Button><span className="flex-1"/><Button variant="outline" disabled={unavailable || legalPending || legalOk} onClick={() => ask('legal')}><Send className="size-4" />{legalPending ? 'With Legal…' : legalOk ? 'Validated' : 'Send to Legal'}</Button><Button onClick={() => setConfirm('skipLegal')}>Skip Legal</Button></div>
          <p className="text-xs text-muted-foreground">If you skip, Legal review remains part of DAG approval and may delay the contract.</p>
        </div>}

        {step === 'review' && <div className="space-y-5">
          <div><h3 className="text-base font-semibold">Supplier pre-review</h3><p className="mt-1 text-sm text-muted-foreground">Choose who should receive this draft. New contacts are added to the supplier contact list.</p></div>
          <div className="divide-y rounded-md border">{supplierContacts.map((contact,index)=><label key={`${contact.email}-${index}`} className="flex cursor-pointer items-center gap-3 p-3"><input type="checkbox" checked={contact.selected} onChange={e=>setSupplierContacts(items=>items.map((item,i)=>i===index?{...item,selected:e.target.checked}:item))}/><span className="min-w-0 flex-1"><span className="block text-sm font-medium">{contact.name} <span className="font-normal text-muted-foreground">· {contact.role}</span></span><span className="block truncate text-xs text-muted-foreground">{contact.email}</span></span></label>)}{!supplierContacts.length&&<p className="p-3 text-sm text-muted-foreground">No saved contacts yet. Add a recipient below.</p>}</div>
          <div className="grid gap-2 sm:grid-cols-3"><Input aria-label="Contact name" value={newContact.name} onChange={e=>setNewContact(v=>({...v,name:e.target.value}))} placeholder="Name"/><Input aria-label="Contact role" value={newContact.role} onChange={e=>setNewContact(v=>({...v,role:e.target.value}))} placeholder="Role"/><Input aria-label="Contact email" type="email" value={newContact.email} onChange={e=>setNewContact(v=>({...v,email:e.target.value}))} placeholder="Email"/></div><Button type="button" variant="outline" disabled={!newContact.name.trim()||!newContact.role.trim()||!newContact.email.includes('@')} onClick={addSupplierContact}><Plus className="size-4"/>Add contact</Button>
          <label className="block text-sm font-medium">Message to supplier<textarea className={`${field} min-h-24 resize-y`} rows={4} value={supplierMessage} onChange={e=>setSupplierMessage(e.target.value)} placeholder="Add a note to accompany the draft…"/></label>
          {!legalOk && <div className="rounded-md border p-3 text-sm"><p className="font-medium">Legal has not validated this version.</p><p className="mt-1 text-xs text-muted-foreground">You can continue, but Legal review remains in DAG approval and may delay the process.</p><div className="mt-2 flex gap-2"><Button size="sm" variant="outline" onClick={emailLegal}>Email Legal</Button><Button size="sm" variant="outline" onClick={()=>{window.open('https://teams.microsoft.com/','_blank','noopener,noreferrer');}}>Message on Teams</Button></div></div>}
          {errors.length > 0 && <div role="alert" className="rounded-md bg-unfavorable-soft p-3 text-sm">{errors.map(e=><p key={e}>{e}</p>)}</div>}
          <div className="flex justify-end gap-2"><Button variant="outline" disabled={!legalOk} onClick={()=>ask('supplier')}><Send className="size-4"/>Send to supplier</Button><Button onClick={()=>setConfirm('skipSupplier')}>Skip supplier review</Button></div>
          <p className="text-xs text-muted-foreground">Skipping moves this draft to DAG approval. Changes after DAG starts may require approvals to restart.</p>
        </div>}

        <div className="mt-6 flex items-center justify-between border-t pt-4">
          <Button variant="ghost" disabled={stepIndex === 0} onClick={() => goToStep(STEPS[stepIndex - 1]?.id ?? 'type')}><ChevronLeft className="size-4" />Back</Button>
          {stepIndex < STEPS.length - 1 && !['legal','review'].includes(step) && <Button onClick={continueStep}>Next<ChevronRight className="size-4" /></Button>}
        </div>
      </section>

      {!canvasMode && hints.length > 0 && <aside className="mt-4 rounded-lg border bg-card p-4"><div className="mb-2 flex items-center gap-2 text-sm font-semibold"><Lightbulb className="size-4 text-primary" />Connect suggests</div><ul className="space-y-1 text-sm text-muted-foreground">{hints.map(h => <li key={h}>• {h}</li>)}</ul></aside>}
    </div>

    {/* RIGHT · live contract */}
    <div className={`min-w-0 ${canvasMode ? 'lg:col-span-2' : 'lg:sticky lg:top-[92px] lg:h-[calc(100vh-110px)]'}`}>
      <div style={{ viewTransitionName: 'contract-preview' }} className={`flex flex-col overflow-hidden rounded-lg border bg-muted/40 transition-[border-radius,box-shadow] duration-200 ${canvasMode ? 'min-h-[72vh] lg:h-[calc(100vh-124px)]' : 'h-full'}`}>
        <div className="flex items-center gap-2 border-b bg-card px-4 py-2 text-xs">
          <FileText className="size-4" /><span className="font-semibold">{canvasMode ? 'Scope & clauses' : 'Live contract'}</span>
          {canvasMode && <div className="ml-auto flex items-center gap-2"><Button type="button" size="sm" variant="outline" onClick={() => goToStep('terms')}><ChevronLeft className="size-4" />Previous step</Button><Button type="button" size="sm" variant="default" onClick={() => goToStep('legal')}>Next step<ChevronRight className="size-4" /></Button><Button type="button" size="sm" variant="default" onClick={() => openClauseLibraryAt(0)}><Plus className="size-4" />Add a New Clause</Button></div>}
          {legalOk && <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-favorable-soft px-2 py-0.5 font-medium text-favorable"><ShieldCheck className="size-3" />Legal validated</span>}
        </div>
        <div ref={docRef} className="flex-1 overflow-y-auto p-4 sm:p-8">
          {canvasMode && clauseTourOpen && <section aria-label="Guided clause tour" className="mx-auto mb-5 max-w-4xl rounded-xl border border-primary/40 bg-primary-soft/40 p-4 font-sans shadow-sm" data-tour={CLAUSE_TOUR[clauseTourIndex]?.target}>
            <div className="flex flex-wrap items-start gap-3"><div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-wide text-primary">Guided tour · {clauseTourIndex + 1} of {CLAUSE_TOUR.length}</p><h2 className="mt-1 text-base font-semibold">{CLAUSE_TOUR[clauseTourIndex]?.title}</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{CLAUSE_TOUR[clauseTourIndex]?.text}</p></div><div className="flex shrink-0 items-center gap-1"><Button type="button" size="icon-sm" variant="ghost" aria-label={clauseTourMuted ? 'Enable voice guidance' : 'Mute voice guidance'} onClick={() => { const muted = !clauseTourMuted; setClauseTourMuted(muted); if (muted && 'speechSynthesis' in window) window.speechSynthesis.cancel(); else speakClauseTour(clauseTourIndex); }}>{clauseTourMuted ? <VolumeX /> : <Volume2 />}</Button><Button type="button" size="sm" variant="outline" onClick={() => speakClauseTour(clauseTourIndex)}><Play className="size-3.5" />Listen</Button></div></div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-primary/15 pt-3"><Button type="button" size="sm" variant="ghost" onClick={closeClauseTour}>Skip tour</Button><div className="flex gap-2"><Button type="button" size="sm" variant="outline" disabled={clauseTourIndex === 0} onClick={() => moveClauseTour(-1)}>Back</Button>{clauseTourIndex < CLAUSE_TOUR.length - 1 ? <Button type="button" size="sm" onClick={() => moveClauseTour(1)}>Next tip<ChevronRight className="size-4" /></Button> : <Button type="button" size="sm" onClick={closeClauseTour}>Finish tour<Check className="size-4" /></Button>}</div></div>
          </section>}
          {canvasMode && allClausesReviewed && <div role="status" className="mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-lg border border-favorable/30 bg-favorable-soft px-4 py-3 font-sans text-sm"><span className="inline-flex items-center gap-2 font-medium"><Check className="size-4 text-favorable" />All clauses reviewed</span><Button type="button" size="sm" onClick={() => goToStep('legal')}>Continue to Legal validation<ChevronRight className="size-4" /></Button></div>}
          <article className="mx-auto max-w-[680px] rounded-sm bg-card px-8 py-10 font-serif text-[13px] leading-relaxed shadow-md sm:px-12">
            {legalOk && <div className="mx-auto mb-2 flex w-fit items-center gap-1 rounded border border-favorable px-2 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-wide text-favorable"><ShieldCheck className="size-3" />Legal validated · v{draft.legal?.version}</div>}
            <p role="heading" aria-level={2} className={`mt-3 text-center text-xl font-bold ${hl('type')}`}>{doc.title || 'Untitled agreement'}</p>
            <p className="mt-1 text-center text-xs text-muted-foreground">{template?.name}</p>
            <p className={`mt-6 ${hl('type')}`}>This agreement is made between <b>{doc.entity}</b> (“Buyer”) and <b>{doc.supplier}</b> (“Supplier”){doc.parentId && <> under master agreement <b>{doc.parentId}</b></>}.</p>
            <p className={`mt-3 ${hl('terms')}`}>It is effective from <b>{doc.start || '—'}</b> until <b>{doc.end || '—'}</b>{commercial && <>, with a committed value of <b>{fmtAmount(doc.value)} {docCurrency}</b> payable {doc.paymentTiers ? <b>as follows: {paymentTiersText(doc.paymentTiers)}</b> : <>within <b>{doc.paymentDays} days</b></>}</>}, and is governed by the laws of <b>{doc.law}</b>.{doc.personalData && ' The Supplier will process personal data on the Buyer’s behalf.'}</p>
            {doc.pricingVolume && <section className="mt-6 break-inside-avoid">
              <h2 className="mb-2 text-sm font-bold">Pricing & volume</h2>
              <table className="w-full border-collapse text-left text-[11px] leading-snug">
                <thead><tr>{doc.pricingVolume.columns.map(column => <th key={column.id} className="border border-foreground/30 bg-muted/60 px-2 py-1.5 font-bold">{column.label || '—'}</th>)}</tr></thead>
                <tbody>{doc.pricingVolume.rows.length ? doc.pricingVolume.rows.map((row, rowIndex) => <tr key={rowIndex}>{doc.pricingVolume?.columns.map((column, columnIndex) => <td key={column.id} className="border border-foreground/25 px-2 py-1.5">{row[columnIndex] || '—'}</td>)}</tr>) : <tr><td colSpan={doc.pricingVolume.columns.length} className="border border-foreground/25 px-2 py-2 text-muted-foreground">No pricing rows added.</td></tr>}</tbody>
              </table>
            </section>}
            <div className="mt-6 flex items-center justify-between gap-3 font-sans"><h2 className={`text-sm font-bold uppercase tracking-wide ${hl('clauses')}`}>Scope</h2><div className="flex items-center gap-2">{reviewedClauseIds.has('scope') && <span className="inline-flex items-center gap-1 text-xs font-medium text-favorable"><Check className="size-4" />Reviewed</span>}{canvasMode && focusClause === 'scope' && <Button type="button" size="sm" variant="outline" onClick={finishCurrentClause}><Check className="size-4" />Done</Button>}</div></div>
            <section data-clause="scope" className={`group relative mt-1 rounded px-3 py-2 transition-all ${canvasMode && focusClause === 'scope' ? 'bg-primary-soft/40 ring-1 ring-primary/30' : canvasMode ? 'hover:bg-muted/40' : ''}`} onClick={() => canvasMode && setFocusClause('scope')}>

              {canvasMode && editingClause === 'scope' ? <InlineClauseEditor title="Scope" value={doc.scope} onChange={text => { setClauseError(''); update({ scope: text }); }} onClose={() => setEditingClause('')} /> : <div className={`whitespace-pre-wrap ${hl('clauses')}`} dangerouslySetInnerHTML={{ __html: clauseHtml(doc.scope) || '<span class="text-muted-foreground">Describe the scope…</span>' }} />}
              {canvasMode && editingClause !== 'scope' && <Button type="button" size="sm" variant="ghost" className="mt-1 font-sans opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100" onClick={event => { event.stopPropagation(); setFocusClause('scope'); setEditingClause('scope'); }}><Pencil className="size-3.5" />Edit scope</Button>}
            </section>
            {canvasMode && clauseError && focusClause === 'scope' && <p role="alert" className="mx-3 mt-2 font-sans text-xs text-unfavorable">{clauseError}</p>}
            {doc.clauses.map((c, i) => {
              const selected = focusClause === c.id && step === 'clauses';
              const approved = approvedLibrary.find(item => item.id === c.id && item.contractTypes.includes(type));
              const required = (REQUIRED_CLAUSE_NAMES[type] ?? []).includes(c.name);
              return <div key={c.id}>
                {canvasMode && <ClauseInsertion active={focusClause === (i === 0 ? 'scope' : doc.clauses[i - 1]?.id)} onClick={() => openClauseLibraryAt(i)} />}
                <section data-clause={c.id} onClick={() => { if (canvasMode) { setFocusClause(c.id); setEditingClause(c.id); } }} className={`group relative -mx-3 mt-2 scroll-mt-8 rounded px-3 py-2 transition-all duration-300 ease-out ${selected ? 'bg-primary-soft/50 shadow-sm ring-2 ring-primary/50' : canvasMode ? 'hover:bg-muted/50' : 'cursor-pointer hover:bg-muted/60'}`}>
                  {canvasMode && <div className="absolute -left-9 top-2 flex flex-col gap-1"><Button type="button" size="icon-sm" variant="ghost" aria-label={`Move ${c.name} up`} disabled={i === 0} onClick={event => { event.stopPropagation(); move(i, -1); }}><ArrowUp /></Button><Button type="button" size="icon-sm" variant="ghost" aria-label={`Move ${c.name} down`} disabled={i === draft.clauses.length - 1} onClick={event => { event.stopPropagation(); move(i, 1); }}><ArrowDown /></Button></div>}
                  {canvasMode && <Button type="button" size="icon-sm" variant="ghost" className="absolute -right-9 top-2" aria-label={required ? `${c.name} is required` : `Remove ${c.name}`} title={required ? 'Required by this template' : 'Remove clause'} disabled={required} onClick={event => { event.stopPropagation(); update({ clauses: draft.clauses.filter(item => item.id !== c.id) }); }}><X /></Button>}
                  <div className="flex items-start gap-2">
                    <h3 className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-sm font-bold">{i + 1}. {c.name}{required && canvasMode && <span className="rounded bg-primary-soft px-1.5 py-0.5 font-sans text-[10px] font-medium">Required</span>}{c.position !== 'Standard' && <span className={`rounded px-1.5 font-sans text-[10px] font-medium ${c.position === 'Custom' ? 'bg-unfavorable-soft text-unfavorable' : 'bg-primary-soft'}`}>{c.position === 'Custom' ? 'Edited' : c.position}</span>}{c.comments.length > 0 && <MessageSquare className="size-3 text-muted-foreground" />}</h3>
                    {canvasMode && reviewedClauseIds.has(c.id) && <span className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-favorable"><Check className="size-4" />Reviewed</span>}
                    {canvasMode && selected && <Button type="button" size="sm" variant="outline" className="font-sans" onClick={finishCurrentClause}><Check className="size-4" />Done</Button>}
                    {selected && editingClause === c.id && <Button type="button" size="icon-sm" variant="ghost" aria-label="Close clause editor" title="Close editor" onClick={event => { event.stopPropagation(); setEditingClause(''); setFocusClause(''); }}><X /></Button>}
                  </div>
                  {editingClause === c.id ? <InlineClauseEditor title={c.name} value={c.text} onChange={text => { setClauseError(''); editClause(c.id, { text, position: 'Custom' }); }} onClose={() => { setEditingClause(''); setFocusClause(''); }} /> : <div className="mt-1 whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: clauseHtml(c.text) || '<span class="text-muted-foreground">Write this clause…</span>' }} />}
                  {canvasMode && editingClause !== c.id && <Button type="button" size="sm" variant="ghost" className="mt-1 font-sans opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100" onClick={event => { event.stopPropagation(); setFocusClause(c.id); setEditingClause(c.id); }}><Pencil className="size-3.5" />Edit text</Button>}
                  {canvasMode && clauseError && selected && <p role="alert" className="mt-2 font-sans text-xs text-unfavorable">{clauseError}</p>}
                  {selected && approved && <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-primary/15 pt-3 font-sans" onClick={event => event.stopPropagation()}><span className="mr-1 text-xs text-muted-foreground">Approved wording</span><Button type="button" size="sm" variant={c.position === 'Standard' ? 'secondary' : 'outline'} disabled={c.position === 'Standard'} onClick={() => { setEditingClause(''); editClause(c.id, { text: approved.standard, position: 'Standard' }); }}>Standard{c.position === 'Standard' ? ' · In use' : ''}</Button>{approved.fallbacks.map((fallback, index) => { const position = 'Fallback' as const; const active = c.position === position && c.text === fallback; return <Button key={index} type="button" size="sm" variant={active ? 'secondary' : 'outline'} disabled={active} onClick={() => { setEditingClause(''); editClause(c.id, { text: fallback, position }); }}>Option {index + 1}{active ? ' · In use' : ''}</Button>; })}</div>}
                  {selected && c.comments.map((text, index) => <p key={index} className="mt-2 rounded bg-background/70 p-2 font-sans text-xs"><span className="font-semibold">L. Coelho:</span> {text}</p>)}
                </section>
              </div>;
            })}
            {canvasMode && doc.clauses.length > 0 && focusClause === doc.clauses.at(-1)?.id && <ClauseInsertion active onClick={() => openClauseLibraryAt(draft.clauses.length)} />}
            {canvasMode && <div className="mt-5 space-y-3 font-sans"><Button type="button" variant="outline" className="h-12 w-full border-dashed" onClick={() => openClauseLibraryAt(draft.clauses.length)}><Plus className="size-4" />Add a New Clause</Button><div className="flex justify-between border-t pt-4"><Button type="button" variant="outline" onClick={() => goToStep('terms')}><ChevronLeft className="size-4" />Previous step</Button><Button type="button" variant="default" onClick={() => goToStep('legal')}>Next step: Legal validation<ChevronRight className="size-4" /></Button></div></div>}
            <div className="mt-10 grid grid-cols-2 gap-8 text-xs text-muted-foreground"><div className="border-t pt-2">For {doc.entity}</div><div className="border-t pt-2">For {doc.supplier}</div></div>
          </article>
          <p className="mt-3 text-center text-[11px] text-muted-foreground">{canvasMode ? 'Edit, reorder and add clauses directly in the contract.' : 'Select a clause to preview it · fictional demo document'}</p>
        </div>
      </div>
    </div>

    <AlertDialog open={!!confirm} onOpenChange={o => !o && setConfirm(null)}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>{confirm === 'procurement' ? 'Return proposal to Procurement?' : confirm === 'legal' ? 'Send to Legal for validation?' : confirm === 'skipLegal' ? 'Skip Legal pre-review?' : confirm === 'skipSupplier' ? 'Skip supplier pre-review and continue to DAG?' : `Send to ${draft.supplier}?`}</AlertDialogTitle>
      <AlertDialogDescription>{confirm === 'procurement' ? 'Your proposed changes and note will be saved for Procurement. This does not validate the contract or send a message outside this demo.' : confirm === 'legal' ? `${dirty ? 'Your changes will be saved as a new version and' : `v${draft.versions.length} will be`} sent to Legal. You can send to the supplier once Legal validates it. Simulated — no message is sent.` : confirm === 'skipLegal' ? 'Confirm that you already completed a pre-review with Legal. This skips the Legal pre-review step only; Legal still reviews the contract in DAG approval, and may request changes that delay the process.' : confirm === 'skipSupplier' ? `You are choosing to skip supplier pre-review for ${draft.supplier}. Confirm that the supplier has already reviewed the draft. The contract will be submitted to DAG approval now; changes later may require approvals to restart. ${!legalOk ? 'Legal has not validated this version and will still review it in DAG.' : ''}` : `The Legal-validated v${draft.legal?.version} will be shared with ${draft.supplier} and the draft moves to negotiation. Simulated — no message is sent.`}</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><AlertDialogCancel>Go back</AlertDialogCancel><AlertDialogAction onClick={() => { const k = confirm; setConfirm(null); if (k === 'procurement') { const returned = returnDraftToProcurement(draft, legalNote); saveDraft(returned); setDraft(returned); setLegalNote(''); toast.success('Proposal returned to Procurement · simulated'); } else if (k === 'legal') void sendLegal(); else if (k === 'skipLegal') { setLegalSkipped(true); setStep('review'); } else if (k === 'skipSupplier') finishDraft(); else if(k==='supplier') sendSupplier(); }}>{confirm === 'procurement' ? 'Return to Procurement' : confirm === 'legal' ? 'Send to Legal' : confirm === 'skipLegal' ? 'I completed Legal pre-review — skip' : confirm === 'skipSupplier' ? 'Confirm skip and go to DAG' : 'Send to supplier'}</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
    <Sheet open={supplierProfileName !== null} onOpenChange={open => { if (!open) setSupplierProfileName(null); }}><SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">{supplierProfileName && (() => { const profile = SUPPLIER_PROFILES.find(item => item.name === supplierProfileName); const contracts = CONTRACTS.filter(item => item.supplier === supplierProfileName); const initials = supplierProfileName.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase(); return <div className="space-y-5 pt-4"><SheetTitle className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-full bg-primary-soft text-sm text-primary">{initials}</span>{supplierProfileName}</SheetTitle><SheetDescription>Supplier profile · staying in contract setup</SheetDescription>{profile && <div className="grid grid-cols-2 gap-3 text-sm"><div className="rounded-md border p-3"><span className="text-muted-foreground">Category</span><p className="mt-1 font-medium">{profile.category}</p></div><div className="rounded-md border p-3"><span className="text-muted-foreground">Headquarters</span><p className="mt-1 font-medium">{profile.headquarters}</p></div><div className="rounded-md border p-3"><span className="text-muted-foreground">Contact</span><p className="mt-1 font-medium">{profile.contact}</p></div><div className="rounded-md border p-3"><span className="text-muted-foreground">Relationship owner</span><p className="mt-1 font-medium">{profile.owner}</p></div></div>}<section><h3 className="mb-2 text-sm font-semibold">Existing contracts</h3><div className="divide-y rounded-md border">{contracts.map(item => <div key={item.id} className="p-3"><p className="font-medium">{item.title}</p><p className="mt-1 text-xs text-muted-foreground">{item.id} · {item.type} · {item.stage}</p></div>)}</div></section></div>; })()}</SheetContent></Sheet>
    <Sheet open={history} onOpenChange={setHistory}><SheetContent className="overflow-y-auto"><SheetTitle>Versions & activity</SheetTitle><SheetDescription>Restore an earlier version into the working draft.</SheetDescription>
      <div className="mt-4 space-y-3">{[...draft.versions].reverse().map(v => <div key={v.version} className="border-b pb-3"><div className="text-sm font-semibold">v{v.version} · {v.note}</div><Button variant="link" size="sm" className="px-0" onClick={() => { update(v.content); setHistory(false); toast.info(`Restored v${v.version}`); }}>Restore</Button></div>)}{!draft.versions.length && <p className="text-sm text-muted-foreground">No versions saved yet.</p>}</div>
      <h3 className="mt-6 text-sm font-semibold">Activity</h3><ul className="mt-2 space-y-1 text-xs text-muted-foreground">{draft.activity.map((a, i) => <li key={i}>{a}</li>)}</ul>
    </SheetContent></Sheet>
  </div>;
}
