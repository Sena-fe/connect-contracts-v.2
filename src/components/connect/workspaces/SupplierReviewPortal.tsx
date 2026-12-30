import { Input } from "@/components/ui/input";
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, GitCompareArrows, Info, LockKeyhole, MessageSquare, Pencil, Send, ShieldCheck, Sparkles, Trash2, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { PageHeader, Pill } from '@/components/connect/primitives';
import { InlineRichTextEditor, richClauseHtml } from '@/components/connect/InlineRichTextEditor';
import { useRequests } from '@/components/connect/RequestContext';
import { CONTRACTS, CURRENCIES, LIBRARY_CLAUSES, draftContent, draftTemplateClauses, newNegotiation, saveDraftVersion, type AuthoringDraft, type DraftContent, type DraftClause, type NegotiationClause, type NegotiationSession, type SupplierReviewChange, type WordClauseChange } from '@/data/contracts';
import { DEFAULT_TIERS, paymentTierErrors } from '@/lib/contract-extras';
import { addSupplierReviewComment, assignSupplierChange, confirmBuyerResponse, decideSupplierChange, legalControlledChange, resolveSupplierChangeAssignment, saveSupplierChange, selectSupplierConflictProposal, submitSupplierContribution } from '@/lib/supplier-review';
import { SupplierReviewBuyerPanel } from './SupplierReviewBuyerPanel';

const field = 'w-full rounded-sm border bg-background px-3 py-2 text-sm';
function changeSegments(before:string,after:string) {
  let prefix=0; while(prefix<before.length&&prefix<after.length&&before[prefix]===after[prefix]) prefix++;
  let suffix=0; while(suffix<before.length-prefix&&suffix<after.length-prefix&&before[before.length-1-suffix]===after[after.length-1-suffix]) suffix++;
  return { prefix:before.slice(0,prefix), removed:before.slice(prefix,before.length-suffix), added:after.slice(prefix,after.length-suffix), suffix:suffix?before.slice(before.length-suffix):after.slice(after.length-suffix) };
}
function numberInWords(value:number):string {
  const small=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
  const tens=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
  if(!Number.isInteger(value)||value<0||value>999)return String(value);
  if(value<20)return small[value]!;
  if(value<100)return `${tens[Math.floor(value/10)]}${value%10?`-${small[value%10]}`:''}`;
  return `${small[Math.floor(value/100)]} hundred${value%100?` ${numberInWords(value%100)}`:''}`;
}
function replacePaymentTermDays(text:string,days:string) {
  const amount=Number(days);
  if(!Number.isInteger(amount)||amount<1)return text;
  const current=Number(text.match(/\(\s*(\d+)\s*\)\s*(?:calendar\s+)?days?\b/i)?.[1]??text.match(/\b(\d+)\s+(?:calendar\s+)?days?\b/i)?.[1]);
  if(current===amount)return text;
  const words='(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|and)';
  const parenthetical=new RegExp(`((?:${words})(?:[ -]+${words})*)\\s*\\(\\s*\\d+\\s*\\)(\\s+(?:calendar\\s+)?days?\\b)`,'i');
  if(parenthetical.test(text))return text.replace(parenthetical,`${numberInWords(amount)} (${amount})$2`);
  const numeric=/\b\d+\s+((?:calendar\s+)?days?)\b/i;
  if(numeric.test(text))return text.replace(numeric,`${numberInWords(amount)} (${amount}) $1`);
  const spelledNumber=/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[ -](?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety))?\s+((?:calendar\s+)?days?)\b/i;
  if(spelledNumber.test(text))return text.replace(spelledNumber,`${numberInWords(amount)} (${amount}) $2`);
  return text;
}
function withPaymentTiers(content:DraftContent,tiers:DraftContent['paymentTiers']):DraftContent { const {paymentTiers:_previous,...rest}=content; return tiers?{...rest,paymentTiers:tiers}:rest; }
function withNoticeDays(content:DraftContent,days:string|undefined):DraftContent { const {terminationNoticeDays:_previous,...rest}=content; return days===undefined?rest:{...rest,terminationNoticeDays:days}; }
function withSyncedTermClause(content:DraftContent):DraftContent {
  const existing=content.clauses.find(clause=>clause.id==='term-conditions'||['auto-renewal','term & renewal'].includes(clause.name.trim().toLowerCase()));
  if(!existing)return content;
  const notice=Number(content.terminationNoticeDays)||0;
  const noticeText=notice?` Either party may prevent renewal by giving at least ${notice} days' written notice before the end of the then-current term.`:'';
  const text=content.termType==='Perpetual'?'This Agreement continues indefinitely from its effective date and has no expiry date. Either party may terminate it only in accordance with the termination rights and notice requirements set out in this Agreement.':content.termType==='Automatic Renewal'?`This Agreement shall automatically renew for ${content.renewalTermMonths||12}-month periods${content.renewalLimit==null?' without a fixed renewal limit':` for up to ${content.renewalLimit} renewal${content.renewalLimit===1?'':'s'}`}.${noticeText}`:`This Agreement expires on ${content.end||'the end date stated above'} and does not renew automatically.${notice?` The parties should give ${notice} days' notice to allow time to discuss an extension.`:''} Any extension must be agreed in writing.`;
  return {...content,clauses:content.clauses.map(clause=>clause.id===existing.id?{...clause,text}:clause)};
}
function originalWithChange(before:string,after:string) { const parts=changeSegments(before,after); return <>{parts.prefix}{parts.removed&&<del className="rounded-sm font-bold text-destructive underline decoration-2">{parts.removed}</del>}{parts.suffix}</>; }
function suggestionWithChange(before:string,after:string) { const parts=changeSegments(before,after); return <>{parts.prefix}{parts.added&&<strong className="font-bold text-favorable">{parts.added}</strong>}{parts.suffix}</>; }
type WordReviewField = { field: NonNullable<WordClauseChange['structuredField']>; change: WordClauseChange };
function WordReviewVerificationDialog({open,onOpenChange,step,setStep,spendValue,setSpendValue,spendChecked,setSpendChecked,paymentDays,setPaymentDays,paymentBasis,setPaymentBasis,paymentRun,setPaymentRun,paymentStructure,setPaymentStructure,paymentChecked,setPaymentChecked,additionalFields,labels,values,setValues,checks,setChecks,currency,onComplete}: {
  open:boolean; onOpenChange:(open:boolean)=>void; step:number; setStep:(step:number)=>void;
  spendValue:string; setSpendValue:(value:string)=>void; spendChecked:boolean; setSpendChecked:(checked:boolean)=>void;
  paymentDays:string; setPaymentDays:(value:string)=>void; paymentBasis:string; setPaymentBasis:(value:string)=>void; paymentRun:string; setPaymentRun:(value:string)=>void; paymentStructure:string; setPaymentStructure:(value:string)=>void; paymentChecked:boolean; setPaymentChecked:(checked:boolean)=>void;
  additionalFields:WordReviewField[]; labels:Record<NonNullable<WordClauseChange['structuredField']>,string>; values:Record<string,string>; setValues:(value:Record<string,string>)=>void; checks:Record<string,boolean>; setChecks:(value:Record<string,boolean>)=>void; currency:string; onComplete:()=>void;
}) {
  const steps=[{label:'Committed value',checked:spendChecked},{label:'Payment terms',checked:paymentChecked},...additionalFields.map(({field:structuredField})=>({label:labels[structuredField],checked:checks[structuredField]===true}))];
  const activeField=additionalFields[step-2];
  const updateValue=(structuredField:string,value:string)=>{setChecks({...checks,[structuredField]:false});setValues({...values,[structuredField]:value});};
  return <AlertDialog open={open} onOpenChange={onOpenChange}><AlertDialogContent className="sm:max-w-xl"><AlertDialogHeader><AlertDialogTitle>Check the important contract details</AlertDialogTitle><AlertDialogDescription>Review the spend and payment terms, then confirm each changed contract field before the draft is updated.</AlertDialogDescription></AlertDialogHeader>
    <div className="flex max-w-full gap-1 overflow-x-auto pb-1" aria-label="Required verification steps">{steps.map((item,index)=><button key={`${index}-${item.label}`} type="button" onClick={()=>setStep(index)} className={`flex shrink-0 items-center gap-2 rounded-sm px-2 py-1.5 text-xs ${step===index?'bg-primary-soft font-semibold text-primary':'text-muted-foreground'}`}><span className="grid size-5 place-items-center rounded-full border">{item.checked?<Check className="size-3.5"/>:index+1}</span>{item.label}</button>)}</div>
    {step===0?<div className="space-y-4"><div><label className="grid gap-1.5 text-sm font-medium">Committed value<Input inputMode="decimal" value={spendValue} onChange={event=>{setSpendChecked(false);setSpendValue(event.target.value.replace(/[^\d.,]/g,''));}} placeholder="Enter the contract value"/></label><p className="mt-1 text-xs text-muted-foreground">Currency: {currency}. Enter 0 only if there is no committed value.</p></div><label className="flex items-start gap-2 text-sm"><Checkbox checked={spendChecked} onCheckedChange={checked=>setSpendChecked(checked===true)}/><span>I checked the committed value against the returned document.</span></label></div>
      :step===1?<div className="space-y-4"><div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1.5 text-sm font-medium">Payment term (days)<Input type="number" min="1" step="1" value={paymentDays} onChange={event=>{setPaymentChecked(false);setPaymentDays(event.target.value);}} placeholder="e.g. 60"/></label><label className="grid gap-1.5 text-sm font-medium">Due date basis<Select value={paymentBasis} onValueChange={value=>{setPaymentChecked(false);setPaymentBasis(value);}}><SelectTrigger><SelectValue placeholder="Choose basis"/></SelectTrigger><SelectContent><SelectItem value="Net">Net</SelectItem><SelectItem value="End of month">End of month</SelectItem></SelectContent></Select></label><label className="grid gap-1.5 text-sm font-medium">Payment run<Select value={paymentRun} onValueChange={value=>{setPaymentChecked(false);setPaymentRun(value);}}><SelectTrigger><SelectValue placeholder="Choose frequency"/></SelectTrigger><SelectContent>{['1x month','2x month','3x month','4x month'].map(value=><SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></label><label className="grid gap-1.5 text-sm font-medium">Payment structure<Select value={paymentStructure} onValueChange={value=>{setPaymentChecked(false);setPaymentStructure(value);}}><SelectTrigger><SelectValue placeholder="Choose structure"/></SelectTrigger><SelectContent><SelectItem value="single-term">Single term</SelectItem><SelectItem value="installments">Installments</SelectItem><SelectItem value="early-payment">Early-payment discount</SelectItem></SelectContent></Select></label></div><label className="flex items-start gap-2 text-sm"><Checkbox checked={paymentChecked} onCheckedChange={checked=>setPaymentChecked(checked===true)}/><span>I checked the payment details against the returned document.</span></label></div>
      :activeField?(()=>{const {field:structuredField,change}=activeField;const value=values[structuredField]??'';const multiline=['paymentTiers','pricingVolume','legalEntities'].includes(structuredField);const numeric=['renewalTermMonths','terminationNoticeDays'].includes(structuredField);const date=['effectiveDate','endDate'].includes(structuredField);return <div className="space-y-4"><div className="rounded-sm border bg-muted/30 p-3"><p className="text-xs font-medium text-muted-foreground">Changed in the returned document</p><p className="mt-1 whitespace-pre-wrap text-sm">{change.proposedText||'Value removed'}</p></div><label className="grid gap-1.5 text-sm font-medium">{labels[structuredField]}{multiline?<textarea rows={structuredField==='legalEntities'?3:5} className="min-h-24 rounded-sm border bg-background px-3 py-2 text-sm font-normal" value={value} onChange={event=>updateValue(structuredField,event.target.value)}/>:<Input type={date?'date':numeric?'number':'text'} value={value} onChange={event=>updateValue(structuredField,event.target.value)} placeholder={`Confirm ${labels[structuredField].toLowerCase()}`}/>}</label><label className="flex items-start gap-2 text-sm"><Checkbox checked={checks[structuredField]===true} onCheckedChange={checked=>setChecks({...checks,[structuredField]:checked===true})}/><span>I checked {labels[structuredField].toLowerCase()} against the returned document.</span></label></div>})():null}
    <AlertDialogFooter><AlertDialogCancel>Keep reviewing</AlertDialogCancel>{step>0&&<Button type="button" variant="outline" onClick={()=>setStep(step-1)}>Back</Button>}{step<steps.length-1?<Button type="button" onClick={()=>setStep(step+1)}>Continue</Button>:<Button type="button" disabled={!spendChecked||!paymentChecked||additionalFields.some(({field:structuredField})=>checks[structuredField]!==true)} onClick={onComplete}>Complete review</Button>}</AlertDialogFooter>
  </AlertDialogContent></AlertDialog>;
}
export function SupplierReviewPortal({ id, mode = 'supplier', onRegisterWordReviewComplete, onCompleteWordReview }: { id: string; mode?: 'supplier' | 'buyer'; onRegisterWordReviewComplete?: (action: (() => void) | null) => void; onCompleteWordReview?: () => void }) {
  const { negotiations, drafts, saveDraft, saveNegotiation, saveNotification } = useRequests();
  const source = drafts.find(item => item.id === id) ?? CONTRACTS.find(item => item.id === id) ?? CONTRACTS.find(item => item.id === 'C-1001') ?? CONTRACTS[0]!;
  const baseSession = negotiations.find(item => item.id === id) ?? newNegotiation(source);
  const invited = 'supplierReviewers' in source && source.supplierReviewers?.length ? source.supplierReviewers : [{ id: 'reviewer-jordan', name: 'Jordan Ellis', role: 'Supplier reviewer', email: 'contracts@acmelogistics.example', status: 'Invited' as const }, { id: 'reviewer-morgan', name: 'Morgan Cole', role: 'Supplier reviewer', email: 'legal@acmelogistics.example', status: 'Invited' as const }];
  // Browser storage can contain sessions saved by older prototype builds. Normalize
  // their clause shape before rendering so one incomplete legacy row cannot crash
  // the shared document for the whole contract.
  const safeClauses = Array.isArray(baseSession.clauses) ? baseSession.clauses.filter(Boolean).map((clause, index) => ({
    ...clause,
    id: String(clause.id ?? `clause-${index + 1}`),
    name: String(clause.name ?? 'Untitled clause'),
    original: String(clause.original ?? ''),
    proposed: String(clause.proposed ?? ''),
    resolved: String(clause.resolved ?? ''),
    comments: Array.isArray(clause.comments) ? clause.comments : [],
  })) : [];
  const baseReview = baseSession.supplierReview;
  const session: NegotiationSession = { ...baseSession, id, clauses: safeClauses, activity: Array.isArray(baseSession.activity) ? baseSession.activity : [], snapshots: Array.isArray(baseSession.snapshots) ? baseSession.snapshots : [], supplierReview: { ...baseReview, phase: baseReview?.phase ?? 'Supplier review', inviteActive: baseReview?.inviteActive ?? true, round: baseReview?.round ?? 1, closed: baseReview?.closed ?? false, recipients: Array.isArray(baseReview?.recipients) ? baseReview.recipients : invited, changes: Array.isArray(baseReview?.changes) ? baseReview.changes : [], comments: Array.isArray(baseReview?.comments) ? baseReview.comments : [], activity: Array.isArray(baseReview?.activity) ? baseReview.activity : ['Supplier review invitation ready · demo'] } };
  const [sharedPreviewHtml] = useState(() => {
    if (mode !== 'buyer' || typeof window === 'undefined') return '';
    try {
      const raw = localStorage.getItem(`connect-shared-preview:${id}`);
      if (!raw) return '';
      const snapshot = JSON.parse(raw) as { contractId?: string; html?: string };
      return snapshot.contractId === id && typeof snapshot.html === 'string' ? snapshot.html : '';
    } catch { return ''; }
  });
  const [email, setEmail] = useState(''); const [code, setCode] = useState(''); const [verified, setVerified] = useState(mode === 'buyer');
  const [reviewerId, setReviewerId] = useState(''); const [selected, setSelected] = useState(''); const [editMode, setEditMode] = useState(false);
  const [proposed, setProposed] = useState(''); const [comment, setComment] = useState(''); const [note, setNote] = useState('');
  const [hideCommentFromSupplier, setHideCommentFromSupplier] = useState(false);
  const [commentOpen, setCommentOpen] = useState(false); const [removeTarget, setRemoveTarget] = useState<NegotiationClause | null>(null);
  const [counterOpenFor, setCounterOpenFor] = useState<string | null>(null); const [counterDrafts, setCounterDrafts] = useState<Record<string,string>>({}); const [commentReplyTarget, setCommentReplyTarget] = useState<string | null>(null);
  const [restoreOptionsFor, setRestoreOptionsFor] = useState<string | null>(null); const [aiPromptOpenFor, setAiPromptOpenFor] = useState<string | null>(null); const [aiPrompts, setAiPrompts] = useState<Record<string,string>>({}); const [aiGeneration, setAiGeneration] = useState<{changeId:string;text:string}|null>(null);
  const [editingTerm, setEditingTerm] = useState<SupplierReviewChange['termKey'] | null>(null); const [termDraft, setTermDraft] = useState('');
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [agreeTarget,setAgreeTarget]=useState<SupplierReviewChange|null>(null);
  const [agreeFieldValue,setAgreeFieldValue]=useState('');
  const [paymentConfirm,setPaymentConfirm]=useState({dueDateBasis:'Net',runFrequency:'1x month',structure:'single-term'});
  const [wordVerificationOpen,setWordVerificationOpen]=useState(false);
  const [wordVerificationStep,setWordVerificationStep]=useState(0);
  const [wordSpendValue,setWordSpendValue]=useState('');
  const [wordPaymentDays,setWordPaymentDays]=useState('');
  const [wordPaymentBasis,setWordPaymentBasis]=useState('');
  const [wordPaymentRun,setWordPaymentRun]=useState('');
  const [wordPaymentStructure,setWordPaymentStructure]=useState('');
  const [wordSpendChecked,setWordSpendChecked]=useState(false);
  const [wordPaymentChecked,setWordPaymentChecked]=useState(false);
  const [wordStructuredValues,setWordStructuredValues]=useState<Record<string,string>>({});
  const [wordStructuredChecks,setWordStructuredChecks]=useState<Record<string,boolean>>({});
  const autoSupplierResponses=useRef(new Set<string>());
  const [showEditHint,setShowEditHint]=useState(mode==='supplier');
  useEffect(() => { if (!justSubmitted) return; const timer = window.setTimeout(() => setJustSubmitted(false), 6000); return () => window.clearTimeout(timer); }, [justSubmitted]);
  useEffect(()=>{if(mode!=='supplier')return;const timer=window.setTimeout(()=>setShowEditHint(false),4200);return()=>window.clearTimeout(timer);},[mode]);
  useEffect(() => { if (!aiGeneration) return; let cursor=0; const {changeId,text}=aiGeneration; setCounterDrafts(current=>({...current,[changeId]:''})); const timer=window.setInterval(()=>{cursor=Math.min(text.length,cursor+4);setCounterDrafts(current=>({...current,[changeId]:text.slice(0,cursor)}));if(cursor>=text.length){window.clearInterval(timer);setAiGeneration(current=>current===aiGeneration?null:current);}},12);return()=>window.clearInterval(timer);},[aiGeneration]);
  const review = session.supplierReview!;
  const isWordReturnChange=(change:SupplierReviewChange)=>Boolean(change.sourceWordImportId&&change.sourceWordChangeId);
  const mentionQuery=comment.match(/(?:^|\s)@([\p{L}\p{N}._-]*)$/u)?.[1];
  const mentionCandidates=review.recipients.filter(person=>mode==='supplier'||!['Supplier reviewer','Account director','Commercial contact','Legal representative','Authorized signatory'].includes(person.role));
  const applyMention=(name:string)=>setComment(current=>current.replace(/(?:^|\s)@([\p{L}\p{N}._-]*)$/u,` @${name} `).trimStart());
  const mentionPicker=mentionQuery!==undefined&&<div role="listbox" aria-label="People to mention" className="absolute bottom-full left-0 z-30 mb-2 max-h-36 w-full overflow-y-auto rounded-sm border bg-card p-1 shadow-lg">{mentionCandidates.filter(person=>person.name.toLowerCase().includes(mentionQuery.toLowerCase())||person.email.toLowerCase().includes(mentionQuery.toLowerCase())).slice(0,6).map(person=><button key={person.id} type="button" role="option" className="flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-xs hover:bg-muted" onClick={()=>applyMention(person.name)}><span className="font-medium">@{person.name}</span><span className="text-muted-foreground">{person.role}</span></button>)}</div>;
  useEffect(()=>{
    if(mode!=='buyer'||review.closed)return;
    for(const change of review.changes.filter(item=>['Countered','Awaiting supplier'].includes(item.status))){
      const key=`${change.id}:${change.status}`;
      if(autoSupplierResponses.current.has(key))continue;
      autoSupplierResponses.current.add(key);
      window.setTimeout(()=>{
        if(change.id.charCodeAt(change.id.length-1)%3===0){
          let next=saveSupplierChange(session,{clauseId:change.clauseId,clauseName:change.clauseName,reviewerId:change.reviewerId,reviewerName:change.reviewerName,kind:'Edit',original:change.buyerReply||change.proposed,proposed:change.original,comment:'Supplier counterproposal · simulated',...(change.target?{target:change.target}:{}),...(change.termKey?{termKey:change.termKey}:{})});
          if(change.assignedTo==='Legal'){const changes=next.supplierReview?.changes??[];const latest=changes.at(-1);if(latest)next.supplierReview={...next.supplierReview!,changes:changes.map(item=>item.id===latest.id?{...item,assignedTo:'Legal',assignmentStatus:'Open'}:item)};}
          persist({...next,activity:['Supplier sent a follow-up counterproposal · simulated',...next.activity]});
        }else persist(confirmBuyerResponse(session,change.reviewerId,change.id));
      },2400);
    }
  },[mode,review.closed,review.changes,session,saveNegotiation,drafts,saveDraft]);
const portalClauses = session.clauses.filter((item,index,all) => all.findIndex(other => String(other.name ?? '').replace(/^\d+\.\s*/, '').trim().toLowerCase() === String(item.name ?? '').replace(/^\d+\.\s*/, '').trim().toLowerCase()) === index);
  const recipient = review?.recipients.find(person => person.id === reviewerId);
  const clause = session?.clauses.find(item => item.id === selected);
  const normalizeClauseName = (value: string) => value.replace(/^\s*\d+\.\s*/, '').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');
  const libraryClauseFor = (change: SupplierReviewChange) => LIBRARY_CLAUSES.find(item => item.id === change.clauseId || normalizeClauseName(item.name) === normalizeClauseName(change.clauseName));
  const aiSuggestionFor = (change: SupplierReviewChange) => {
    if (!legalControlledChange(change)) return '';
    const legalClause = libraryClauseFor(change);
    return legalClause?.fallbacks[0] || legalClause?.standard || '';
  };
const defaultAiPromptFor = (change: SupplierReviewChange) => `Review the supplier's ${String(change.kind ?? 'edit').toLowerCase()} proposal for “${change.clauseName || 'this clause'}”. Consider their comment (“${change.comment || 'No comment provided'}”), preserve the buyer's key protections, and draft a concise counterproposal for the buyer to review.`;
  const generateAiCounterproposal = (change: SupplierReviewChange, prompt: string) => {
    const libraryClause=libraryClauseFor(change);
    const generated=libraryClause?.family!=='Commercial'
      ? aiSuggestionFor(change) || libraryClause?.standard || change.original
      : libraryClause?.fallbacks[0] || `Thank you for the proposal. We can consider the requested change to ${change.clauseName}, subject to retaining the protections and responsibilities set out in the current wording. ${change.original}`;
    if (!prompt.trim()) return;
    setAiGeneration({changeId:change.id,text:generated});
    setAiPromptOpenFor(null);
  };
  const reviewerSubmitted = (change: SupplierReviewChange) => review.recipients.some(person => person.id === change.reviewerId && person.status === 'Submitted');
  const agreementEntity = 'entity' in source ? source.entity : source.legalEntity;
  const agreementType = 'type' in source ? source.type : source.templateId;
  const agreementScope = 'scope' in source && !session.clauses.some(item=>item.id==='scope') ? source.scope : undefined;
  const sourceCurrency = source.currency ?? 'USD';
  const agreementCurrency: typeof CURRENCIES[number] = CURRENCIES.includes(sourceCurrency as typeof CURRENCIES[number]) ? sourceCurrency as typeof CURRENCIES[number] : 'USD';
  const termValues = { effectiveDate: review.resolvedTerms?.effectiveDate ?? source.start, endDate: review.resolvedTerms?.endDate ?? source.end, value: review.resolvedTerms?.value ?? String(source.value), law: review.resolvedTerms?.law ?? source.law };
  const structuredFieldFor=(change:SupplierReviewChange|null)=>change?.structuredField??(change?.clauseId==='payment-terms'?'paymentDays':change?.target==='Term'?change.termKey==='value'?'value':change.termKey==='effectiveDate'?'effectiveDate':change.termKey==='endDate'?'endDate':change.termKey==='law'?'law':undefined:undefined);
  const agreementField=structuredFieldFor(agreeTarget);
  const authoringDraft=drafts.find(item=>item.id===id);
  const pendingWordImport=authoringDraft?.wordRedlining?.imports.find(item=>item.status==='Needs review');
  const wordAdditionalFields=(()=>{
    const alreadyCovered=new Set(['value','paymentDays','paymentTermMethod','paymentRunFrequency','paymentStructure']);
    const seen=new Set<string>();
    return (pendingWordImport?.changes??[]).flatMap(change=>{
      const key=change.structuredField;
      if(!key||alreadyCovered.has(key)||seen.has(key))return [];
      seen.add(key);
      return [{field:key,change}];
    });
  })();
  const wordFieldLabels:Record<NonNullable<WordClauseChange['structuredField']>,string>={paymentDays:'Payment term',value:'Committed value',effectiveDate:'Effective date',endDate:'End date',supplier:'Supplier',legalEntities:'Buyer legal entities',currency:'Currency',law:'Governing law',templateId:'Agreement type',title:'Contract name',parentId:'Parent Agreement CWID',paymentTermMethod:'Payment due date basis',paymentRunFrequency:'Payment run frequency',paymentStructure:'Payment structure',paymentTiers:'Payment schedule',valueBasis:'Spend basis',pricingVolume:'Pricing table',termType:'Term type',renewalTermMonths:'Renewal term',renewalLimit:'Renewal limit',terminationNoticeDays:'Notice period'};
  useEffect(()=>{
    if(!pendingWordImport||!authoringDraft)return;
    const importedField=(field:NonNullable<WordClauseChange['structuredField']>)=>pendingWordImport.changes.find(change=>change.structuredField===field)?.structuredValue;
    setWordSpendValue(importedField('value')??String(authoringDraft.value??0));
    setWordPaymentDays(importedField('paymentDays')??String(authoringDraft.paymentDays??''));
    setWordPaymentBasis(importedField('paymentTermMethod')??authoringDraft.paymentTermMethod??'');
    setWordPaymentRun(importedField('paymentRunFrequency')??authoringDraft.paymentRunFrequency??'');
    setWordPaymentStructure(importedField('paymentStructure')??authoringDraft.paymentTiers?.mode??'single-term');
    const values:Record<string,string>={};
    for(const {field,change} of wordAdditionalFields){
      const raw=change.structuredValue??(field==='effectiveDate'||field==='endDate'?change.proposedText.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0]:change.proposedText.trim());
      values[field]=raw??'';
    }
    setWordStructuredValues(values);setWordStructuredChecks({});
    setWordSpendChecked(false);setWordPaymentChecked(false);setWordVerificationStep(0);
  },[pendingWordImport?.id,id]);
  useEffect(()=>{
    onRegisterWordReviewComplete?.(mode==='buyer'&&pendingWordImport?()=>setWordVerificationOpen(true):null);
    return()=>onRegisterWordReviewComplete?.(null);
  },[mode,pendingWordImport?.id,onRegisterWordReviewComplete]);
  const oldPaymentDays=agreeTarget?.original.match(/\(\s*(\d+)\s*\)\s*(?:calendar\s+)?days?\b/i)?.[1]??agreeTarget?.original.match(/\b(\d+)\s+(?:calendar\s+)?days?\b/i)?.[1];
  const oldSpend=agreeTarget?.original.match(/^\s*([\d,]+(?:\.\d+)?)/)?.[1]?.replace(/,/g,'');
  const paymentScheduleText=(tiers:NonNullable<AuthoringDraft['paymentTiers']>)=>`mode=${tiers.mode}; ${tiers.tiers.map(tier=>`${tier.label} | ${tier.percent} | ${tier.days}`).join('; ')}`;
  const parsePaymentSchedule=(value:string):AuthoringDraft['paymentTiers']=>{const [modePart,...rows]=value.split(';').map(part=>part.trim()).filter(Boolean);const mode=modePart?.match(/^mode=(installments|early-payment)$/i)?.[1]?.toLowerCase();if(!mode)return undefined;const tiers=rows.map(row=>{const [label,percent,days]=row.split('|').map(part=>part.trim());return {label:label??'',percent:Number(percent),days:Number(days)};});if(tiers.length<2||tiers.some(tier=>!tier.label||!Number.isFinite(tier.percent)||!Number.isInteger(tier.days)||tier.days<0))return undefined;return {mode:mode as 'installments'|'early-payment',tiers};};
  const applyWordStructuredValue=(current:DraftContent,key:NonNullable<WordClauseChange['structuredField']>,value:string):DraftContent=>{
    if(key==='effectiveDate'&&/^\d{4}-\d{2}-\d{2}$/.test(value))return {...current,start:value};
    if(key==='endDate'&&(/^\d{4}-\d{2}-\d{2}$/.test(value)||value===''))return {...current,end:value};
    if(key==='supplier')return {...current,supplier:value};
    if(key==='parentId')return {...current,parentId:value==='Not specified'?'':value};
    if(key==='legalEntities'){const entities=value.split(/\s*[,;]\s*/).filter(Boolean);return {...current,legalEntities:entities,entity:entities[0]??''};}
    if(key==='currency'&&CURRENCIES.includes(value as typeof CURRENCIES[number]))return {...current,currency:value};
    if(key==='law')return {...current,law:value,otherGoverningLaw:!['Belgium','Brazil','England and Wales','France','Germany','Ireland','Mexico','New York','Spain','Switzerland','United States'].includes(value)};
    if(key==='templateId')return {...current,templateId:value};
    if(key==='title')return {...current,title:value};
    if(key==='paymentTermMethod'&&(value==='Net'||value==='End of month'))return {...current,paymentTermMethod:value};
    if(key==='paymentRunFrequency'&&/^\d+x month$/.test(value))return {...current,paymentRunFrequency:value};
    if(key==='valueBasis'&&(value==='Annual value'||value==='Total value'))return {...current,valueBasis:value};
    if(key==='termType'&&['Fixed Term','Automatic Renewal','Perpetual'].includes(value))return {...current,termType:value as NonNullable<AuthoringDraft['termType']>,...(value==='Perpetual'?{end:''}:{})};
    if(key==='renewalTermMonths'&&Number.isInteger(Number(value))&&Number(value)>0)return {...current,renewalTermMonths:Number(value)};
    if(key==='renewalLimit'&&/^(unlimited|no limit)$/i.test(value))return {...current,renewalLimit:null};
    if(key==='renewalLimit'&&Number.isInteger(Number(value))&&Number(value)>0)return {...current,renewalLimit:Number(value)};
    if(key==='terminationNoticeDays')return withNoticeDays(current,value===''||/^not set$/i.test(value)?undefined:/^\d+$/.test(value)?value:current.terminationNoticeDays);
    if(key==='paymentTiers'){const tiers=parsePaymentSchedule(value);return tiers?withPaymentTiers(current,tiers):current;}
    if(key==='pricingVolume'){
      const rows=value.split(/\r?\n/).map(line=>line.split('|').map(cell=>cell.trim())).filter(row=>row.some(Boolean));
      if(!rows.length)return {...current,pricingVolume:undefined};
      const columns=rows[0]!.map((label,index)=>({id:current.pricingVolume?.columns[index]?.id??`word-return-col-${index+1}`,label}));
      return {...current,pricingVolume:{columns,rows:rows.slice(1).map(row=>columns.map((_,index)=>row[index]??''))}};
    }
    return current;
  };
  const oldFieldValue=agreementField==='paymentDays'?oldPaymentDays??authoringDraft?.paymentDays??'':agreementField==='value'?oldSpend??authoringDraft?.value??termValues.value:agreementField==='effectiveDate'?authoringDraft?.start??termValues.effectiveDate:agreementField==='endDate'?authoringDraft?.end??termValues.endDate:agreementField==='supplier'?authoringDraft?.supplier??source.supplier:agreementField==='legalEntities'?(authoringDraft?.legalEntities??[authoringDraft?.entity??agreementEntity]).filter(Boolean).join(', '):agreementField==='currency'?authoringDraft?.currency??agreementCurrency:agreementField==='law'?authoringDraft?.law??termValues.law:agreementField==='templateId'?authoringDraft?.templateId??agreementType:agreementField==='title'?authoringDraft?.title??source.title:agreementField==='parentId'?authoringDraft?.parentId??'':agreementField==='paymentTermMethod'?authoringDraft?.paymentTermMethod??'':agreementField==='paymentRunFrequency'?authoringDraft?.paymentRunFrequency??'':agreementField==='valueBasis'?authoringDraft?.valueBasis??'':agreementField==='paymentStructure'?authoringDraft?.paymentTiers?.mode??'single-term':agreementField==='paymentTiers'?authoringDraft?.paymentTiers?paymentScheduleText(authoringDraft.paymentTiers):'':agreementField==='termType'?authoringDraft?.termType??'Fixed Term':agreementField==='renewalTermMonths'?String(authoringDraft?.renewalTermMonths??12):agreementField==='renewalLimit'?authoringDraft?.renewalLimit==null?'Unlimited':String(authoringDraft?.renewalLimit):agreementField==='terminationNoticeDays'?authoringDraft?.terminationNoticeDays??'':agreementField==='pricingVolume'?authoringDraft?.pricingVolume?`${authoringDraft.pricingVolume.columns.length} columns · ${authoringDraft.pricingVolume.rows.length} rows`:'No pricing table':'';
  const agreementFieldLabel:Record<NonNullable<typeof agreementField>,string>={paymentDays:'Payment term',value:'Committed value',effectiveDate:'Effective date',endDate:'End date',supplier:'Supplier',legalEntities:'Buyer legal entities',currency:'Currency',law:'Governing law',templateId:'Agreement type',title:'Contract name',parentId:'Parent agreement',paymentTermMethod:'Payment due date basis',paymentRunFrequency:'Payment run frequency',paymentStructure:'Payment structure',paymentTiers:'Payment schedule',valueBasis:'Spend basis',pricingVolume:'Pricing table',termType:'Term type',renewalTermMonths:'Renewal term',renewalLimit:'Renewal limit',terminationNoticeDays:'Notice period'};
  const agreementFieldType=agreementField==='effectiveDate'||agreementField==='endDate'?'date':agreementField==='value'||agreementField==='paymentDays'||agreementField==='renewalTermMonths'||agreementField==='terminationNoticeDays'?'number':'text';
  const agreementOptions=agreementField==='currency'?[...CURRENCIES]:agreementField==='paymentTermMethod'?['Net','End of month']:agreementField==='paymentRunFrequency'?['1x month','2x month','3x month','4x month']:agreementField==='paymentStructure'?['single-term','installments','early-payment']:agreementField==='valueBasis'?['Annual value','Total value']:agreementField==='termType'?['Fixed Term','Automatic Renewal','Perpetual']:[];
  const parsedAgreementPaymentTiers=agreementField==='paymentTiers'?parsePaymentSchedule(agreeFieldValue):undefined;
  const fieldValueError=agreementField==='paymentDays'&&(!/^\d+$/.test(agreeFieldValue)||Number(agreeFieldValue)<1)?'Enter a payment term in whole days.':agreementField==='value'&&(!agreeFieldValue.trim()||!Number.isFinite(Number(agreeFieldValue))||Number(agreeFieldValue)<0)?'Enter a valid committed value.':(agreementField==='effectiveDate'||agreementField==='endDate')&&!/^\d{4}-\d{2}-\d{2}$/.test(agreeFieldValue)?'Choose a valid date.':agreementField==='effectiveDate'&&authoringDraft?.end&&agreeFieldValue>=authoringDraft.end?'Effective date must be before the end date.':agreementField==='endDate'&&authoringDraft?.start&&agreeFieldValue<=authoringDraft.start?'End date must be after the effective date.':agreementField==='renewalTermMonths'&&(!/^\d+$/.test(agreeFieldValue)||Number(agreeFieldValue)<1)?'Enter a renewal term of at least one month.':agreementField==='terminationNoticeDays'&&agreeFieldValue!==''&&(!/^\d+$/.test(agreeFieldValue))?'Enter notice in whole days.':agreementField==='renewalLimit'&&agreeFieldValue!=='Unlimited'&&(!/^\d+$/.test(agreeFieldValue)||Number(agreeFieldValue)<1)?'Enter a positive renewal limit or Unlimited.':agreementField==='paymentTiers'&&(!parsedAgreementPaymentTiers||paymentTierErrors(parsedAgreementPaymentTiers).length>0)?'Check the milestones, percentages and day order. Instalments must total 100%.':agreementOptions.length>0&&!agreementOptions.includes(agreeFieldValue)?`Choose a valid ${agreementField?agreementFieldLabel[agreementField].toLowerCase():''}.`:!agreeFieldValue.trim()&&!(agreementField==='pricingVolume'&&agreeTarget?.kind==='Remove')&&agreementField!=='terminationNoticeDays'?'Enter a value.':'';
  const detectedFieldValue=(change:SupplierReviewChange,field:NonNullable<typeof agreementField>)=>{
    if(change.structuredValue)return change.structuredValue;
    if(field==='paymentDays')return change.proposed.match(/\(\s*(\d+)\s*\)\s*(?:calendar\s+)?days?\b/i)?.[1]??change.proposed.match(/\b(\d+)\s+(?:calendar\s+)?days?\b/i)?.[1]??'';
    if(field==='value')return change.proposed.match(/(?:^|[^\d])([\d,]+(?:\.\d+)?)/)?.[1]?.replace(/,/g,'')??'';
    if(field==='pricingVolume'||field==='paymentTiers')return change.structuredValue??change.proposed;
    if(field==='effectiveDate'||field==='endDate')return /^\d{4}-\d{2}-\d{2}$/.test(change.proposed.trim())?change.proposed.trim():'';
    if(field==='currency')return CURRENCIES.find(currency=>new RegExp(`\\b${currency}\\b`,'i').test(change.proposed))??'';
    if(agreementOptions.includes(change.proposed.trim()))return change.proposed.trim();
    return change.proposed.trim();
  };
  const agreementFieldControl=!agreementField?null:agreementField==='pricingVolume'||agreementField==='paymentTiers'
    ? <textarea autoFocus rows={agreementField==='paymentTiers'?5:7} className={`${field} min-h-32 font-mono text-xs`} value={agreeFieldValue} onChange={event=>setAgreeFieldValue(event.target.value)} aria-label={`Confirm ${agreementFieldLabel[agreementField].toLowerCase()}`} placeholder={agreementField==='paymentTiers'?'mode=installments; At signature | 30 | 0; At delivery | 70 | 30':'Item | Unit price | Volume'}/>
    : <div className="relative"><Input autoFocus type={agreementField==='value'?'text':agreementFieldType} inputMode={agreementField==='value'?'decimal':undefined} list={agreementOptions.length?`agreement-options-${agreementField}`:undefined} min={agreementField==='paymentDays'?'1':agreementField==='value'?'0':agreementField==='renewalTermMonths'?'1':agreementField==='terminationNoticeDays'?'0':undefined} step={agreementField==='value'?'0.01':agreementField==='paymentDays'||agreementField==='renewalTermMonths'||agreementField==='terminationNoticeDays'?'1':undefined} className={`${field} h-10 ${agreementField==='value'?'pr-14':agreementField==='paymentDays'?'pr-12':''}`} value={agreementField==='value'&&agreeFieldValue&&Number.isFinite(Number(agreeFieldValue))?Number(agreeFieldValue).toLocaleString('en-US',{maximumFractionDigits:2}):agreeFieldValue} onChange={event=>setAgreeFieldValue(agreementField==='value'?event.target.value.replace(/[^\d.]/g,''):event.target.value)} aria-label={`Confirmed ${agreementFieldLabel[agreementField!].toLowerCase()}`} placeholder={agreementField==='paymentDays'?'Enter days':agreementField==='value'?'Enter amount':agreementField==='effectiveDate'||agreementField==='endDate'?'Select date':agreementField==='renewalLimit'?'Enter a number or Unlimited':'Enter or correct value'}/>{agreementOptions.length>0&&<datalist id={'agreement-options-' + agreementField}>{agreementOptions.map(option=><option key={option} value={option}/>)}</datalist>}{agreementField==='value'&&<span className="absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">{agreementCurrency}</span>}{agreementField==='paymentDays'&&<span className="absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">days</span>}</div>;
  const openAgree=(change:SupplierReviewChange)=>{const field=structuredFieldFor(change);setAgreeFieldValue(field?detectedFieldValue(change,field):'');if(field==='paymentDays')setPaymentConfirm({dueDateBasis:authoringDraft?.paymentTermMethod||'Net',runFrequency:authoringDraft?.paymentRunFrequency||'1x month',structure:authoringDraft?.paymentTiers?.mode??'single-term'});setAgreeTarget(change);};
  const confirmAgreement=()=>{
    if(!agreeTarget)return;
    let next=decideSupplierChange(session,agreeTarget.id,'accept');
    if(agreementField){
      const nextReview=next.supplierReview!;
      next={...next,supplierReview:{...nextReview,...(agreeTarget.termKey?{resolvedTerms:{...(nextReview.resolvedTerms??{}),[agreeTarget.termKey]:agreeFieldValue}}:{}),changes:nextReview.changes.map(change=>change.id===agreeTarget.id?{...change,structuredValue:agreeFieldValue}:change)}};
      if(agreementField==='paymentDays')next={...next,clauses:next.clauses.map(item=>item.id===agreeTarget.clauseId?{...item,resolved:replacePaymentTermDays(agreeTarget.proposed,agreeFieldValue)}:item)};
    }
    persist(next);setAgreeTarget(null);setAgreeFieldValue('');
  };
  const syncWordReturn = (nextSession: NegotiationSession) => {
    const linked = nextSession.supplierReview?.changes.filter(change=>change.sourceWordImportId&&change.sourceWordChangeId)??[];
    const currentDraft=drafts.find(item=>item.id===id);
    if(!currentDraft)return;
    let nextContent=draftContent(currentDraft);
    let contentChanged=false;
    // Keep the authoring draft in sync with outcomes agreed in Shared Document.
    // Open proposals remain negotiation-only and never overwrite the clauses task.
    for(const change of [...(nextSession.supplierReview?.changes??[])].sort((a,b)=>a.round-b.round)){
      if(change.sourceWordImportId||!['Accepted','Confirmed','Countered'].includes(change.status))continue;
      const wording=['Confirmed','Countered'].includes(change.status)?(change.buyerReply??change.proposed):change.proposed;
      const normalizedName=normalizeClauseName(change.clauseName);
      if(change.structuredField&&change.structuredField!=='paymentDays'){
        const value=change.structuredValue??wording.trim();
        if(change.structuredField==='value'&&value&&Number.isFinite(Number(value)))nextContent={...nextContent,value,noCommittedValue:Number(value)<=0,spendReviewed:true};
        else if(change.structuredField==='currency'&&CURRENCIES.includes(value as typeof CURRENCIES[number]))nextContent={...nextContent,currency:value};
        else if(change.structuredField==='effectiveDate'&&/^\d{4}-\d{2}-\d{2}$/.test(value))nextContent={...nextContent,start:value};
        else if(change.structuredField==='endDate'&&/^\d{4}-\d{2}-\d{2}$/.test(value))nextContent={...nextContent,end:value};
        else if(change.structuredField==='supplier')nextContent={...nextContent,supplier:value};
        else if(change.structuredField==='legalEntities'){const legalEntities=value.split(/\s*[,;]\s*/).filter(Boolean);nextContent={...nextContent,legalEntities,entity:legalEntities[0]??''};}
        else if(change.structuredField==='law')nextContent={...nextContent,law:value};
        else if(change.structuredField==='templateId')nextContent={...nextContent,templateId:value};
        else if(change.structuredField==='title')nextContent={...nextContent,title:value};
        else if(change.structuredField==='parentId')nextContent={...nextContent,parentId:value==='Not specified'?'':value};
        else if(change.structuredField==='paymentTermMethod'&&(value==='Net'||value==='End of month'))nextContent={...nextContent,paymentTermMethod:value};
        else if(change.structuredField==='paymentRunFrequency'&&/^\d+x month$/.test(value))nextContent={...nextContent,paymentRunFrequency:value};
        else if(change.structuredField==='valueBasis'&&(value==='Annual value'||value==='Total value'))nextContent={...nextContent,valueBasis:value};
        else if(change.structuredField==='paymentStructure'&&['single-term','installments','early-payment'].includes(value))nextContent=withPaymentTiers(nextContent,value==='single-term'?undefined:{mode:value as 'installments'|'early-payment',tiers:DEFAULT_TIERS[value as 'installments'|'early-payment'].map(tier=>({...tier}))});
        else if(change.structuredField==='termType'&&['Fixed Term','Automatic Renewal','Perpetual'].includes(value))nextContent={...nextContent,termType:value as NonNullable<AuthoringDraft['termType']>,...(value==='Perpetual'?{end:''}:{})};
        else if(change.structuredField==='renewalTermMonths'&&Number.isInteger(Number(value))&&Number(value)>0)nextContent={...nextContent,renewalTermMonths:Number(value)};
        else if(change.structuredField==='renewalLimit'&&/^(unlimited|no limit)$/i.test(value))nextContent={...nextContent,renewalLimit:null};
        else if(change.structuredField==='renewalLimit'&&Number.isInteger(Number(value))&&Number(value)>0)nextContent={...nextContent,renewalLimit:Number(value)};
        else if(change.structuredField==='terminationNoticeDays')nextContent=withNoticeDays(nextContent,value===''||/^not set$/i.test(value)?undefined:/^\d+$/.test(value)?value:nextContent.terminationNoticeDays);
        else if(change.structuredField==='paymentTiers'){const tiers=parsePaymentSchedule(value);if(tiers)nextContent=withPaymentTiers(nextContent,tiers);}
        contentChanged=true;
        continue;
      }
      if(change.target==='Term'&&change.termKey){
        const value=change.structuredValue??wording.trim();
        if(change.termKey==='value'&&value&&Number.isFinite(Number(value))){nextContent={...nextContent,value,noCommittedValue:Number(value)<=0,spendReviewed:true};contentChanged=true;}
        else if(change.termKey==='effectiveDate'&&/^\d{4}-\d{2}-\d{2}$/.test(value)){nextContent={...nextContent,start:value};contentChanged=true;}
        else if(change.termKey==='endDate'&&/^\d{4}-\d{2}-\d{2}$/.test(value)){nextContent={...nextContent,end:value};contentChanged=true;}
        else if(change.termKey==='law'&&value){nextContent={...nextContent,law:value};contentChanged=true;}
        continue;
      }
      if(change.clauseId==='pricing-table'){
        if(change.kind==='Remove'&&change.status==='Accepted')nextContent={...nextContent,pricingVolume:undefined};
        else {const rows=wording.split(/\r?\n/).map(line=>line.split('|').map(cell=>cell.trim())).filter(row=>row.some(Boolean));if(rows.length){const labels=rows[0]!;const columns=labels.map((label,index)=>({id:nextContent.pricingVolume?.columns[index]?.id??`shared-pricing-col-${index+1}`,label}));nextContent={...nextContent,pricingVolume:{columns,rows:rows.slice(1).map(row=>columns.map((_,index)=>row[index]??''))}};}}
        contentChanged=true;continue;
      }
      if(change.clauseId==='scope'||normalizedName==='scope deliverables'){
        nextContent={...nextContent,scope:change.kind==='Remove'&&change.status==='Accepted'?'':wording};contentChanged=true;
        continue;
      }
      if(change.clauseId==='payment-terms'||normalizedName==='payment terms'){
        if(change.kind==='Remove'&&change.status==='Accepted'){nextContent={...nextContent,paymentTermsClause:''};contentChanged=true;continue;}
        const plain=wording.replace(/<[^>]*>/g,' ');
        const parsedDays=change.structuredValue??plain.match(/\(\s*(\d{1,3})\s*\)\s*(?:calendar\s+)?days?\b/i)?.[1]??plain.match(/\b(\d{1,3})\s+(?:calendar\s+)?days?\b/i)?.[1];
        nextContent={...nextContent,paymentTermsClause:parsedDays?replacePaymentTermDays(wording,parsedDays):wording,...(parsedDays?{paymentDays:parsedDays}:{}),...(agreementField==='paymentDays'?{paymentTermMethod:paymentConfirm.dueDateBasis as 'Net'|'End of month',paymentRunFrequency:paymentConfirm.runFrequency}:{} )};
        if(agreementField==='paymentDays'){
          const mode=paymentConfirm.structure as 'installments'|'early-payment';
          const tiers=paymentConfirm.structure==='single-term'?undefined:nextContent.paymentTiers?.mode===mode?nextContent.paymentTiers:{mode,tiers:DEFAULT_TIERS[mode].map(tier=>({...tier}))};
          nextContent=withPaymentTiers(nextContent,tiers);
        }
        contentChanged=true;
        continue;
      }
      const existing=nextContent.clauses.find(item=>item.id===change.clauseId)||nextContent.clauses.find(item=>normalizeClauseName(item.name)===normalizeClauseName(change.clauseName));
      if(change.kind==='Remove'&&change.status==='Accepted'){
        if(existing){nextContent={...nextContent,clauses:nextContent.clauses.filter(item=>item.id!==existing.id)};contentChanged=true;}
      }else if(change.kind==='Add'){
        if(existing)nextContent={...nextContent,clauses:nextContent.clauses.map(item=>item.id===existing.id?{...item,text:wording}:item)};
        else nextContent={...nextContent,clauses:[...nextContent.clauses,{id:change.clauseId,name:change.clauseName.trim()||'Custom clause',text:wording,position:'Custom',comments:[],schedule:3,reviewOwner:change.assignedTo==='Legal'?'Legal':'Buyer'}]};
        contentChanged=true;
      }else if(existing){
        nextContent={...nextContent,clauses:nextContent.clauses.map(item=>item.id===existing.id?{...item,text:wording,position:'Custom'}:item)};contentChanged=true;
      }
    }
    nextContent=withSyncedTermClause(nextContent);
    contentChanged=JSON.stringify(nextContent)!==JSON.stringify(draftContent(currentDraft));
    if(!currentDraft.wordRedlining){
      if(contentChanged)saveDraft({...currentDraft,...nextContent,activity:['Agreed Shared Document wording synced to Clauses',...currentDraft.activity]});
      return;
    }
    if(!linked.length){
      if(contentChanged)saveDraft({...currentDraft,...nextContent,activity:['Agreed Shared Document wording synced to Clauses',...currentDraft.activity]});
      return;
    }
    let nextDraft:AuthoringDraft=currentDraft;
    const imports=currentDraft.wordRedlining.imports.map(imported=>{
      const mapped=linked.filter(change=>change.sourceWordImportId===imported.id);
      if(!mapped.length)return imported;
      let changes=imported.changes.map(wordChange=>{
        const decision=mapped.find(change=>change.sourceWordChangeId===wordChange.id);
        if(!decision)return wordChange;
        let resolution=wordChange.resolution;
        let counter=wordChange.buyerCounterProposal;
        let wording:string|undefined;
        let resolvedStructuredValue=decision.structuredValue??(decision.status==='Accepted'?wordChange.structuredValue:undefined);
        if(decision.status==='Needs buyer'||decision.status==='Conflict'){resolution='Pending';}
        else if(decision.status==='Accepted'){resolution='Accepted';wording=decision.proposed;}
        else if(decision.status==='Countered'){resolution='Counterproposed';counter=decision.buyerReply;wording=decision.buyerReply;}
        else if(decision.status==='Confirmed'){counter=decision.buyerReply;resolution=decision.buyerReply?.trim()===decision.original.trim()?'Rejected':'Counterproposed';wording=decision.buyerReply;}
        if(wording!==undefined&&resolution!=='Rejected'){
          const previousContent=JSON.stringify(nextContent);
          const fromWording=wording.replace(/<[^>]*>/g,' ').trim();
          const parsedPaymentDays=fromWording.match(/\(\s*(\d{1,3})\s*\)\s*(?:calendar\s+)?days?\b/i)?.[1]??fromWording.match(/\b(\d{1,3})\s+(?:calendar\s+)?days?\b/i)?.[1];
          const parsedMoney=fromWording.match(/(?:^|[^\d])([\d,]+(?:\.\d+)?)/)?.[1]?.replace(/,/g,'');
          const structuredValue=decision.structuredValue??(decision.status==='Accepted'?wordChange.structuredValue:undefined)??(wordChange.structuredField==='paymentDays'?parsedPaymentDays:wordChange.structuredField==='value'?parsedMoney:wordChange.structuredField==='effectiveDate'||wordChange.structuredField==='endDate'?(/^\d{4}-\d{2}-\d{2}$/.test(fromWording)?fromWording:undefined):wordChange.structuredField==='currency'?CURRENCIES.find(currency=>new RegExp(`\\b${currency}\\b`,'i').test(fromWording)):wordChange.structuredField==='paymentTermMethod'||wordChange.structuredField==='paymentRunFrequency'||wordChange.structuredField==='paymentStructure'||wordChange.structuredField==='valueBasis'||wordChange.structuredField==='pricingVolume'?fromWording:undefined);
          resolvedStructuredValue=structuredValue;
          if(wordChange.structuredField==='paymentDays'&&structuredValue)nextContent={...nextContent,paymentDays:structuredValue,paymentTermsClause:replacePaymentTermDays(wording,structuredValue)};
          else if(wordChange.structuredField==='value'&&structuredValue)nextContent={...nextContent,value:structuredValue,noCommittedValue:Number(structuredValue)<=0,spendReviewed:true};
          else if(wordChange.structuredField==='effectiveDate'&&structuredValue)nextContent={...nextContent,start:structuredValue};
          else if(wordChange.structuredField==='endDate'&&structuredValue)nextContent={...nextContent,end:structuredValue};
          else if(wordChange.structuredField==='currency'&&structuredValue&&CURRENCIES.includes(structuredValue as typeof CURRENCIES[number]))nextContent={...nextContent,currency:structuredValue};
          else if(wordChange.structuredField==='supplier'&&structuredValue)nextContent={...nextContent,supplier:structuredValue};
          else if(wordChange.structuredField==='legalEntities'&&structuredValue){const legalEntities=structuredValue.split(/\s*[,;]\s*/).filter(Boolean);nextContent={...nextContent,legalEntities,entity:legalEntities[0]??''};}
          else if(wordChange.structuredField==='law'&&structuredValue)nextContent={...nextContent,law:structuredValue};
          else if(wordChange.structuredField==='templateId'&&structuredValue)nextContent={...nextContent,templateId:structuredValue};
          else if(wordChange.structuredField==='title'&&structuredValue)nextContent={...nextContent,title:structuredValue};
          else if(wordChange.structuredField==='parentId'&&structuredValue)nextContent={...nextContent,parentId:structuredValue==='Not specified'?'':structuredValue};
          else if(wordChange.structuredField==='paymentTermMethod'&&structuredValue&&(structuredValue==='Net'||structuredValue==='End of month'))nextContent={...nextContent,paymentTermMethod:structuredValue};
          else if(wordChange.structuredField==='paymentRunFrequency'&&structuredValue&&/^\d+x month$/.test(structuredValue))nextContent={...nextContent,paymentRunFrequency:structuredValue};
          else if(wordChange.structuredField==='valueBasis'&&structuredValue&&(structuredValue==='Annual value'||structuredValue==='Total value'))nextContent={...nextContent,valueBasis:structuredValue};
          else if(wordChange.structuredField==='paymentStructure'&&structuredValue&&['single-term','installments','early-payment'].includes(structuredValue))nextContent=withPaymentTiers(nextContent,structuredValue==='single-term'?undefined:{mode:structuredValue as 'installments'|'early-payment',tiers:DEFAULT_TIERS[structuredValue as 'installments'|'early-payment'].map(tier=>({...tier}))});
          else if(wordChange.structuredField==='termType'&&structuredValue&&['Fixed Term','Automatic Renewal','Perpetual'].includes(structuredValue))nextContent={...nextContent,termType:structuredValue as NonNullable<AuthoringDraft['termType']>,...(structuredValue==='Perpetual'?{end:''}:{})};
          else if(wordChange.structuredField==='renewalTermMonths'&&structuredValue&&Number.isInteger(Number(structuredValue))&&Number(structuredValue)>0)nextContent={...nextContent,renewalTermMonths:Number(structuredValue)};
          else if(wordChange.structuredField==='renewalLimit'&&structuredValue&&/^(unlimited|no limit)$/i.test(structuredValue))nextContent={...nextContent,renewalLimit:null};
          else if(wordChange.structuredField==='renewalLimit'&&structuredValue&&Number.isInteger(Number(structuredValue))&&Number(structuredValue)>0)nextContent={...nextContent,renewalLimit:Number(structuredValue)};
          else if(wordChange.structuredField==='terminationNoticeDays'&&structuredValue)nextContent=withNoticeDays(nextContent,/^not set$/i.test(structuredValue)?undefined:/^\d+$/.test(structuredValue)?structuredValue:nextContent.terminationNoticeDays);
          else if(wordChange.structuredField==='paymentTiers'&&structuredValue){const tiers=parsePaymentSchedule(structuredValue);if(tiers)nextContent=withPaymentTiers(nextContent,tiers);}
          else if(wordChange.structuredField==='pricingVolume'){
            if(wordChange.kind==='Removed'&&resolution==='Accepted')nextContent={...nextContent,pricingVolume:undefined};
            else if(structuredValue){const rows=structuredValue.split(/\r?\n/).map(line=>line.split('|').map(cell=>cell.trim())).filter(row=>row.some(Boolean));if(rows.length){const labels=rows[0]!;const previousColumns=nextContent.pricingVolume?.columns??[];const columns=labels.map((label,index)=>({id:previousColumns[index]?.id??`word-pricing-col-${index+1}`,label}));nextContent={...nextContent,pricingVolume:{columns,rows:rows.slice(1).map(row=>columns.map((_,index)=>row[index]??''))}};}}
          }
          else if(wordChange.clauseId==='scope')nextContent={...nextContent,scope:wording};
          else if(wordChange.clauseId==='payment-terms')nextContent={...nextContent,paymentTermsClause:wording};
          else if(wordChange.clauseId==='pricing-table'){
            if(wordChange.kind==='Removed'&&resolution==='Accepted')nextContent={...nextContent,pricingVolume:undefined,clauses:nextContent.clauses.filter(clause=>clause.id!=='word-pricing-table')};
            else nextContent={...nextContent,pricingVolume:undefined,clauses:[...nextContent.clauses.filter(clause=>clause.id!=='word-pricing-table'),{id:'word-pricing-table',name:'Pricing details',text:wording,position:'Custom',comments:[],schedule:3,reviewOwner:'Buyer'}]};
          }else if(wordChange.kind==='Added'){
            const newId=`word-${imported.id}-${wordChange.id}`;
            const name=wordChange.clauseName.trim()||'Custom clause';
            if(!nextContent.clauses.some(clause=>clause.id===newId))nextContent={...nextContent,clauses:[...nextContent.clauses,{id:newId,name,text:wording,position:'Custom',comments:[],schedule:3,reviewOwner:decision.assignedTo==='Legal'?'Legal':'Buyer'}]};
            else nextContent={...nextContent,clauses:nextContent.clauses.map(clause=>clause.id===newId?{...clause,name,text:wording}:clause)};
          }else if(wordChange.kind==='Removed'&&resolution==='Accepted')nextContent={...nextContent,clauses:nextContent.clauses.filter(clause=>clause.id!==wordChange.clauseId)};
          else nextContent={...nextContent,clauses:nextContent.clauses.map(clause=>clause.id===wordChange.clauseId?{...clause,text:wording,position:'Custom'}:clause)};
          if(JSON.stringify(nextContent)!==previousContent)contentChanged=true;
        }
        return {...wordChange,resolution,...(counter!==undefined?{buyerCounterProposal:counter}:{}),...(resolvedStructuredValue!==undefined?{structuredValue:resolvedStructuredValue}:{})};
      });
      const complete=changes.every(change=>change.resolution!=='Pending');
      const status=complete?'Applied' as const:'Needs review' as const;
      return JSON.stringify(changes)===JSON.stringify(imported.changes)&&status===imported.status?imported:{...imported,changes,status};
    });
    nextContent=withSyncedTermClause(nextContent);
    contentChanged=JSON.stringify(nextContent)!==JSON.stringify(draftContent(currentDraft));
    if(!contentChanged&&imports.every((item,index)=>item===currentDraft.wordRedlining!.imports[index]))return;
    nextDraft={...currentDraft,...nextContent,wordRedlining:{...currentDraft.wordRedlining,imports,externalCopyOutstanding:false},activity:contentChanged?['Buyer resolved returned Word changes in Shared Document',...currentDraft.activity]:currentDraft.activity};
    saveDraft(nextDraft);
  };
  const persist = (next: NegotiationSession) => { saveNegotiation(next); syncWordReturn(next); };
  const finishWordReview = () => {
    if(!pendingWordImport||!authoringDraft)return;
    const uncheckedIndex=wordAdditionalFields.findIndex(({field})=>wordStructuredChecks[field]!==true);
    if(!wordSpendChecked||!wordPaymentChecked||uncheckedIndex>=0){setWordVerificationStep(!wordSpendChecked?0:!wordPaymentChecked?1:uncheckedIndex+2);return;}
    const spend=wordSpendValue.replace(/,/g,'').trim();
    if(!spend||!Number.isFinite(Number(spend))||Number(spend)<0){setWordVerificationStep(0);return;}
    if(!/^\d+$/.test(wordPaymentDays)||Number(wordPaymentDays)<1||!['Net','End of month'].includes(wordPaymentBasis)||!['1x month','2x month','3x month','4x month'].includes(wordPaymentRun)||!['single-term','installments','early-payment'].includes(wordPaymentStructure)){setWordVerificationStep(1);return;}
    let content=draftContent(authoringDraft);
    for(const change of pendingWordImport.changes){
      const structuredField=change.structuredField;
      const wording=structuredField&&wordStructuredValues[structuredField]!==undefined?wordStructuredValues[structuredField]:change.proposedText;
      if(structuredField&&!['value','paymentDays'].includes(structuredField))content=applyWordStructuredValue(content,structuredField,wording);
      if(structuredField&&change.clauseId?.startsWith('field-'))continue;
      if(change.structuredField==='value')content={...content,value:spend,noCommittedValue:Number(spend)<=0,spendReviewed:true};
      else if(change.structuredField==='paymentDays')content={...content,paymentDays:wordPaymentDays,paymentTermsClause:replacePaymentTermDays(content.paymentTermsClause||wording,wordPaymentDays)};
      else if(change.structuredField==='effectiveDate')content={...content,start:wording};
      else if(change.structuredField==='endDate')content={...content,end:wording};
      else if(change.structuredField==='law')content={...content,law:wording};
      else if(change.clauseId==='scope')content={...content,scope:change.kind==='Removed'?'':wording};
      else if(change.clauseId==='payment-terms')content={...content,paymentTermsClause:change.kind==='Removed'?'':replacePaymentTermDays(wording,wordPaymentDays),paymentDays:wordPaymentDays};
      else if(change.clauseId==='pricing-table'){
        if(change.kind==='Removed')content={...content,pricingVolume:undefined};
        else{const rows=wording.split(/\r?\n/).map(line=>line.split('|').map(cell=>cell.trim())).filter(row=>row.some(Boolean));if(rows.length){const columns=rows[0]!.map((label,index)=>({id:content.pricingVolume?.columns[index]?.id??`word-return-col-${index+1}`,label}));content={...content,pricingVolume:{columns,rows:rows.slice(1).map(row=>columns.map((_,index)=>row[index]??''))}};}}
      }else{
        const existing=content.clauses.find(item=>item.id===change.clauseId)||content.clauses.find(item=>normalizeClauseName(item.name)===normalizeClauseName(change.clauseName));
        if(change.kind==='Removed')content={...content,clauses:content.clauses.filter(item=>item.id!==existing?.id)};
        else if(change.kind==='Added')content={...content,clauses:[...content.clauses,{id:change.clauseId||`word-return-${change.id}`,name:change.clauseName.trim()||'Custom clause',text:wording,position:'Custom',comments:[],schedule:3,reviewOwner:change.owner==='Legal'?'Legal':'Buyer'}]};
        else if(existing){const legalOwned=review.changes.find(item=>item.sourceWordChangeId===change.id)?.assignedTo==='Legal';content={...content,clauses:content.clauses.map(item=>item.id===existing.id?{...item,text:wording,position:'Custom',...(legalOwned?{reviewOwner:'Legal' as const}:{})}:item)};}
      }
    }
    content={...content,value:spend,noCommittedValue:Number(spend)<=0,spendReviewed:true,paymentDays:wordPaymentDays,paymentTermMethod:wordPaymentBasis as 'Net'|'End of month',paymentRunFrequency:wordPaymentRun,...(wordPaymentStructure==='single-term'?{paymentTiers:undefined}:{paymentTiers:content.paymentTiers?.mode===wordPaymentStructure?content.paymentTiers:{mode:wordPaymentStructure as 'installments'|'early-payment',tiers:DEFAULT_TIERS[wordPaymentStructure as 'installments'|'early-payment'].map(item=>({...item}))}})};
    content={...content,paymentTermsClause:replacePaymentTermDays(content.paymentTermsClause||'',wordPaymentDays)};
    const nextImport={...pendingWordImport,status:'Applied' as const,changes:pendingWordImport.changes.map(change=>({...change,resolution:'Reviewed' as const,...(change.structuredField&&wordStructuredValues[change.structuredField]!==undefined?{structuredValue:wordStructuredValues[change.structuredField]}:{}),...(change.structuredField==='value'?{structuredValue:spend}:change.structuredField==='paymentDays'?{structuredValue:wordPaymentDays}:change.structuredField==='paymentTermMethod'?{structuredValue:wordPaymentBasis}:change.structuredField==='paymentRunFrequency'?{structuredValue:wordPaymentRun}:change.structuredField==='paymentStructure'?{structuredValue:wordPaymentStructure}:{}),...(!change.owner&&review.changes.find(item=>item.sourceWordChangeId===change.id)?.assignedTo==='Legal'?{owner:'Legal' as const}:{})}))};
    const nextDraft=saveDraftVersion({...authoringDraft,...content,wordRedlining:{...authoringDraft.wordRedlining!,externalCopyOutstanding:false,imports:authoringDraft.wordRedlining!.imports.map(item=>item.id===pendingWordImport.id?nextImport:item)},activity:[`Buyer reviewed imported Word changes from ${pendingWordImport.fileName}; structured fields, spend and payment terms confirmed`,...authoringDraft.activity]},'Supplier returned Word document reviewed');
    saveDraft(nextDraft);
    const nextSession:NegotiationSession={...session,activity:['Buyer completed review of imported Word changes',...session.activity],supplierReview:{...review,changes:review.changes.map(change=>change.sourceWordImportId===pendingWordImport.id?{...change,status:change.assignedTo==='Legal'?'Legal review' as const:'Reviewed' as const,...(change.assignedTo==='Legal'?{assignmentStatus:'Open' as const}:{}),...(change.structuredField&&wordStructuredValues[change.structuredField]!==undefined?{structuredValue:wordStructuredValues[change.structuredField]}:{}),...(change.structuredField==='value'?{structuredValue:spend}:change.structuredField==='paymentDays'?{structuredValue:wordPaymentDays}:change.structuredField==='paymentTermMethod'?{structuredValue:wordPaymentBasis}:change.structuredField==='paymentRunFrequency'?{structuredValue:wordPaymentRun}:change.structuredField==='paymentStructure'?{structuredValue:wordPaymentStructure}:{})}:change)}};
    saveNegotiation(nextSession);setWordVerificationOpen(false);onCompleteWordReview?.();
  };
  const verifyEmail = () => {
    const person = review.recipients.find(item => item.email.toLowerCase() === email.trim().toLowerCase());
    if (!person) { setNote('That address does not match a reviewer invited to this contract.'); return; }
    setReviewerId(person.id); setNote('');
  };
  const verifyCode = () => { if (code.trim() === '246810') { setVerified(true); setNote(''); } else setNote('Code does not match. Use the demo inbox code shown here.'); };
  const saveChange = (kind: 'Edit' | 'Remove') => {
    if (!clause || !recipient) return;
    const isLegalTemplateClause=clause.id!=='governing-law'&&normalizeClauseName(clause.name)!=='governing law'&&draftTemplateClauses(authoringDraft?.templateId??'MSA').some(template=>normalizeClauseName(template.name)===normalizeClauseName(clause.name));
    const next=saveSupplierChange(session, { clauseId: clause.id, clauseName: clause.name, reviewerId: recipient.id, reviewerName: recipient.name, kind, original: clause.original, proposed: kind === 'Remove' ? '' : proposed, comment });
    if(isLegalTemplateClause){const changes=next.supplierReview?.changes??[];const latest=changes.at(-1);if(latest)next.supplierReview={...next.supplierReview!,changes:changes.map(item=>item.id===latest.id?{...item,assignedTo:'Legal',assignmentStatus:'Open'}:item)};}
    persist(next);
    setEditMode(false); setNote('Your proposal is saved in the shared review.');
  };
  const saveTermProposal = (key: NonNullable<SupplierReviewChange['termKey']>) => {
    if (!recipient || !termDraft.trim()) return;
    const label = ({ effectiveDate: 'Effective date', endDate: 'End date', value: 'Contract value', law: 'Governing law' } as const)[key];
    const original = termValues[key];
    persist(saveSupplierChange(session, { clauseId: `term-${key}`, clauseName: label, reviewerId: recipient.id, reviewerName: recipient.name, kind: 'Edit', original, proposed: termDraft.trim(), comment: '', target: 'Term', termKey: key }));
    setEditingTerm(null); setNote(`${label} proposal saved for Buyer review.`);
  };
  const postClauseComment = () => {
    const author = mode === 'buyer' ? { id: 'buyer', name: 'Buyer' } : recipient;
    if (!clause || !author || !comment.trim()) return;
    const replyToId=commentReplyTarget?.startsWith('new:')?undefined:commentReplyTarget??undefined;
    const audience = mode === 'buyer' && hideCommentFromSupplier ? 'Internal' : 'Supplier-visible';
    persist(addSupplierReviewComment(session, { clauseId: clause.id, clauseName: clause.name, authorId: author.id, authorName: author.name, text: comment, audience, ...(replyToId?{replyToId}:{}) }));
    for(const person of mentionCandidates.filter(item=>comment.toLowerCase().includes(`@${item.name.toLowerCase()}`))){saveNotification({id:`NTF-SR-MENTION-${session.id}-${person.id}-${Date.now()}`,kind:'System',title:'You were mentioned in a contract comment',body:`${source.title} · ${clause.name} · ${author.name}`,at:new Date().toISOString(),read:false,target:'contract',contractId:session.id,tone:'primary'});}
    setComment(''); setCommentOpen(false); setCommentReplyTarget(null); setHideCommentFromSupplier(false); setNote(mode === 'buyer' ? audience === 'Internal' ? 'Internal comment added.' : 'Comment added to the supplier thread.' : 'Comment added to the shared review.');
  };
  const assignChange = (change: SupplierReviewChange, role: 'Legal' | 'Business owner') => {
    persist(assignSupplierChange(session, change.id, role));
    saveNotification({ id: `NTF-SR-ASSIGN-${session.id}-${change.id}-${Date.now()}`, kind: 'System', title: `${role} input requested`, body: `${source.title} · ${change.clauseName} · assigned by Buyer`, at: new Date().toISOString(), read: false, target: 'contract', contractId: session.id, tone: 'primary' });
    setNote(`${change.clauseName} assigned to ${role}. A notification was added to the prototype inbox.`);
  };
  const resolveAssignment = (change: SupplierReviewChange) => {
    if (!change.assignedTo) return;
    persist(resolveSupplierChangeAssignment(session, change.id, change.assignmentStatus !== 'Resolved'));
  };
  const submitMyReview = () => { const next = submitSupplierContribution(session, reviewerId); if (next === session) return; persist(next); setNote(''); setJustSubmitted(true); };
  const renderTerm = (key: NonNullable<SupplierReviewChange['termKey']>, label: string, inputType: 'date' | 'number' | 'text' = 'text', display?: string) => {
    const value = termValues[key];
    const proposals = review.changes.filter(change => change.round === review.round && change.target === 'Term' && change.termKey === key);
    return <div key={key} className="min-w-0 border-b border-dashed pb-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd><Popover open={editingTerm === key} onOpenChange={open => { if (!open) setEditingTerm(null); }}><PopoverTrigger asChild><button type="button" disabled={review.closed||mode==='buyer'} className="mt-1 flex min-h-8 w-full items-center justify-between gap-2 rounded-sm border border-dashed px-2 py-1 text-left font-medium hover:border-primary hover:text-primary disabled:border-transparent disabled:px-0 disabled:underline disabled:decoration-dotted" onClick={() => { setEditingTerm(key); setTermDraft(value); setNote(''); }}>{(display ?? value) || 'Not set'}{mode==='supplier'&&!review.closed&&<Pencil className="size-3.5 shrink-0 text-muted-foreground"/>}</button></PopoverTrigger><PopoverContent align="start" side="bottom" className="w-[min(24rem,calc(100vw-2rem))] space-y-4 p-4"><div><h3 className="text-sm font-semibold">Propose {label.toLowerCase()}</h3><p className="mt-1 text-xs text-muted-foreground">This is a tracked proposal. The current term stays unchanged until the Buyer reviews it.</p></div>{key === 'law' ? <Select value={termDraft} onValueChange={setTermDraft}><SelectTrigger className="h-11 text-base" aria-label="Proposed governing law"><SelectValue placeholder="Select governing law"/></SelectTrigger><SelectContent>{['England & Wales','New York','Delaware','Germany','Brazil'].map(law=><SelectItem key={law} value={law}>{law}</SelectItem>)}</SelectContent></Select> : <Input autoFocus type={inputType} step={inputType === 'number' ? '0.01' : undefined} className={`${field} h-11 text-base`} aria-label={`Propose ${label.toLowerCase()}`} value={termDraft} onChange={event => setTermDraft(event.target.value)}/>}<div className="flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => setEditingTerm(null)}>Cancel</Button><Button size="sm" onClick={() => saveTermProposal(key)} disabled={!termDraft.trim()}>Save proposal</Button></div></PopoverContent></Popover></dd>
      {proposals.map(change => <div key={change.id} className="mt-2 font-sans"><p className="redline-del text-[11px]">{change.original}</p><p className="redline-ins text-[11px]">{change.proposed}</p><p className="text-[10px] text-muted-foreground">Proposed by {change.reviewerName} · {change.status}</p>{mode==='buyer'&&['Needs buyer','Legal approved'].includes(change.status)&&reviewerSubmitted(change)&&<div className="mt-2 flex items-center gap-2"><Button size="sm" variant="outline" className="border-favorable/40 bg-favorable-soft text-favorable hover:bg-favorable-soft/80" onClick={()=>openAgree(change)}><Check className="size-4"/>Agree</Button><Popover><PopoverTrigger asChild><Button size="sm" variant="ghost"><Users className="size-4"/>{change.assignedTo?`Assign to ${change.assignedTo}`:'Assign to'}</Button></PopoverTrigger><PopoverContent align="start" className="w-52 p-1"><p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Request a review</p>{(['Legal','Business owner'] as const).map(role=><button key={role} type="button" aria-pressed={change.assignedTo===role} className="flex w-full items-center justify-between rounded-sm px-2 py-2 text-left text-sm hover:bg-muted" onClick={()=>assignChange(change,role)}>{role}{change.assignedTo===role&&<Check className="size-4"/>}</button>)}</PopoverContent></Popover></div>}</div>)}
    </div>;
  };
  return <div className={`mx-auto space-y-4 ${mode==='buyer'?'h-full min-h-0 flex-1 overflow-y-auto overscroll-contain max-w-[1600px] px-3 pt-4 pb-8 sm:px-5 xl:px-7':'max-w-6xl space-y-6 px-4 pt-8 sm:px-6'}`}>
    {mode==='supplier'&&<header className="flex items-center justify-between border-b pb-4"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground font-bold">C</div><div><p className="font-semibold">Connect Contracts</p><p className="text-xs text-muted-foreground">External contract review · demo</p></div></div><Pill tone="neutral">No email sent</Pill></header>}
    {!verified ? <section className="mx-auto max-w-lg rounded-lg border bg-card p-6 shadow-sm"><div className="mb-5 flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary"><LockKeyhole className="size-5"/></div><h1 className="text-2xl font-semibold tracking-tight">Review {session.title}</h1><p className="mt-2 text-sm text-muted-foreground">Confirm the email address invited by {session.supplier}’s business partner, then enter the one-time code.</p>
      {!reviewerId ? <div className="mt-6 space-y-3"><label className="grid gap-1 text-sm font-medium">Invited email<Input className={field} type="email" autoComplete="email" value={email} onChange={event=>setEmail(event.target.value)} placeholder="name@company.com"/></label><Button onClick={verifyEmail}>Continue</Button><details className="rounded-md border bg-muted/30 p-3 text-xs"><summary className="cursor-pointer font-medium">Demo inbox · no message is sent</summary><div className="mt-3 space-y-2">{review.recipients.map(person=><button key={person.id} className="block text-left underline" onClick={()=>setEmail(person.email)}>{person.name} · {person.email}</button>)}<p>One-time code: <strong>246810</strong> · expires in 30 minutes</p></div></details></div> : <div className="mt-6 space-y-3"><p className="text-sm">Code sent to <strong>{review.recipients.find(person=>person.id===reviewerId)?.email}</strong></p><label className="grid gap-1 text-sm font-medium">6-digit code<Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} className={field} value={code} onChange={event=>setCode(event.target.value)} placeholder="000000"/></label><Button onClick={verifyCode}>Open contract</Button><button className="block text-xs text-muted-foreground underline" onClick={()=>{setReviewerId('');setCode('');}}>Use another email</button></div>}
      {note&&<p role="status" className="mt-3 text-sm text-primary">{note}</p>}<p className="mt-6 border-t pt-4 text-xs text-muted-foreground"><ShieldCheck className="mr-1 inline size-3"/>Demo access: OTP valid 30 min; remembered session 24 h. These controls are simulated in this prototype.</p>
    </section> : <>
      {mode==='supplier'&&<PageHeader level={1} eyebrow={`${session.supplier} · ${session.id}`} title={session.title} right={<Pill tone="neutral">{review.phase==='In DAG'?'DAG started':review.phase}</Pill>}/>}
      {mode==='supplier'&&<div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-y bg-card px-3 py-2"><div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground"><span><strong className="text-foreground">{recipient?.name}</strong> · Supplier reviewer</span><span>{review.recipients.length} reviewers sharing this document</span><span>All changes are tracked</span></div><div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">{review.phase==='In DAG'?'Supplier access ended when DAG started':'Click a clause or contract term to review it'}</span>{showEditHint&&review.phase!=='In DAG'&&<span role="status" className="rounded-sm bg-primary-soft px-2 py-1 text-[11px] font-medium text-primary">Dashed fields can be edited</span>}</div></div>}
      <div className={`grid items-start gap-4 xl:gap-5 ${mode==='buyer'?'xl:grid-cols-[minmax(0,7fr)_minmax(320px,3fr)]':'xl:grid-cols-[minmax(0,1fr)_300px]'}`}>
        <main className={`min-w-0 overflow-hidden ${mode==='buyer'?'p-0':'rounded-sm border bg-muted/30 p-3 sm:p-6'}`}><article aria-label="Contract document" className={`mx-auto min-h-[842px] w-full bg-card font-serif text-[15px] leading-7 shadow-sm ${mode==='buyer'?'max-w-[1040px] px-6 py-8 lg:px-10 lg:py-10':'max-w-[760px] px-8 py-10 sm:px-14 sm:py-14'}`}>{mode==='buyer'&&sharedPreviewHtml ? <div aria-label="Current Contract Preview" className="shared-contract-preview" onClick={event=>{const section=(event.target as HTMLElement).closest("[data-clause]") as HTMLElement | null;const item=section&&session.clauses.find(clause=>clause.id===section.dataset.clause);if(item)setSelected(item.id);}} dangerouslySetInnerHTML={{__html:sharedPreviewHtml}}/> : <><p className="text-center font-sans text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Contract review copy · {session.id}</p><h2 className="mt-3 text-center font-sans text-2xl font-semibold leading-tight tracking-tight">{session.title}</h2><p className="mt-2 text-center font-sans text-sm text-muted-foreground">{agreementType} agreement</p><div className="mt-8 border-y py-3 font-sans text-xs text-muted-foreground"><span>{session.supplier}</span><span className="mx-2">·</span><span>{review.phase}</span></div><p className="mt-7 text-justify">This agreement is made between <strong>{agreementEntity}</strong> (“Buyer”) and <strong>{session.supplier}</strong> (“Supplier”). The terms below are provided for review.</p><dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-y py-3 font-sans text-xs sm:grid-cols-4">{renderTerm('effectiveDate','Effective date','date')}{renderTerm('endDate','End date','date')}{renderTerm('value','Value','number',Number(termValues.value)?new Intl.NumberFormat('en-US',{style:'currency',currency:agreementCurrency}).format(Number(termValues.value)):'Non-commercial')}{renderTerm('law','Governing law')}</dl>{agreementScope&&<section className="mt-7"><h3 className="font-sans text-sm font-semibold">Scope</h3><p className="mt-2 text-justify">{agreementScope}</p></section>}<p className="mt-7 text-justify">{mode==='buyer'?'Review supplier proposals and comments alongside the original contract text.':'Select a clause in the document to add a tracked change or a comment for the Buyer.'}</p>
          {portalClauses.map((item,index)=>{
            const selectedClause=selected===item.id;
            const documentText=mode==='buyer'&&item.resolved?.trim()?item.resolved:item.original;
            const proposalsForClause=review.changes.filter(change=>change.round===review.round&&change.clauseId===item.id);
            const openProposal=proposalsForClause.find(change=>!['Accepted','Confirmed','Rejected','Superseded','Reviewed'].includes(change.status)&&change.kind!=='Remove');
            const clauseComments=review.comments.filter(entry=>entry.round===review.round&&(mode==='buyer'||entry.audience==='Supplier-visible')&&entry.clauseId===item.id);
            const isNewComment=commentReplyTarget===`new:${item.id}`;
            const composerOpen=isNewComment||clauseComments.some(entry=>entry.id===commentReplyTarget);
            return <section key={item.id} id={`supplier-clause-${item.id}`} className={`mt-7 scroll-mt-6 rounded-sm px-3 py-2 transition-colors ${mode==='supplier'&&!review.closed?'border border-dashed border-muted-foreground/40': 'border border-transparent'} ${selectedClause?'bg-primary-soft/50 ring-1 ring-primary/35':'hover:bg-muted/40'}`}>
              <button type="button" className="block w-full text-left" aria-pressed={selectedClause} onClick={()=>{setSelected(item.id);setProposed(item.original);setEditMode(false);setCommentOpen(false);setNote('');}}><span className="flex items-center gap-2 font-sans text-sm font-semibold">{index+1}. {item.name.replace(/^\d+\.\s*/, '')}{mode==='supplier'&&!review.closed&&<Pencil className="size-3.5 text-muted-foreground"/>}</span>{openProposal?<div className="mt-2 whitespace-pre-wrap text-justify">{originalWithChange(documentText,openProposal.proposed)}</div>:<div className="mt-2 text-justify" dangerouslySetInnerHTML={{__html:richClauseHtml(documentText)}}/>}</button>
              {selectedClause&&mode==='supplier'&&!review.closed&&<div className="mt-3 flex flex-wrap items-center gap-2 border-y border-primary/20 py-2 font-sans"><span className="mr-1 text-[11px] font-medium text-muted-foreground">Selected clause</span><Button size="sm" variant="outline" onClick={()=>{setEditMode(true);setProposed(item.original);setComment('');setNote('');}}><Pencil className="size-3.5"/>Edit text</Button><Popover open={commentOpen} onOpenChange={open=>{setCommentOpen(open);if(open){setSelected(item.id);setCommentReplyTarget(`new:${item.id}`);}}}><PopoverTrigger asChild><Button size="sm" variant="outline"><MessageSquare className="size-3.5"/>Add comment</Button></PopoverTrigger><PopoverContent align="start" side="top" className="w-[min(22rem,calc(100vw-2rem))] space-y-3"><div><h3 className="text-sm font-semibold">Add a comment</h3><p className="mt-1 text-xs text-muted-foreground">Your comment will be visible to the Buyer and invited reviewers.</p></div><div className="relative"><textarea autoFocus rows={4} className={field} value={comment} onChange={event=>setComment(event.target.value)} placeholder="Write a comment…"/>{mentionPicker}</div><div className="flex justify-end"><Button size="sm" onClick={postClauseComment} disabled={!comment.trim()}>OK</Button></div></PopoverContent></Popover><Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={()=>setRemoveTarget(item)}><Trash2 className="size-3.5"/>Remove clause</Button></div>}
              {selectedClause&&editMode&&mode==='supplier'&&!review.closed&&<div className="mt-3 space-y-3 border-l-2 border-primary pl-4 font-sans"><p className="text-xs font-semibold text-primary">Propose new clause wording</p><InlineRichTextEditor key={`${item.id}-${review.round}`} title={item.name} value={proposed} onChange={setProposed}/><div className="flex flex-wrap gap-2"><Button size="sm" onClick={()=>saveChange('Edit')}>Save redline</Button><Button size="sm" variant="outline" onClick={()=>{setEditMode(false);setComment('');}}>Cancel</Button></div></div>}
              {proposalsForClause.map(change=>{
                const libraryClause=libraryClauseFor(change);
                const legalPlaybookClause=!libraryClause||libraryClause.family!=='Commercial';
                const defaultAiPrompt=defaultAiPromptFor(change);
                 const rawStatus=change.assignedTo&&change.assignmentStatus!=='Resolved'?(change.assignedTo==='Legal'?'Needs Legal':change.assignedTo==='Business owner'?'Needs Business Owner':change.status):change.status;
                 const displayStatus=rawStatus==='Accepted'?'Agreed with supplier changes':rawStatus==='Confirmed'?'Supplier agreed to buyer counterproposal':rawStatus;
                const wordImportChange=isWordReturnChange(change);
                const legalTemplateNames=new Set(draftTemplateClauses(authoringDraft?.templateId??'MSA').map(template=>normalizeClauseName(template.name)));
                const fixedLegalAssignment=change.assignedTo==='Legal'&&legalTemplateNames.has(normalizeClauseName(change.clauseName));
                const buyerCanAct=mode==='buyer'&&!wordImportChange&&reviewerSubmitted(change)&&['Needs buyer','Legal approved'].includes(change.status)&&!review.closed;
                const buyerCanAccept=!legalControlledChange(change)||Boolean(change.legalApproved);
                const defaultCounter=change.proposed||libraryClause?.standard||change.original;
                return <div key={change.id} className="mt-3 rounded-sm border border-primary/25 bg-primary-soft/20 p-3 font-sans text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2"><p className="text-xs font-semibold text-primary">Suggested change · {change.reviewerName}</p><Pill tone={change.status==='Accepted'||change.status==='Confirmed'?'favorable':change.status==='Conflict'||change.status==='Legal review'?'unfavorable':'primary'}>{displayStatus}</Pill></div>
                    {change.kind==='Remove'?<p className="mt-1 font-medium text-destructive">Remove this clause.</p>:<div className="mt-2 space-y-2 text-sm leading-6"><div className={`whitespace-pre-wrap rounded-sm p-3 ${change.buyerReply&&mode==='buyer'?'bg-muted/70 text-muted-foreground':'border bg-background'}`}><p className="mb-1 font-sans text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Supplier proposal · {change.reviewerName}</p>{suggestionWithChange(change.original,change.proposed)}</div>{change.buyerReply&&mode==='buyer'&&<div className="whitespace-pre-wrap rounded-sm border bg-background p-3"><p className="mb-1 font-sans text-xs font-semibold">Buyer counterproposal · {("owner" in source ? source.owner : "Buyer")}</p>{suggestionWithChange(change.proposed,change.buyerReply)}</div>}</div>}
                  {change.pendingAtClosure&&<p className="mt-1 text-xs text-muted-foreground">Saved · not submitted</p>}
                  {mode==='buyer'&&wordImportChange&&<div className="mt-3 border-t pt-3 text-xs text-muted-foreground"><p className="font-medium text-foreground">Imported from the returned Word document</p><p className="mt-1">Review the wording here. Required spend and payment details are checked in the fixed header before this import is applied.</p>{change.assignedTo==='Legal'&&<p className="mt-1 inline-flex items-center gap-1 text-primary"><Users className="size-3.5"/>Assigned to Legal</p>}</div>}
              {mode==='buyer'&&change.status==='Conflict'&&<Button className="mt-3" variant="outline" size="sm" onClick={()=>persist(selectSupplierConflictProposal(session,change.id))}>Review this reviewer’s proposal</Button>}
                  {buyerCanAct&&<div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
                    {!fixedLegalAssignment&&<Button size="sm" variant="outline" className="order-1 border-favorable/40 bg-favorable-soft text-favorable hover:bg-favorable-soft/80" disabled={!buyerCanAccept} title={!buyerCanAccept?'This Legal-controlled request needs an approved position. Send a counterproposal instead.':undefined} onClick={()=>openAgree(change)}><Check className="size-4"/>Agree</Button>}
                    <div className="order-2"><Popover open={counterOpenFor===change.id} onOpenChange={open=>{if(open){setCounterOpenFor(change.id);setCounterDrafts(current=>current[change.id]===undefined?{...current,[change.id]:defaultCounter}:current);}else setCounterOpenFor(null);}}><PopoverTrigger asChild><Button size="sm" variant="outline"><GitCompareArrows className="size-4"/>Counterproposal</Button></PopoverTrigger><PopoverContent align="start" side="top" className="w-[min(34rem,calc(100vw-2rem))] space-y-3 p-4"><div><h3 className="text-sm font-semibold">Counterproposal</h3><p className="mt-1 text-xs text-muted-foreground">Review and edit your response before sending it to the supplier.</p></div><div className="flex flex-wrap items-center justify-between gap-2"><label htmlFor={`counter-${change.id}`} className="text-xs font-medium">Edit counterproposal</label>{legalPlaybookClause?<TooltipProvider delayDuration={250}><Tooltip><TooltipTrigger asChild><Button type="button" size="sm" variant="outline" onClick={()=>generateAiCounterproposal(change,defaultAiPrompt)}><Sparkles className="size-4"/>Use Connect AI</Button></TooltipTrigger><TooltipContent side="top" className="max-w-64 text-xs leading-relaxed">Connect AI drafts a counterproposal using the Legal playbook and approved fallback wording.</TooltipContent></Tooltip></TooltipProvider>:<Popover open={aiPromptOpenFor===change.id} onOpenChange={open=>{setAiPromptOpenFor(open?change.id:null);if(open)setAiPrompts(current=>({...current,[change.id]:current[change.id]??defaultAiPrompt}));}}><PopoverTrigger asChild><Button type="button" size="sm" variant="outline"><Sparkles className="size-4"/>Use Connect AI</Button></PopoverTrigger><PopoverContent align="end" side="top" className="w-[min(24rem,calc(100vw-2rem))] space-y-3"><div><h4 className="text-sm font-semibold">Guide the suggestion</h4><p className="mt-1 text-xs text-muted-foreground">Review or edit the prompt before generating a draft.</p></div><textarea rows={5} className={field} aria-label="Connect AI prompt" value={aiPrompts[change.id]??defaultAiPrompt} onChange={event=>setAiPrompts(current=>({...current,[change.id]:event.target.value}))}/><div className="flex justify-end"><Button type="button" size="sm" onClick={()=>generateAiCounterproposal(change,aiPrompts[change.id]??defaultAiPrompt)}><Sparkles className="size-4"/>Generate suggestion</Button></div></PopoverContent></Popover>}</div><textarea id={`counter-${change.id}`} autoFocus rows={7} className={field} value={counterDrafts[change.id]??defaultCounter} onChange={event=>setCounterDrafts({...counterDrafts,[change.id]:event.target.value})}/><div className="flex flex-wrap items-center justify-between gap-2"><Popover open={restoreOptionsFor===change.id} onOpenChange={open=>setRestoreOptionsFor(open?change.id:null)}><PopoverTrigger asChild><Button type="button" size="sm" variant="outline">{legalPlaybookClause?'Restore Legal Options':'Restore standard wording'}</Button></PopoverTrigger><PopoverContent align="start" className="w-[min(20rem,calc(100vw-2rem))] space-y-1"><p className="px-2 pb-1 text-xs font-medium text-muted-foreground">{legalPlaybookClause?'Choose approved Legal wording':'Restore the current wording'}</p>{[{label:'Standard',text:libraryClause?.standard??change.original},...(legalPlaybookClause?(libraryClause?.fallbacks??[]).map((text,index)=>({label:`Option ${index+1}`,text})):[])].map(option=><button key={option.label} type="button" className="flex w-full items-center justify-between gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={()=>{setCounterDrafts(current=>({...current,[change.id]:option.text}));setRestoreOptionsFor(null);}}><span className="min-w-0 flex-1 truncate">{option.label}</span>{option.label==='Standard'&&change.original.trim()===(libraryClause?.standard??change.original).trim()&&change.proposed.trim()!==(libraryClause?.standard??change.original).trim()&&<span className="shrink-0 rounded-sm bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">Declined by supplier</span>}</button>)}</PopoverContent></Popover><Button size="sm" disabled={!(counterDrafts[change.id]??defaultCounter).trim()} onClick={()=>{persist(decideSupplierChange(session,change.id,'counter',counterDrafts[change.id]??defaultCounter));setCounterOpenFor(null);}}><Send className="size-4"/>Send counterproposal</Button></div></PopoverContent></Popover></div>
                    <div className="order-3 flex items-center gap-0.5"><Popover><PopoverTrigger asChild><Button size="sm" variant="ghost" disabled={fixedLegalAssignment}><Users className="size-4"/>{change.assignedTo?`Assign to ${change.assignedTo}`:'Assign to'}</Button></PopoverTrigger><PopoverContent align="start" className="w-56 p-1"><p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Request a review</p>{(['Legal','Business owner'] as const).map(role=><button key={role} type="button" aria-pressed={change.assignedTo===role} className={`flex w-full items-center justify-between rounded-sm px-2 py-2 text-left text-sm ${change.assignedTo===role?'bg-primary-soft font-medium text-primary':'hover:bg-muted'}`} onClick={()=>assignChange(change,role)}>{role}{change.assignedTo===role&&<Check className="size-4"/>}</button>)}</PopoverContent></Popover>{change.assignedTo&&!fixedLegalAssignment&&<Button type="button" size="icon" variant="ghost" className="size-8" aria-label={`Clear assignment to ${change.assignedTo}`} title="Clear assignment" onClick={()=>persist(assignSupplierChange(session,change.id,null))}><X className="size-4"/></Button>}</div>{!buyerCanAccept&&!fixedLegalAssignment&&<p className="w-full text-xs text-muted-foreground">Removal or unapproved Legal wording cannot be accepted directly.</p>}
                  </div>}
                  {mode==='supplier'&&recipient?.id===change.reviewerId&&['Countered','Awaiting supplier'].includes(change.status)&&<div className="mt-3 rounded-sm border bg-card p-3"><p className="text-xs font-semibold">{change.status==='Countered'?'Buyer counterproposal':'Buyer asks to keep the current wording'}</p><p className="mt-2 whitespace-pre-wrap">{change.buyerReply}</p><Button className="mt-3" size="sm" onClick={()=>persist(confirmBuyerResponse(session,reviewerId,change.id))}><Check className="size-4"/>Accept Buyer response</Button></div>}

                </div>;
              })}
              {clauseComments.length>0&&<div className="mt-4 space-y-3 border-t pt-3 font-sans"><div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground"><MessageSquare className="size-3.5"/>Thread · {clauseComments.length}</div>{clauseComments.map(entry=>{const parent=clauseComments.find(item=>item.id===entry.replyToId);return <div key={entry.id} className={`flex gap-2.5 ${entry.replyToId?'ml-7 border-l pl-3':''}`}><div aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{entry.authorName.split(/\s+/).map(part=>part[0]).slice(0,2).join('').toUpperCase()}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-baseline gap-x-2"><p className="text-xs font-semibold">{entry.authorName}</p><span className="text-[10px] text-muted-foreground">{entry.authorId==='buyer'?'Buyer':'Supplier reviewer'}</span>{mode==='buyer'&&entry.audience==='Internal'&&<span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"><LockKeyhole className="size-3"/>Hidden from Supplier</span>}</div>{parent&&<p className="mt-1 text-[10px] text-muted-foreground">Replying to {parent.authorName}</p>}<p className="mt-1 whitespace-pre-wrap text-sm leading-5">{entry.text}</p>{!review.closed&&<Button className="mt-1 h-7 px-2" variant="ghost" size="sm" onClick={()=>{setSelected(item.id);setCommentReplyTarget(entry.id);setComment('');setHideCommentFromSupplier(mode==='buyer'&&entry.audience==='Internal');}}><MessageSquare className="size-3.5"/>Reply</Button>}</div></div>})}</div>}
              {mode==='buyer'&&!review.closed&&<Button className="mt-3" variant="outline" size="sm" onClick={()=>{setSelected(item.id);setCommentReplyTarget(`new:${item.id}`);setComment('');setHideCommentFromSupplier(false);}}><MessageSquare className="size-3.5"/>Add comment</Button>}
              {mode==='buyer'&&composerOpen&&<div className="mt-3 space-y-3 rounded-sm border bg-card p-3 font-sans"><p className="text-xs font-medium">{isNewComment?'Add a comment':`Reply to ${clauseComments.find(entry=>entry.id===commentReplyTarget)?.authorName??'thread'}`}</p><div className="relative"><textarea autoFocus rows={3} className={field} value={comment} onChange={event=>setComment(event.target.value)} placeholder="Write a comment…"/>{mentionPicker}</div><div className="flex items-center justify-between gap-3"><label className="flex items-center gap-2 text-xs"><Checkbox checked={hideCommentFromSupplier} onCheckedChange={value=>setHideCommentFromSupplier(value===true)}/><span>Hide this comment from Supplier</span></label><Popover><PopoverTrigger asChild><Button type="button" variant="ghost" size="icon" className="size-7" aria-label="About private comments"><Info className="size-4"/></Button></PopoverTrigger><PopoverContent align="end" className="w-64 text-xs leading-5">Only the buyer team can see this comment. Supplier reviewers will not see it in the document or their review.</PopoverContent></Popover></div><div className="flex justify-end gap-2"><Button size="sm" variant="outline" onClick={()=>{setCommentReplyTarget(null);setComment('');setHideCommentFromSupplier(false);}}>Cancel</Button><Button size="sm" onClick={postClauseComment} disabled={!comment.trim()}>{hideCommentFromSupplier?'Post internal comment':'Post comment'}</Button></div></div>}
              {mode==='supplier'&&commentReplyTarget&&composerOpen&&selectedClause&&!review.closed&&<div className="mt-3 space-y-2 rounded-sm border bg-card p-3 font-sans"><p className="text-xs font-medium">Reply in this clause thread</p><div className="relative"><textarea autoFocus rows={3} className={field} value={comment} onChange={event=>setComment(event.target.value)} placeholder="Write a reply…"/>{mentionPicker}</div><div className="flex justify-end gap-2"><Button size="sm" variant="outline" onClick={()=>{setCommentReplyTarget(null);setComment('');}}>Cancel</Button><Button size="sm" onClick={postClauseComment} disabled={!comment.trim()}>Post reply</Button></div></div>}
            </section>;
          })}
          <div className="mt-10 border-t pt-4 font-sans text-xs text-muted-foreground"><p>Review copy · Changes are proposals and do not modify the Buyer’s original contract until resolved.</p><p className="mt-1">Signature and approval steps begin only after the parties agree the wording.</p></div></>}</article></main>
        <aside className="space-y-4 xl:sticky xl:top-24">{mode==='buyer'?<SupplierReviewBuyerPanel session={session} onSave={persist}/>:<>{note&&<p role="status" className="rounded-sm border bg-card p-3 text-sm text-primary">{note}</p>}
        <section className="rounded-sm border bg-card p-4"><h2 className="font-semibold">Reviewers</h2><div className="mt-3 space-y-2">{review.recipients.map(person=><div key={person.id} className="flex items-center justify-between gap-2 text-sm"><span className="truncate">{person.name}{person.id===reviewerId?' · You':''}</span><Pill tone={person.status==='Submitted'?'favorable':'neutral'}>{person.status}</Pill></div>)}</div><p className="mt-3 text-xs text-muted-foreground">Contributions are shared with the invited reviewers and Buyer.</p></section>
          {!review.closed?<section className="rounded-sm border bg-card p-4"><p className="text-xs text-muted-foreground">Your saved edits and comments update the shared review. The Buyer can respond to each clause as soon as you submit.</p></section>:<p className="rounded-sm border bg-muted/40 p-3 text-xs text-muted-foreground">Supplier access ended when the agreed document moved to DAG.</p>}
        </>}</aside>
      </div>
      {mode==='supplier'&&!review.closed&&<footer className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 px-4 py-3 shadow-[0_-8px_24px_-18px_rgba(0,0,0,0.35)] backdrop-blur-sm"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3"><p className="hidden text-sm text-muted-foreground sm:block">Your saved proposals and comments are visible to the Buyer.</p><div className="relative ml-auto">{justSubmitted&&<div role="status" aria-live="polite" className="absolute bottom-full right-0 z-50 mb-3 w-max max-w-[calc(100vw-2rem)] rounded-md border border-favorable/40 bg-favorable-soft px-4 py-3 text-sm text-foreground shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-200"><div className="flex items-start gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-favorable"/><span><strong className="block font-semibold">Your review was sent to the Buyer.</strong><span className="mt-0.5 block text-xs text-muted-foreground">The Buyer can respond to your proposals and comments now.</span></span></div></div>}<Button className={`transition-all duration-300 ease-out ${justSubmitted?'border border-favorable bg-favorable text-foreground hover:bg-favorable':''}`} onClick={submitMyReview}><span key={justSubmitted?'submitted':'submit'} className="flex items-center gap-2 motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-90 motion-safe:duration-200">{justSubmitted?<Check className="size-4"/>:<Send className="size-4"/>}{justSubmitted?'Review submitted':'Submit my review'}</span></Button></div></div></footer>}
      {mode==='buyer'&&<AlertDialog open={!!agreeTarget} onOpenChange={open=>{if(!open){setAgreeTarget(null);setAgreeFieldValue('');}}}><AlertDialogContent className={agreementField?'sm:max-w-xl':''}><AlertDialogHeader><AlertDialogTitle>{agreementField?'Confirm the structured contract update':'Agree to this supplier change?'}</AlertDialogTitle><AlertDialogDescription>{agreementField?`Review the detected ${agreementFieldLabel[agreementField].toLowerCase()} value. Correct it before it updates the contract fields and agreed wording.`:`This confirms the proposed wording for ${agreeTarget?.clauseName} and marks the item as agreed in the shared review.`}</AlertDialogDescription></AlertDialogHeader>{agreementField?<div className="space-y-4">{agreementField==='paymentDays'?<><div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-3"><div className="min-w-0"><p className="mb-1 text-xs font-medium text-muted-foreground">Current payment terms</p><div className="flex min-h-10 items-center rounded-sm border bg-muted/40 px-3 text-sm font-medium">{oldPaymentDays??authoringDraft?.paymentDays??'Not set'} days · {authoringDraft?.paymentTermMethod??'Net'} · {authoringDraft?.paymentRunFrequency??'Not set'}</div></div><ArrowRight className="mb-3 size-4 text-muted-foreground"/><label className="min-w-0"><span className="mb-1 block text-xs font-medium text-muted-foreground">Confirmed payment term</span>{agreementFieldControl}</label></div><div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-xs font-medium">Due date basis<Select value={paymentConfirm.dueDateBasis} onValueChange={value=>setPaymentConfirm(current=>({...current,dueDateBasis:value}))}><SelectTrigger className="h-10"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="Net">Net</SelectItem><SelectItem value="End of month">End of month</SelectItem></SelectContent></Select></label><label className="grid gap-1 text-xs font-medium">Payment run frequency<Select value={paymentConfirm.runFrequency} onValueChange={value=>setPaymentConfirm(current=>({...current,runFrequency:value}))}><SelectTrigger className="h-10"><SelectValue/></SelectTrigger><SelectContent>{['1x month','2x month','3x month','4x month'].map(value=><SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></label></div><label className="grid max-w-xs gap-1 text-xs font-medium">Payment structure<Select value={paymentConfirm.structure} onValueChange={value=>setPaymentConfirm(current=>({...current,structure:value}))}><SelectTrigger className="h-10"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="single-term">Single term</SelectItem><SelectItem value="installments">Installments</SelectItem><SelectItem value="early-payment">Early-payment discount</SelectItem></SelectContent></Select></label></>:<div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-3"><div className="min-w-0"><p className="mb-1 text-xs font-medium text-muted-foreground">Current {agreementFieldLabel[agreementField].toLowerCase()}</p><div className="flex h-10 items-center rounded-sm border bg-muted/40 px-3 text-sm font-medium">{agreementField==='value'&&Number(oldFieldValue)?new Intl.NumberFormat('en-US',{style:'currency',currency:agreementCurrency,maximumFractionDigits:2}).format(Number(oldFieldValue)):oldFieldValue||'Not set'}{agreementField==='value'&&<span className="ml-1 text-xs text-muted-foreground">{agreementCurrency}</span>}</div></div><ArrowRight className="mb-3 size-4 text-muted-foreground"/><label className="min-w-0"><span className="mb-1 block text-xs font-medium text-muted-foreground">Confirmed {agreementFieldLabel[agreementField].toLowerCase()}</span>{agreementFieldControl}</label></div>}{agreementField==='paymentTiers'&&<p className="text-xs text-muted-foreground">Use one line per payment milestone: <code>label | percentage | days</code>. Keep the first line as <code>mode=installments</code> or <code>mode=early-payment</code>.</p>}<p className="text-xs text-muted-foreground">The detected value is prefilled when it can be read reliably. Confirm or correct it to keep contract fields, clauses and the exported document aligned.</p><section className="rounded-sm border bg-muted/30 p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Supplier’s proposed wording</p><p className="mt-1 max-h-24 overflow-y-auto whitespace-pre-wrap text-sm leading-5">{agreeTarget?.proposed}</p></section>{fieldValueError&&<p role="alert" className="text-xs text-destructive">{fieldValueError}</p>}</div>:<div className="rounded-sm border bg-muted/30 p-3 text-sm">{agreeTarget?.proposed}</div>}<AlertDialogFooter><AlertDialogCancel>Keep reviewing</AlertDialogCancel>{agreementField?<Button type="button" disabled={Boolean(fieldValueError)} onClick={confirmAgreement}>Agree and update field</Button>:<AlertDialogAction onClick={event=>{event.preventDefault();confirmAgreement();}}>Agree to change</AlertDialogAction>}</AlertDialogFooter></AlertDialogContent></AlertDialog>}
      {mode==='buyer'&&<WordReviewVerificationDialog open={wordVerificationOpen} onOpenChange={setWordVerificationOpen} step={wordVerificationStep} setStep={setWordVerificationStep} spendValue={wordSpendValue} setSpendValue={setWordSpendValue} spendChecked={wordSpendChecked} setSpendChecked={setWordSpendChecked} paymentDays={wordPaymentDays} setPaymentDays={setWordPaymentDays} paymentBasis={wordPaymentBasis} setPaymentBasis={setWordPaymentBasis} paymentRun={wordPaymentRun} setPaymentRun={setWordPaymentRun} paymentStructure={wordPaymentStructure} setPaymentStructure={setWordPaymentStructure} paymentChecked={wordPaymentChecked} setPaymentChecked={setWordPaymentChecked} additionalFields={wordAdditionalFields} labels={wordFieldLabels} values={wordStructuredValues} setValues={setWordStructuredValues} checks={wordStructuredChecks} setChecks={setWordStructuredChecks} currency={authoringDraft?.currency??'USD'} onComplete={finishWordReview}/>}
      {mode==='supplier'&&<AlertDialog open={!!removeTarget} onOpenChange={open=>{if(!open)setRemoveTarget(null);}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Propose removing this clause?</AlertDialogTitle><AlertDialogDescription>This sends a tracked removal proposal to the Buyer. The clause stays in the original contract until the Buyer resolves it.</AlertDialogDescription></AlertDialogHeader><div className="rounded-md bg-muted/40 p-3 text-sm"><strong>{removeTarget?.name}</strong><p className="mt-1 line-clamp-4 text-muted-foreground">{removeTarget?.original}</p></div><AlertDialogFooter><AlertDialogCancel>Keep clause</AlertDialogCancel><AlertDialogAction onClick={event=>{event.preventDefault();if(removeTarget&&recipient){let next=saveSupplierChange(session,{clauseId:removeTarget.id,clauseName:removeTarget.name,reviewerId:recipient.id,reviewerName:recipient.name,kind:'Remove',original:removeTarget.original,proposed:'',comment:''});const isLegalTemplateClause=removeTarget.id!=='governing-law'&&normalizeClauseName(removeTarget.name)!=='governing law'&&draftTemplateClauses(authoringDraft?.templateId??'MSA').some(template=>normalizeClauseName(template.name)===normalizeClauseName(removeTarget.name));if(isLegalTemplateClause){const changes=next.supplierReview?.changes??[];const latest=changes.at(-1);if(latest)next.supplierReview={...next.supplierReview!,changes:changes.map(item=>item.id===latest.id?{...item,assignedTo:'Legal',assignmentStatus:'Open'}:item)};}persist(next);setNote('Removal proposal saved for Buyer review.');}setRemoveTarget(null);}}>Propose removal</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>}
    </>}
  </div>;
}
