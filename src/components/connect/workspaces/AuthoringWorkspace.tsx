import { HandshakeLoader } from '@/components/connect/HandshakeLoader';
import { PERSONA_OWNER, personalClause, paymentTiersText } from '@/lib/contract-extras';
import { PaymentTiersEditor } from '@/components/connect/PaymentTiersEditor';
import { usePersona } from "@/components/connect/PersonaContext";
import { canAct, rowsForPersona } from "@/lib/personas";
import { Fragment, forwardRef, useEffect, useId, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useBlocker, useNavigate } from '@tanstack/react-router';
import { SearchSelect } from '@/components/connect/SearchSelect';
import { SearchMultiSelect } from '@/components/connect/SearchMultiSelect';
import { TreeMultiSelect } from '@/components/connect/TreeMultiSelect';
import { Input } from '@/components/ui/input';
import { DateInput } from '@/components/ui/date-input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { IdentityAvatar } from '@/components/ui/avatar';
import { NativeSelect, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
import { PricingVolumeEditor } from '@/components/connect/PricingVolumeEditor';
import { Link } from '@tanstack/react-router';
import { pdfText } from '@/lib/pdf-text';
import { docxText } from '@/lib/docx-text';
import { extractTerms } from '@/lib/lifecycle-gaps';
import { consumeContractCreation, stageAiCreationContext, stageAiSourceDocument } from '@/lib/contract-creation-start';
import { toast } from 'sonner';
import { Pencil, Plus, X, Save, Download, Upload, Sparkles, RotateCcw, Send, Check, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, ArrowUp, ArrowDown, Bell, History, Info, FileSpreadsheet, FileText, ExternalLink, MessageSquare, Mail, Clock3, Paperclip, Bold, Italic, Underline, List, ListOrdered, Copy, Users, TriangleAlert, ArrowLeft, ArrowRight, Eye, EyeOff, CircleDashed, CircleAlert, LoaderCircle, Search, Building2, Briefcase, CloudUpload, TicketCheck, Share2 } from 'lucide-react';
import { Pill } from '@/components/connect/primitives';
import { Button, IconButton } from '@/components/ui/button';
import { PopoverMessage } from '@/components/ui/popover-message';
import { Heading, HeadingActions, HeadingContent, HeadingDescription, HeadingStatus, HeadingTitle } from '@/components/ui/heading';
import { PillFilterGroup } from '@/components/ui/pill-filter-group';
import { OptionSelect } from '@/components/ui/option-select';
import { InputSearch } from '@/components/ui/input-search';
import { Card } from '@/components/ui/card';
import { UploadDropzone } from '@/components/ui/upload-dropzone';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { ShieldCheck, Scale } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import type { LibraryClause } from '@/data/contracts';
import { CONTRACTS, LEGAL_ENTITIES, LEGAL_ENTITY_GROUPS, CONTRACT_OWNERS, SUPPLIERS, SUPPLIER_PROFILES, SETUP_AI_CLAUSE, SETUP_PERSONAL_DATA_CLAUSE, TEMPLATES, REQUIRED_CLAUSE_NAMES, RICH_CLAUSE_PREFIX, BUYER_POLICY, approvalEvent, voidSignaturePacket, clausePlainText, authoringErrors, authoringFindings, draftContent, draftTemplateClauses, isCommercial, newAuthoringDraft, newObligation, newNegotiation, saveDraftVersion, sendAuthoringDraft, validateDraftByLegal, isLegalValidated, CURRENCIES, simulateAI, fmtMoney, type ApprovalBasis, type ApprovalRecord, type ApprovalRequestField, type ApprovalRequestSummary, type AuthoringDraft, type ContractType, type DraftClause, type LegalControlledTermType, type NegotiationSession, type SupplierReviewChange, type SupplierReviewState } from '@/data/contracts';
import generalStandardTerms from '@/data/general-standard-terms.json';
import saasGeneralStandardTerms from '@/data/saas-general-standard-terms.json';
import { SYSTEM_CLAUSE_TEMPLATES, REBATE_DEFAULT_TEXT } from '@/data/system-clause-templates';
import { CLAUSE_TRANSLATIONS } from '@/data/clause-translations';
import { defaultClauseAlert } from '@/lib/contract-reminders';
import { Switch } from '@/components/ui/switch';
import { CONTRACT_CATEGORY_GROUPS, CONTRACT_ZONE_GROUPS } from '@/data/contract-setup-options';
import { COLLABORATION_MODELS, COMPLIANCE_QUESTIONS, DAG_FX_USD_PER_UNIT, PROCUREMENT_CATEGORY_PACKAGES, RISK_MANAGEMENT_QUESTIONS, collaborationModelFor, durationMonthsRounded, isComplianceQuestionApplicable, isRiskAssessmentApplicable, normalizeDagSpendToUsd, resolveDagApprovalRoles } from '@/data/dag-reference-data';
import { useRequests } from '@/components/connect/RequestContext';
import { returnDraftToProcurement } from '@/lib/legal-review';
import { temporalObligationHint } from '@/lib/execution-obligations';
import { addSupplierReviewComment, legalControlledChange, saveSupplierChange, submitSupplierContribution } from '@/lib/supplier-review';
import abinbevLogo from '@/assets/abinbev-logo.png';
import { DEFAULT_LEGAL_TEMPLATE, LEGAL_TEMPLATES_UPDATED_EVENT, legalQuestionAnswerValues, legalTemplateAppliesTo, legalTemplateDraftClauses, readLegalTemplate, serializeLegalQuestionAnswer, type ClauseEffect, type ExtraQuestion, type PublishedLegalTemplate } from '@/data/legal-templates';
import { ApprovalWorkspace } from './ApprovalWorkspace';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { usePanelRef } from 'react-resizable-panels';
import { addSupplierParent, addSupplierProfile, loadProcurementSupplierCatalog, saveMdmRequest, similarSupplierNames, supplierDirectory, supplierDirectoryPermissions, type SupplierCatalogContext, type SupplierDirectoryPermissions } from '@/lib/supplier-directory';
import { contractDocxBlob, downloadBlob, wordClauseCount } from '@/lib/word-redlining';
import { directAssessmentScore } from '@/lib/direct-procurement-assessment';
import { docxParagraphs, type DocxParagraph } from '@/lib/docx-text';
import type { WordClauseChange, WordExportSnapshot, WordReturnImport } from '@/data/contracts';
const field = 'mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30';
const collaborationModelOptions = [...COLLABORATION_MODELS];
type ImplementationTeamPerson = { name: string; email: string };
const regionalImplementationTeams: Record<string, ImplementationTeamPerson[]> = {
  NAZ: [{ name: 'NAZ Implementation Lead', email: 'rpo.naz.lead@connect.example' }, { name: 'NAZ Implementation Partner', email: 'rpo.naz.partner@connect.example' }],
  SAZ: [{ name: 'SAZ Implementation Lead', email: 'rpo.saz.lead@connect.example' }, { name: 'SAZ Implementation Partner', email: 'rpo.saz.partner@connect.example' }],
  EUR: [{ name: 'EUR Implementation Lead', email: 'rpo.eur.lead@connect.example' }, { name: 'EUR Implementation Partner', email: 'rpo.eur.partner@connect.example' }],
  MAZ: [{ name: 'MAZ Implementation Lead', email: 'rpo.maz.lead@connect.example' }, { name: 'MAZ Implementation Partner', email: 'rpo.maz.partner@connect.example' }],
  AFR: [{ name: 'AFR Implementation Lead', email: 'rpo.afr.lead@connect.example' }, { name: 'AFR Implementation Partner', email: 'rpo.afr.partner@connect.example' }],
  APAC: [{ name: 'APAC Implementation Lead', email: 'rpo.apac.lead@connect.example' }, { name: 'APAC Implementation Partner', email: 'rpo.apac.partner@connect.example' }],
  GHQ: [{ name: 'Global Implementation Lead', email: 'rpo.global.lead@connect.example' }, { name: 'Global Implementation Partner', email: 'rpo.global.partner@connect.example' }],
};
const implementationTeamForZone = (zone?: string) => regionalImplementationTeams[zone ?? ''] ?? regionalImplementationTeams.GHQ ?? [];
const implementationTeamOption = (person: ImplementationTeamPerson) => `${person.name} · ${person.email}`;
function entitiesSuggestedForZone(zone: string, country: string, directBuying: boolean) {
  const gpo = LEGAL_ENTITY_GROUPS.find(group => group.id === 'gpo-entities')?.items.map(item => item.label) ?? [];
  const ghq = LEGAL_ENTITY_GROUPS.find(group => group.id === 'ghq-entities')?.items.map(item => item.label) ?? [];
  const us = LEGAL_ENTITY_GROUPS.find(group => group.id === 'us-entities')?.items.map(item => item.label) ?? [];
  const normalizedCountry = country === 'USA' || country === 'US' ? 'United States' : country;
  if (zone === 'GHQ' || zone === 'GLOBAL') return directBuying ? [...gpo, ...ghq] : [...LEGAL_ENTITIES];
  if (zone === 'NAZ' || normalizedCountry === 'United States') return [...us];
  if (normalizedCountry === 'Belgium' || normalizedCountry === 'GHQ BE') return [...ghq];
  if (normalizedCountry === 'Switzerland' || normalizedCountry === 'Luxembourg') return [...gpo];
  return [...gpo];
}
const isGpoCollaboration = (model?: string) => model === 'GPO' || model === 'GPO-Led';
const draftSaveShape=(value:AuthoringDraft)=>JSON.stringify({content:draftContent(value),files:value.supportingDocuments?.map(({file,...item})=>item)??[]});
const ndaDisclosureText=(direction:NonNullable<AuthoringDraft['ndaDirection']>)=>direction==='One-way'?'Supplier may disclose confidential information to AB InBev solely for evaluating the stated business purpose. AB InBev will protect that information and use it only for that purpose.':'Each party may disclose confidential information to the other solely for evaluating the stated business purpose. Each receiving party will protect that information and use it only for that purpose.';
function categoryTreeSelection(category?:string,subcategory?:string) {
  if(!category||!subcategory)return [] as string[];
  return CONTRACT_CATEGORY_GROUPS.flatMap(group=>group.items.flatMap(item=>(item.children??[]).filter(child=>child.id===`${category}::${subcategory}`).map(child=>`item:${group.id}:${child.id}`)));
}
function categoryFromTreeSelection(selection:string[]) {
  const value=selection.find(item=>item.startsWith('item:'));
  if(!value)return {category:'',subcategory:''};
  const path=value.slice(5);const familyEnd=path.indexOf(':');const item=familyEnd>=0?path.slice(familyEnd+1):path;const separator=item.indexOf('::');
  return separator>=0?{category:item.slice(0,separator),subcategory:item.slice(separator+2)}:{category:item,subcategory:''};
}
function zoneTreeSelection(zone?:string,country?:string) { return zone?[country?`item:${zone}:${country}`:`group:${zone}`]:[]; }
function zoneFromTreeSelection(selection:string[]) {
  const item=selection.find(value=>value.startsWith('item:'));
  if(item){const [zone='',country='']=item.slice(5).split(':');return {zone,country};}
  return {zone:selection.find(value=>value.startsWith('group:'))?.slice(6)??'',country:''};
}
function zoneSelectionsFromTree(selection:string[]) {
  const result: { zone: string; countries: string[] }[] = [];
  for (const group of CONTRACT_ZONE_GROUPS) {
    if (selection.includes(`group:${group.id}`)) { result.push({ zone: group.id, countries: [] }); continue; }
    const countries = group.items.filter(item => selection.includes(`item:${group.id}:${item.id}`)).map(item => item.label);
    if (countries.length) result.push({ zone: group.id, countries });
  }
  return result;
}
function zoneTreeSelectionForDraft(draft: Pick<AuthoringDraft, 'zone' | 'country' | 'zoneCountrySelections'>) {
  const selections = draft.zoneCountrySelections?.length ? draft.zoneCountrySelections : draft.zone ? [{ zone: draft.zone, countries: draft.country ? [draft.country] : [] }] : [];
  return selections.flatMap(item => item.countries.length ? item.countries.map(country => `item:${item.zone}:${country}`) : [`group:${item.zone}`]);
}
function entitiesSuggestedForSelections(selections: { zone: string; countries: string[] }[], directBuying: boolean) {
  const entities = selections.flatMap(item => item.countries.length
    ? item.countries.flatMap(country => entitiesSuggestedForZone(item.zone, country, directBuying))
    : entitiesSuggestedForZone(item.zone, '', directBuying));
  return [...new Set(entities)];
}
function suggestedBusinessPurpose(draft:Pick<AuthoringDraft,'templateId'|'category'|'subcategory'|'supplier'|'parentSupplier'|'sapOutlineAgreement'>) {
  const type=TEMPLATES.find(template=>template.id===draft.templateId)?.type??'MSA';
  const category=[draft.category,draft.subcategory].filter(Boolean).join(' · ')||'the selected procurement category';
  const counterparty=draft.supplier || (draft.sapOutlineAgreement===false || draft.parentSupplier ? draft.parentSupplier : '');
  const supplier=counterparty?` with ${counterparty}`:'';
  return `Establish a ${type} agreement for ${category}${supplier}, defining the services, deliverables and commercial expectations the business needs.`;
}
function WordDocumentIcon({ className = 'size-4' }: { className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
    <path d="M6.5 2.75h7.8l4.95 4.9v13.6H6.5a2 2 0 0 1-2-2v-14.5a2 2 0 0 1 2-2Z" fill="#185ABD" />
    <path d="M14.3 2.75v4.2a.7.7 0 0 0 .7.7h4.25" fill="#8BB7F0" />
    <path d="m2.55 8.4 8.6-1.45v11.95l-8.6-1.45V8.4Z" fill="#2B7CD3" />
    <path d="m4.6 10.05 1.1 4.7.9-3.52h1.08l.9 3.52 1.1-4.7h1.15l-1.56 6.1H8.15l-.98-3.74-.98 3.74H4.92l-1.5-6.1H4.6Z" fill="white" />
  </svg>;
}
function wordTextDiff(original: string, proposed: string) {
  const tokens = (value: string) => value.match(/\s+|[^\s]+/g) ?? [];
  const before = tokens(original);
  const after = tokens(proposed);
  type Part={text:string;kind:'same'|'removed'|'added'};
  const operations:Part[]=[];
  if(before.length*after.length>360000){
    let prefix=0;while(prefix<before.length&&prefix<after.length&&before[prefix]===after[prefix])prefix++;
    let suffix=0;while(suffix<before.length-prefix&&suffix<after.length-prefix&&before[before.length-1-suffix]===after[after.length-1-suffix])suffix++;
    operations.push({text:before.slice(0,prefix).join(''),kind:'same'},{text:before.slice(prefix,before.length-suffix).join(''),kind:'removed'},{text:after.slice(prefix,after.length-suffix).join(''),kind:'added'},{text:suffix?before.slice(before.length-suffix).join(''):'',kind:'same'});
  }else{
    const width=after.length+1;const table=new Uint16Array((before.length+1)*width);
    for(let i=before.length-1;i>=0;i--)for(let j=after.length-1;j>=0;j--)table[i*width+j]=before[i]===after[j]?table[(i+1)*width+j+1]!+1:Math.max(table[(i+1)*width+j]!,table[i*width+j+1]!);
    let i=0,j=0;const push=(text:string,kind:Part['kind'])=>{if(!text)return;const last=operations.at(-1);if(last?.kind===kind)last.text+=text;else operations.push({text,kind});};
    while(i<before.length&&j<after.length){if(before[i]===after[j]){push(before[i]??'','same');i++;j++;}else if(table[(i+1)*width+j]!>=table[i*width+j+1]!){push(before[i]??'','removed');i++;}else{push(after[j]??'','added');j++;}}
    while(i<before.length){push(before[i]??'','removed');i++;}while(j<after.length){push(after[j]??'','added');j++;}
  }
  return { original:operations.filter(part=>part.kind!=='added'), proposed:operations.filter(part=>part.kind!=='removed') };
}
function WordDiffText({ original, proposed, side }: { original: string; proposed: string; side: 'original' | 'proposed' }) {
  const parts = wordTextDiff(original, proposed)[side];
  return <p className="whitespace-pre-wrap break-words text-sm leading-6">{parts.map((part, index) => part.kind!=='same'&&part.text ? <span key={index} className={part.kind==='removed'?'font-semibold text-unfavorable underline decoration-2 underline-offset-2':'font-semibold text-favorable'}>{part.text}</span> : <span key={index}>{part.text}</span>)}</p>;
}
const COMPLIANCE_CLAUSE_TEMPLATES = SYSTEM_CLAUSE_TEMPLATES;
type SupplierReviewer = { name: string; role: string; email: string; selected: boolean; saveForFuture?: boolean; replacesProfileEmail?: string };
function SupplierReviewerPopover({ onAdd, buttonLabel='Add reviewers', buttonClassName='ml-auto' }: { onAdd:(person:{name:string;role:string;email:string},remember:boolean)=>boolean; buttonLabel?:string; buttonClassName?:string }) {
  const [open,setOpen]=useState(false);const [name,setName]=useState('');const [role,setRole]=useState('');const [email,setEmail]=useState('');const [remember,setRemember]=useState(true);
  const reset=()=>{setName('');setRole('');setEmail('');setRemember(true);};
  return <Popover open={open} onOpenChange={value=>{setOpen(value);if(!value)reset();}}><PopoverTrigger asChild><Button type="button" size="sm" variant="tertiary" className={buttonClassName}><Plus className="size-4"/>{buttonLabel}</Button></PopoverTrigger><PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] space-y-3 p-4"><div><h3 className="text-sm font-semibold">Add supplier reviewer</h3><p className="mt-1 text-xs text-muted-foreground">Invite someone to comment on the shared contract.</p></div><label className="grid gap-1 text-xs font-medium">Full name<Input value={name} onChange={event=>setName(event.target.value)} placeholder="e.g. Alex Morgan"/></label><label className="grid gap-1 text-xs font-medium">Role<Select value={role} onValueChange={setRole}><SelectTrigger aria-label="Reviewer role"><SelectValue placeholder="Select a role"/></SelectTrigger><SelectContent><SelectItem value="Account director">Account director</SelectItem><SelectItem value="Commercial contact">Commercial contact</SelectItem><SelectItem value="Legal representative">Legal representative</SelectItem><SelectItem value="Authorized signatory">Authorized signatory</SelectItem><SelectItem value="Other">Other</SelectItem></SelectContent></Select></label><label className="grid gap-1 text-xs font-medium">Email address<Input type="email" value={email} onChange={event=>setEmail(event.target.value)} placeholder="name@company.com"/></label><label className="flex cursor-pointer items-start gap-2 text-xs text-muted-foreground"><Checkbox checked={remember} onCheckedChange={checked=>setRemember(checked===true)} className="mt-0.5"/><span>Save this person for future reviews with this supplier.</span></label><div className="flex justify-end border-t pt-3"><Button type="button" size="sm" disabled={!name.trim()||!role||!email.trim()} onClick={()=>{if(onAdd({name,role,email},remember)){reset();setOpen(false);}}}><Plus className="size-4"/>Add reviewer</Button></div></PopoverContent></Popover>;
}

const ClauseInsertion = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { affordance?: string }>(function ClauseInsertion({ affordance = 'Add a New Clause', className, ...props }, ref) {
  return <button {...props} ref={ref} type="button" className={`group/add relative z-10 -my-1 flex h-6 w-full items-center justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring ${className ?? ''}`}><span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-primary/50 opacity-0 transition-opacity group-hover/add:opacity-100 group-focus-visible/add:opacity-100" /><span className="relative inline-flex translate-y-1 items-center gap-1 rounded-full border border-primary/40 bg-background px-3 py-1 font-sans text-[11px] font-medium text-primary opacity-0 shadow-sm transition-[transform,opacity,background-color] duration-150 group-hover/add:translate-y-0 group-hover/add:opacity-100 group-focus-visible/add:translate-y-0 group-focus-visible/add:opacity-100 hover:bg-primary-soft"><Plus className="size-3" />{affordance}</span></button>;
});
function ClauseLibraryPopover({ index, library, mine, clauses, onOpen, onUse, onCreateNew, onQuickAction, onRemove, quickActions, activeQuickActions, schedule = 3, children }: { index:number; library:LibraryClause[]; mine:LibraryClause[]; clauses:DraftClause[]; onOpen:(index:number)=>void; onUse:(index:number,clause:LibraryClause,wording:string,position:'Standard'|'Fallback')=>void; onCreateNew:(index:number)=>void; onQuickAction:(id:string,schedule?:1|2|3)=>void; onRemove:(clause:LibraryClause,schedule?:1|2|3)=>void; quickActions:{id:string;label:string}[]; activeQuickActions:string[]; schedule?:1|2|3; children:ReactNode }) {
  const [open,setOpen]=useState(false);const [query,setQuery]=useState('');const [sourceTab,setSourceTab]=useState<'legal'|'buyers'>('buyers');const [profileClause,setProfileClause]=useState<LibraryClause|null>(null);
  const teamOf=(clause:LibraryClause)=>clause.createdByTeam??(clause.activity.some(activity=>/saved to my clauses|proposed for the shared library/i.test(activity))?'Procurement':'Legal');
  const unique=(items:LibraryClause[])=>[...new Map(items.map(item=>[item.id,item])).values()];
  const legalClauses=unique(library.filter(clause=>teamOf(clause)==='Legal'));
  const systemClauses:LibraryClause[]=quickActions.map(action=>{const wording=action.id==='rebate'?REBATE_DEFAULT_TEXT:action.id==='pricing-table'?'Structured pricing details, line items and volumes for this agreement.':COMPLIANCE_CLAUSE_TEMPLATES[action.id]?.text??action.label;const translationSource=library.find(clause=>clause.name.toLocaleLowerCase()===action.label.toLocaleLowerCase());const translations=translationSource?.translations??CLAUSE_TRANSLATIONS[action.label];return {id:`system:${action.id}`,name:action.label,family:'Commercial',risk:'medium' as const,owner:'Connect Contracts',standard:wording,fallbacks:[],neverAccept:'',usage:0,deviationRate:0,...(translations?{translations:{...translations,status:'Draft' as const}}:{}),contractTypes:TEMPLATES.map(template=>template.type),jurisdiction:'All jurisdictions',guidance:'System clause template',createdByTeam:'Procurement' as const,categoryScope:[],status:'Approved' as const,versions:[],activity:['Created by Connect Contracts'],reviewNote:''};});
  const buyerClauses=unique([...library.filter(clause=>teamOf(clause)==='Procurement'),...mine.filter(clause=>teamOf(clause)==='Procurement'),...systemClauses]);
  const sourceClauses=sourceTab==='legal'?legalClauses:buyerClauses;
  const categoryText=(clause:LibraryClause)=>clause.categoryScope?.length?clause.categoryScope.map(scope=>`${scope.category}${scope.subcategory?` · ${scope.subcategory}`:''}`).join(', '):'All categories';
  const filtered=sourceClauses.filter(clause=>`${clause.name} ${clause.family} ${clause.standard} ${clause.owner} ${categoryText(clause)}`.toLowerCase().includes(query.trim().toLowerCase())).map(clause=>{const systemClause=clause.id.startsWith('system:');const systemActionId=systemClause?clause.id.slice('system:'.length):'';const inDraft=systemClause?clauses.find(item=>item.id===`compliance-${systemActionId}-s${schedule}`||item.id===`system-${systemActionId}-s${schedule}`||(systemActionId==='rebate'&&item.id==='commercial-rebate'&&(item.schedule??3)===schedule)):clauses.find(item=>item.name===clause.name&&item.schedule===schedule);const inUse=systemClause?activeQuickActions.includes(systemActionId):Boolean(inDraft);return {clause,systemClause,systemActionId,inDraft,inUse};}).slice(0,40);
  const available=filtered.filter(item=>!item.inUse);const inUseItems=filtered.filter(item=>item.inUse);
  const close=()=>{setOpen(false);setQuery('');setSourceTab('buyers');};
  const switchTab=(tab:'legal'|'buyers')=>setSourceTab(tab);
  const renderItem=({clause,systemClause,systemActionId,inDraft,inUse}:typeof filtered[number])=>{const chooseClause=()=>{if(systemClause)onQuickAction(systemActionId,schedule);else onUse(index,clause,clause.standard,'Standard');close();};return <li key={clause.id} className="py-1.5"><Card className="group flex-row items-center gap-2 rounded-md p-0 transition-colors hover:border-primary hover:bg-primary-soft/40"><div className="min-w-0 flex-1"><button type="button" aria-label={`${inUse?'In use':inDraft?'Replace with':'Add'} ${clause.name}. Available for ${categoryText(clause)}.`} onClick={chooseClause} className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 pt-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"><span className="min-w-0 flex-1 truncate text-sm font-medium group-hover:text-foreground">{clause.name}</span>{!inUse&&<span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary">Add<Plus className="size-3.5"/></span>}</button><div className="px-3 pb-3 pt-1 text-xs text-muted-foreground"><span>Created by </span><button type="button" onClick={()=>setProfileClause(clause)} className="cursor-pointer font-medium text-foreground underline decoration-transparent underline-offset-2 transition-colors hover:text-primary hover:decoration-current focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{clause.owner}</button><span className="mt-0.5 block">Available for: {categoryText(clause)}</span></div></div>{inUse&&<Button type="button" variant="ghost" size="icon" aria-label={`Remove ${clause.name}`} title="Remove from contract" className="mr-1 size-8 shrink-0 cursor-pointer text-muted-foreground hover:text-destructive" onClick={()=>onRemove(clause,schedule)}><X className="size-4"/></Button>}</Card></li>;};
  const authorClauses=profileClause?unique([...library,...mine,...systemClauses].filter(clause=>clause.owner===profileClause.owner)):[];
  return <><Popover open={open} onOpenChange={value=>{setOpen(value);if(value){onOpen(index);setSourceTab('buyers');}else{setQuery('');setSourceTab('buyers');}}}><PopoverTrigger asChild>{children}</PopoverTrigger><PopoverContent align="start" side="right" className="w-[min(30rem,calc(100vw-2rem))] p-3"><div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold">Add a clause</h3><Button type="button" size="xSmall" variant="tertiary" outlined={false} onClick={()=>{close();onCreateNew(index);}}><Plus className="size-3.5"/>Create clause</Button></div><InputSearch autoFocus size="small" aria-label="Search clauses" className="mt-3" placeholder="Search by clause name" value={query} onChange={event=>setQuery(event.target.value)} onClear={()=>setQuery('')}/><div role="tablist" aria-label="Clause source" className="mt-2 flex border-b"><button type="button" role="tab" aria-selected={sourceTab==='buyers'} onClick={()=>switchTab('buyers')} className={`border-b-2 px-3 py-2 text-xs font-medium transition-colors ${sourceTab==='buyers'?'border-primary text-foreground':'border-transparent text-muted-foreground hover:text-foreground'}`}>Created by Buyers <span className="ml-1 tabular-nums">{buyerClauses.length}</span></button><button type="button" role="tab" aria-selected={sourceTab==='legal'} onClick={()=>switchTab('legal')} className={`border-b-2 px-3 py-2 text-xs font-medium transition-colors ${sourceTab==='legal'?'border-primary text-foreground':'border-transparent text-muted-foreground hover:text-foreground'}`}>Legal Template <span className="ml-1 tabular-nums">{legalClauses.length}</span></button></div><div className="mt-1 max-h-[min(52vh,24rem)] overflow-y-auto"><ul className="divide-y">{available.length>0&&<li className="pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Available to add</li>}{available.map(renderItem)}{inUseItems.length>0&&<li className="pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">In use</li>}{inUseItems.map(renderItem)}{!filtered.length&&<li className="py-6 text-center text-sm text-muted-foreground">{sourceTab==='buyers'?'No buyer clauses yet. Create one to build the shared playbook.':'No clauses found.'}</li>}</ul></div></PopoverContent></Popover><Sheet open={profileClause!==null} onOpenChange={value=>{if(!value)setProfileClause(null);}}><SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">{profileClause&&<div className="space-y-5 pt-4"><div className="flex items-center gap-3"><IdentityAvatar name={profileClause.owner} size="large" showName={false} /><div><SheetTitle>{profileClause.owner}</SheetTitle><SheetDescription>{profileClause.owner==='Connect Contracts'?'System clause author':`${profileClause.createdByTeam==='Legal'?'Legal':'Buyer'} clause author`}</SheetDescription></div></div><section className="space-y-2"><h3 className="text-sm font-semibold">Clause library</h3><div className="divide-y rounded-md border">{authorClauses.map(clause=><div key={clause.id} className="p-3"><p className="font-medium">{clause.name}</p><p className="mt-1 text-xs text-muted-foreground">Available for: {categoryText(clause)}</p></div>)}</div>{!authorClauses.length&&<p className="text-sm text-muted-foreground">No other clauses from this author.</p>}</section></div>}</SheetContent></Sheet></>;
}
function SupportingDocumentsSection({ documents, onAdd, onRemove, highlightMissing }: {
  documents:NonNullable<AuthoringDraft['supportingDocuments']>;
  onAdd:(category:NonNullable<AuthoringDraft['supportingDocuments']>[number]['category'],files:FileList|null)=>void;
  onRemove:(id:string)=>void;
  highlightMissing:boolean;
}) {
  const categories=['Internal email approvals','Supplier emails','Legal emails','Other'] as const;
  const projectEvidenceCount=documents.filter(file=>file.category==='Project Evidence'||file.category==='Negotiation deck').length;
  const descriptions:Record<typeof categories[number],string>={'Internal email approvals':'Internal approvals or alignment.','Supplier emails':'Correspondence with the supplier.','Legal emails':'Legal review or guidance.',Other:'Additional supporting evidence.'};
  const upload=(category:NonNullable<AuthoringDraft['supportingDocuments']>[number]['category'])=><UploadDropzone compact title="Choose files" description="or drag and drop" ariaLabel={`Add ${category}`} onFiles={files=>onAdd(category,files)} />;
  return <section data-dag-field="project-evidence" className="border-t pt-6">
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-section-title font-semibold">Supporting documents</h3></div>
    <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      <Card data-form-section="project-evidence" className={`scroll-mt-5 min-h-24 min-w-0 gap-3 p-3 ${highlightMissing&&!projectEvidenceCount?'border-unfavorable outline outline-1 outline-unfavorable/70 outline-offset-2':''}`}><div><p className="text-sm font-medium">Project Evidence <span className="text-unfavorable">*</span></p><p className="mt-1 text-xs text-muted-foreground">Project deck, approval, or negotiation material.</p>{projectEvidenceCount>0&&<p className="mt-1 text-xs font-medium text-favorable">{projectEvidenceCount} file{projectEvidenceCount===1?'':'s'} attached</p>}</div>{upload('Project Evidence')}</Card>
      <>{categories.map((category,index)=>{const count=documents.filter(file=>file.category===category).length;const title=category==='Internal email approvals'?'Internal Email':category==='Supplier emails'?'Supplier Email':category==='Legal emails'?'Legal Email':'Others';return <Card key={category} data-form-section={index===0?'additional-supporting':undefined} className="min-h-24 min-w-0 gap-3 p-3"><div><p className="text-sm font-medium">{title}</p><p className="mt-1 text-xs text-muted-foreground">{descriptions[category]}</p>{count>0&&<p className="mt-1 text-xs font-medium text-favorable">{count} file{count===1?'':'s'} attached</p>}</div>{upload(category)}</Card>;})}</>
    </div>
    {documents.length>0&&<ul aria-label="Attached supporting documents" className="mt-3 divide-y rounded-md border">{documents.map(file=><li key={file.id} className="flex min-w-0 items-center gap-3 p-2.5"><FileText className="size-4 shrink-0 text-primary"/><span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium">{file.name}</span><span className="text-[11px] text-muted-foreground">{file.category} · {(file.size/1024/1024).toFixed(1)} MB</span></span><Button type="button" size="icon" variant="ghost" className="size-7" aria-label={`Remove ${file.name}`} onClick={()=>onRemove(file.id)}><X className="size-3.5"/></Button></li>)}</ul>}
  </section>;
}
function DraftCompletionOverlay({ draft, templateName, legalPending }: { draft: AuthoringDraft; templateName?: string | undefined; legalPending: boolean }) {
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
type DagApproverRole = string;
type DagApprover = { name: string; email: string; role: DagApproverRole };
const DEFAULT_DAG_LEGAL_APPROVER: DagApprover = { name: 'S. Kim', email: 's.kim@connect.example', role: 'Legal' };
const dagApproverKey = (person: DagApprover) => `${person.role}:${person.email.trim().toLowerCase()}`;
const RequiredDot = () => <span role="img" aria-label="Required" title="Required" className="ml-1 inline-block size-1.5 rounded-full bg-unfavorable align-middle" />;
const PLATFORM_APPROVER_USERS = [...new Set([...CONTRACT_OWNERS, 'S. Kim'])].map(name => ({ name, email: `${name.toLowerCase().replace(/[^a-z0-9]+/g,'.').replace(/^\.|\.$/g,'')}@connect.example` }));
function DagApproverPicker({ role, users, onSelect, onInvite, buttonClassName, buttonLabel, purpose='approval', showPlus=true }: { role: DagApproverRole; users: { name: string; email: string }[]; onSelect: (user: { name: string; email: string }) => void; onInvite: (email: string) => boolean; buttonClassName?: string; buttonLabel?: string; purpose?: 'approval'|'comment'|'owner'; showPlus?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [inviteMode, setInviteMode] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const matches = users.filter(user => !query.trim() || `${user.name} ${user.email}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <Popover open={open} onOpenChange={value => { setOpen(value); if (!value) { setQuery(''); setInviteMode(false); setInviteEmail(''); } }}>
    <PopoverTrigger asChild><Button type="button" size="sm" variant="tertiary" aria-label={buttonLabel??`Add ${role} approver`} className={buttonClassName ?? 'w-full justify-center'}>{showPlus?<Plus className="size-4"/>:<Search className="size-4 text-muted-foreground"/>}{buttonLabel??'Add Approver'}</Button></PopoverTrigger>
    <PopoverContent align="start" className="w-[min(22rem,calc(100vw-2rem))] space-y-3 p-3">
      {inviteMode ? <><div><p className="text-sm font-semibold">Create platform access</p><p className="mt-1 text-xs text-muted-foreground">{purpose==='owner'?'Enter the person’s work email to add them as a business owner.':`Enter the person’s work email to add them as a ${purpose==='comment'?'contract reviewer':'approver'}.`}</p></div><Input type="email" autoFocus aria-label="Email address for platform access" placeholder="name@company.com" value={inviteEmail} onChange={event=>setInviteEmail(event.target.value)}/><div className="flex justify-between gap-2"><Button type="button" size="sm" variant="ghost" onClick={()=>setInviteMode(false)}>Back to search</Button><Button type="button" size="sm" onClick={()=>{if(onInvite(inviteEmail))setOpen(false);}}><Plus className="size-4"/>Invite and add</Button></div></> : <><label className="flex items-center gap-2 rounded-md border px-3"><Search className="size-4 shrink-0 text-muted-foreground"/><Input autoFocus aria-label="Search platform users" placeholder="Search by name or email" value={query} onChange={event=>setQuery(event.target.value)} className="h-10 border-0 px-0 shadow-none focus-visible:ring-0"/></label><div className="max-h-52 overflow-y-auto">{matches.length ? <ul className="space-y-1">{matches.map(user=><li key={user.email}><button type="button" className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={()=>{onSelect(user);setOpen(false);}}><span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] font-semibold text-primary">{user.name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</span><span className="min-w-0"><span className="block truncate text-sm font-medium">{user.name}</span><span className="block truncate text-xs text-muted-foreground">{user.email}</span></span></button></li>)}</ul> : <p className="px-2 py-4 text-center text-xs text-muted-foreground">No matching platform users.</p>}</div><div className="border-t pt-2"><Button type="button" size="sm" variant="ghost" className="w-full justify-start" onClick={()=>{setInviteMode(true);setInviteEmail(query.includes('@')?query:'');}}><Plus className="size-4"/>Not found? Create access</Button></div></>}
    </PopoverContent>
  </Popover>;
}
type ReviewStatusName = 'Not required' | 'Not started' | 'In progress' | 'Waiting review' | 'Review required' | 'Changes requested' | 'Validated' | 'Skipped';
const REVIEW_STATUS_META: Record<ReviewStatusName, { description: string; tone: 'favorable' | 'unfavorable' | 'primary' | 'neutral'; icon: typeof Check }> = {
  'Not required': { description: 'The approved Legal template is unchanged. A Legal pre-review isn’t needed.', tone: 'favorable', icon: Check },
  'Not started': { description: 'Review has not started.', tone: 'neutral', icon: CircleDashed },
  'In progress': { description: 'Review is being prepared.', tone: 'primary', icon: LoaderCircle },
  'Waiting review': { description: 'Awaiting reviewer response.', tone: 'primary', icon: Clock3 },
  'Review required': { description: 'Legal validation is required.', tone: 'unfavorable', icon: CircleAlert },
  'Changes requested': { description: 'Reviewer requested modifications.', tone: 'primary', icon: TriangleAlert },
  'Validated': { description: 'Legal has validated the draft.', tone: 'favorable', icon: ShieldCheck },
  'Skipped': { description: 'Pre-DAG Legal review was closed in the prototype. Final Legal approval remains part of DAG.', tone: 'neutral', icon: CircleDashed },
};
function ReviewStatusTag({ status, reviewer, descriptionOverride }: { status: ReviewStatusName; reviewer: 'Legal' | 'Supplier' | 'Business owner'; descriptionOverride?: string }) {
  const meta = REVIEW_STATUS_META[status];
  const Icon = meta.icon;
  const description = descriptionOverride ?? (status === 'Validated' && reviewer === 'Supplier' ? 'Supplier review is complete.' : meta.description);
  return <TooltipProvider delayDuration={200}><Tooltip><TooltipTrigger asChild><span tabIndex={0} aria-label={`${status}. ${description}`} className="inline-flex rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Pill tone={meta.tone}><Icon aria-hidden="true" className="mr-1 size-3"/>{status}</Pill></span></TooltipTrigger><TooltipContent side="top" className="text-xs">{description}</TooltipContent></Tooltip></TooltipProvider>;
}
const STEPS = [
  { id: 'type', title: 'Contract setup', hint: 'Define the agreement, contracting parties and business context.' },
  { id: 'terms', title: 'Commercial terms', hint: 'Set the structured commercial details for this agreement.' },
  { id: 'clauses', title: 'Template Generation', hint: 'Set commercial terms, scope and legal clauses.' },
  { id: 'review', title: 'Contract Redlining', hint: '' },
] as const;
const AGREEMENT_TYPE_ORDER = ['MSA', 'Short Form', 'Order Form', 'SOW', 'Amendment', 'POC', 'NDA', 'DPA'];
type StepId = (typeof STEPS)[number]['id'] | 'supporting' | 'approvals' | 'legal' | 'compliance' | 'risk' | 'direct-assessment';
const REQUIRED_DAG_DOCUMENTS = ['Project Evidence'] as const;
const fmtAmount = (raw: string) => { if (!raw) return ''; const [i, d] = raw.split('.'); const int = (i ?? '').replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ','); return d !== undefined ? `${int}.${d}` : int; };
const fmtAbbreviatedUsd = (value: number) => {
  const absolute = Math.abs(value);
  let amount = value;
  let unit = '';
  if (absolute >= 1_000_000_000) { amount = value / 1_000_000_000; unit = 'Bi'; }
  else if (absolute >= 1_000_000) { amount = value / 1_000_000; unit = 'Mio'; }
  else if (absolute >= 1_000) { amount = value / 1_000; unit = 'k'; }
  const formatted = new Intl.NumberFormat('en-US', { maximumFractionDigits: amount >= 100 ? 0 : 1 }).format(amount);
  return `${value < 0 ? '−' : ''}$${formatted}${unit ? ` ${unit}` : ''} USD`;
};
type DagResetImpact = { label: string; before: string; after: string; detail: string };
type PendingTaskChange = { next: StepId; clauseId?: string; editSelected?: boolean };
type PendingDagResetSave = { impacts: DagResetImpact[]; nextTask?: PendingTaskChange };
type SupplierCreationForm = { name:string; sapCode:string; categorySelection:string[]; zoneSelection:string[]; coverageSelection:string[]; coverageOther:string; contact:string; email:string; parentName:string; supplierNames:string[]; inheritedContactEmail:string; reason:string; reasonOther:string };
function dagResetImpacts(before: AuthoringDraft, after: AuthoringDraft): DagResetImpact[] {
  const impacts: DagResetImpact[] = [];
  const compact = (value: unknown) => { const text=String(value||'Not set').replace(/\s+/g,' ').trim(); return text.length>96?`${text.slice(0,93)}…`:text; };
  const add = (label: string, oldValue: unknown, newValue: unknown, detail: string) => impacts.push({ label, before: compact(oldValue), after: compact(newValue), detail });
  const beforeType = TEMPLATES.find(item => item.id === before.templateId)?.type ?? 'MSA';
  const afterType = TEMPLATES.find(item => item.id === after.templateId)?.type ?? 'MSA';
  if (beforeType !== afterType) add('Agreement type', beforeType, afterType, 'The agreement structure and approval context changed.');
  if (before.origin !== after.origin) add('Document source', before.origin, after.origin, 'The paper source changes Legal and risk review requirements.');
  if (before.start !== after.start || before.end !== after.end || before.termType !== after.termType || before.renewalTermMonths !== after.renewalTermMonths) add('Agreement period', `${before.start||'Start not set'} · ${before.end||'End not set'} · ${before.termType??'Fixed Term'}`, `${after.start||'Start not set'} · ${after.end||'End not set'} · ${after.termType??'Fixed Term'}`, 'The approved contract duration or renewal model changed.');
  if (before.sapOutlineAgreement !== after.sapOutlineAgreement) add('Agreement coverage', before.sapOutlineAgreement===false?'Framework':'Direct Buying', after.sapOutlineAgreement===false?'Framework':'Direct Buying', 'The agreement coverage and required counterparty changed.');
  const supplierAddedWithinApprovedGroup=before.sapOutlineAgreement===false&&!before.supplier&&Boolean(after.supplier)&&before.parentSupplier===after.parentSupplier;
  if (before.supplier !== after.supplier && !supplierAddedWithinApprovedGroup && (before.supplier || after.supplier)) add('Supplier', before.supplier, after.supplier || 'Not set', 'Approvals were tied to the selected supplier.');
  if (before.parentSupplier && before.parentSupplier !== after.parentSupplier) add('Parent supplier or group', before.parentSupplier, after.parentSupplier || 'Not set', 'Approvals were tied to the selected supplier group.');

  const oldSpend = before.noCommittedValue ? 0 : normalizeDagSpendToUsd(Number(before.value.replace(/,/g, '')) || 0, before.currency ?? 'USD', before.valueBasis, before.start, before.end);
  const newSpend = after.noCommittedValue ? 0 : normalizeDagSpendToUsd(Number(after.value.replace(/,/g, '')) || 0, after.currency ?? 'USD', after.valueBasis, after.start, after.end);
  const oldCurrency = before.currency ?? 'USD';
  const newCurrency = after.currency ?? 'USD';
  const spendChange = oldSpend === 0 ? newSpend !== 0 : Math.abs(newSpend - oldSpend) / oldSpend >= 0.1;
  if (oldCurrency !== newCurrency || before.valueBasis !== after.valueBasis || before.noCommittedValue !== after.noCommittedValue || (isCommercial(beforeType) && isCommercial(afterType) && spendChange)) {
    add('Contract Spend', `USD ${oldSpend.toLocaleString('en-US')} · ${before.valueBasis??'basis not selected'}`, `USD ${newSpend.toLocaleString('en-US')} · ${after.valueBasis??'basis not selected'}`, oldCurrency !== newCurrency ? 'The currency changed and the USD approval basis was recalculated.' : before.valueBasis !== after.valueBasis ? 'The approved annual or total value basis changed.' : before.noCommittedValue !== after.noCommittedValue ? 'The committed value assumption changed.' : 'The normalized Contract Spend changed by 10% or more.');
  }
  const dagRoles = (draft: AuthoringDraft, spend: number) => resolveDagApprovalRoles({ category: draft.category ?? '', subcategory: draft.subcategory ?? '', zone: draft.zone ?? '', country: draft.country ?? '', collaborationModel: draft.collaborationModel ?? '', valueUsd: spend, paymentDays: draft.paymentDays, contractEntity: [...(draft.legalEntities ?? []),draft.entity].filter(Boolean).join(', '), hierarchicalType: (TEMPLATES.find(template=>template.id===draft.templateId)?.type ?? 'MSA') === 'MSA' ? 'Master Agreement' : (TEMPLATES.find(template=>template.id===draft.templateId)?.type ?? ''), templateAnswers: draft.templateQuestionAnswers ?? {}, approvalQuestions: { dataPrivacy: draft.complianceAnswers?.['data-privacy-relevant'] ?? '', 'touch-point-vendor': draft.complianceAnswers?.['touch-point-vendor'] ?? '', 'agro-annual-pricing-policy': draft.complianceAnswers?.['agro-annual-pricing-policy'] ?? '' } }).roles;
  const beforeRoles = dagRoles(before, oldSpend).join(' · ');
  const afterRoles = dagRoles(after, newSpend).join(' · ');
  if (beforeRoles !== afterRoles) add('DAG approval roles', beforeRoles || 'No matching rule', afterRoles || 'No matching rule', 'A change in the selected DAG rules changes who must approve.');
  const paymentBefore=JSON.stringify({days:before.paymentDays,method:before.paymentTermMethod,run:before.paymentRunFrequency,tiers:before.paymentTiers,clause:before.paymentTermsClause});
  const paymentAfter=JSON.stringify({days:after.paymentDays,method:after.paymentTermMethod,run:after.paymentRunFrequency,tiers:after.paymentTiers,clause:after.paymentTermsClause});
  if(paymentBefore!==paymentAfter)add('Payment terms',`${before.paymentDays||'Term not set'} days · ${before.paymentTermMethod||'basis not set'} · ${before.paymentRunFrequency||'run not set'} · ${before.paymentTiers?.mode||'single term'}`,`${after.paymentDays||'Term not set'} days · ${after.paymentTermMethod||'basis not set'} · ${after.paymentRunFrequency||'run not set'} · ${after.paymentTiers?.mode||'single term'}`,'The payment schedule approved in the DAG changed.');

  const oldClassification = [before.category, before.subcategory].filter(Boolean).join(' · ');
  const newClassification = [after.category, after.subcategory].filter(Boolean).join(' · ');
  if (oldClassification !== newClassification) add('Category & subcategory', oldClassification, newClassification, 'Category and subcategory determine the approval group suggestions.');
  if (before.collaborationModel !== after.collaborationModel) add('Collaboration Model', before.collaborationModel, after.collaborationModel, 'Collaboration Model determines the approver mapping and DAG route.');
  const oldZone = [before.zone, before.country].filter(Boolean).join(' · ');
  const newZone = [after.zone, after.country].filter(Boolean).join(' · ');
  if (oldZone !== newZone) add('Zone & country', oldZone, newZone, 'Zone and country determine the approval context and Legal template applicability.');
  const oldEntities = (before.legalEntities ?? (before.entity ? [before.entity] : [])).join(', ');
  const newEntities = (after.legalEntities ?? (after.entity ? [after.entity] : [])).join(', ');
  if (oldEntities !== newEntities) add('Buyer legal entity', oldEntities, newEntities, 'The contracting party changed.');
  if (before.personalData !== after.personalData) add('Personal data processing', before.personalData ? 'Yes' : 'No', after.personalData ? 'Yes' : 'No', 'This changes the applicable DAG conditions.');
  if ((before.businessNeed ?? '') !== (after.businessNeed ?? '')) add('Business need', before.businessNeed, after.businessNeed, 'The project purpose in the approval request changed.');
  if ((before.businessUnit ?? '') !== (after.businessUnit ?? '') || (before.costCenter ?? '') !== (after.costCenter ?? '')) add('Business unit / cost center', `${before.businessUnit || 'Not set'} · ${before.costCenter || 'Not set'}`, `${after.businessUnit || 'Not set'} · ${after.costCenter || 'Not set'}`, 'The budget allocation context changed.');
  if (JSON.stringify(before.templateQuestionAnswers??{}) !== JSON.stringify(after.templateQuestionAnswers??{})) add('Legal template questions', 'Previous answers', 'Updated answers', 'Template answers can activate additional DAG authority rules.');
  if (JSON.stringify(before.complianceAnswers??{}) !== JSON.stringify(after.complianceAnswers??{})) add('Compliance answers', 'Previous answers', 'Updated answers', 'Compliance answers can change the applicable DAG roles.');
  if (JSON.stringify(before.riskAnswers??{}) !== JSON.stringify(after.riskAnswers??{})) add('Risk management scorecard', 'Previous score', 'Updated score', 'Risk management answers and the score can change mandatory reviews.');

  const oldScope = clausePlainText(before.scope).trim();
  const newScope = clausePlainText(after.scope).trim();
  if (oldScope !== newScope) add('Scope', oldScope, newScope, 'The approved business deliverables changed.');
  const rebateSummary = (value:AuthoringDraft['rebateTerms']) => value?`${value.rate||'Rate not set'}% · ${value.frequency} · threshold ${value.threshold||'not set'}`:'Not added';
  if (JSON.stringify(before.rebateTerms??null)!==JSON.stringify(after.rebateTerms??null)) add('Rebate clause',rebateSummary(before.rebateTerms),rebateSummary(after.rebateTerms),'The rebate mechanics are part of the approved commercial terms.');
  if (before.terminationNoticeDays!==after.terminationNoticeDays) add('Termination notice',before.terminationNoticeDays?`${before.terminationNoticeDays} days`:'Not added',after.terminationNoticeDays?`${after.terminationNoticeDays} days`:'Not added','The contractual notice period changed.');
  const oldClauses = new Map(before.clauses.map(clause => [clause.id, clause]));
  const newClauses = new Map(after.clauses.map(clause => [clause.id, clause]));
  const changedClauseNames = [...new Set([...before.clauses, ...after.clauses].filter(clause => {
    const oldClause = oldClauses.get(clause.id);
    const newClause = newClauses.get(clause.id);
    return !oldClause || !newClause || oldClause.name !== newClause.name || clausePlainText(oldClause.text).trim() !== clausePlainText(newClause.text).trim();
  }).map(clause => clause.name))];
  if (changedClauseNames.length) add('Contract clauses', changedClauseNames.join(', '), changedClauseNames.join(', '), 'Added, removed, or edited clause wording must be approved in the new DAG version.');
  return impacts;
}
const parseAmount = (text: string) => { const clean = text.replace(/[^0-9.]/g, ''); const [i, ...rest] = clean.split('.'); return rest.length ? `${i}.${rest.join('').slice(0, 2)}` : (i ?? ''); };
const dagApprovalBasis = (draft:AuthoringDraft):ApprovalBasis => {
  const rawValue=Number(String(draft.value).replace(/,/g,''))||0;
  const normalizedValue=normalizeDagSpendToUsd(rawValue,draft.currency??'USD',draft.valueBasis,draft.start,draft.end);
  return {origin:draft.origin,supplier:draft.supplier,value:!draft.noCommittedValue&&normalizedValue>0?String(normalizedValue):'',start:draft.start,end:draft.end,category:draft.category??'',subcategory:draft.subcategory??'',zone:draft.zone??'',paymentDays:draft.paymentDays,...(draft.paymentRunFrequency?{paymentRunFrequency:draft.paymentRunFrequency}:{}),...(draft.supplierToBeSelected!==undefined?{supplierToBeSelected:draft.supplierToBeSelected}:{}),businessNeed:draft.businessNeed??'',noCommittedValue:Boolean(draft.noCommittedValue||rawValue<=0),collaborationModel:draft.collaborationModel??'',valueBasis:draft.valueBasis??'',complianceAnswers:{...(draft.complianceAnswers??{})},riskAnswers:{...(draft.riskAnswers??{})},templateQuestionAnswers:{...(draft.templateQuestionAnswers??{})}};
};
const makeContractName = (supplier: string, type: string, start: string, end: string, zone = '', parentSupplier = '', coverParent = false) => {
  const dates = start && end ? `${start}–${end}` : start || end;
  return [supplier || ((coverParent || parentSupplier) && parentSupplier ? parentSupplier : 'New supplier'), type, dates, zone].filter(Boolean).join(' · ');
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
const dayAfter = (date: string) => {
  if(!date)return '';
  const [year,month,day]=date.split('-').map(Number);
  const next=new Date(year!,month!-1,day!+1);
  return `${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,'0')}-${String(next.getDate()).padStart(2,'0')}`;
};
const noticeDeadline = (end:string,days:string) => {
  if(!end||!days||!Number.isFinite(Number(days))||Number(days)<0)return '';
  const date=new Date(`${end}T00:00:00.000Z`);
  if(Number.isNaN(date.getTime()))return '';
  date.setUTCDate(date.getUTCDate()-Number(days));
  return date.toISOString().slice(0,10);
};
const termNoticeDays = (draft: Pick<AuthoringDraft,'terminationNoticeDays'>) => Number(draft.terminationNoticeDays) || 0;
const legalNumberWord = (value: number) => ({1:'one',2:'two',3:'three',4:'four',5:'five',6:'six',7:'seven',8:'eight',9:'nine',10:'ten',11:'eleven',12:'twelve',13:'thirteen',14:'fourteen',15:'fifteen',16:'sixteen',17:'seventeen',18:'eighteen',19:'nineteen',20:'twenty'} as Record<number,string>)[value] ?? String(value);
function extensionOptionText(draft: Pick<AuthoringDraft,'extensionOption'|'extensionDurationDefined'|'extensionMonths'|'terminationNoticeDays'>) {
  if (!draft.extensionOption || !draft.extensionDurationDefined || !draft.extensionMonths || draft.extensionMonths < 1) return '';
  const months = Math.round(draft.extensionMonths);
  const isYears = months % 12 === 0;
  const amount = isYears ? months / 12 : months;
  const unit = isYears ? 'year' : 'month';
  const notice = termNoticeDays(draft) || 7;
  return `AB InBev shall have two (2) options to extend the Term each for a period of ${legalNumberWord(amount)} (${amount}) ${unit}${amount === 1 ? '' : 's'} (a “Renewal Term”) by providing written notice to the Service Provider at least ${legalNumberWord(notice)} (${notice}) days prior to the expiry of the Term or the first Renewal Term (as applicable). Any extension by AB InBev shall be on the same terms as set out in this Agreement unless otherwise agreed between the Parties.`;
}
function termClauseText(draft: Pick<AuthoringDraft,'termType'|'end'|'renewalTermMonths'|'renewalLimit'|'terminationNoticeDays'|'extensionOption'|'extensionDurationDefined'|'extensionMonths'>) {
  const extensionText = draft.termType === 'Fixed Term' ? extensionOptionText(draft) : '';
  const notice = termNoticeDays(draft);
  const noticeText = notice ? ` Either party may prevent renewal by giving at least ${notice} days' written notice before the end of the then-current term.` : '';
  if (draft.termType === 'Perpetual') return `This Agreement continues indefinitely from its effective date and has no expiry date. Either party may terminate it only in accordance with the termination rights and notice requirements set out in this Agreement.`;
  if (draft.termType === 'Automatic Renewal') return `This Agreement shall automatically renew for ${draft.renewalTermMonths || 12}-month periods${draft.renewalLimit == null ? ' without a fixed renewal limit' : ` for up to ${draft.renewalLimit} renewal${draft.renewalLimit === 1 ? '' : 's'}`}.${noticeText}`;
  return `This Agreement expires on ${draft.end || 'the end date stated above'} and does not renew automatically.${extensionText ? ` ${extensionText}` : notice ? ` The parties should give ${notice} days' notice to allow time to discuss an extension. Any extension must be agreed in writing.` : ' Any extension must be agreed in writing.'}`;
}
function withCurrentTermClause(draft: AuthoringDraft): AuthoringDraft {
  const existing=draft.clauses.find(clause=>['auto-renewal','term & renewal'].includes(clause.name.trim().toLowerCase()));
  const clause:DraftClause={id:existing?.id??'term-conditions',name:'Term & Renewal',text:termClauseText(draft),position:existing?.position??'Standard',comments:existing?.comments??[],schedule:2};
  const clauses=existing?draft.clauses.map(item=>item.id===existing.id?clause:item):[...draft.clauses,clause];
  return {...draft,clauses:clauses.filter(item=>item.id!=='extension-option')};
}
function TermTimeline({ type, start, end, noticeDays, renewalMonths }: { type: 'Fixed Term'|'Automatic Renewal'|'Perpetual'; start: string; end: string; noticeDays: number; renewalMonths: number }) {
  const date = (value:string) => value ? new Date(`${value}T12:00:00`).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}) : 'Choose date';
  const nextRenewal = end ? endDateAfterMonths(dayAfter(end), renewalMonths || 12) : '';
  const deadline = noticeDays && end ? noticeDeadline(end, String(noticeDays)) : '';
  const Point=({title,detail,align='left',tone='primary'}:{title:string;detail:string;align?:'left'|'center'|'right';tone?:'primary'|'amber'})=><div className={`relative z-10 min-w-0 ${align==='center'?'text-center':align==='right'?'text-right':''}`}><span className={`block size-2.5 rounded-full border-2 ${tone==='amber'?'border-amber-600':'border-primary'} bg-background ${align==='center'?'mx-auto':align==='right'?'ml-auto':''}`}/><span className="mt-1 block font-medium">{title}</span><span className="text-muted-foreground">{detail}</span></div>;
  return (
    <div className="rounded-md border bg-muted/20 px-3 py-3" aria-label="Agreement timeline">
      <p className="mb-3 text-xs font-semibold text-muted-foreground">Agreement Timeline</p>
      <div className="relative grid grid-cols-[1fr_auto_1fr] items-start gap-2 text-[11px]">
        {type==='Perpetual' ? <><div className="absolute left-1 right-1 top-[5px] border-t border-dashed border-border"/><Point title="Starts" detail={date(start)}/><span className="relative z-10 col-start-3 mt-0.5 justify-self-end bg-muted/20 pl-2 text-muted-foreground">No scheduled end →</span></> : <>
          <div className="absolute left-1 right-1 top-[5px] h-px bg-border"/>
          {noticeDays>0&&<div className="absolute left-[54%] right-[24%] top-[5px] border-t border-dashed border-amber-500"/>}
          <Point title="Starts" detail={date(start)}/>
          {noticeDays>0&&<Point title="Notice Deadline" detail={date(deadline)} align="center" tone="amber"/>}
          <Point title={type==='Automatic Renewal'?'Renewal Date':'Expires'} detail={date(end)} align="right"/>
          {type==='Automatic Renewal'&&<><div className="absolute left-[66%] right-1 top-[5px] border-t border-dashed border-primary"/><span aria-hidden="true" className="absolute right-0 top-[-1px] z-10 bg-muted/20 text-primary">➜</span><div className="col-start-3 mt-8 text-right"><span className="block font-medium">Next Renewal Date</span><span className="text-muted-foreground">{date(nextRenewal)}</span><span className="block text-muted-foreground">Every {renewalMonths||12} months</span></div></>}
        </>}
      </div>
    </div>
  );
}
const displayDate = (date:string) => date?new Date(`${date}T00:00:00`).toLocaleDateString('en-GB'):'—';
const clauseScopeFromSelection=(selection:string[])=>selection.flatMap(value=>{
  if(value.startsWith('group:'))return [{category:value.slice(6)}];
  if(!value.startsWith('item:'))return [];
  const path=value.slice(5);
  const familyEnd=path.indexOf(':');
  const treeItem=familyEnd>=0?path.slice(familyEnd+1):path;
  const separator=treeItem.indexOf('::');
  if(separator>=0)return [{category:treeItem.slice(0,separator),subcategory:treeItem.slice(separator+2)}];
  const [category='',subcategory='']=treeItem.split(':');
  return [{category,subcategory}];
}).filter(scope=>scope.category);
function rebateClauseText(terms: NonNullable<AuthoringDraft['rebateTerms']>, currency: string) {
  const rate=terms.rate.trim()?`${terms.rate.trim()}%`:'[rebate rate]';
  const threshold=terms.threshold.trim()?`${currency} ${fmtAmount(terms.threshold)}`:'[spend threshold]';
  const cadence=terms.frequency==='quarterly'?'each quarter':terms.frequency==='annually'?'each year':'at the end of the contract term';
  const reconciliation=terms.frequency==='quarterly'?'quarterly':terms.frequency==='annually'?'annually':'at contract end';
  return `The Supplier will grant the Buyer a rebate of ${rate} on eligible purchases once spend reaches ${threshold} ${cadence}. The rebate will be calculated on eligible spend and reconciled ${reconciliation}.`;
}

const safeRichHtml = (html: string) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(\/?)([a-z0-9]+)\b[^>]*>/gi, (tag, closing: string, name: string) => {
  const normalized = name.toLowerCase();
  if (normalized === 'span') {
    if (closing) return '</span>';
    const variable = tag.match(/data-payment-variable=["'](structure|run|term)["']/i)?.[1]?.toLowerCase();
    const setupVariable = tag.match(/data-setup-variable=["'](law|court|termination-notice)["']/i)?.[1]?.toLowerCase();
    return variable ? `<span contenteditable="false" data-payment-variable="${variable}"></span>` : setupVariable ? `<span contenteditable="false" data-setup-variable="${setupVariable}"></span>` : '';
  }
  if (!['b', 'strong', 'i', 'em', 'u', 'p', 'br', 'ul', 'ol', 'li'].includes(normalized)) return '';
  return normalized === 'br' ? '<br>' : `<${closing}${normalized}>`;
});
const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;').replace(/'/g, '&#39;');
const clauseHtml = (text: string) => text.startsWith(RICH_CLAUSE_PREFIX)
  ? safeRichHtml(text.slice(RICH_CLAUSE_PREFIX.length))
  : escapeHtml(text).replace(/\n/g, '<br>');
const storeRichClause = (html: string) => `${RICH_CLAUSE_PREFIX}${safeRichHtml(html)}`;
const DEFAULT_PAYMENT_TERMS_CLAUSE = `${RICH_CLAUSE_PREFIX}<span contenteditable="false" data-payment-variable="structure"></span>. Supplier shall invoice Buyer on a <span contenteditable="false" data-payment-variable="run"></span> payment run in arrears in accordance with the Price Sheet. Buyer shall pay each valid and undisputed invoice according to <span contenteditable="false" data-payment-variable="term"></span> terms. Buyer may withhold payment of any amount it disputes in good faith, provided it notifies Supplier of the dispute within fifteen (15) days of receipt of the invoice. No late payment interest shall accrue on disputed amounts.`;
const AI_ANNEX_CLAUSE_ID = 'SETUP-ANNEX-AI';
const PERSONAL_DATA_ANNEX_CLAUSE_ID = 'SETUP-ANNEX-PERSONAL-DATA';
const AI_ANNEX_CLAUSE: DraftClause = { id: AI_ANNEX_CLAUSE_ID, name: 'Annex — AI use and safeguards', text: 'The Supplier will disclose the AI systems and material model providers used to perform the Services, their purpose and the data they process, and obtain the Buyer’s written approval before material changes. The Supplier will not use Buyer Data or Personal Data to train a model available to other customers unless the Buyer agrees in writing. The Supplier will maintain appropriate human oversight, security, testing, monitoring and records; promptly notify the Buyer of material AI incidents; and provide reasonable information and assistance for audits and applicable legal obligations. The Supplier remains responsible for the Services and AI-generated outputs.', position: 'Standard', comments: [] };
const PERSONAL_DATA_ANNEX_CLAUSE: DraftClause = { id: PERSONAL_DATA_ANNEX_CLAUSE_ID, name: 'Annex — Personal data processing', text: 'The Supplier will process Personal Data only on the Buyer’s documented instructions and solely to provide the Services. The parties will document the subject matter, duration, nature and purpose of processing, data types and data-subject categories in this schedule. The Supplier will ensure confidentiality and appropriate technical and organisational security measures; obtain prior written authorisation for sub-processors and flow down equivalent obligations; assist with data-subject requests, security incidents, impact assessments and regulatory enquiries; notify the Buyer without undue delay of a Personal Data Breach; make available information needed to demonstrate compliance and support audits; and, at the Buyer’s choice, return or securely delete Personal Data when the Services end, unless law requires retention. International transfers require an approved transfer mechanism.', position: 'Standard', comments: [] };
function storePaymentClause(html: string) {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = html;
  wrapper.innerHTML = wrapper.innerHTML.replace(/\[(?:Payment structure|Payment run|Payment term)\]/gi, '').replace(/\bPayment structure:\s*/gi, '');
  wrapper.querySelectorAll<HTMLElement>('[data-payment-variable]').forEach(node => { node.textContent = ''; });
  return storeRichClause(wrapper.innerHTML);
}
function storeSetupClause(html: string) {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = html;
  wrapper.querySelectorAll<HTMLElement>('[data-setup-variable]').forEach(node => { node.textContent = ''; });
  return storeRichClause(wrapper.innerHTML);
}
function paymentClauseHtml(value: string, variables: { structure: string; run: string; term: string }) {
  const html = clauseHtml(value);
  return html
    .replace(/<span\b[^>]*data-payment-variable=["'](structure|run|term)["'][^>]*>[\s\S]*?<\/span>/gi, (_match, key: 'structure' | 'run' | 'term') => `<strong>${escapeHtml(variables[key])}</strong>`)
    .replace(/\[(?:Payment structure|Payment run|Payment term)\]/gi, '')
    .replace(/\bPayment structure:\s*/gi, '');
}
function setupClauseHtml(value: string, variables: { law: string; court: string; terminationNotice: string }) {
  return clauseHtml(value).replace(/<span\b[^>]*data-setup-variable=["'](law|court|termination-notice)["'][^>]*>[\s\S]*?<\/span>/gi, (_match, key: 'law' | 'court' | 'termination-notice') => `<strong>${escapeHtml(variables[key === 'termination-notice' ? 'terminationNotice' : key])}</strong>`);
}
function paginatePreviewClauses<T extends { name: string; text: string }>(clauses: T[], firstPageCapacity: number, pageCapacity = 2400): T[][] {
  const pages: T[][] = [[]];
  let used = 0;
  let capacity = firstPageCapacity;
  for (const clause of clauses) {
    const schedule = 'schedule' in clause ? Number(clause.schedule) : 0;
    if ('kind' in clause && clause.kind === 'schedule' && schedule > 1 && pages.at(-1)!.length > 0) {
      pages.push([]);
      used = 0;
      capacity = pageCapacity;
    }
    const size = clausePlainText(clause.text).length + clause.name.length + 110;
    if (pages.at(-1)!.length > 0 && used + size > capacity) {
      pages.push([]);
      used = 0;
      capacity = pageCapacity;
    }
    pages.at(-1)!.push(clause);
    used += size;
  }
  return pages.filter(page => page.length > 0);
}

function ClauseReminderControl({ alert, targetName, onChange, mode = 'reminder' }: { alert?: NonNullable<DraftClause['alert']> | undefined; targetName: string; onChange: (next?: NonNullable<DraftClause['alert']>) => void; mode?: 'obligation' | 'reminder' }) {
  const controlId = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => alert ?? defaultClauseAlert(targetName));
  useEffect(() => { if (!open) setDraft(alert ?? defaultClauseAlert(targetName)); }, [alert, open, targetName]);
  const changeCount = (count: number) => {
    const defaults = defaultClauseAlert(targetName).offsets;
    setDraft(current => ({ ...current, offsets: Array.from({ length: count }, (_, index) => current.offsets[index] ?? defaults[index]!) }));
  };
  const scheduledDate = (amount: number, unit: string) => {
    if (!draft.date) return '—';
    const date = new Date(`${draft.date}T12:00:00`);
    if (unit === 'days') date.setDate(date.getDate() - amount);
    else if (unit === 'weeks') date.setDate(date.getDate() - amount * 7);
    else { const day = date.getDate(); date.setDate(1); date.setMonth(date.getMonth() - amount); date.setDate(Math.min(day, new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate())); }
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  const save = () => { onChange({ ...draft, title: draft.title.trim() || targetName }); setOpen(false); };
  const close = (next: boolean) => { if (!next) setDraft(alert ?? defaultClauseAlert(targetName)); setOpen(next); };
  const editorContent = () => <>
    <div><h3 className="text-base font-semibold">{alert ? (mode === 'obligation' ? 'Edit obligation' : 'Edit reminder') : (mode === 'obligation' ? 'Add obligation' : 'Add reminder')}</h3><p className="mt-0.5 text-xs text-muted-foreground">Linked to {targetName}</p></div>
    <label className="grid gap-1 text-sm font-medium">{mode === 'obligation' ? 'Commitment description' : 'Reminder name'}{mode === 'obligation' ? <Textarea className="min-h-20" value={draft.title} maxLength={1000} onChange={event => setDraft(current => ({ ...current, title: event.target.value }))} /> : <Input value={draft.title} maxLength={100} onChange={event => setDraft(current => ({ ...current, title: event.target.value }))} />}</label>
    <label className="grid max-w-xs gap-1 text-sm font-medium">{mode === 'obligation' ? 'Due date' : 'Reminder date'}<DateInput value={draft.date} onChange={event => setDraft(current => ({ ...current, date: event.target.value }))} /></label>
    <section className="rounded-sm border bg-muted/20 p-3 sm:p-4"><h4 className="text-sm font-semibold">Send reminders before {draft.title.toLowerCase() || 'this date'}</h4>
      <label className="mt-3 grid max-w-xs gap-1 text-xs font-medium">Number of email reminders<NativeSelect className="h-10 rounded-sm border bg-background px-3" value={draft.offsets.length} onChange={event => changeCount(Number(event.target.value))}><option value={1}>1 reminder</option><option value={2}>2 reminders</option><option value={3}>3 reminders</option></NativeSelect></label>
      <div className="mt-3 space-y-2">{draft.offsets.map((offset, index) => <div key={index} className="grid gap-2 sm:grid-cols-[5rem_minmax(10rem,1fr)_8rem] sm:items-center"><label className="sr-only" htmlFor={`${controlId}-offset-${index}`}>Reminder {index + 1} amount</label><Input id={`${controlId}-offset-${index}`} type="number" min={0} max={730} value={offset.amount} onChange={event => setDraft(current => ({ ...current, offsets: current.offsets.map((item, i) => i === index ? { ...item, amount: Math.max(0, Math.min(730, Number(event.target.value) || 0)) } : item) }))} /><NativeSelect className="h-10 rounded-sm border bg-background px-3" aria-label={`Reminder ${index + 1} timing`} value={offset.unit} onChange={event => setDraft(current => ({ ...current, offsets: current.offsets.map((item, i) => i === index ? { ...item, unit: event.target.value as typeof item.unit } : item) }))}><option value="days">days before</option><option value="weeks">weeks before</option><option value="months">months before</option></NativeSelect><time className="text-xs tabular-nums text-muted-foreground sm:text-right">{scheduledDate(offset.amount, offset.unit)}</time></div>)}</div>
    </section>
    <details className="rounded-sm border"><summary className="cursor-pointer px-3 py-2 text-sm font-medium">More settings</summary><div className="grid gap-3 border-t px-3 py-3 sm:grid-cols-2"><div className="flex items-center gap-2 text-sm"><Switch checked={draft.emailEnabled} onCheckedChange={emailEnabled => setDraft(current => ({ ...current, emailEnabled }))} aria-label="Email reminder" /><span>Email reminder</span></div><div className="flex items-center gap-2 text-sm"><Switch checked={draft.calendarEnabled} onCheckedChange={calendarEnabled => setDraft(current => ({ ...current, calendarEnabled }))} aria-label="Outlook event" /><span>Outlook event</span></div></div></details>
    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">{alert ? <Button type="button" variant="ghost" size="sm" onClick={() => { onChange(undefined); setOpen(false); }}><X className="size-3.5" />{mode === 'obligation' ? 'Remove obligation' : 'Remove reminder'}</Button> : <span /> }<div className="flex justify-end gap-2"><Button type="button" variant="tertiary" onClick={() => close(false)}>Cancel</Button><Button type="button" onClick={save} disabled={!draft.title.trim() || !draft.date}>{alert ? 'Save changes' : mode === 'obligation' ? 'Add obligation' : 'Save reminder'}</Button></div></div>
  </>;
  return <div className="mt-3 border-t pt-3">
    {alert ? <div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-medium">{alert.title || targetName}</p><p className="text-xs text-muted-foreground">{displayDate(alert.date)} · {alert.offsets.length} advance {alert.offsets.length === 1 ? 'reminder' : 'reminders'} · {alert.emailEnabled ? 'Email' : 'No email'}{alert.calendarEnabled ? ' · Outlook event' : ''}</p></div>
      <Popover open={open} onOpenChange={close}><PopoverTrigger asChild><Button type="button" size="sm" variant="tertiary"><Pencil className="size-3.5" />{mode === 'obligation' ? 'Edit obligation' : 'Edit reminder'}</Button></PopoverTrigger><PopoverContent align="end" className="w-[min(34rem,calc(100vw-2rem))] space-y-4 p-4">{editorContent()}</PopoverContent></Popover>
    </div> : <Popover open={open} onOpenChange={close}><PopoverTrigger asChild><Button type="button" size="sm" variant="tertiary"><Plus className="size-4" />{mode === 'obligation' ? 'Add obligation' : 'Add Reminder'}</Button></PopoverTrigger><PopoverContent align="end" className="w-[min(34rem,calc(100vw-2rem))] space-y-4 p-4">{editorContent()}</PopoverContent></Popover>}
  </div>;
}

function InlineClauseEditor({ title, value, onChange, paymentVariables, setupVariables }: { title: string; value: string; onChange: (text: string) => void; paymentVariables?: { structure: string; run: string; term: string; onClick: (key: 'structure' | 'run' | 'term') => void }; setupVariables?: { law: string; court: string; terminationNotice: string; onClick: (key: 'law' | 'court' | 'termination-notice') => void } }) {
  const editorRef = useRef<HTMLDivElement>(null);
  const syncPaymentVariables = (editor: HTMLDivElement) => editor.querySelectorAll<HTMLElement>('[data-payment-variable]').forEach(node => {
    const key = node.dataset['paymentVariable'] as 'structure' | 'run' | 'term';
    node.textContent = paymentVariables?.[key] ?? node.textContent ?? '';
    node.className = 'mx-0.5 inline-flex max-w-full cursor-pointer whitespace-normal rounded-sm border border-primary/40 bg-primary-soft/40 px-1.5 py-0.5 align-baseline font-sans text-[11px] font-semibold text-primary hover:bg-primary-soft focus:outline-none focus:ring-2 focus:ring-ring';
    node.tabIndex = 0;
    node.setAttribute('role', 'button');
    node.setAttribute('aria-label', `Edit ${key === 'run' ? 'payment run frequency' : key === 'term' ? 'payment term' : 'payment structure'}`);
  });
  const syncSetupVariables = (editor: HTMLDivElement) => editor.querySelectorAll<HTMLElement>('[data-setup-variable]').forEach(node => {
    const key = node.dataset['setupVariable'] as 'law' | 'court' | 'termination-notice';
    node.textContent = setupVariables?.[key === 'termination-notice' ? 'terminationNotice' : key] ?? node.textContent ?? '';
    node.className = 'mx-0.5 inline-flex max-w-full cursor-pointer whitespace-normal rounded-sm border border-primary/40 bg-primary-soft/40 px-1.5 py-0.5 align-baseline font-sans text-[11px] font-semibold text-primary hover:bg-primary-soft focus:outline-none focus:ring-2 focus:ring-ring';
    node.tabIndex = 0;
    node.setAttribute('role', 'button');
    node.setAttribute('aria-label', `Edit ${key === 'law' || key === 'court' ? 'governing law' : 'termination notice period'} in Contract Setup`);
  });
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.innerHTML = clauseHtml(value).replace(/\[(?:Payment structure|Payment run|Payment term)\]/gi, '').replace(/\bPayment structure:\s*/gi, '');
    syncPaymentVariables(editor);
    syncSetupVariables(editor);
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
  useEffect(() => { if (editorRef.current && paymentVariables) syncPaymentVariables(editorRef.current); }, [paymentVariables?.structure, paymentVariables?.run, paymentVariables?.term]);
  useEffect(() => { if (editorRef.current && setupVariables) syncSetupVariables(editorRef.current); }, [setupVariables?.law, setupVariables?.court, setupVariables?.terminationNotice]);
  const persist = (html: string) => onChange(paymentVariables ? storePaymentClause(html) : setupVariables ? storeSetupClause(html) : storeRichClause(html));
  const format = (command: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false);
    if (editorRef.current) persist(editorRef.current.innerHTML);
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
    <div ref={editorRef} contentEditable role="textbox" aria-label={`Edit ${title}`} aria-multiline="true" suppressContentEditableWarning onInput={event => persist(event.currentTarget.innerHTML)} onClick={event => { const target=(event.target as HTMLElement).closest<HTMLElement>('[data-payment-variable]'); if(target)paymentVariables?.onClick(target.dataset['paymentVariable'] as 'structure'|'run'|'term'); const setupTarget=(event.target as HTMLElement).closest<HTMLElement>('[data-setup-variable]'); if(setupTarget)setupVariables?.onClick(setupTarget.dataset['setupVariable'] as 'law'|'court'|'termination-notice'); }} onKeyDown={event=>{if((event.key==='Enter'||event.key===' ')&&(event.target as HTMLElement).matches('[data-payment-variable]')){event.preventDefault();paymentVariables?.onClick((event.target as HTMLElement).dataset['paymentVariable'] as 'structure'|'run'|'term');} const setupTarget=(event.target as HTMLElement).closest<HTMLElement>('[data-setup-variable]'); if(setupTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();setupVariables?.onClick(setupTarget.dataset['setupVariable'] as 'law'|'court'|'termination-notice');}}} className="min-h-40 px-4 py-3 font-serif text-sm leading-7 outline-none empty:before:text-muted-foreground empty:before:content-['Write_this_clause…']" />
  </div>;
}

export function AuthoringWorkspace({ requestId, draftId, onOpenSharedDocument, initialStep = 'type', initialClause = '', approvalOnly = false }: { requestId?: string | undefined; draftId?: string | undefined; onOpenSharedDocument: (id: string, from: 'authoring' | 'review') => void; initialStep?: StepId; initialClause?: string | undefined; approvalOnly?: boolean }) {
  const reactId = useId();
  const { requests, drafts, saveDraft, discardDraft, obligations, saveTrackedObligation, saveNotification, library, saveClause, saveApproval, approvals, negotiations, saveNegotiation, signaturePackets, saveSignaturePacket } = useRequests(); const { persona } = usePersona();
  const canConfigureTermOptions = persona === 'Legal' && canAct(persona, 'draft.configureTermOptions');
  const navigate = useNavigate();
  const me = PERSONA_OWNER[persona] ?? persona;
  const myClauses = library.filter(c => c.owner === me && ['Personal', 'Proposed', 'Rejected', 'Approved'].includes(c.status) && c.activity.some(a => a.startsWith('Saved to my clauses')));
  const approvedLibrary = library.filter(c => c.status === 'Approved');
  const intake = requests.find(r => r.id === requestId && r.status === 'In authoring');
  const [draft, setDraft] = useState<AuthoringDraft>(() => {
    const existing = drafts.find(d => d.id === draftId || (requestId && d.requestId === requestId));
    if (existing) {
      const wasGeneratedScope = existing.scope === 'Regional service delivery, reporting and operational support.' || existing.scope.startsWith('The Supplier will provide the services and deliverables described in this section to support [business objective].');
      return withCurrentTermClause({ ...(wasGeneratedScope ? { ...existing, scope: '' } : existing), paymentTermMethod: existing.paymentTermMethod ?? 'End of month', paymentRunFrequency: existing.paymentRunFrequency ?? '1x month' });
    }
    const fresh = newAuthoringDraft(requestId ? `D-${requestId}` : `CW-${reactId.replace(/[^a-z0-9]/gi, '').toUpperCase()}`, intake, approvedLibrary);
    return withCurrentTermClause({ ...fresh, owner: me, createdBy: me, contractEditors: [], ...(approvalOnly?{approvalOnly:true,title:'New deal approval'}:{}), ...(requestId ? {} : { title: approvalOnly?'New deal approval':'New Contract', supplier: '', entity: '', legalEntities: [], value: '', start: '', end: '', businessNeed: '', category: '', subcategory: '', zone: '', country: '', parentSupplier: '', businessUnit: '', costCenter: '', requiredSignatureDate: '', sourcingEvent: '', parentId: '' }) });
  });
  const frameworkCounterparty = draft.sapOutlineAgreement === false;
  const counterpartyName = frameworkCounterparty ? (draft.parentSupplier || 'Parent supplier or group') : (draft.supplier || 'Supplier');
  const supplierContactOwnerKey = frameworkCounterparty ? (draft.parentSupplier || '') : draft.supplier;
  const draftAtOpen = useRef(draft);
  const skipNextUnsavedBlocker = useRef(false);
  const [hasSavedDraftAtOpen] = useState(() => Boolean(draftId || (requestId && drafts.some(item=>item.requestId===requestId))));
  const initialTemplateType = TEMPLATES.find(t => t.id === draft.templateId)?.type ?? 'MSA';
  const [step, setStep] = useState<StepId>(persona === 'Legal' ? 'legal' : initialStep);
  const [pendingTaskChange, setPendingTaskChange] = useState<PendingTaskChange | null>(null);
  const [pendingDagResetSave, setPendingDagResetSave] = useState<PendingDagResetSave | null>(null);
  const [viewportMode, setViewportMode] = useState<'small' | 'notebook' | 'desktop'>('desktop');
  const [mobilePane, setMobilePane] = useState<'form' | 'preview'>('form');
  const [previewVisible, setPreviewVisible] = useState(true);
  const [spendEditing, setSpendEditing] = useState(false);
  const [setupTemplateGenerating, setSetupTemplateGenerating] = useState(false);
  const [activePreviewField, setActivePreviewField] = useState('');
  const [titleEdited, setTitleEdited] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [setupErrors, setSetupErrors] = useState<string[]>([]);
  const [profileAlertDays,setProfileAlertDays]=useState<number[]>(()=>{try{const stored=localStorage.getItem('connect-profile-term-alert-days');return stored?JSON.parse(stored) as number[]:[120,60,30];}catch{return [120,60,30];}});
  const [businessNeedManuallyEdited,setBusinessNeedManuallyEdited]=useState(draft.businessNeedManuallyEdited??Boolean(draft.businessNeed));
  const [editingImplementationTeam, setEditingImplementationTeam] = useState(false);
  const [customDuration,setCustomDuration]=useState(false);
  const [selectedDurationMonths,setSelectedDurationMonths]=useState<number|null>(()=>[12,24,36].find(months=>draft.start&&draft.end===endDateAfterMonths(draft.start,months))??12);
  const [templateQuestions, setTemplateQuestions] = useState(() => initialTemplateType === 'MSA' ? DEFAULT_LEGAL_TEMPLATE.questions : []);
  const [legalTemplate, setLegalTemplate] = useState<PublishedLegalTemplate>(DEFAULT_LEGAL_TEMPLATE);
  const [templateAnswers, setTemplateAnswers] = useState<Record<string, string>>(() => ({...(draft.templateQuestionAnswers??{})}));
  const [supplierProfileName, setSupplierProfileName] = useState<string | null>(null);
  const [supplierDirectoryRevision,setSupplierDirectoryRevision]=useState(0);
  const [supplierCreationKind,setSupplierCreationKind]=useState<'supplier'|'parent'|null>(null);
  const [supplierCreation,setSupplierCreation]=useState<SupplierCreationForm>({name:'',sapCode:'',categorySelection:[],zoneSelection:[],coverageSelection:[],coverageOther:'',contact:'',email:'',parentName:'',supplierNames:[],inheritedContactEmail:'',reason:'',reasonOther:''});
  const [supplierCreationConfirmed,setSupplierCreationConfirmed]=useState(false);
  const [mdmRequestOpen,setMdmRequestOpen]=useState(false);
  const [mdmIssue,setMdmIssue]=useState('Supplier is linked to the wrong parent group');
  const [mdmDetails,setMdmDetails]=useState('');
  const [directoryPermissions,setDirectoryPermissions]=useState<SupplierDirectoryPermissions>(()=>supplierDirectoryPermissions());
  const [editingSupplierContact, setEditingSupplierContact] = useState<string | null>(null);
  const [supplierContactForm, setSupplierContactForm] = useState({ name: '', role: '', email: '' });
  const [legalNote, setLegalNote] = useState('');
  const [supplierMessage, setSupplierMessage] = useState('');
  const [supplierSendIssues, setSupplierSendIssues] = useState<string[]>([]);
  const [supplierContacts, setSupplierContacts] = useState<SupplierReviewer[]>([]);
  const [dagApproverDirectory, setDagApproverDirectory] = useState<Record<string, DagApprover[]>>(() => { try { return JSON.parse(localStorage.getItem('connect-dag-approver-suggestions-v1') || '{}'); } catch { return {}; } });
  const [invitedPlatformUsers, setInvitedPlatformUsers] = useState<{name:string;email:string}[]>(() => { try { return JSON.parse(localStorage.getItem('connect-platform-invited-users-v1') || '[]'); } catch { return []; } });
  const [externalBusinessOwnerInvite, setExternalBusinessOwnerInvite] = useState('');
  const [selectedDagApprovers, setSelectedDagApprovers] = useState<string[]>([]);
  const [dagValidationAttempted, setDagValidationAttempted] = useState(false);
  const [dagSupplierAcknowledged, setDagSupplierAcknowledged] = useState(false);
  const [legalSkipped, setLegalSkipped] = useState(false);
  const [supplierReviewSkipped, setSupplierReviewSkipped] = useState(false);
  const [finished, setFinished] = useState(false);
  const [donePopoverOpen, setDonePopoverOpen] = useState(false);
  const [doneCelebration, setDoneCelebration] = useState(false);
  const [focusClause, setFocusClause] = useState('');
  const [coreTermsInitiallyOpen, setCoreTermsInitiallyOpen] = useState(true);
  const [pendingSupplierFieldFocus, setPendingSupplierFieldFocus] = useState('');
  const [pendingPreviewScrollId, setPendingPreviewScrollId] = useState<string | null>(null);
  const [paymentPopover, setPaymentPopover] = useState<'structure' | 'run' | null>(null);
  const [editingClause, setEditingClause] = useState('');
  const [pendingClauseRemoval, setPendingClauseRemoval] = useState<DraftClause | null>(null);
  const [pendingOptionalRemoval, setPendingOptionalRemoval] = useState<'pricing-table' | 'sow-pricing-table' | 'rebate' | null>(null);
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
  const [newClauseSchedule, setNewClauseSchedule] = useState<1 | 2 | 3>(2);
  const [newClauseFamily, setNewClauseFamily] = useState('Commercial');
  const [newClauseCategorySelection, setNewClauseCategorySelection] = useState<string[]>([]);
  const [clauseInsertAt, setClauseInsertAt] = useState<number | null>(null);
  const [clauseCreateOpen, setClauseCreateOpen] = useState(false);
  const [expandedSchedules, setExpandedSchedules] = useState<Set<string>>(() => new Set());
  const [scopeAiOpen, setScopeAiOpen] = useState(false);
  const [scopeAiPrompt, setScopeAiPrompt] = useState('');
  const [clauseEditorRevision, setClauseEditorRevision] = useState(0);
  const [confirm, setConfirm] = useState<'supplier-confirm' | 'supplier-channel' | 'supplier' | 'procurement' | 'skipLegal' | 'skipSupplier' | 'dag' | null>(null);
  const [supplierVersionConfirmed,setSupplierVersionConfirmed]=useState(false);
  const [supplierChannel,setSupplierChannel]=useState<'Connect'|'Word'>('Connect');
  const [supplierWordExportId,setSupplierWordExportId]=useState('');
  const [supplierExternalAcknowledged,setSupplierExternalAcknowledged]=useState(false);
  const [supplierLegalAcknowledged,setSupplierLegalAcknowledged]=useState(false);
  const [downloadDialogOpen,setDownloadDialogOpen]=useState(false);
  const [downloadAcknowledged,setDownloadAcknowledged]=useState(false);
  const [downloadLegalAcknowledged,setDownloadLegalAcknowledged]=useState(false);
  const [emptyPricingAction,setEmptyPricingAction]=useState<'dag'|'word-download'|'supplier-word'|null>(null);
  const [editConflictDialogOpen,setEditConflictDialogOpen]=useState(false);
  const [editConflictReason,setEditConflictReason]=useState<'word'|'supplier'|'both'>('word');
  const pendingEditFocus=useRef<HTMLElement|null>(null);
  const allowNextEditFocus=useRef(false);
  const suppressEditWarningRef=useRef(Boolean(draft.wordRedlining?.suppressEditWarning));
  const supplierEditWarningRoundRef=useRef<number|null>(null);
  const [suppressEditWarningChecked,setSuppressEditWarningChecked]=useState(false);
  const [wordUploadOpen,setWordUploadOpen]=useState(false);
  const [wordUploadFile,setWordUploadFile]=useState<File|null>(null);
  const [wordUploadParagraphs,setWordUploadParagraphs]=useState<DocxParagraph[]>([]);
  const [wordUploadError,setWordUploadError]=useState('');
  const [wordUploadBusy,setWordUploadBusy]=useState(false);
  const [wordCompareBusy,setWordCompareBusy]=useState(false);
  const [wordBaselineId,setWordBaselineId]=useState('');
  const [wordImportId,setWordImportId]=useState('');
  const [wordReviewChanges,setWordReviewChanges]=useState<WordClauseChange[]>([]);
  const [wordReviewMode,setWordReviewMode]=useState<'upload'|'diff'>('upload');
  const [wordCounterproposalOpenIds,setWordCounterproposalOpenIds]=useState<Set<string>>(()=>new Set());
  const [restartSupplierRedliningOpen, setRestartSupplierRedliningOpen] = useState(false);
  const [pendingRedliningNextTask, setPendingRedliningNextTask] = useState<PendingTaskChange | undefined>();
  const docRef = useRef<HTMLDivElement>(null);
  function captureContractPreviewHtml() {
    const source = docRef.current;
    if (!source) return '';
    const clone = source.cloneNode(true) as HTMLElement;
    const originalNodes = [source, ...Array.from(source.querySelectorAll<HTMLElement>('*'))];
    const clonedNodes = [clone, ...Array.from(clone.querySelectorAll<HTMLElement>('*'))];
    originalNodes.forEach((element, index) => {
      const target = clonedNodes[index];
      if (!target) return;
      const computed = window.getComputedStyle(element);
      for (const property of ['font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'text-align', 'margin-top', 'margin-bottom', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right', 'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style', 'border-color', 'background-color', 'display', 'grid-template-columns', 'width']) {
        const value = computed.getPropertyValue(property);
        if (value && value !== 'normal' && value !== 'rgba(0, 0, 0, 0)') target.style.setProperty(property, value);
      }
    });
    return clone.innerHTML;
  }
  function openCurrentSharedDocument(from: 'authoring' | 'review' = 'review') {
    const previewHtml = captureContractPreviewHtml();
    if (previewHtml) {
      try { localStorage.setItem(`connect-shared-preview:${draft.id}`, JSON.stringify({ contractId: draft.id, html: previewHtml, updatedAt: Date.now() })); } catch { /* The share flow can fall back to its current preview. */ }
    }
    if (taskEditsPending) saveTaskEdits();
    onOpenSharedDocument(draft.id, from);
  }
  const clauseListRef = useRef<HTMLOListElement>(null);
  const pendingClauseScrollId = useRef<string | null>(null);
  const resetTaskScrollOnChange = useRef(initialStep === 'type' && !initialClause);
  const supplierContactsRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!requestId || !intake) return; const existing = drafts.find(d => d.requestId === requestId); const next=withCurrentTermClause(existing ?? { ...newAuthoringDraft(`D-${requestId}`, intake, approvedLibrary), owner: me, createdBy: me }); setDraft(next); if(!existing)saveDraft(next); }, [requestId, intake?.id]);
  useEffect(() => {
    const updateViewport = () => setViewportMode(window.innerWidth < 1024 ? 'small' : window.innerWidth < 1440 ? 'notebook' : 'desktop');
    updateViewport();
    window.addEventListener('resize', updateViewport);
    return () => window.removeEventListener('resize', updateViewport);
  }, []);
  useEffect(() => {
    if (!resetTaskScrollOnChange.current) return;
    resetTaskScrollOnChange.current = false;
    const frame = window.requestAnimationFrame(() => {
      const root = Array.from(document.querySelectorAll<HTMLElement>('[data-authoring-scroll]')).find(node => !node.closest('[hidden]'));
      if (root) root.scrollTop = 0;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [step]);
  useEffect(() => {
    const manuallyEdited=draft.businessNeedManuallyEdited??Boolean(draft.businessNeed);
    setBusinessNeedManuallyEdited(manuallyEdited);
    if(manuallyEdited){if(draft.businessNeedManuallyEdited===undefined)update({businessNeedManuallyEdited:true});return;}
    const suggestion=suggestedBusinessPurpose(draft);
    if(draft.businessNeed!==suggestion)update({businessNeed:suggestion,businessNeedManuallyEdited:false});
  },[draft.templateId,draft.category,draft.subcategory,draft.supplier,draft.parentSupplier,draft.sapOutlineAgreement]);
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nodes = Array.from(clauseListRef.current?.querySelectorAll<HTMLElement>('[data-editor-clause-id]') ?? []);
    const scrollId = pendingClauseScrollId.current;
    pendingClauseScrollId.current = null;
    if (scrollId) {
      const target = nodes.find(node => node.dataset['editorClauseId'] === scrollId);
      target?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
    }
  }, [draft.clauses]);
  useEffect(() => { if (initialClause) { setFocusClause(initialClause); setEditingClause(initialClause); } }, [initialClause]);
  useEffect(() => { if (!requestId && !draftId && !drafts.some(d => d.id === draft.id)) saveDraft(draft); }, [draft.id, draftId, requestId]);
  const savedDraft = drafts.find(d => d.id === draftId);
  useEffect(() => {
    if (!savedDraft || draftSaveShape(draft) !== draftSaveShape(draftAtOpen.current)) return;
    const loaded = withCurrentTermClause(savedDraft);
    if (draftSaveShape(draft) !== draftSaveShape(loaded)) setDraft(loaded);
    draftAtOpen.current = loaded;
  }, [draftId, savedDraft?.versions.length, savedDraft?.status, draft]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!supplierContactOwnerKey) { setSupplierContacts([]); return; }
    const directory = supplierDirectory();
    const parent = frameworkCounterparty ? directory.parents.find(item => item.name === supplierContactOwnerKey) : undefined;
    const memberNames = parent?.supplierNames ?? SUPPLIER_PROFILES.filter(profile => `${profile.name} Group` === supplierContactOwnerKey).map(profile => profile.name);
    const inheritedProfiles = frameworkCounterparty ? SUPPLIER_PROFILES.filter(profile => memberNames.includes(profile.name)) : [];
    const directProfile = !frameworkCounterparty ? SUPPLIER_PROFILES.find(profile => profile.name === draft.supplier) : undefined;
    const saved = JSON.parse(window.localStorage.getItem(`connect-contracts:supplier-contacts:${supplierContactOwnerKey}`) ?? '[]') as Omit<SupplierReviewer,'selected'>[];
    const directoryContact = parent?.email ? [{ name: parent.contact || parent.name, role: 'Parent supplier contact', email: parent.email, saveForFuture: true }] : [];
    const profileContacts = directProfile ? [{ name: directProfile.contact, role: directProfile.contactRole, email: directProfile.email, saveForFuture: true }] : inheritedProfiles.map(profile => ({ name: profile.contact, role: profile.contactRole, email: profile.email, saveForFuture: true }));
    const contacts = [...directoryContact, ...profileContacts, ...saved].filter((contact, index, all) => all.findIndex(item => item.email.toLowerCase() === contact.email.toLowerCase()) === index);
    setSupplierContacts(contacts.map(contact => ({ ...contact, selected: true, saveForFuture: true })));
  }, [draft.supplier, draft.parentSupplier, frameworkCounterparty, supplierContactOwnerKey]);
  useEffect(() => { const sync=()=>{setSupplierDirectoryRevision(value=>value+1);setDirectoryPermissions(supplierDirectoryPermissions());};window.addEventListener('connect-supplier-directory-updated',sync);void loadProcurementSupplierCatalog();return()=>window.removeEventListener('connect-supplier-directory-updated',sync); }, []);
  useEffect(() => {
    if (!focusClause) return;
    const frame=window.requestAnimationFrame(()=>clauseListRef.current?.querySelector<HTMLElement>(`[data-editor-clause-id="${CSS.escape(focusClause)}"]`)?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'}));
    return ()=>window.cancelAnimationFrame(frame);
  }, [focusClause]);
  useEffect(() => {
    if (step !== 'type' || !pendingSupplierFieldFocus) return;
    const frame = window.requestAnimationFrame(() => {
      const section = pendingSupplierFieldFocus === 'agreement-period' ? document.querySelector<HTMLElement>('[data-form-section="agreement-period"]') : document.querySelector<HTMLElement>(`[data-dag-field="${pendingSupplierFieldFocus}"]`);
      const target = section?.querySelector<HTMLElement>('input,button,[role="combobox"],select') ?? section;
      target?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      target?.focus();
      setPendingSupplierFieldFocus('');
    });
    return () => window.cancelAnimationFrame(frame);
  }, [step, pendingSupplierFieldFocus]);
  useEffect(() => {
    if (!pendingPreviewScrollId) return;
    const frame = window.requestAnimationFrame(() => {
      const container = docRef.current;
      const target = container?.querySelector<HTMLElement>(`[data-clause="${pendingPreviewScrollId}"]`);
      if (!container || !target) { setPendingPreviewScrollId(null); return; }
      const top = target.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
      container.scrollTo({ top: Math.max(0, top - container.clientHeight / 3), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      setPendingPreviewScrollId(null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pendingPreviewScrollId, draft.clauses]);
  const template = TEMPLATES.find(t => t.id === draft.templateId);
  const type = template?.type ?? 'MSA';
  const isDirectProcurement = PROCUREMENT_CATEGORY_PACKAGES.some(item => item.family === 'Directs' && item.package === draft.category);
  const hasDirectClause = (needle: string) => draft.clauses.some(clause => `${clause.id} ${clause.name}`.toLocaleLowerCase().includes(needle));
  const effectiveMfnAssessment = hasDirectClause('mfn') ? 'Included' : draft.directAssessment?.mfn;
  const effectiveTakeOrPayAssessment = hasDirectClause('take-or-pay') || hasDirectClause('minimum volume') ? 'Include' : draft.directAssessment?.takeOrPay;
  const sustainabilityClause = draft.clauses.find(clause => clause.name.toLocaleLowerCase().includes('sustainability') || clause.id.toLocaleLowerCase().includes('sustainability'));
  const effectiveSustainabilityAssessment = draft.directAssessment?.sustainability ?? (sustainabilityClause ? /advanced/i.test(sustainabilityClause.text) ? 'Eclipse Advanced' : /minimal/i.test(sustainabilityClause.text) ? 'Minimal or none' : 'Eclipse' : undefined);
  const updateDirectAssessment = (values: NonNullable<AuthoringDraft['directAssessment']>) => update({ directAssessment: { ...(draft.directAssessment ?? {}), ...values } });
  const directAssessmentProgress = directAssessmentScore(draft);
  const directAssessmentSummary = [
    draft.directAssessment?.volumeContractType && `Volume: ${draft.directAssessment.volumeContractType}`,
    draft.directAssessment?.volumeTolerance && `Tolerance: ${draft.directAssessment.volumeTolerance}`,
    effectiveTakeOrPayAssessment && `Take-or-pay: ${effectiveTakeOrPayAssessment === 'Include' ? 'Included' : 'Not included'}`,
    draft.directAssessment?.priceStructure && `Price structure: ${draft.directAssessment.priceStructure}`,
    draft.directAssessment?.priceBreakdownClear !== undefined && `Price breakdown clear: ${draft.directAssessment.priceBreakdownClear ? 'Yes' : 'No'}`,
    draft.directAssessment?.additionalBrokens && `Additional brokens: ${draft.directAssessment.additionalBrokens}`,
    draft.directAssessment?.commodityIndexAssessment && `Index transparency: ${draft.directAssessment.commodityIndexAssessment}`,
    draft.directAssessment?.currencyFxExposure && `Currency: ${draft.directAssessment.currencyFxExposure}`,
    draft.directAssessment?.incoterm && `Incoterm: ${draft.directAssessment.incoterm}`,
    draft.directAssessment?.conversionPrice && `Conversion price: ${draft.directAssessment.conversionPrice}`,
    draft.directAssessment?.commodityIndex && `Commodity/index: ${draft.directAssessment.commodityIndex}`,
    draft.directAssessment?.pafApplication && `PAF: ${draft.directAssessment.pafApplication}`,
    draft.directAssessment?.pafFxAligned && `PAF and FX: ${draft.directAssessment.pafFxAligned}`,
    draft.directAssessment?.progressiveDiscount !== undefined && `Progressive discount: ${draft.directAssessment.progressiveDiscount ? 'Yes' : 'No'}`,
    draft.directAssessment?.rebateAssessment && `Rebate: ${draft.directAssessment.rebateAssessment}`,
    effectiveMfnAssessment && `MFN: ${effectiveMfnAssessment}`,
    draft.directAssessment?.meetCompetition && `Meet Competition: ${draft.directAssessment.meetCompetition}`,
    draft.directAssessment?.continuousImprovement && `Continuous Improvement: ${draft.directAssessment.continuousImprovement}`,
    draft.directAssessment?.tollingRights && `Tolling Rights: ${draft.directAssessment.tollingRights}`,
    effectiveSustainabilityAssessment && `Sustainability: ${effectiveSustainabilityAssessment}`,
  ].filter((value): value is string => Boolean(value)).join(' · ');
  const chooseContractLanguage = (language: 'pt-BR' | 'es' | undefined) => {
    const languageKey = language === 'pt-BR' ? 'pt' : language === 'es' ? 'es' : undefined;
    const libraryTranslations = languageKey ? Object.fromEntries(draft.clauses.flatMap(clause => {
      const wording = (approvedLibrary.find(item => item.id === clause.id) ?? approvedLibrary.find(item => item.name.toLocaleLowerCase() === clause.name.toLocaleLowerCase()))?.translations?.[languageKey] ?? CLAUSE_TRANSLATIONS[clause.name]?.[languageKey];
      return wording ? [[clause.id, wording]] : [];
    })) : {};
    const paymentTranslation = languageKey ? CLAUSE_TRANSLATIONS['Payment Terms']?.[languageKey] : undefined;
    const scopeTranslation = languageKey ? (CLAUSE_TRANSLATIONS.Scope?.[languageKey] ?? CLAUSE_TRANSLATIONS['Scope & Deliverables']?.[languageKey]) : undefined;
    update({ bilingualLanguage: language, bilingualTranslations: language ? { ...(draft.bilingualTranslations ?? {}), ...libraryTranslations, ...(paymentTranslation ? { 'payment-terms': paymentTranslation } : {}), ...(scopeTranslation ? { scope: scopeTranslation } : {}) } : undefined });
  };
  const legalEntityValues = draft.legalEntities ?? (draft.entity ? [draft.entity] : []);
  const templateSpendUsd = draft.noCommittedValue ? 0 : normalizeDagSpendToUsd(Number(draft.value.replace(/,/g,'')) || 0, draft.currency ?? 'USD', draft.valueBasis, draft.start, draft.end);
  const isSaasMsa = type === 'MSA' && (/saas/i.test(legalTemplate.id) || /saas/i.test(draft.templateId) || /software as a service|\bsaas\b/i.test(legalTemplate.name));
  const activeGeneralStandardTerms = isSaasMsa ? saasGeneralStandardTerms : generalStandardTerms;
  const isStandardMsa = type === 'MSA';
  const standardMsaTitle = isStandardMsa && legalTemplate.name && legalTemplate.name !== 'MSA · All scopes'
    ? legalTemplate.name.startsWith('Master Agreement (') ? legalTemplate.name : `Master Agreement (${legalTemplate.name})`
    : 'Master Agreement (General Services)';
  const sowScheduleLabel = isSaasMsa ? 'SaaS Software Order' : 'Sample SOW';
  useEffect(() => { if (isStandardMsa && !draft.sowSections) update({ sowSections: { serviceLevels: '', deliverables: '', chargesPayment: '', other: '' } }); }, [isStandardMsa, draft.sowSections]);
  const recommendedCommercialType = templateSpendUsd > 0 ? templateSpendUsd < 200_000 ? 'SOW' : templateSpendUsd < 500_000 ? 'Short Form' : 'MSA' : undefined;
  const spendThresholdApplies = ['MSA', 'SOW', 'Short Form'].includes(type);
  const frameworkOnlyBySpend = spendThresholdApplies && templateSpendUsd >= 500_000;
  const spendAwareTemplates = TEMPLATES;
  const templateAgreementCoverage = frameworkOnlyBySpend || draft.sapOutlineAgreement === false ? 'Framework' : 'Direct Buying';
  const mandatoryTemplateClauseIds = new Set(readLegalTemplate(type, draft.category, draft.subcategory, draft.zone, draft.country, draft.collaborationModel, legalEntityValues, templateSpendUsd, templateAgreementCoverage).clauses.filter(rule => rule.mandatory).map(rule => rule.libraryClauseId));
  const standardLanguageClauses = draft.clauses.filter(clause => clause.position === 'Standard');
  const supportsContractLanguage = (language: 'pt' | 'es') => Boolean(draft.category && draft.subcategory && standardLanguageClauses.length && standardLanguageClauses.every(clause => (approvedLibrary.find(item => item.id === clause.id)?.translations?.[language] ?? CLAUSE_TRANSLATIONS[clause.name]?.[language])?.trim()));
  const availableContractLanguages = ['en', ...(supportsContractLanguage('pt') ? ['pt'] : []), ...(supportsContractLanguage('es') ? ['es'] : [])] as const;
  useEffect(() => {
    if (draft.bilingualLanguage === 'pt-BR' && !availableContractLanguages.includes('pt')) update({ bilingualLanguage: undefined, bilingualTranslations: undefined });
    if (draft.bilingualLanguage === 'es' && !availableContractLanguages.includes('es')) update({ bilingualLanguage: undefined, bilingualTranslations: undefined });
  }, [draft.category, draft.subcategory, draft.templateId, availableContractLanguages.join('|')]);
  const selectedEditors = [...new Set(draft.contractEditors ?? [])];
  const supplierDirectoryData=useMemo(()=>supplierDirectory(),[supplierDirectoryRevision]);
  const directorySupplierOptions=supplierDirectoryData.suppliers;
  const normalizedSupplierContext=(value:string)=>value.trim().toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const selectedSupplierZoneSignature=JSON.stringify(draft.zoneCountrySelections?.length?draft.zoneCountrySelections:draft.zone?[{zone:draft.zone,countries:draft.country?[draft.country]:[]}]:[]);
  const selectedSupplierZones=useMemo(()=>JSON.parse(selectedSupplierZoneSignature) as {zone:string;countries:string[]}[],[selectedSupplierZoneSignature]);
  const selectedCategoryFamily=CONTRACT_CATEGORY_GROUPS.find(group=>group.items.some(item=>normalizedSupplierContext(item.id)===normalizedSupplierContext(draft.category??'')))?.label??'';
  const selectedMainCategory=({Directs:'DIRECT',Indirects:'INDIRECT',Logistics:'LOGISTICS','Finished & Semi-Finished Products':'FINISHED PRODUCTS'} as Record<string,string>)[selectedCategoryFamily]??'';
  const supplierModelValue=(value:string)=>({ GPO:'GPO','GPO LED':'GPO-Led',RPO:'RPO',LOCAL:'Local','NOT ADDRESSABLE':'Not Addressable' } as Record<string,string>)[value.trim().toLocaleUpperCase()]??value.trim();
  const matchingSupplierContexts=(profile:{contexts?:SupplierCatalogContext[];zone?:string;country?:string;category?:string;parentName?:string;collaborationModel?:string})=>{
    const contexts=profile.contexts?.length?profile.contexts:[{zone:profile.zone??'',country:profile.country??'',channel:profile.collaborationModel??'',mainCategory:({Directs:'DIRECT',Indirects:'INDIRECT',Logistics:'LOGISTICS'} as Record<string,string>)[CONTRACT_CATEGORY_GROUPS.find(group=>group.items.some(item=>normalizedSupplierContext(item.id)===normalizedSupplierContext(profile.category??'')))?.label??'']??'',category:profile.category??'',parentName:profile.parentName??''}];
    return contexts.filter(context=>{
      if(selectedSupplierZones.length&&!selectedSupplierZones.some(selection=>normalizedSupplierContext(selection.zone)===normalizedSupplierContext(context.zone)&&(!selection.countries.length||selection.countries.some(country=>normalizedSupplierContext(country)===normalizedSupplierContext(context.country)))))return false;
      if(draft.collaborationModel&&supplierModelValue(context.channel)!==draft.collaborationModel)return false;
      if(draft.category&&normalizedSupplierContext(context.category)!==normalizedSupplierContext(draft.category))return false;
      if(selectedMainCategory&&context.mainCategory.toLocaleUpperCase()!==selectedMainCategory)return false;
      return true;
    });
  };
  const supplierProfilesInScope=useMemo(()=>directorySupplierOptions.filter(profile=>matchingSupplierContexts(profile).length>0),[directorySupplierOptions,selectedSupplierZones,draft.collaborationModel,draft.category,selectedMainCategory]);
  const directoryParentOptions=useMemo(()=>[...new Set(supplierProfilesInScope.flatMap(profile=>profile.contexts?.length?matchingSupplierContexts(profile).map(context=>context.parentName).filter(Boolean):[profile.parentName].filter(Boolean)))].sort((a,b)=>a.localeCompare(b)),[supplierProfilesInScope,selectedSupplierZones,draft.collaborationModel,draft.category,selectedMainCategory]);
  const supplierOptionsForSelectedParent=useMemo(()=>supplierProfilesInScope.filter(profile=>!draft.parentSupplier||matchingSupplierContexts(profile).some(context=>context.parentName===draft.parentSupplier)||(!profile.contexts?.length&&profile.parentName===draft.parentSupplier)),[supplierProfilesInScope,draft.parentSupplier,selectedSupplierZones,draft.collaborationModel,draft.category,selectedMainCategory]);
  const selectedSupplierProfile=useMemo(()=>directorySupplierOptions.find(profile=>profile.id===draft.supplierCode||profile.supplierCode===draft.supplierCode)??directorySupplierOptions.find(profile=>profile.name===draft.supplier),[directorySupplierOptions,draft.supplierCode,draft.supplier]);
  const supplierSelectValue=selectedSupplierProfile?.id??draft.supplier;
  const supplierSelectOptions=useMemo(()=>[...supplierOptionsForSelectedParent,...(selectedSupplierProfile&&!supplierOptionsForSelectedParent.some(profile=>profile.id===selectedSupplierProfile.id)?[selectedSupplierProfile]:[])].map(profile=>({value:profile.id,label:`${profile.name} · ${profile.id.startsWith('PENDING-')?'SAP code pending':`SAP ${profile.supplierCode??profile.id}`}`})),[supplierOptionsForSelectedParent,selectedSupplierProfile]);
  const legalEntityOptions = LEGAL_ENTITIES;
  useEffect(() => {
    const refreshTemplate = () => {
      const published = readLegalTemplate(type, draft.category, draft.subcategory, draft.zone, draft.country, draft.collaborationModel, legalEntityValues, templateSpendUsd, templateAgreementCoverage);
      setLegalTemplate(current => JSON.stringify(current) === JSON.stringify(published) ? current : published);
      setTemplateQuestions(current => JSON.stringify(current) === JSON.stringify(published.questions) ? current : published.questions);
      const restored = { ...(draft.templateQuestionAnswers ?? {}), ...(published.questions.some(question => question.id === 'personal-data') && draft.personalData ? { 'personal-data': 'Yes' } : {}) };
      setTemplateAnswers(current => JSON.stringify(current) === JSON.stringify(restored) ? current : restored);
      const patch: Partial<AuthoringDraft> = {};
      if (draft.versions.length === 0 && draft.origin === 'Buyer template') {
        const baseline = legalTemplateDraftClauses(published, approvedLibrary);
        const customClauses = draft.clauses.filter(clause => clause.position !== 'Standard');
        const nextClauses = [...baseline, ...customClauses];
        if (JSON.stringify(nextClauses) !== JSON.stringify(draft.clauses)) patch.clauses = nextClauses;
      }
      if (JSON.stringify(restored) !== JSON.stringify(draft.templateQuestionAnswers ?? {})) patch.templateQuestionAnswers = restored;
      if (Object.keys(patch).length) update(patch);
    };
    const onTemplateUpdate = (event: Event) => {
      const templateType = (event as CustomEvent<{ type?: string }>).detail?.type;
      if (!templateType || templateType === type) refreshTemplate();
    };
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith('connect-legal-template-demo-v')) refreshTemplate();
    };
    refreshTemplate();
    window.addEventListener(LEGAL_TEMPLATES_UPDATED_EVENT, onTemplateUpdate);
    window.addEventListener('storage', onStorage);
    return () => { window.removeEventListener(LEGAL_TEMPLATES_UPDATED_EVENT, onTemplateUpdate); window.removeEventListener('storage', onStorage); };
  }, [type, draft.category, draft.subcategory, draft.zone, draft.country, draft.collaborationModel, draft.legalEntities, draft.entity, draft.templateQuestionAnswers, draft.personalData, draft.value, draft.currency, draft.valueBasis, draft.start, draft.end, draft.noCommittedValue, draft.sapOutlineAgreement, templateSpendUsd, templateAgreementCoverage, library]);
  const templateApplies = legalTemplate.configured && legalTemplateAppliesTo(legalTemplate, draft.category, draft.subcategory, draft.zone, draft.country, draft.collaborationModel, legalEntityValues, templateSpendUsd, templateAgreementCoverage);
  function questionVisible(question: ExtraQuestion, answers = templateAnswers) {
    if (!templateApplies) return false;
    if (!question.showWhen) return true;
    const answer = answers[question.showWhen.questionId] ?? '';
    if (!answer) return false;
    return question.showWhen.answer === 'Any answer' ? true : legalQuestionAnswerValues(answer, question.type).includes(question.showWhen.answer);
  }
  function applyQuestionEffects(answers: Record<string, string>, changedQuestionId?: string) {
    const activeEffects = templateQuestions.flatMap(question => {
      if (!question.effectsEnabled || !questionVisible(question, answers)) return [];
      const answer = answers[question.id] ?? '';
      return question.clauseEffects.filter(effect => effect.answer === 'Any answer' ? Boolean(answer) : legalQuestionAnswerValues(answer, question.type).includes(effect.answer));
    });
    const managedClauseIds = new Set(templateQuestions.filter(question => question.effectsEnabled).flatMap(question => question.clauseEffects.map(effect => effect.clauseId)).filter(Boolean));
    const byClause = new Map<string, ClauseEffect[]>();
    for (const effect of activeEffects) byClause.set(effect.clauseId, [...(byClause.get(effect.clauseId) ?? []), effect]);
    let nextClauses = [...draft.clauses];
    for (const clauseId of managedClauseIds) {
      const existing = nextClauses.find(clause => clause.id === clauseId);
      const winningEffect = [...(byClause.get(clauseId) ?? [])].sort((left, right) => right.priority - left.priority)[0];
      if (winningEffect?.action === 'Include') {
        const prototypeClause = clauseId === AI_ANNEX_CLAUSE_ID
          ? { ...SETUP_AI_CLAUSE, fallbacks: [] as string[] }
          : clauseId === PERSONAL_DATA_ANNEX_CLAUSE_ID
            ? { ...SETUP_PERSONAL_DATA_CLAUSE, fallbacks: [] as string[] }
            : undefined;
        const source = library.find(clause => clause.id === clauseId) ?? prototypeClause;
        if (!source) continue;
        const text = winningEffect.wording === 'Option A' ? source.fallbacks[0] : winningEffect.wording === 'Option B' ? source.fallbacks[1] : source.standard;
        if (!text) continue;
        if (!existing) nextClauses = [...nextClauses, { id: source.id, name: source.name, text, position: 'Standard', comments: [] }];
        else if (existing.position !== 'Custom') nextClauses = nextClauses.map(clause => clause.id === clauseId ? { ...clause, text, position: 'Standard' } : clause);
      } else if (existing?.position === 'Standard') nextClauses = nextClauses.filter(clause => clause.id !== clauseId);
    }
    const aiQuestion = templateQuestions.find(question => question.id === 'ai-use' || /supplier.*use.*AI|AI.*supplier/i.test(question.label));
    const aiAnswer = aiQuestion ? answers[aiQuestion.id] : undefined;
    const aiAnnex = nextClauses.find(clause => clause.id === AI_ANNEX_CLAUSE_ID);
    const aiHasLibraryMapping = Boolean(aiQuestion?.clauseEffects.some(effect => effect.clauseId));
    if (!aiHasLibraryMapping && aiAnswer === 'Yes' && !aiAnnex) nextClauses = [...nextClauses, AI_ANNEX_CLAUSE];
    else if ((!aiHasLibraryMapping || aiAnswer !== 'Yes') && aiAnnex?.position === 'Standard') nextClauses = nextClauses.filter(clause => clause.id !== AI_ANNEX_CLAUSE_ID);
    const personalDataQuestion = templateQuestions.find(question => question.id === 'personal-data' || /process personal data/i.test(question.label));
    const personalDataAnswer = answers['personal-data'];
    const effectivePersonalDataAnswer = personalDataQuestion ? answers[personalDataQuestion.id] : personalDataAnswer;
    const personalDataAnnex = nextClauses.find(clause => clause.id === PERSONAL_DATA_ANNEX_CLAUSE_ID);
    const personalDataHasLibraryMapping = Boolean(personalDataQuestion?.clauseEffects.some(effect => effect.clauseId));
    if (!personalDataHasLibraryMapping && effectivePersonalDataAnswer === 'Yes' && !personalDataAnnex) nextClauses = [...nextClauses, PERSONAL_DATA_ANNEX_CLAUSE];
    else if ((!personalDataHasLibraryMapping || effectivePersonalDataAnswer !== 'Yes') && personalDataAnnex?.position === 'Standard') nextClauses = nextClauses.filter(clause => clause.id !== PERSONAL_DATA_ANNEX_CLAUSE_ID);
    const patch: Partial<AuthoringDraft> = {};
    if (JSON.stringify(nextClauses) !== JSON.stringify(draft.clauses)) patch.clauses = nextClauses;
    if (JSON.stringify(answers) !== JSON.stringify(draft.templateQuestionAnswers ?? {})) patch.templateQuestionAnswers = answers;
    if (effectivePersonalDataAnswer && draft.personalData !== (effectivePersonalDataAnswer === 'Yes')) patch.personalData = effectivePersonalDataAnswer === 'Yes';
    if (Object.keys(patch).length) update(patch);
    if (aiQuestion && changedQuestionId === aiQuestion.id && aiAnswer === 'Yes') { setMobilePane('preview'); setPreviewVisible(true); setPendingPreviewScrollId(aiQuestion.clauseEffects.find(effect => effect.answer === aiAnswer)?.clauseId || AI_ANNEX_CLAUSE_ID); }
    if (personalDataQuestion && changedQuestionId === personalDataQuestion.id && effectivePersonalDataAnswer === 'Yes') { setMobilePane('preview'); setPreviewVisible(true); setPendingPreviewScrollId(personalDataQuestion.clauseEffects.find(effect => effect.answer === effectivePersonalDataAnswer)?.clauseId || PERSONAL_DATA_ANNEX_CLAUSE_ID); }
  }
  function setLegalQuestionAnswer(question: ExtraQuestion, option: string) {
    const selected = legalQuestionAnswerValues(templateAnswers[question.id], question.type);
    const values = question.type === 'Checkboxes'
      ? selected.includes(option) ? selected.filter(value => value !== option) : [...selected, option]
      : [option];
    const nextAnswers = { ...templateAnswers, [question.id]: serializeLegalQuestionAnswer(values, question.type) };
    setTemplateAnswers(nextAnswers);
    applyQuestionEffects(nextAnswers, question.id);
  }
  useEffect(() => {
    if (templateQuestions.some(question => question.effectsEnabled && question.clauseEffects.length > 0)) {
      applyQuestionEffects(templateAnswers);
    }
  }, [templateApplies, draft.category, draft.subcategory, draft.zone, draft.country, draft.collaborationModel, draft.value, draft.currency, draft.valueBasis, draft.start, draft.end, draft.noCommittedValue, draft.sapOutlineAgreement, templateSpendUsd, templateAgreementCoverage, templateQuestions, templateAnswers, library]);
  const typeLibrary = approvedLibrary.filter(c => c.contractTypes.includes(type));
  const clauseFamilyOptions=[...new Set(['Commercial',...library.map(clause=>clause.family).filter(family=>family&&family!=='Personal')])];
  const templateBaseline = legalTemplateDraftClauses(legalTemplate, approvedLibrary).map(clause=>type==='NDA'&&draft.ndaDirection&&clause.name.toLowerCase().includes('confidential')?{...clause,text:ndaDisclosureText(draft.ndaDirection)}:clause);
  const baselineGoverningLaw = templateBaseline.find(clause => clause.name.toLowerCase() === 'governing law');
  const governingLawClause = draft.clauses.find(clause => clause.name.toLowerCase() === 'governing law');
  const governingLawClauseChanged = Boolean(baselineGoverningLaw && governingLawClause && clausePlainText(baselineGoverningLaw.text) !== clausePlainText(governingLawClause.text));
  const supplierPaperDocument = draft.supportingDocuments?.find(file=>file.id.startsWith('supplier-paper-source-'));
  const legalWordingMatchesPolicy=(name:string,text:string,baselineText?:string)=>{
    const libraryClause=approvedLibrary.find(clause=>clause.name.toLowerCase()===name.toLowerCase());
    const approvedWording=[baselineText??'',...(libraryClause?.fallbacks??[])].filter(Boolean).map(clausePlainText).map(value=>value.replace(/\s+/g,' ').trim().toLowerCase());
    return approvedWording.includes(clausePlainText(text).replace(/\s+/g,' ').trim().toLowerCase());
  };
  const templateChanges = [
    ...draft.clauses.filter(c => { if (c.name.toLowerCase() === 'governing law') return false; const original = templateBaseline.find(b => b.name === c.name); return Boolean(original && !legalWordingMatchesPolicy(c.name,c.text,original.text)); }).map(c => ({ label: c.name, detail: 'Wording is outside the approved standard and fallback options' })),
    ...templateBaseline.filter(c => c.name.toLowerCase() !== 'governing law' && !draft.clauses.some(current => current.name === c.name)).map(c => ({ label: c.name, detail: 'Removed from this draft' })),
    ...draft.clauses.filter(c=>c.reviewOwner==='Legal'&&!templateBaseline.some(b=>b.name.toLowerCase()===c.name.toLowerCase())).map(c=>({label:c.name,detail:'New clause assigned to Legal'})),
    ...Object.keys(draft.commercialTermOverrides ?? {}).map(id => ({ label: id.replace(/^commercial-term-/, '').replaceAll('-', ' '), detail: 'Commercial wording edited from the Legal Template' })),
    ...(draft.commercialTermRemoved ?? []).map(id => ({ label: id.replace(/^commercial-term-/, '').replaceAll('-', ' '), detail: 'Commercial clause removed from the Legal Template' })),
    ...Object.entries(draft.sowSections ?? {}).filter(([, text]) => Boolean(text.trim())).map(([id]) => ({ label: id.replaceAll(/([A-Z])/g, ' $1').replace(/^./, value => value.toUpperCase()), detail: 'Sample SOW wording edited from the Legal Template' })),
    ...Object.keys(draft.generalStandardOverrides ?? {}).map(id => ({ label: activeGeneralStandardTerms[Number(id.replace('general-standard-', '')) - 1]?.title ?? id, detail: 'General Standard wording edited from the Legal Template' })),
    ...(draft.generalStandardRemoved ?? []).map(id => ({ label: activeGeneralStandardTerms[Number(id.replace('general-standard-', '')) - 1]?.title ?? id, detail: 'General Standard clause removed from the Legal Template' })),
    ...(draft.wordRedlining?.imports.filter(item=>item.status==='Applied').flatMap(item=>item.changes.filter(change=>change.owner==='Legal'&&change.resolution!=='Rejected'&&!draft.clauses.some(clause=>clause.id===change.clauseId&&clause.reviewOwner==='Legal')).map(change=>({label:change.clauseName||'Supplier-returned wording',detail:'Returned Word change assigned to Legal'})))??[]),
  ];
  const currentNegotiation = negotiations.find(item => item.id === draft.id);
  const supplierReviewInFlight = Boolean(currentNegotiation && ['Buyer review','Awaiting supplier'].includes(currentNegotiation.status) && currentNegotiation.supplierReview?.phase !== 'In DAG');
  const wordRoutePending = draft.wordRedlining?.activeChannel==='Word'&&Boolean(draft.wordRedlining.externalCopyOutstanding);
  const sharedReviewActive = draft.wordRedlining?.activeChannel==='Word' ? false : currentNegotiation?.supplierReview ? currentNegotiation.supplierReview.inviteActive && !currentNegotiation.supplierReview.closed : draft.status === 'Negotiation' || supplierReviewInFlight;
  const supplierReviewState = currentNegotiation?.supplierReview;
  const currentRoundChanges = supplierReviewState?.changes.filter(change => change.round === supplierReviewState.round) ?? [];
  const normalizeClauseName=(value:string)=>value.replace(/^\s*\d+(?:\.\d+)*[.)]?\s*/,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const unresolvedSharedChanges = supplierReviewState?.inviteActive&&!supplierReviewState.closed
    ? currentRoundChanges.filter(change=>!['Accepted','Confirmed','Rejected','Superseded','Reviewed'].includes(change.status))
    : [];
  const supplierAcceptedCurrentVersion=Boolean(supplierReviewState?.inviteActive&&!supplierReviewState.closed&&supplierReviewState.recipients.length>0&&supplierReviewState.recipients.every(person=>person.status==='Submitted')&&currentRoundChanges.every(change=>['Accepted','Confirmed','Superseded','Reviewed'].includes(change.status)));
  const clauseIdForSharedChange=(change:SupplierReviewChange)=>change.target==='Term'&&change.termKey==='value'?'committed-value':['value','currency','valueBasis'].includes(change.structuredField??'')||change.clauseId==='field-value'?'committed-value':change.structuredField==='pricingVolume'||change.clauseId==='pricing-table'?'pricing-table':['paymentDays','paymentTermMethod','paymentRunFrequency','paymentStructure'].includes(change.structuredField??'')||change.clauseId==='payment-terms'||normalizeClauseName(change.clauseName)==='payment terms'?'payment-terms':['termType','renewalTermMonths','renewalLimit','terminationNoticeDays'].includes(change.structuredField??'')||change.clauseId?.startsWith('field-term')?'term-conditions':change.clauseId;
  const sharedChangeForClause=(id:string,name?:string)=>unresolvedSharedChanges.find(change=>clauseIdForSharedChange(change)===id||Boolean(name&&normalizeClauseName(change.clauseName)===normalizeClauseName(name)));
  const interactedChangeStatuses = new Set(['Accepted', 'Rejected', 'Countered', 'Awaiting supplier', 'Confirmed', 'Superseded', 'Reviewed']);
  const supplierFeedbackChanges = currentRoundChanges.filter(change => !interactedChangeStatuses.has(change.status));
  const openFeedbackClauseIds = new Set(supplierFeedbackChanges.map(change => change.clauseId));
  const interactedFeedbackClauseIds = new Set(currentRoundChanges.filter(change => interactedChangeStatuses.has(change.status) && !openFeedbackClauseIds.has(change.clauseId)).map(change => change.clauseId));
  const supplierFeedbackComments = supplierReviewState?.comments.filter(comment => comment.round === supplierReviewState.round && comment.audience === 'Supplier-visible' && comment.authorId !== 'buyer' && !interactedFeedbackClauseIds.has(comment.clauseId)) ?? [];
  const hasSupplierFeedback = supplierFeedbackChanges.length > 0 || supplierFeedbackComments.length > 0;
  const supplierReviewStatus: ReviewStatusName = draft.supplierPreReviewApproved ? 'Validated' : wordRoutePending ? 'Waiting review' : draft.wordRedlining?.imports.some(item=>item.status==='Applied')&&!draft.supplierPreReviewApproved ? 'In progress' : !supplierReviewState ? 'Not started' : ['Ready for DAG', 'In DAG'].includes(supplierReviewState.phase) ? 'Validated' : !supplierReviewState.inviteActive || supplierReviewState.closed ? 'Not started' : supplierReviewState.changes.some(change=>change.round===supplierReviewState.round&&!['Superseded','Rejected','Confirmed','Accepted','Reviewed'].includes(change.status)) ? 'Changes requested' : supplierReviewState.phase === 'Awaiting supplier' ? 'Waiting review' : 'In progress';
  const supplierLegalChanges = supplierReviewState?.changes.filter(change => change.round === supplierReviewState.round && legalControlledChange(change) && !['Rejected', 'Superseded'].includes(change.status)) ?? [];
  const supplierRequestedLegal = Boolean(supplierLegalChanges.length > 0 || supplierReviewState?.changes.some(change => change.round === supplierReviewState.round && (change.status === 'Legal review' || /\blegal\b|counsel/i.test(change.comment))) || supplierReviewState?.comments.some(comment => comment.round === supplierReviewState.round && comment.audience === 'Supplier-visible' && /\blegal\b|counsel/i.test(comment.text)));
  const legalReviewRequired = draft.origin === 'Supplier paper' || templateChanges.length > 0 || supplierRequestedLegal;
  const wordRedlining=draft.wordRedlining??{exports:[],imports:[]};
  const currentContentFingerprint=JSON.stringify(draftContent(draft));
  const legalDeviationForShare=draft.origin==='Supplier paper'||templateChanges.length>0;
  const legalDeviationAcknowledged=Boolean(wordRedlining.acknowledgedFingerprints?.includes(currentContentFingerprint));
  const wordReturnPending=wordRedlining.imports.some(item=>item.status==='Needs review');
  const commercial = isCommercial(type);
  type ScheduleNumber = 1 | 2 | 3 | 4 | 5;
  type ClauseEntry = { id: string; kind: 'schedule' | 'commercial-divider' | 'commercial-term' | 'sample-sow' | 'general-standard-divider' | 'general-standard' | 'sow-section' | 'scope' | 'committed-value' | 'payment-terms' | 'pricing-table' | 'rebate-terms' | 'legal'; name: string; schedule: ScheduleNumber; clause?: DraftClause; field?: 'serviceLevels' | 'deliverables' | 'chargesPayment' | 'other' | 'userSubscriptions' | 'territories' | 'approvedSubprocessors'; sectionIndex?: number; count?: number };
  const clauseLibraryFamily = new Map([...typeLibrary, ...myClauses].map(clause => [clause.id, clause.family]));
  const clauseLibraryPlacement = new Map([...typeLibrary, ...myClauses].map(clause => [clause.id, clause.placement]));
  const defaultPlacementForClause = (id: string): 'Commercial Terms' | 'SOW' | 'General Standard Terms' => clauseLibraryPlacement.get(id) ?? (clauseLibraryFamily.get(id) === 'Commercial' ? 'Commercial Terms' : clauseLibraryFamily.get(id)?.toLowerCase().includes('sow') ? 'SOW' : 'General Standard Terms');
  const draftClauseEntries: ClauseEntry[] = draft.clauses
    .filter(clause => !(clause.id === 'commercial-rebate' && draft.rebateTerms) && !(commercial && clause.name.trim().toLowerCase() === 'payment terms'))
     .map(clause => { const placement = defaultPlacementForClause(clause.id); const placementSchedule = isStandardMsa ? (placement === 'Commercial Terms' ? 1 : placement === 'SOW' ? 2 : 3) : (placement === 'Commercial Terms' ? 3 : 2); return ({ id: clause.id, kind: 'legal', name: clause.id === AI_ANNEX_CLAUSE_ID ? 'Annex 1 — AI Usage' : clause.id === PERSONAL_DATA_ANNEX_CLAUSE_ID ? 'Annex 2 — Personal Data Processing' : clause.name, clause, schedule: clause.schedule ?? (clause.id === AI_ANNEX_CLAUSE_ID ? 4 : clause.id === PERSONAL_DATA_ANNEX_CLAUSE_ID ? 5 : placementSchedule) }); });
  const orderedSectionEntries = (key: string, entries: ClauseEntry[]) => {
    const stored = draft.clauseSectionOrder?.[key] ?? [];
    return [...entries].sort((a, b) => {
      const ai = stored.indexOf(a.id), bi = stored.indexOf(b.id);
      return (ai < 0 ? Number.MAX_SAFE_INTEGER : ai) - (bi < 0 ? Number.MAX_SAFE_INTEGER : bi);
    });
  };
  const rebateSchedule = (draft.clauses.find(clause => clause.id === 'commercial-rebate')?.schedule ?? 3) as ScheduleNumber;
  const commercialTermEntries = orderedSectionEntries('commercial-terms', [
    ...((isSaasMsa ? ['Term', 'Support Services', 'Software', 'Charges', 'Currency'] : ['Term', 'Charges', 'Currency']).map(name => ({ id: `commercial-term-${name.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}`, kind: 'commercial-term' as const, name, schedule: 1 as const }))),
    { id: 'payment-terms', kind: 'payment-terms' as const, name: 'Payment terms', schedule: 1 as const },
    ...((isSaasMsa ? ['Approved Sub-processors', 'Reports', 'Service Levels and Service Credits', 'Policies', 'Specifications'] : ['Reports', 'Policies', 'Service Levels or any applicable KPIs and Service Credits', 'Specifications']).map(name => ({ id: `commercial-term-${name.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}`, kind: 'commercial-term' as const, name, schedule: 1 as const }))),
    ...(commercial && draft.pricingVolume ? [{ id: 'pricing-table', kind: 'pricing-table' as const, name: 'Pricing Table', schedule: 1 as const }] : []),
    ...(commercial && draft.rebateTerms && isStandardMsa && rebateSchedule === 1 ? [{ id: 'rebate-terms', kind: 'rebate-terms' as const, name: 'Rebate', schedule: 1 as const }] : []),
    ...draftClauseEntries.filter(entry => entry.clause?.schedule === 1),
  ]);
  const sowSectionEntries = orderedSectionEntries('sample-sow', [
    ...(!isSaasMsa ? [{ id: 'scope', kind: 'scope' as const, name: 'Services', schedule: 2 as const }] : []),
    ...(isSaasMsa ? [
      { id: 'sow-user-subscriptions', kind: 'sow-section' as const, field: 'userSubscriptions' as const, name: 'User Subscriptions', schedule: 2 as const },
      { id: 'sow-territories', kind: 'sow-section' as const, field: 'territories' as const, name: 'Territories', schedule: 2 as const },
    ] : []),
    ...(!isSaasMsa ? [
      { id: 'sow-service-levels', kind: 'sow-section' as const, field: 'serviceLevels' as const, name: 'Service Levels and Service Credits', schedule: 2 as const },
      { id: 'sow-deliverables', kind: 'sow-section' as const, field: 'deliverables' as const, name: 'Deliverables', schedule: 2 as const },
    ] : []),
    { id: 'sow-charges-payment', kind: 'sow-section' as const, field: 'chargesPayment' as const, name: 'Charges and Payment Terms', schedule: 2 as const },
    ...(isSaasMsa ? [{ id: 'sow-approved-subprocessors', kind: 'sow-section' as const, field: 'approvedSubprocessors' as const, name: 'Approved Sub-processors', schedule: 2 as const }] : []),
    ...(draft.sowPricingVolume ? [{ id: 'sow-pricing-table', kind: 'pricing-table' as const, name: 'Pricing Table', schedule: 2 as const }] : []),
    { id: 'sow-other', kind: 'sow-section' as const, field: 'other' as const, name: isSaasMsa ? 'Other (including any local mandatory terms)' : 'Other', schedule: 2 as const },
    ...(draft.rebateTerms && rebateSchedule === 2 ? [{ id: 'rebate-terms', kind: 'rebate-terms' as const, name: 'Rebate', schedule: 2 as const }] : []),
    ...draftClauseEntries.filter(entry => entry.clause?.schedule === 2),
  ]);
  const sowClauseNumbers = new Map(sowSectionEntries.map((entry, index) => [entry.id, index + 1]));
  const generalStandardEntries = orderedSectionEntries('general-standards', [
    ...activeGeneralStandardTerms.map((section, sectionIndex) => ({ id: `general-standard-${sectionIndex + 1}`, kind: 'general-standard' as const, name: section.title, schedule: 3 as const, sectionIndex })),
    ...draftClauseEntries.filter(entry => entry.clause?.schedule === 3),
  ]);
  const commercialTermDefaults: Record<string, string> = {
    'commercial-term-charges': `${Number(draft.value) > 0 ? `Contract Spend (${draft.valueBasis === 'Annual value' ? 'annual value' : 'total value'}): ${draft.currency ?? 'USD'} ${fmtAmount(draft.value)}. ` : ''}Charges and applicable pricing details shall be set out in each relevant ${isSaasMsa ? 'Software Order' : 'SoW'} and any agreed pricing schedule.`,
    'commercial-term-support-services': `2.1. Helpdesk\nThe Service Provider shall make available an English language-based telephone and email helpdesk to the Authorised Users in respect of the Software and its availability between 8am and 5pm on Business Days (“Working Hours”).\n\n2.2. Assistance\nThe Service Provider shall:\n• provide assistance on the use of the Software upon request via the helpdesk.\n• diagnose and rectify a fault without affecting access to the Software where AB InBev identifies and makes a request for resolution of the fault to the helpdesk.\n• commence diagnosis of, assign and investigate actual or suspected faults within the following timescales:\n• for priority 1 faults within four Working Hours of the fault being reported by AB InBev.\n• for priority 2 faults within eight Working Hours of the fault being reported by AB InBev;\n• for priority 3 faults by 5pm on the Business Day after the Business Day on which the fault report was reported by AB InBev: and\n• for priority 4 faults by 5pm on the second Business Day after the Business Day on which the fault report was reported by AB InBev.\n\n2.3. Priority levels\nThe Service Provider shall assign a priority level to faults reported by AB InBev in accordance with the following table:\n• Priority 1 – A fault that severely impacts the use of the Software or the entire Software is inaccessible. AB InBev’s business operations are halted by the fault.\n• Priority 2 – A fault where the Software is working but there is a severe reduction in functionality or availability. The fault has a severe impact on AB InBev’s business operations.\n• Priority 3 – A fault that involves partial or non-business critical loss of use of or access to the Software. The fault has a medium impact on AB InBev’s business, but business operations can continue.\n• Priority 4 – A general usage question or low priority fault or issue relating to the Software. There is a low impact on AB InBev’s business operations.\n\n2.4. Uptime\nThe Service Provider provides an uptime guarantee of 99.99% for the Software and agrees that Downtime will not exceed 0.01% of the time during any Financial Year.\n\n2.5. Updates\nThe Service Provider may interrupt the availability of the Software:\n• to undertake scheduled maintenance or deliver scheduled Updates during the maintenance window of 10pm to 6am UK time but will use reasonable endeavours to provide AB InBev with at least 24 hours’ notice by email.\n• at any time to perform emergency maintenance without notice but will use best endeavours to provide 12 hours’ notice to AB InBev in writing.`,
    'commercial-term-software': `The web-based software application or platform known as ${draft.softwareName?.trim() || '[name]'}.`,
    'commercial-term-reports': 'The Service Provider shall provide AB InBev with such reports as may be identified in a SoW.',
    'commercial-term-policies': 'The Service Provider shall comply with the AB InBev Travel & Entertainment Policy (a copy of which has been provided to the Service Provider), together with any others set out in a relevant SoW or otherwise notified to the Service Provider in writing from time to time.',
  };
  const generalStandardDefaultText = (sectionIndex: number) => {
    const section = activeGeneralStandardTerms[sectionIndex];
    const counters: number[] = [];
    const roman = (number: number) => { const map: [number, string][] = [[1000,'m'],[900,'cm'],[500,'d'],[400,'cd'],[100,'c'],[90,'xc'],[50,'l'],[40,'xl'],[10,'x'],[9,'ix'],[5,'v'],[4,'iv'],[1,'i']]; let value=number, result=''; for(const [unit,label] of map){while(value>=unit){result+=label;value-=unit;}} return result||String(number); };
    const paragraphs = section.paragraphs.map(paragraph => {
      if (paragraph.level < 1 || !paragraph.numberPattern) return paragraph.text;
      counters[paragraph.level] = (counters[paragraph.level] ?? 0) + 1;
      counters.splice(paragraph.level + 1);
      const marker = paragraph.numberPattern.replace(/%(\d+)/g, (_match, token) => { const level=Number(token)-1; const value=level===0?sectionIndex+1:counters[level]??0; const format=level===paragraph.level?paragraph.numberFormat:'decimal'; return format==='lowerLetter'||format==='upperLetter'?String.fromCharCode((format==='upperLetter'?65:97)+(value-1)%26):format==='lowerRoman'?roman(value):String(value); });
      return `${marker} ${paragraph.text}`;
    });
    let text = paragraphs.join('\n\n');
    if (/jurisdiction and governing law/i.test(section.title)) {
      text = text.replace(/laws of (?:England and Wales|New York|Illinois|Belgium)/gi, 'laws of <span contenteditable="false" data-setup-variable="law"></span>')
        .replace(/English Courts|courts of (?:England and Wales|New York|Illinois|Belgium)/gi, '<span contenteditable="false" data-setup-variable="court"></span>');
      return storeRichClause(text);
    }
    if (/^termination$/i.test(section.title)) {
      text = text.replace(/not less than \d+ days(?=[’']\s*notice in writing)/i, 'not less than <span contenteditable="false" data-setup-variable="termination-notice"></span> days');
      return storeRichClause(text);
    }
    return text;
  };
  const setupVariableLabels = {
    law: draft.law === 'Other' ? 'Enter governing law' : draft.law || 'Select governing law',
    court: draft.law === 'England and Wales' ? 'English Courts' : draft.law ? `courts of ${draft.law}` : 'Select governing law',
    terminationNotice: `${draft.terminationNoticeDays || '30'} days`,
  };
  const setupAwareStandardText = (value: string, sectionIndex: number) => {
    if (![18, 27].includes(sectionIndex)) return value;
    let html = clauseHtml(value);
    if (sectionIndex === 18 && !html.includes('data-setup-variable="termination-notice"')) {
      html = html.replace(/not less than \d+ days(?=[’']\s*notice in writing)/i, 'not less than <span contenteditable="false" data-setup-variable="termination-notice"></span> days');
    }
    if (sectionIndex === 27 && !html.includes('data-setup-variable="law"')) {
      html = html.replace(/laws of (?:England and Wales|New York|Illinois|Belgium)/gi, 'laws of <span contenteditable="false" data-setup-variable="law"></span>')
        .replace(/English Courts|courts of (?:England and Wales|New York|Illinois|Belgium)/gi, '<span contenteditable="false" data-setup-variable="court"></span>');
    }
    return storeRichClause(html);
  };
  const defaultGroups: { schedule: ScheduleNumber; title: string; subtitle: string; entries: ClauseEntry[] }[] = [
    { schedule: 1, title: 'Schedule 1', subtitle: 'Commercial terms, scope & core terms', entries: [...(commercial ? [
      { id: 'committed-value', kind: 'committed-value' as const, name: 'Contract Spend', schedule: 1 as const },
      { id: 'payment-terms', kind: 'payment-terms' as const, name: 'Payment terms', schedule: 1 as const },
    ] : []), { id: 'scope', kind: 'scope', name: 'Scope & deliverables', schedule: 1 }, ...draftClauseEntries.filter(entry => entry.schedule === 1)] },
    { schedule: 2, title: 'Schedule 2', subtitle: 'Legal clauses', entries: [...draftClauseEntries.filter(entry => entry.schedule === 2), ...(draft.rebateTerms && rebateSchedule === 2 ? [{ id: 'rebate-terms', kind: 'rebate-terms' as const, name: 'Rebate', schedule: 2 as const }] : [])] },
    { schedule: 3, title: 'Schedule 3', subtitle: 'Commercial clauses', entries: [
      ...(commercial ? [
        ...(draft.pricingVolume ? [{ id: 'pricing-table', kind: 'pricing-table' as const, name: 'Pricing Table', schedule: 3 as const }] : []),
        ...(draft.rebateTerms && rebateSchedule === 3 ? [{ id: 'rebate-terms', kind: 'rebate-terms' as const, name: 'Rebate', schedule: 3 as const }] : []),
      ] : []),
      ...draftClauseEntries.filter(entry => entry.schedule === 3),
    ] },
    ...(draftClauseEntries.some(entry => entry.schedule === 4) ? [{ schedule: 4 as const, title: 'Annex 1', subtitle: 'AI Usage', entries: draftClauseEntries.filter(entry => entry.schedule === 4) }] : []),
    ...(draftClauseEntries.some(entry => entry.schedule === 5) ? [{ schedule: 5 as const, title: 'Annex 2', subtitle: 'Personal Data Processing', entries: draftClauseEntries.filter(entry => entry.schedule === 5) }] : []),
  ];
  const groups: { schedule: ScheduleNumber; title: string; subtitle: string; entries: ClauseEntry[] }[] = isStandardMsa ? [
    { schedule: 1, title: 'Schedule 1', subtitle: 'Commercial Terms', entries: [
      { id: 'commercial-terms-divider', kind: 'commercial-divider', name: 'Commercial Terms', schedule: 1 },
      ...commercialTermEntries,
    ] },
    ...((draft.includeInitialSow ?? true) ? [{ schedule: 2 as const, title: 'Schedule 2', subtitle: sowScheduleLabel, entries: [
      { id: 'sample-sow', kind: 'sample-sow', name: sowScheduleLabel, schedule: 2 },
      ...sowSectionEntries,
    ] }] : []),
    { schedule: 3, title: 'Schedule 3', subtitle: 'Standard Terms', entries: [
      { id: 'general-standard-divider', kind: 'general-standard-divider', name: 'General Standard Terms', schedule: 3 },
      ...generalStandardEntries,
    ] },
    ...(draftClauseEntries.some(entry => entry.schedule === 4) ? [{ schedule: 4 as const, title: 'Annex 1', subtitle: 'AI Usage', entries: draftClauseEntries.filter(entry => entry.schedule === 4) }] : []),
    ...(draftClauseEntries.some(entry => entry.schedule === 5) ? [{ schedule: 5 as const, title: 'Annex 2', subtitle: 'Personal Data Processing', entries: draftClauseEntries.filter(entry => entry.schedule === 5) }] : []),
  ] : defaultGroups;
  const orderedClauseEntries: ClauseEntry[] = [1, 2, 3, 4, 5].flatMap(schedule => groups.find(group => group.schedule === schedule)?.entries ?? []);
  const collapsedScheduleEntries = new Set<string>();
  const latest = draft.versions.at(-1);
  const dirty = !latest || JSON.stringify(draftContent(draft)) !== JSON.stringify(latest.content);
  const taskEditsPending=!finished&&draftSaveShape(draft)!==draftSaveShape(draftAtOpen.current);
  const unsavedChanges=taskEditsPending;
  const blocker=useBlocker({shouldBlockFn:()=>{if(skipNextUnsavedBlocker.current){skipNextUnsavedBlocker.current=false;return false;}return unsavedChanges;},withResolver:true,enableBeforeUnload:unsavedChanges});
  const currency = draft.currency ?? 'USD';
  const valueBasis = draft.valueBasis ?? 'Total value';
  const fxSnapshot = DAG_FX_USD_PER_UNIT[currency] ?? DAG_FX_USD_PER_UNIT['USD']!;
  const durationMonths = durationMonthsRounded(draft.start, draft.end);
  const dagSpendUsd = draft.noCommittedValue ? 0 : normalizeDagSpendToUsd(Number(draft.value.replace(/,/g,'')) || 0, currency, valueBasis, draft.start, draft.end);
  const valueBasisLabel = valueBasis === 'Annual value' ? 'Annual value' : valueBasis === 'Total value' ? 'Total contract value' : '';
  type InferredAnswer = { value:string; reason:string };
  const inferSuccessFeeAnswer = (): InferredAnswer | undefined => {
    const clause = draft.clauses.find(item => /success\s*fee/i.test(`${item.name} ${item.text}`));
    if (!clause) return undefined;
    const match = clause.text.match(/(?:USD\s*|\$\s*)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*(million|m|k)?\s*(?:USD)?/i);
    if (!match) return undefined;
    const amount = Number(match[1]!.replace(/,/g,'')) * (/^(million|m)$/i.test(match[2] ?? '') ? 1_000_000 : /^k$/i.test(match[2] ?? '') ? 1_000 : 1);
    const amountUsd = amount * (DAG_FX_USD_PER_UNIT[currency]?.usdPerUnit ?? 1);
    return { value:amountUsd > 1_000_000 ? 'Yes' : 'No', reason:`The success fee clause states ${match[0].trim()}, converted using the ${currency} to USD rate shown for this draft.` };
  };
  const inferComplianceAnswer = (id:string):InferredAnswer|undefined => {
    const clauseFacts:Record<string,{terms:string[];reason:string}> = {
      'volume-commitment': { terms:['volume commitment','minimum volume'], reason:'A volume commitment clause is present.' },
      rebate: { terms:['rebate'], reason:'A rebate clause is present.' },
      'sign-on-bonus': { terms:['sign-on bonus','sign on bonus'], reason:'A sign-on bonus clause is present.' },
      'asset-disposal': { terms:['asset transfer or disposal','asset disposal','sale, transfer, or disposal'], reason:'An AB InBev asset transfer or disposal clause is present.' },
      'government-interaction': { terms:['government interaction','government entities or officials'], reason:'A government interaction clause is present.' },
      'tariffs-customs': { terms:['tariffs and customs','tariffs, customs duties','customs duties'], reason:'A tariffs and customs clause is present.' },
    };
    if (id === 'generative-ai') {
      const question = templateQuestions.find(item => item.id === 'ai-use' || /supplier.*use.*AI|AI.*supplier/i.test(item.label));
      const answer = question ? templateAnswers[question.id] : undefined;
      return answer ? { value:answer, reason:'This answer comes from the Generative AI question in Contract Setup.' } : undefined;
    }
    if (id === 'success-fee') return inferSuccessFeeAnswer();
    const fact = clauseFacts[id];
    if (!fact) return undefined;
    const terms = fact.terms.map(term => term.toLowerCase());
    if (id === 'rebate' && draft.rebateTerms) return { value:'Yes', reason:fact.reason };
    if (draft.clauses.some(clause => terms.some(term => `${clause.id} ${clause.name} ${clause.text}`.toLowerCase().includes(term)))) return { value:'Yes', reason:fact.reason };
    return undefined;
  };
  const effectiveComplianceAnswer = (id:string) => inferComplianceAnswer(id)?.value ?? draft.complianceAnswers?.[id] ?? '';
  const inferRiskAnswer = (index:number):InferredAnswer|undefined => {
    const clauseText = draft.clauses.map(clause => `${clause.name} ${clause.text}`).join('\n').toLowerCase();
    if (index === 6 && draft.country) {
      const localCurrency:Record<string,string> = { 'Brazil':'BRL', 'United States':'USD', 'United Kingdom':'GBP', 'Belgium':'EUR', 'Switzerland':'CHF', 'Mexico':'MXN', 'Canada':'CAD', 'China':'CNY', 'Japan':'JPY' };
      const expected = localCurrency[draft.country];
      if (expected) return { value:currency === expected ? '1' : '0', reason:`The contract currency is ${currency}; ${draft.country} uses ${expected}.` };
    }
    if (index === 8 && /no supplier volume tolerance/.test(clauseText) && /abi volume tolerance.{0,40}maximi[sz]ed/.test(clauseText)) return { value:'1', reason:'The volume clause explicitly removes supplier tolerance and maximizes AB InBev tolerance.' };
    if (index === 9) {
      if (/no\s+ppi|excludes?\s+ppi|cpi\s+(?:is\s+)?favou?red\s+(?:over|above)\s+ppi/.test(clauseText)) return { value:'1', reason:'The contract wording explicitly excludes PPI or favors CPI over PPI.' };
      if (/ppi\s+(?:is\s+)?included|prices?\s+(?:are\s+)?linked\s+to\s+ppi/.test(clauseText)) return { value:'0', reason:'The contract wording explicitly includes PPI.' };
    }
    return undefined;
  };
  const effectiveRiskAnswer = (index:number) => inferRiskAnswer(index)?.value ?? draft.riskAnswers?.[`risk-${index+1}`] ?? '';
  const directAssessmentRequiredValues = [
    draft.directAssessment?.volumeContractType, draft.directAssessment?.volumeTolerance,
    effectiveTakeOrPayAssessment, draft.directAssessment?.priceStructure?.trim(),
    draft.directAssessment?.priceBreakdownClear, draft.directAssessment?.additionalBrokens?.trim(),
    draft.directAssessment?.currencyFxExposure, draft.directAssessment?.incoterm,
    draft.directAssessment?.conversionPrice?.trim(), draft.directAssessment?.commodityIndex?.trim(),
    draft.directAssessment?.commodityIndexAssessment, draft.directAssessment?.pafApplication,
    draft.directAssessment?.pafFxAligned, draft.paymentDays.trim(),
    draft.directAssessment?.progressiveDiscount, effectiveComplianceAnswer('rebate'),
    effectiveMfnAssessment, draft.directAssessment?.meetCompetition,
    draft.directAssessment?.continuousImprovement, draft.directAssessment?.tollingRights,
    effectiveSustainabilityAssessment,
  ];
  const directAssessmentComplete = directAssessmentRequiredValues.every(value => value !== undefined && value !== null && value !== '');
  const supplierLegalApproved = supplierLegalChanges.length > 0 && supplierLegalChanges.every(change => change.legalApproved);
  const legalOk = (isLegalValidated(draft) && !dirty && !supplierLegalChanges.some(change => !change.legalApproved)) || (supplierLegalApproved && !dirty && templateChanges.length === 0 && draft.origin !== 'Supplier paper');
  const supplierLegalWaiting = supplierLegalChanges.some(change => change.status === 'Legal review' || change.assignedTo === 'Legal' && change.assignmentStatus !== 'Resolved');
  const legalPending = legalReviewRequired && (supplierLegalWaiting || draft.legal?.status === 'In review' && draft.legal.version === draft.versions.length && !dirty);
  const legalReviewStatus: ReviewStatusName = draft.legalPreReviewSkipped && legalReviewRequired ? 'Skipped' : !legalReviewRequired ? 'Not required' : legalOk ? 'Validated' : legalPending ? 'Waiting review' : supplierLegalChanges.some(change => change.legalReviewed && !change.legalApproved) || draft.legal?.status === 'Changes proposed' && draft.legal.version === draft.versions.length ? 'Changes requested' : 'Review required';
  const paymentTermMethod = draft.paymentTermMethod;
  const paymentVariableLabels = {
    structure: draft.paymentTiers ? (draft.paymentTiers.mode === 'installments' ? 'Installments' : 'Early Payment Discounts') : 'Single term',
    run: draft.paymentRunFrequency ?? 'Not set',
    term: !paymentTermMethod ? 'Select due date basis' : paymentTermMethod === 'Net' ? `Net ${draft.paymentDays || '150'} days` : `End of month + ${draft.paymentDays || '150'} days`,
  };
  const focusPaymentVariable = (key: 'structure' | 'run' | 'term') => {
    openSetupField('payment-terms');
    window.setTimeout(() => {
      const selector = key === 'structure' ? '[data-payment-structure]' : key === 'run' ? '[data-payment-run-trigger]' : '[data-payment-term-trigger]';
      const target = document.querySelector<HTMLElement>(selector);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (key === 'term') target?.focus();
      else setPaymentPopover(key);
    }, 220);
  };
  const focusSetupVariable = (key: 'law' | 'court' | 'termination-notice') => {
    openSetupField(key === 'termination-notice' ? 'agreement-period' : 'governing-law');
    window.setTimeout(() => {
      const target = document.querySelector<HTMLElement>(key === 'termination-notice' ? '[data-form-section="notice-period"] input' : '[data-form-section="governing-law"] button[aria-pressed="true"]');
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target?.focus({ preventScroll: true });
    }, 220);
  };
  const doc = draft;
  const docCurrency = currency;
  const pricingPreviewLength = doc.pricingVolume ? doc.pricingVolume.columns.reduce((total, column) => total + column.label.length, 0) + doc.pricingVolume.rows.flat().reduce((total, cell) => total + cell.length, 0) : 0;
  const rebatePreviewText=doc.rebateTerms?(doc.clauses.find(clause=>clause.id==='commercial-rebate')?.text??rebateClauseText(doc.rebateTerms,currency)):'';
  const renderCommercialExtraRow=(item:ClauseEntry)=>{
    const wording=item.kind==='rebate-terms'?rebatePreviewText:item.clause?.text??'';
    const number=previewClauseNumbers.get(item.id);
    return <section key={item.id} data-clause={item.id} className="border-b border-[#c8cdd4] py-2 font-serif text-[11px] leading-[1.5]"><h3 className="mb-1 flex items-center gap-2 font-sans text-sm font-semibold">{clauseNumberBadge(number)}{localizedClauseTitle(item.name)}</h3>{item.kind==='pricing-table'?<div className="overflow-x-auto"><table className="w-full border-collapse text-left text-[10px]"><thead><tr>{doc.pricingVolume?.columns.map(column=><th key={column.id} className="border border-[#c8cdd4] bg-[#f1f2f4] p-1.5">{column.label||'—'}</th>)}</tr></thead><tbody>{doc.pricingVolume?.rows.map((row,rowIndex)=><tr key={rowIndex}>{doc.pricingVolume?.columns.map((column,columnIndex)=><td key={column.id} className="border border-[#c8cdd4] p-1.5">{row[columnIndex]||'—'}</td>)}</tr>)}</tbody></table></div>:<div className="whitespace-pre-wrap text-justify" dangerouslySetInnerHTML={{__html:clauseHtml(wording)}}/>}</section>;
  };
  const firstPageCapacity = Math.max(450, 2450 - 520 - doc.title.length - doc.entity.length - doc.supplier.length - clausePlainText(doc.scope).length - pricingPreviewLength - rebatePreviewText.length);
  const previewEntriesSource = isStandardMsa ? [
    { id: 'preview-schedule-1', kind: 'schedule' as const, name: 'Schedule 1', schedule: 1 as const },
    ...orderedClauseEntries.filter(entry => entry.kind === 'commercial-term' || entry.kind === 'payment-terms' || entry.kind === 'pricing-table' || entry.kind === 'rebate-terms' || entry.kind === 'legal' && entry.schedule === 1),
    ...((draft.includeInitialSow ?? true) ? [{ id: 'preview-schedule-2', kind: 'schedule' as const, name: 'Schedule 2', schedule: 2 as const }, ...orderedClauseEntries.filter(entry => entry.kind === 'sample-sow' || entry.kind === 'scope' || entry.kind === 'sow-section' || entry.kind === 'rebate-terms' && entry.schedule === 2 || entry.kind === 'legal' && entry.clause?.schedule === 2)] : []),
    { id: 'preview-schedule-3', kind: 'schedule' as const, name: 'Schedule 3', schedule: 3 as const },
    ...orderedClauseEntries.filter(entry => entry.kind === 'general-standard-divider' || entry.kind === 'general-standard' && !draft.generalStandardRemoved?.includes(entry.id) || entry.kind === 'legal' && entry.clause?.schedule === 3 || ['pricing-table', 'rebate-terms'].includes(entry.kind) && entry.schedule === 3),
    ...(groups.some(group => group.schedule === 4) ? [{ id: 'preview-annex-1', kind: 'schedule' as const, name: 'Annex 1', schedule: 4 as const }, ...orderedClauseEntries.filter(entry => entry.kind === 'legal' && entry.schedule === 4)] : []),
    ...(groups.some(group => group.schedule === 5) ? [{ id: 'preview-annex-2', kind: 'schedule' as const, name: 'Annex 2', schedule: 5 as const }, ...orderedClauseEntries.filter(entry => entry.kind === 'legal' && entry.schedule === 5)] : []),
  ] : orderedClauseEntries;
  const previewClauseEntries = previewEntriesSource.filter(entry => !(isStandardMsa && ['scope', 'sow-section'].includes(entry.kind)) && !(isStandardMsa && entry.id === 'sow-pricing-table') && !(isStandardMsa && entry.kind === 'legal' && entry.schedule === 2) && !(isStandardMsa && entry.kind === 'legal' && ![1, 2, 3, 4, 5].includes(entry.schedule))).map(entry => {
    if (entry.kind === 'schedule') return { ...entry, text: '' };
    if (entry.kind === 'scope') return { ...entry, text: doc.scope };
    if (entry.kind === 'general-standard') return { ...entry, text: draft.generalStandardOverrides?.[entry.id] ?? generalStandardDefaultText(entry.sectionIndex!) };
    if (entry.kind === 'committed-value') return { ...entry, text: Number(doc.value) > 0 ? `${fmtMoney(Number(doc.value))} ${currency}` : 'No Contract Spend' };
    if (entry.kind === 'payment-terms') return { ...entry, text: doc.paymentTermsClause ?? DEFAULT_PAYMENT_TERMS_CLAUSE };
    if (entry.kind === 'pricing-table') return { ...entry, text: `${doc.pricingVolume?.columns.map(column => column.label).join(' · ') ?? ''} ${doc.pricingVolume?.rows.map(row => row.join(' · ')).join(' ') ?? ''}` };
    if (entry.kind === 'rebate-terms') return { ...entry, text: rebatePreviewText };
    if (entry.clause?.id === 'term-conditions' || ['auto-renewal', 'term & renewal'].includes(entry.name.trim().toLowerCase())) return { ...entry, text: termClauseText(draft) };
    return { ...entry, text: entry.clause?.text ?? '' };
  });
  const previewClauseNumbers = new Map(previewClauseEntries.filter(entry => !['schedule', 'sample-sow', 'commercial-divider', 'general-standard-divider', 'sow-section'].includes(entry.kind) && !(isStandardMsa && entry.kind === 'scope')).map((entry, index) => [entry.id, index + 1]));
  const clauseNumberBadge = (value: number | undefined) => <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 font-sans text-[10px] font-semibold tabular-nums text-muted-foreground">{value ?? '—'}</span>;
  const contractPages = (((approvalOnly || draft.origin === 'No contract') && step === 'terms') || step === 'type') ? [[]] : paginatePreviewClauses(previewClauseEntries, firstPageCapacity);
  const parentAgreementRecords: { id: string; title: string; type: ContractType; stage: string }[] = [
    ...CONTRACTS.filter(c => !['Request', 'Authoring'].includes(c.stage)).map(c => ({ id: c.id, title: c.title, type: c.type, stage: c.stage })),
    ...drafts.filter(item => item.id !== draft.id).map(item => ({
      id: item.id,
      title: item.title,
      type: (TEMPLATES.find(template => template.id === item.templateId)?.type ?? 'MSA') as ContractType,
      stage: item.status,
    })),
  ];
  const parentAgreements = [...new Map(parentAgreementRecords
    .filter(c => type !== 'SOW' || c.type === 'MSA' && ['Active', 'Renewal'].includes(c.stage))
    .map(contract => [contract.id, contract])).values()];
  // Keep a preselected parent visible even if it no longer matches the current type filter.
  if (draft.parentId && !parentAgreements.some(contract => contract.id === draft.parentId)) {
    const selectedParent = CONTRACTS.find(contract => contract.id === draft.parentId)
      ?? drafts.find(item => item.id === draft.parentId);
    if (selectedParent) parentAgreements.unshift('type' in selectedParent
      ? { id: selectedParent.id, title: selectedParent.title, type: selectedParent.type, stage: selectedParent.stage }
      : { id: selectedParent.id, title: selectedParent.title, type: (TEMPLATES.find(template => template.id === selectedParent.templateId)?.type ?? 'MSA') as ContractType, stage: selectedParent.status });
  }
  const requiresParentAgreement = ['SOW', 'Amendment', 'Order Form'].includes(type);
  const parentAgreementAtTop = ['SOW', 'Amendment'].includes(type);
  const parentAgreementField = <div className="text-sm font-medium sm:col-span-2">Parent agreement{requiresParentAgreement && <RequiredDot />}<SearchSelect ariaLabel="Parent agreement" placeholder="Search agreements…" className={field} value={draft.parentId} emptyLabel="No parent agreement" options={[{ value: '', label: 'None' }, ...parentAgreements.map(c => ({ value: c.id, label: `${c.id} · ${c.title}` }))]} onChange={selectParentAgreement} /></div>;
  const unavailable = !!requestId && !intake;
  const isNoContract = approvalOnly || draft.origin === 'No contract';
  const complianceTaskApplicable = isCommercial(type) || isNoContract;
  const applicableComplianceQuestions = COMPLIANCE_QUESTIONS.filter(question=>isComplianceQuestionApplicable(question.id,{zone:draft.zone??'',country:draft.country??''}));
  const riskTaskApplicable = isCommercial(type) && isRiskAssessmentApplicable({subcategory:draft.subcategory??'',collaborationModel:draft.collaborationModel??'',valueUsd:dagSpendUsd});
  const complianceTask = { id: 'compliance' as const, title: 'Template & Compliance Questions', hint: 'Answer applicable template questions that can trigger additional DAG reviews.' };
  const riskTask = { id: 'risk' as const, title: 'Risk Assessment Questions', hint: 'Complete the commodity risk assessment required for this category, spend and collaboration model.' };
  const directAssessmentTask = { id: 'direct-assessment' as const, title: 'Direct Procurement Assessment', hint: 'Complete the Pelotas 1 commercial assessment for this direct procurement contract.' };
  const supportingTask = { id: 'supporting' as const, title: 'Supporting documents', hint: 'Attach Project Evidence and any other material that supports this request.' };
  const visibleSteps = isNoContract
    ? [{ ...STEPS[0], title: 'Project details', hint: 'Describe the deal, project, purpose and timing.' }, { ...STEPS[1], title: 'Spend & timing', hint: 'Record the approved value and payment expectations.' }, supportingTask]
    : [STEPS[0], supportingTask, STEPS[2]];
  const questionTasks = [...(complianceTaskApplicable?[complianceTask]:[]), ...(riskTaskApplicable?[riskTask]:[])];
  const supportingOnly = visibleSteps.filter(task=>task.id==='supporting');
  const authoringTasks = isNoContract
    ? [...visibleSteps.filter(task=>task.id!=='supporting'), ...questionTasks, ...supportingOnly]
    : [STEPS[0], STEPS[2], STEPS[3], ...questionTasks, ...(isDirectProcurement ? [directAssessmentTask] : []), ...supportingOnly];
  const taskList = [...authoringTasks, { id:'approvals' as const, title:'DAG and Signature', hint:isNoContract?'Start project and spend approvals without a contract.':'Start DAG approvals and complete required signatures.' }];
  const nextTaskAfterDone = taskList[taskList.findIndex(task => task.id === step) + 1];
  const stepIndex = taskList.findIndex(s => s.id === step);
  function commitTaskEdits(nextTask?: PendingTaskChange, resetImpacts?: DagResetImpact[]) {
    const taskTitle = taskList.find(task => task.id === step)?.title ?? 'Current task';
    const baseline = draftAtOpen.current;
    const saved = taskEditsPending ? saveDraftVersion(draft, resetImpacts ? `Saved ${taskTitle} · DAG withdrawn` : `Saved ${taskTitle}`) : draft;
    saveDraft(saved);
    setDraft(saved);
    draftAtOpen.current = saved;
    if (resetImpacts?.length && currentApproval) {
      if (currentPacket && ['Ready to send','Awaiting signatures','Declined'].includes(currentPacket.status)) saveSignaturePacket(voidSignaturePacket(currentPacket,'Signature packet voided because the DAG round was withdrawn after material contract changes.'));
      saveApproval(restartDagApproval(currentApproval, saved, resetImpacts));
      toast.success('Changes saved · DAG withdrawn and new round started');
    } else {
      if (taskEditsPending && currentApproval) saveApproval(refreshApprovalWithoutReset(currentApproval,saved,baseline));
      toast.success(taskEditsPending ? `${taskTitle} changes saved` : 'All changes saved');
    }
    setPendingDagResetSave(null);
    setDoneCelebration(true);
    document.querySelector<HTMLElement>('[data-authoring-scroll]')?.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    window.setTimeout(() => setDoneCelebration(false), 900);
    if (!nextTask) setDonePopoverOpen(true);
    if (nextTask) {
      setPendingTaskChange(null);
      goToStep(nextTask.next, nextTask.clauseId, nextTask.editSelected, true);
    }
  }
  function requestTaskSave(nextTask?: PendingTaskChange) {
    const supplierRound = currentNegotiation?.supplierReview;
    const contractVersionChanged=JSON.stringify(draftContent(draft))!==JSON.stringify(draftContent(draftAtOpen.current));
    if (taskEditsPending && contractVersionChanged && supplierRound?.inviteActive && !supplierRound.closed) {
      setPendingRedliningNextTask(nextTask);
      setRestartSupplierRedliningOpen(true);
      return;
    }
    if (currentApproval && ['In review', 'Changes requested', 'Approved', 'Ready for signature'].includes(currentApproval.status)) {
      const impacts = dagResetImpacts(draftAtOpen.current, draft);
      if (impacts.length) {
        if (currentPacket?.status==='Executed' || currentPacket?.signers.some(signer=>signer.status==='Signed')) {
          const baseline=draftAtOpen.current;
          setDraft(baseline);saveDraft(baseline);setPendingTaskChange(null);
          toast.error('This contract has already been signed. Start an amendment to change its approved terms.');
          return;
        }
        if (nextTask) setPendingTaskChange(null);
        setPendingDagResetSave({ impacts, ...(nextTask ? { nextTask } : {}) });
        return;
      }
    }
    commitTaskEdits(nextTask);
  }
  function confirmSupplierRedliningRestart() {
    const nextTask = pendingRedliningNextTask;
    const baseline = draftAtOpen.current;
    const resetImpacts = currentApproval ? dagResetImpacts(baseline, draft) : [];
    const saved = saveDraftVersion(draft, 'Contract changes after supplier redlining started');
    const nextDraft = { ...saved, status: 'Negotiation' as const, activity: [`New contract version v${saved.versions.length} saved; supplier redlining round ${currentNegotiation?.supplierReview?.round ?? 1} superseded · resend required`, ...saved.activity] };
    const previousReview = currentNegotiation?.supplierReview;
    if (currentNegotiation && previousReview) {
      const archivedReview: SupplierReviewState = {
        ...previousReview,
        inviteActive: false,
        closed: true,
        phase: 'Buyer review',
        changes: previousReview.changes.map(change => change.round === previousReview.round && !['Accepted', 'Rejected', 'Confirmed', 'Superseded'].includes(change.status) ? { ...change, status: 'Superseded' } : change),
        activity: [`Round ${previousReview.round} superseded by buyer contract edits; send v${saved.versions.length} to resume redlining`, ...previousReview.activity],
      };
      saveNegotiation({ ...currentNegotiation, title: nextDraft.title, supplier: nextDraft.supplier, status: 'Buyer review', supplierReview: archivedReview, activity: [`Buyer updated the draft after supplier redlining started · v${saved.versions.length}`, ...currentNegotiation.activity] });
    }
    if (currentApproval && resetImpacts.length) {
      if (currentPacket?.status==='Executed' || currentPacket?.signers.some(signer=>signer.status==='Signed')) {
        setRestartSupplierRedliningOpen(false);setPendingRedliningNextTask(undefined);setPendingTaskChange(null);setDraft(baseline);saveDraft(baseline);
        toast.error('This contract has already been signed. Start an amendment to change its approved terms.');
        return;
      }
      if (currentPacket && ['Ready to send','Awaiting signatures','Declined'].includes(currentPacket.status)) saveSignaturePacket(voidSignaturePacket(currentPacket,'Signature packet voided because contract changes required a new DAG approval.'));
      saveApproval(restartDagApproval(currentApproval, nextDraft, resetImpacts));
    } else if (currentApproval) saveApproval(refreshApprovalWithoutReset(currentApproval, nextDraft, baseline));
    saveDraft(nextDraft);
    setDraft(nextDraft);
    draftAtOpen.current = nextDraft;
    setRestartSupplierRedliningOpen(false);
    setPendingRedliningNextTask(undefined);
    setPendingTaskChange(null);
    toast.success(`Saved v${saved.versions.length} · send the new version to the supplier`);
    if (nextTask) { setPendingTaskChange(null); goToStep(nextTask.next, nextTask.clauseId, nextTask.editSelected, true); }
  }
  function saveTaskEdits() {
    requestTaskSave();
  }
  function confirmDagResetSave() {
    if (!pendingDagResetSave) return;
    commitTaskEdits(pendingDagResetSave.nextTask, pendingDagResetSave.impacts);
  }
  function resolveTaskChange(decision: 'save' | 'discard' | 'stay') {
    if (!pendingTaskChange || decision === 'stay') { setPendingTaskChange(null); return; }
    const nextTask = pendingTaskChange;
    if (decision === 'save') {
      requestTaskSave(nextTask);
      return;
    } else {
      const baseline = draftAtOpen.current;
      setDraft(baseline);
      saveDraft(baseline);
    }
    setPendingTaskChange(null);
    goToStep(nextTask.next, nextTask.clauseId, nextTask.editSelected, true);
  }
  const clauseSequence = orderedClauseEntries.filter(entry => !['schedule', 'committed-value', 'sample-sow', 'commercial-divider', 'general-standard-divider'].includes(entry.kind)).map(entry => entry.id);
  const allClausesReviewed = clauseSequence.every(id => reviewedClauseIds.has(id));
  const todayDate = new Date().toISOString().slice(0,10);
  const maxFutureDate = endDateAfterMonths(todayDate,600);
  const endDateLimit = (draft.start ? [endDateAfterMonths(draft.start,600),maxFutureDate].sort()[0] : maxFutureDate) ?? maxFutureDate;
  const effectiveDateTooFar = Boolean(draft.start&&draft.start>endDateAfterMonths(todayDate,120));
  const endDateTooLong = Boolean(draft.termType !== 'Perpetual' && draft.start && draft.end && draft.end > endDateAfterMonths(draft.start, 120));
  const matchingDuration = [12, 24, 36].find(months => draft.start && draft.end === endDateAfterMonths(draft.start, months));
  const isCustomDuration = customDuration || Boolean(draft.end && draft.start && !matchingDuration);
  const durationPillValue = isCustomDuration ? 'custom' : (matchingDuration ?? selectedDurationMonths)?.toString() ?? '';
  const durationOptions = <PillFilterGroup ariaLabel="Set contract duration" size="small" className="mt-2 min-h-10 items-start" value={durationPillValue} options={[{value:'12',label:'12 months'},{value:'24',label:'24 months'},{value:'36',label:'36 months'},{value:'custom',label:'Custom',icon:<Pencil className="size-3"/>}]} onValueChange={selected=>{if(selected==='custom'){setCustomDuration(true);setSelectedDurationMonths(null);if(!draft.end&&draft.start)update({end:endDateAfterMonths(draft.start,12)});}else{const months=Number(selected);setCustomDuration(false);setSelectedDurationMonths(months);update({end:draft.start?endDateAfterMonths(draft.start,months):''});}}}/>;
  const dateRangeValid = Boolean(draft.start && draft.start<=maxFutureDate && (draft.termType === 'Perpetual' || draft.end && draft.end > draft.start && draft.end <= endDateLimit) && (!draft.requiredSignatureDate || draft.requiredSignatureDate <= draft.start));
  const businessContextRequired = PROCUREMENT_CATEGORY_PACKAGES.some(item => item.family === 'Indirects' && item.package === draft.category);
  const stepDone: Record<StepId, boolean> = {
    type: !!draft.title.trim() && ((draft.sapOutlineAgreement??true) ? !!draft.supplier : !!draft.parentSupplier) && (!businessContextRequired || !!draft.businessNeed?.trim() && Boolean(draft.businessOwners?.length || (draft.businessOwnerName && draft.businessOwnerEmail))) && legalEntityValues.length > 0 && !!draft.owner && !!draft.category && !!draft.subcategory && !!draft.zone && dateRangeValid && (!commercial || Boolean(draft.spendReviewed) && (Number(draft.value.replace(/,/g,'')) <= 0 || Boolean(draft.valueBasis))) && (!['SOW', 'Amendment'].includes(type) || !!draft.parentId),
    terms: dateRangeValid && (!commercial || Number(draft.value) >= 0),
    clauses: Boolean(clausePlainText(draft.scope).trim()) && allClausesReviewed && (!commercial || (!!draft.paymentDays.trim() && Boolean(draft.paymentTermMethod) && Boolean(draft.paymentRunFrequency))),
    legal: !legalReviewRequired || legalOk || Boolean(draft.legalPreReviewSkipped),
    review: (supplierReviewSkipped || Boolean(draft.supplierReviewSkipped) || Boolean(draft.supplierPreReviewApproved) || negotiations.find(item=>item.id===draft.id)?.status === 'Agreed') && (!draft.businessOwnerReviewSelected || Boolean(draft.businessOwnerReviewCompleted) || Boolean(draft.supplierReviewers?.some(person=>person.role==='Business owner'&&person.status==='Submitted'))),
    supporting: Boolean(draft.supportingDocuments?.some(document=>document.category==='Project Evidence'||document.category==='Negotiation deck')),
    compliance: !complianceTaskApplicable || applicableComplianceQuestions.every(question=>Boolean(effectiveComplianceAnswer(question.id))),
    risk: !riskTaskApplicable || RISK_MANAGEMENT_QUESTIONS.every((_,index)=>Boolean(effectiveRiskAnswer(index))),
    'direct-assessment': directAssessmentComplete,
    approvals: false,
  };
  const currentApproval = approvals.find(record => record.id === draft.id && !record.workflowWithdrawal);
  const dagRoute = resolveDagApprovalRoles({category:draft.category??'',subcategory:draft.subcategory??'',zone:draft.zone??'',country:draft.country??'',collaborationModel:draft.collaborationModel??'',valueUsd:dagSpendUsd,paymentDays:draft.paymentDays,contractEntity:[...(draft.legalEntities??[]),draft.entity].filter(Boolean).join(', '),hierarchicalType:type==='MSA'?'Master Agreement':type,templateAnswers:draft.templateQuestionAnswers??templateAnswers,approvalQuestions:{dataPrivacy:effectiveComplianceAnswer('data-privacy-relevant'), 'touch-point-vendor':effectiveComplianceAnswer('touch-point-vendor'), 'agro-annual-pricing-policy':effectiveComplianceAnswer('agro-annual-pricing-policy')}});
  const paymentExceptionApplies=dagRoute.ruleIds.includes('Payment term exception (VP Procurement)');
  const requiredDagStages = dagRoute.stages.map(stage=>({...stage,roles:stage.roles.filter(role=>!isNoContract||!role.toLocaleLowerCase().includes('legal'))})).filter(stage=>stage.roles.length>0);
  const requiredDagRoles = [...new Set(requiredDagStages.flatMap(stage=>stage.roles))];
  const firstDagApprovalStep = requiredDagStages[0]?.step;
  const dagApproverScope = `${(draft.category || 'uncategorized').trim().toLowerCase()}::${(draft.zone || 'unassigned').trim().toLowerCase()}`;
  const scopedDagApprovers = [...(dagApproverDirectory[dagApproverScope] ?? []).filter(person=>person.role!=='Legal'||person.email!==''), DEFAULT_DAG_LEGAL_APPROVER];
  const platformDagApprovers = [...new Map([...PLATFORM_APPROVER_USERS,...invitedPlatformUsers,...scopedDagApprovers].map(person=>[person.email.toLowerCase(),{name:person.name,email:person.email}])).values()];
  const implementationTeam = implementationTeamForZone(draft.zone);
  const implementationTeamOptions = [...new Set([...implementationTeam, ...platformDagApprovers].map(person => implementationTeamOption(person)))];
  const implementationTeamDefault = implementationTeam.map(implementationTeamOption);
  const implementationTeamSelected = draft.implementationTeamMembers ?? implementationTeamDefault;
  const implementationSharingEnabled = isGpoCollaboration(draft.collaborationModel) && draft.implementationTeamShared !== false;
  const businessOwnerEntries = draft.businessOwners ?? (draft.businessOwnerName && draft.businessOwnerEmail ? [{name:draft.businessOwnerName,email:draft.businessOwnerEmail,reviewSelected:Boolean(draft.businessOwnerReviewSelected)}] : []);
  useEffect(() => { setSelectedDagApprovers(scopedDagApprovers.map(dagApproverKey)); }, [dagApproverScope]);
  function toggleDagApprover(person: DagApprover, selected: boolean) {
    const id = dagApproverKey(person);
    setSelectedDagApprovers(items => selected ? [...new Set([...items,id])] : items.filter(item=>item!==id));
  }
  function addDagApprover(user: {name:string;email:string}, role: DagApproverRole, invited = false) {
    const person: DagApprover = {...user,name:user.name.trim(),email:user.email.trim(),role};
    if (!person.name || !person.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(person.email)) { toast.error('Enter a valid work email address.'); return false; }
    const current = dagApproverDirectory[dagApproverScope] ?? [];
    const next = [...current.filter(item=>item.role!==role||item.email.toLowerCase()!==person.email.toLowerCase()), person];
    const directory = {...dagApproverDirectory,[dagApproverScope]:next};
    setDagApproverDirectory(directory);
    localStorage.setItem('connect-dag-approver-suggestions-v1',JSON.stringify(directory));
    setSelectedDagApprovers(items=>[...new Set([...items,dagApproverKey(person)])]);
    toast.success(invited?`Access invite prepared for ${person.email}. This prototype does not send email.`:'Approver added for this category and zone.');
    return true;
  }
  function createApproverAccess(role: DagApproverRole, inviteValue: string) {
    const email=inviteValue.trim();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){toast.error('Enter a valid email address to create access.');return false;}
    const localPart=email.split('@')[0]??'New approver';
    const name=localPart.split(/[._+-]+/).filter(Boolean).map(part=>part[0]?.toUpperCase()+part.slice(1)).join(' ')||email;
    const invite={name,email};
    const users=[...invitedPlatformUsers.filter(user=>user.email.toLowerCase()!==email.toLowerCase()),invite];
    setInvitedPlatformUsers(users);localStorage.setItem('connect-platform-invited-users-v1',JSON.stringify(users));
    return addDagApprover({name,email},role,true);
  }
  function setBusinessOwner(user:{name:string;email:string},invite=false) {
    const current = draft.businessOwners ?? (draft.businessOwnerName && draft.businessOwnerEmail ? [{name:draft.businessOwnerName,email:draft.businessOwnerEmail,reviewSelected:Boolean(draft.businessOwnerReviewSelected)}] : []);
    const existing = current.find(owner=>owner.email.toLowerCase()===user.email.toLowerCase());
    const next = existing ? current.map(owner=>owner.email.toLowerCase()===user.email.toLowerCase()?{...owner,reviewSelected:invite||Boolean(owner.reviewSelected)}:owner) : [...current,{...user,reviewSelected:invite}];
    update({businessOwners:next,...(next[0]?{businessOwnerName:next[0].name,businessOwnerEmail:next[0].email}:{}),businessOwnerReviewSelected:next.some(owner=>owner.reviewSelected)});
    if(invite)toast.success(`Business owner invited to comment on the shared contract · simulated`);
  }
  function createBusinessOwnerAccess(inviteValue:string,inviteToComment=true,externalAccessAcknowledged=false) {
    const email=inviteValue.trim();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){toast.error('Enter a valid work email address.');return false;}
    const localPart=email.split('@')[0]??'Business owner';
    const name=localPart.split(/[._+-]+/).filter(Boolean).map(part=>part[0]?.toUpperCase()+part.slice(1)).join(' ')||email;
    const isExternal=!email.toLowerCase().endsWith('@ab-inbev.com');
    if(isExternal&&!externalAccessAcknowledged){setExternalBusinessOwnerInvite(email);return false;}
    if(isExternal){setBusinessOwner({name,email},false);toast.info('Contact added without platform access. Open an access request before inviting this external collaborator.');return true;}
    const users=[...invitedPlatformUsers.filter(user=>user.email.toLowerCase()!==email.toLowerCase()),{name,email}];
    setInvitedPlatformUsers(users);localStorage.setItem('connect-platform-invited-users-v1',JSON.stringify(users));
    setBusinessOwner({name,email},inviteToComment);return true;
  }
  const selectedDagPeople = scopedDagApprovers.filter(person=>selectedDagApprovers.includes(dagApproverKey(person)));
  const missingDagRoles = requiredDagRoles.filter(role=>!selectedDagPeople.some(person=>person.role===role));
  const currentPacket = signaturePackets.filter(packet=>packet.contractId===draft.id&&packet.status!=='Voided').at(-1);
  const approvalTaskDone = Boolean(currentApproval && ['Approved','Ready for signature'].includes(currentApproval.status) && currentApproval.reviewers.length > 0 && currentApproval.reviewers.every(reviewer=>reviewer.status==='Approved') && (currentApproval.approvalOnly || currentPacket?.status==='Executed'));
  stepDone.approvals = approvalTaskDone;
  const missingLegalQuestionIds: string[] = templateQuestions.filter(question=>question.required&&questionVisible(question)&&!templateAnswers[question.id]?.trim()).map(question=>question.id);
  const missingComplianceQuestionIds: string[] = applicableComplianceQuestions.filter(question=>!effectiveComplianceAnswer(question.id)).map(question=>question.id);
  const missingRiskQuestionIndexes = RISK_MANAGEMENT_QUESTIONS.map((_,index)=>index).filter(index=>!effectiveRiskAnswer(index));
  const allDagRequirements = [
    { id:'name', label:'Contract name', step:'type' as StepId, missing:!draft.title.trim()||draft.title.trim().toLowerCase()==='new contract' },
    ...(type==='NDA'?[{id:'nda-direction',label:'NDA disclosure direction',step:'type' as StepId,missing:!draft.ndaDirection}]:[]),
    ...(draft.otherGoverningLaw?[{id:'other-law',label:'Other governing law',step:'type' as StepId,missing:!draft.law.trim()||draft.law==='Other'}]:[]),
    ...((draft.sapOutlineAgreement??true) ? [{ id:'supplier', label:'Supplier', step:'type' as StepId, missing:!draft.supplier }] : [{ id:'parent-supplier', label:'Parent supplier / group', step:'type' as StepId, missing:!draft.parentSupplier }]),
    { id:'category', label:'Category and subcategory', step:'type' as StepId, missing:!draft.category||!draft.subcategory },
    { id:'zone', label:'Zone', step:'type' as StepId, missing:!draft.zone },
    { id:'collaboration-model', label:'Collaboration Model', step:'type' as StepId, missing:!draft.collaborationModel },
    { id:'entity', label:'Buyer legal entity', step:'type' as StepId, missing:!(draft.legalEntities?.length ?? (draft.entity?1:0)) },
    { id:'scope', label:'Scope & Deliverables', step:'clauses' as StepId, missing:!clausePlainText(draft.scope).trim() },
    { id:'term', label:'Effective and end dates', step:'type' as StepId, missing:!dateRangeValid },
    ...(commercial ? [
      { id:'value', label:'Review Contract Spend', step:(isNoContract?'terms':'type') as StepId, missing:!draft.spendReviewed },
      ...(Number(draft.value.replace(/,/g,''))>0?[{id:'value-basis',label:'Annual or total contract value',step:(isNoContract?'terms':'type') as StepId,missing:!draft.valueBasis}]:[]),
      { id:'payment', label:'Payment term', step:(isNoContract?'terms':'clauses') as StepId, missing:!draft.paymentDays.trim()||!Number.isInteger(Number(draft.paymentDays))||Number(draft.paymentDays)<0||Number(draft.paymentDays)===0&&!paymentExceptionApplies },
      { id:'payment-basis', label:'Payment due date basis', step:(isNoContract?'terms':'clauses') as StepId, missing:!draft.paymentTermMethod },
      { id:'payment-run', label:'Payment run frequency', step:(isNoContract?'terms':'clauses') as StepId, missing:!draft.paymentRunFrequency },
    ] : []),
    ...(draft.requiredSignatureDate && draft.start && draft.requiredSignatureDate > draft.start ? [{id:'signature-date',label:'Required signature date',step:'type' as StepId,missing:true}] : []),
    ...(['SOW','Amendment'].includes(type)?[{id:'parent',label:'Parent agreement',step:'type' as StepId,missing:!draft.parentId}]:[]),
    ...(businessContextRequired ? [
      {id:'business-need',label:'Business description',step:'type' as StepId,missing:!draft.businessNeed?.trim()},
      {id:'business-owner',label:'Business owner',step:'type' as StepId,missing:!(draft.businessOwners?.length || draft.businessOwnerName&&draft.businessOwnerEmail)},
    ] : []),
    ...(templateQuestions.some(question=>question.required&&questionVisible(question))?[{id:'legal-questions',label:'Legal questions',step:'type' as StepId,missing:missingLegalQuestionIds.length>0}]:[]),
    ...(complianceTaskApplicable&&applicableComplianceQuestions.length?[{id:'compliance-questions',label:'Compliance questions',step:'compliance' as StepId,missing:missingComplianceQuestionIds.length>0}]:[]),
    ...(riskTaskApplicable&&RISK_MANAGEMENT_QUESTIONS.length?[{id:'risk-questions',label:'Risk Assessment Questions',step:'risk' as StepId,missing:missingRiskQuestionIndexes.length>0}]:[]),
    ...(isDirectProcurement?[{id:'direct-assessment',label:'Direct Procurement Assessment',step:'direct-assessment' as StepId,missing:!directAssessmentComplete}]:[]),
    { id:'project-evidence', label:'Project Evidence', step:'supporting' as StepId, missing:!draft.supportingDocuments?.some(document=>document.category==='Project Evidence'||document.category==='Negotiation deck') },
  ];
  const requestApprovalRequirements = allDagRequirements.filter(requirement=>requirement.missing);
  const missingDagDetails = requestApprovalRequirements.filter(requirement=>requirement.id!=='project-evidence');
  const dagEvidenceReady = !requestApprovalRequirements.some(requirement=>requirement.id==='project-evidence');
  const dagReadyRequirements = allDagRequirements.length - requestApprovalRequirements.length;
  const dagFieldError = (id:string) => {
    const missing = requestApprovalRequirements.some(requirement=>requirement.id===id)
      || (id.startsWith('question-')&&missingLegalQuestionIds.includes(id.slice(9)))
      || (id.startsWith('compliance-')&&missingComplianceQuestionIds.includes(id.slice(11)))
      || (id.startsWith('risk-')&&missingRiskQuestionIndexes.includes(Number(id.slice(5))-1));
    return dagValidationAttempted&&missing ? 'rounded-sm bg-unfavorable-soft/40 outline outline-1 outline-unfavorable/70 outline-offset-2' : '';
  };
  const focusDagRequirement=(requirement:{id:string;step:StepId})=>{
    goToStep(requirement.step);
    if(['clauses','terms'].includes(requirement.step)&&['value','value-basis','payment','payment-basis','payment-run'].includes(requirement.id)){
      const clauseId=requirement.id.startsWith('value')?'committed-value':'payment-terms';
      if(requirement.step==='clauses'){setFocusClause(clauseId);setEditingClause(clauseId);}
    }
    window.setTimeout(()=>{
      let selector:string;
      if(requirement.id==='legal-questions'){
        const firstMissing=missingLegalQuestionIds[0];
        selector=firstMissing?`[data-dag-field="question-${firstMissing}"]`:'[data-form-section="legal-template-questions"]';
      }else if(requirement.id==='compliance-questions'){
        const firstMissing=missingComplianceQuestionIds[0];
        selector=firstMissing?`[data-compliance-question="${firstMissing}"] button`:'[data-form-section="compliance-questions"]';
      }else if(requirement.id==='risk-questions'){
        const firstMissing=missingRiskQuestionIndexes[0];
        selector=firstMissing!==undefined?`[data-risk-question="risk-${firstMissing+1}"] button`:'[data-form-section="risk-questions"]';
      }else if(requirement.id==='other-law')selector='[aria-label="Other governing law"]';
      else if(requirement.id==='nda-direction')selector='[data-dag-field="nda-direction"] button';
      else if(requirement.id==='scope')selector='[data-form-section="scope"]';
      else if(requirement.id==='parent-supplier')selector='[data-dag-field="parent-supplier"] button';
      else if(requirement.id==='supplier')selector='[data-dag-field="supplier"] button';
      else if(requirement.id==='business-owner')selector='[data-dag-field="business-owner"] button';
      else if(requirement.id==='business-need')selector='[data-dag-field="business-need"] textarea';
      else if(requirement.id==='value')selector='input[aria-label="Contract Spend"]';
      else if(requirement.id==='value-basis')selector='[data-value-basis="Annual value"]';
      else if(requirement.id==='collaboration-model')selector='[data-collaboration-model]';
      else if(requirement.id==='payment-basis')selector='[data-payment-term-method="Net"]';
      else if(requirement.id==='payment-run')selector='[data-payment-run-trigger]';
      else if(requirement.id==='project-evidence')selector='[data-form-section="supporting-documents"]';
      else selector=`[data-dag-field="${requirement.id}"] input`;
      const target=document.querySelector<HTMLElement>(selector);
      target?.scrollIntoView({behavior:'smooth',block:'center'});
      target?.focus();
    },160);
  };
  const notProvidedYet = 'Not provided yet';
  const requestFieldValue = (value:string|number|null|undefined, empty=notProvidedYet) => String(value??'').trim() || empty;
  const requestPricingRows = draft.pricingVolume?.rows.map(row=>row.map((cell,index)=>`${draft.pricingVolume?.columns[index]?.label??`Column ${index+1}`}: ${requestFieldValue(cell)}`).join(' · ')).filter(row=>row.split(' · ').some(cell=>!cell.endsWith(`: ${notProvidedYet}`))) ?? [];
  const requestPricingTable = !draft.pricingVolume ? 'Not added yet' : requestPricingRows.length ? `Added · ${requestPricingRows.join(' | ')}` : 'Added · no line items provided yet';
  const requestSupportingFiles = draft.supportingDocuments?.filter(file=>file.category!=='Project Evidence'&&file.category!=='Negotiation deck').map(file=>`${file.category}: ${file.name}`).join(' · ') || notProvidedYet;
  const requestPreviewFields:ApprovalRequestField[] = [
    {section:'Contract setup',label:'Agreement type',value:isNoContract?'Deal approval · no contract':requestFieldValue(template?.name??type)},
    {section:'Contract setup',label:'Contract name',value:requestFieldValue(draft.title==='New contract'?'':draft.title)},
    {section:'Contract setup',label:'Supplier',value:requestFieldValue(draft.supplier)},
    {section:'Contract setup',label:'Category',value:requestFieldValue(draft.category)},
    {section:'Contract setup',label:'Subcategory',value:requestFieldValue(draft.subcategory)},
    {section:'Contract setup',label:'Zone',value:requestFieldValue(draft.zone)},
    {section:'Contract setup',label:'Country (optional)',value:requestFieldValue(draft.country)},
    {section:'Contract setup',label:'Collaboration Model',value:requestFieldValue(draft.collaborationModel)},
    {section:'Contract setup',label:'Buyer legal entities',value:requestFieldValue(draft.legalEntities?.join(', ')||draft.entity)},
    {section:'Contract setup',label:'Contract owner',value:requestFieldValue(draft.owner)},
    {section:'Contract setup',label:'Additional editors (optional)',value:requestFieldValue(draft.contractEditors?.join(', '))},
    {section:'Contract setup',label:'Parent agreement',value:requiresParentAgreement?requestFieldValue(draft.parentId):'Not applicable'},
    {section:'Contract setup',label:'Parent supplier / group (optional)',value:requestFieldValue(draft.parentSupplier)},
    {section:'Contract setup',label:'Effective date',value:requestFieldValue(draft.start)},
    {section:'Contract setup',label:'End date',value:requestFieldValue(draft.end)},
    {section:'Contract setup',label:'Required signature date (optional)',value:requestFieldValue(draft.requiredSignatureDate)},
    {section:'Contract setup',label:'Document source',value:draft.origin==='No contract'?'No contract':draft.origin==='Supplier paper'?'Supplier paper':'Our paper'},
    {section:'Contract setup',label:'Why does the business need this agreement?',value:requestFieldValue(draft.businessNeed)},
    {section:'Contract setup',label:'Business owner',value:businessOwnerEntries.length?businessOwnerEntries.map(owner=>`${owner.name}${owner.email?` · ${owner.email}`:''}`).join(', '):notProvidedYet},
    {section:'Supporting documents',label:'Project Evidence',value:requestFieldValue(draft.supportingDocuments?.filter(file=>file.category==='Project Evidence'||file.category==='Negotiation deck').map(file=>file.name).join(', '))},
    {section:'Supporting documents',label:'Other supporting documents',value:requestSupportingFiles},
    ...(templateApplies?templateQuestions.filter(question=>questionVisible(question)).map(question=>({section:'Contract setup',label:question.label,value:requestFieldValue(templateAnswers[question.id])})):[]),
    {section:'Commercial terms',label:'Contract Spend',value:commercial?(Number(draft.value)>0?`${currency} ${fmtAmount(draft.value)} · ${valueBasisLabel||'basis not selected'} · ≈ USD ${fmtMoney(dagSpendUsd)}`:'No Contract Spend'):'Not applicable'},
    {section:'Commercial terms',label:'Payment run frequency',value:commercial?requestFieldValue(draft.paymentRunFrequency):'Not applicable'},
    {section:'Commercial terms',label:'Currency',value:commercial?requestFieldValue(currency):'Not applicable'},
    {section:'Commercial terms',label:'Payment structure',value:commercial?(draft.paymentTiers?.mode==='installments'?'Instalments':draft.paymentTiers?.mode==='early-payment'?'Early-payment discount':'Single term'):'Not applicable'},
    {section:'Commercial terms',label:'Payment terms',value:commercial?requestFieldValue(draft.paymentTiers?paymentTiersText(draft.paymentTiers):draft.paymentDays?`${draft.paymentDays} days`:''): 'Not applicable'},
    {section:'Commercial terms',label:'Termination notice',value:commercial&&draft.terminationNoticeDays?`${draft.terminationNoticeDays} days before expiry · notice by ${displayDate(noticeDeadline(draft.end,draft.terminationNoticeDays))}`:'Not added'},
    {section:'Commercial terms',label:'Rebate clause',value:draft.rebateTerms?`${draft.rebateTerms.rate||'Rate not set'}% · ${draft.rebateTerms.frequency} · threshold ${draft.rebateTerms.threshold||'not set'}`:'Not added'},
    {section:'Commercial terms',label:'Pricing table',value:requestPricingTable},
    {section:'Commercial terms',label:'Governing law',value:requestFieldValue(draft.law)},
    {section:'Contract setup',label:'Will the supplier process personal data?',value:templateAnswers['personal-data']||notProvidedYet},
    ...(isDirectProcurement ? [{section:'Commercial terms',label:'Direct Procurement assessment',value:directAssessmentSummary ? `${directAssessmentProgress.count ? `${directAssessmentProgress.score.toFixed(directAssessmentProgress.score%1?1:0)} / ${directAssessmentProgress.count} scored criteria · ` : ''}${directAssessmentSummary}` : 'Not completed'}] : []),
  ];
  function currentApprovalRequestSummary(): ApprovalRequestSummary {
    return {
      contractType:isNoContract?'Deal approval · no contract attached':template?.name??type,
      supplier:draft.supplier,
      legalEntities:(draft.legalEntities?.length?draft.legalEntities:[draft.entity]).join(', '),
      category:[draft.category,draft.subcategory].filter(Boolean).join(' · ')||notProvidedYet,
      zone:[draft.zone,draft.country].filter(Boolean).join(' · ')||notProvidedYet,
      value:commercial?(Number(draft.value)>0?`${currency} ${fmtAmount(draft.value)}`:'No Contract Spend'):'Not applicable',
      term:`${draft.start} to ${draft.end}`,
      paymentTerms:commercial?requestFieldValue(draft.paymentTiers?paymentTiersText(draft.paymentTiers):draft.paymentDays?`${draft.paymentDays} days`:''):'Not applicable',
      paperType:draft.origin==='Supplier paper'?'Supplier paper':draft.origin==='No contract'?'No contract':'Our paper',
      negotiationDeck:requestFieldValue(draft.supportingDocuments?.filter(file=>file.category==='Project Evidence'||file.category==='Negotiation deck').map(file=>file.name).join(', ')),
      fields:requestPreviewFields,
    };
  }
  function currentApprovalContent(record: ApprovalRecord, saved: AuthoringDraft): ApprovalRecord['content'] {
    if (record.phase==='Request') return undefined;
    const previous = record.content ?? {type:TEMPLATES.find(item=>item.id===saved.templateId)?.type??'MSA',start:saved.start,end:saved.end,currency:saved.currency??'USD',law:saved.law,paymentDays:saved.paymentDays,scope:saved.scope,parentId:saved.parentId,prices:[]};
    const {paymentTiers:_previousPaymentTiers,...base} = previous;
    return {...base,type:TEMPLATES.find(item=>item.id===saved.templateId)?.type??'MSA',start:saved.start,end:saved.end,currency:saved.currency??'USD',law:saved.law,paymentDays:saved.paymentDays,scope:saved.scope,parentId:saved.parentId,...(saved.paymentTiers?{paymentTiers:saved.paymentTiers}:{})};
  }
  function restartDagApproval(record: ApprovalRecord, saved: AuthoringDraft, impacts: DagResetImpact[]): ApprovalRecord {
    const phase = record.phase ?? 'Contract';
    const version = record.version + 1;
    const detail = impacts.map(impact=>impact.label).join(', ');
    const summary = currentApprovalRequestSummary();
    const document = phase === 'Request' ? [] : saved.clauses.map(clause=>({id:clause.id,name:clause.name,text:clausePlainText(clause.text),risk:null}));
    const content = currentApprovalContent(record,saved);
    const {content:_oldContent,legalReleaseReady:_oldLegalReleaseReady,...recordBase}=record;
    const next: ApprovalRecord = {
      ...recordBase,
      title:saved.title,
      supplier:saved.supplier,
      value:saved.noCommittedValue?0:normalizeDagSpendToUsd(Number(String(saved.value).replace(/,/g,''))||0,saved.currency??'USD',saved.valueBasis,saved.start,saved.end),
      entity:(saved.legalEntities?.length?saved.legalEntities:[saved.entity]).join(', '),
      owner:saved.owner,
      status:'In review',
      reason:`Approval round withdrawn after material changes: ${detail}.`,
      version,
      phase,
      ...(phase==='Request'?{requestSummary:summary,approvalBasis:dagApprovalBasis(saved)}:{}),
      ...(phase==='Request'?{legalReleaseReady:false}:_oldLegalReleaseReady!==undefined?{legalReleaseReady:_oldLegalReleaseReady}:{}),
      ...(content?{content}:{}),
      supportingDocuments:saved.supportingDocuments??[],
      document,
      reviewers:record.reviewers.map(reviewer=>({...reviewer,status:'Pending' as const,note:reviewer.role.startsWith('Legal')?'Legal can review this version while supplier redlining remains open.':''})),
      completedAt:undefined,
      signers:[],
      submissions:[...record.submissions,{version,note:`New approval round after withdrawal · changed: ${detail}`,phase,...(phase==='Request'?{requestSummary:summary}:{}),document,...(content?{content}:{})}],
    };
    return approvalEvent(next,saved.owner,'DAG approval withdrawn',`Previous decisions withdrawn for v${version}. Changed: ${detail}.`);
  }
  function refreshApprovalWithoutReset(record: ApprovalRecord, saved: AuthoringDraft, baseline: AuthoringDraft): ApprovalRecord {
    const supplierWasDeferred = record.phase==='Request' && baseline.sapOutlineAgreement===false && !baseline.supplier && Boolean(saved.supplier) && baseline.parentSupplier===saved.parentSupplier;
    const phase = record.phase ?? 'Contract';
    const content = currentApprovalContent(record,saved);
    const {content:_oldContent,...recordBase}=record;
    const updated: ApprovalRecord = {
      ...recordBase,
      title:saved.title,
      supplier:saved.supplier,
      value:saved.noCommittedValue?0:normalizeDagSpendToUsd(Number(String(saved.value).replace(/,/g,''))||0,saved.currency??'USD',saved.valueBasis,saved.start,saved.end),
      entity:(saved.legalEntities?.length?saved.legalEntities:[saved.entity]).join(', '),
      owner:saved.owner,
      ...(phase==='Request'?{requestSummary:currentApprovalRequestSummary(),approvalBasis:dagApprovalBasis(saved)}:{}),
      ...(content?{content}:{}),
      supportingDocuments:saved.supportingDocuments??[],
    };
    return approvalEvent(updated,saved.owner,supplierWasDeferred?'Supplier selected within the approved parent group':'Request details updated · DAG approvals retained',supplierWasDeferred?'The DAG approved the parent supplier group, so selecting a supplier within that group does not change the approved project or spend.':'No DAG reset criteria changed; existing approval decisions remain in place.');
  }
  const validationDestination: StepId = errors.some(error => /spend|value basis|committed value/i.test(error)) ? (isNoContract ? 'terms' : 'type') : errors.some(error => /scope|clause|payment/i.test(error)) ? 'clauses' : errors.some(error => /date|term/i.test(error)) ? 'type' : 'type';
  const validationDestinationTitle = validationDestination === 'terms' ? 'Spend & timing' : validationDestination === 'clauses' ? 'Template Generation' : isNoContract ? 'Project details' : 'Contract setup';
  const validationSummary = (audience: 'Legal' | 'supplier' | 'DAG') => errors.length > 0 && <div role="alert" aria-live="assertive" className="space-y-3 rounded-md border border-unfavorable/30 bg-unfavorable-soft p-4 text-sm">
    <div><p className="font-semibold">{audience === 'Legal' ? 'This draft is not ready to send to Legal.' : audience === 'supplier' ? 'This draft is not ready to send to the supplier.' : 'The DAG packet is not ready to submit.'}</p><p className="mt-1 text-muted-foreground">{audience === 'Legal' ? 'Review the items below, then send the email again.' : audience === 'supplier' ? 'Fix these details or choose a supplier contact, then try again.' : 'Add the required Project Evidence before submitting.'}</p></div>
    <ul className="list-disc space-y-1 pl-5">{errors.map(error => {const fieldId=/supplier contact|contact|email/i.test(error)?'supplier-review':/supplier/i.test(error)?'supplier':/legal entit/i.test(error)?'entity':/category/i.test(error)?'category':/zone/i.test(error)?'zone':/payment/i.test(error)?'payment':/date|term/i.test(error)?'term':/title|name/i.test(error)?'name':/contract spend/i.test(error)?'value':undefined;return <li key={error}>{fieldId?<button type="button" className="text-left underline decoration-dotted underline-offset-2 hover:text-foreground" onClick={()=>{if(fieldId==='supplier-review'){supplierContactsRef.current?.scrollIntoView({behavior:'smooth',block:'center'});return;}goToStep(fieldId==='value'||fieldId==='payment'?'clauses':'type');if(fieldId==='value'||fieldId==='payment'){const id=fieldId==='value'?'committed-value':'payment-terms';setFocusClause(id);setEditingClause(id);}window.setTimeout(()=>{const target=document.querySelector(`[data-dag-field="${fieldId}"]`);target?.scrollIntoView({behavior:'smooth',block:'center'});target?.querySelector<HTMLElement>('input,button,[role="combobox"]')?.focus();},100);}}>{error}</button>:error}</li>;})}</ul>
    {audience !== 'DAG' && <Button type="button" size="sm" variant="tertiary" onClick={() => { if (audience === 'supplier' && errors.some(error => /contact|email/i.test(error))) supplierContactsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); else goToStep(validationDestination); setErrors([]); }}>{audience === 'supplier' && errors.some(error => /contact|email/i.test(error)) ? 'Review supplier contacts' : `Review ${validationDestinationTitle.toLowerCase()}`}</Button>}
  </div>;
  function update(patch: Partial<AuthoringDraft>) {
    const ownerOnlyPatch = Object.keys(patch).length > 0 && Object.keys(patch).every(key => ['businessOwners','businessOwnerName','businessOwnerEmail','businessOwnerReviewSelected'].includes(key));
    const next = withCurrentTermClause({ ...draft, ...patch, status: ownerOnlyPatch ? sharedReviewActive ? 'Negotiation' as const : draft.status : 'Draft' as const });
    if (Object.hasOwn(patch, 'clauses') || Object.hasOwn(patch, 'templateId') || Object.hasOwn(patch, 'origin')) next.legalPreReviewNotRequired = false;
    if (Object.hasOwn(patch, 'entity') && !Object.hasOwn(patch, 'country')) {
      const country = /Brasil/i.test(next.entity) ? 'Brazil' : /Europe/i.test(next.entity) ? 'Germany' : /\(US\)/i.test(next.entity) ? 'United States' : '';
      next.country = country;
      next.zone = country === 'Brazil' ? 'SAZ' : country === 'United States' ? 'NAZ' : country ? 'EUR' : '';
    }
    if (Object.hasOwn(patch, 'category') && !Object.hasOwn(patch, 'subcategory')) next.subcategory = '';
    if (!titleEdited && !Object.hasOwn(patch, 'title') && ['supplier', 'parentSupplier', 'sapOutlineAgreement', 'templateId', 'start', 'end', 'zone'].some(key => Object.hasOwn(patch, key))) {
      next.title = makeContractName(next.supplier, TEMPLATES.find(t => t.id === next.templateId)?.type ?? 'MSA', next.start, next.end, next.zone, next.parentSupplier ?? '', next.sapOutlineAgreement === false);
    }
    setDraft(next);
    saveDraft(next);
    setFindings(null); setErrors([]); setSetupErrors([]);
  }
  function enableLegalTermOption(option: LegalControlledTermType) {
    if (!canConfigureTermOptions || draft.legalEnabledTermOptions?.includes(option)) return;
    const label = option === 'Automatic Renewal' ? 'automatic renewal' : 'perpetual term';
    const next = withCurrentTermClause({
      ...draft,
      legalEnabledTermOptions: [...new Set([...(draft.legalEnabledTermOptions ?? []), option])],
      activity: [`Legal enabled ${label} for this contract`, ...draft.activity],
    });
    setDraft(next);
    saveDraft(next);
    toast.success(`${option === 'Automatic Renewal' ? 'Automatic renewal' : 'Perpetual term'} enabled for this contract`);
  }
  function selectParentAgreement(parentId: string) {
    if (!parentId) { update({ parentId: '' }); return; }
    const saved = drafts.find(item => item.id === parentId);
    const record = CONTRACTS.find(item => item.id === parentId);
    const values: Partial<AuthoringDraft> | undefined = saved ?? (record ? {
      supplier: record.supplier, ...(record.parentSupplier ? { parentSupplier: record.parentSupplier } : {}), entity: record.legalEntity,
      legalEntities: record.legalEntities ?? [record.legalEntity], value: String(record.value), currency: record.currency,
      paymentDays: String(record.paymentTerms), ...(record.paymentTermMethod ? { paymentTermMethod: record.paymentTermMethod } : {}), ...(record.paymentRunFrequency ? { paymentRunFrequency: record.paymentRunFrequency } : {}),
      ...(record.dagValueBasis ? { valueBasis: record.dagValueBasis } : {}), start: record.start, end: record.end, law: record.law,
      category: record.category, subcategory: record.subcategory, ...(record.zone ? { zone: record.zone } : {}), ...(record.country ? { country: record.country } : {}),
      collaborationModel: (record.collaborationModel ?? collaborationModelFor(record.country, record.subcategory)) as AuthoringDraft['collaborationModel'], ...(record.businessNeed ? { businessNeed: record.businessNeed } : {}),
      termType: record.termType, renewalTermMonths: record.renewalTermMonths,
      terminationNoticeDays: String(record.terminationNoticeDays), origin: record.documentOrigin,
    } : undefined);
    const inherited: Partial<AuthoringDraft> = { parentId };
    if (values) {
      for (const key of ['supplier','parentSupplier','entity','legalEntities','value','currency','paymentDays','paymentTermMethod','paymentRunFrequency','valueBasis','start','end','law','category','subcategory','zone','country','collaborationModel','businessNeed','termType','renewalTermMonths','terminationNoticeDays','origin'] as const) {
        const value = values[key];
        if (value !== undefined && value !== '') Object.assign(inherited, { [key]: value });
      }
      if (!values.collaborationModel && values.country && values.subcategory) inherited.collaborationModel = collaborationModelFor(values.country, values.subcategory);
      if (values.businessNeed) inherited.businessNeedManuallyEdited = true;
    }
    update(inherited);
  }
  function selectDocumentSource(origin: AuthoringDraft['origin']) {
    const files=draft.supportingDocuments??[];
    const supplierPaperFile=files.find(file=>file.id.startsWith('supplier-paper-source-'));
    const supportingDocuments=origin==='Supplier paper'?files:files.filter(file=>!file.id.startsWith('supplier-paper-source-'));
    update({origin,...(origin==='No contract'?{supplier:'',supplierToBeSelected:false}:{}),...(origin==='Supplier paper'?{sourceName:supplierPaperFile?.name??''}:supplierPaperFile?{sourceName:''}:{}) ,...(origin!=='Supplier paper'&&supplierPaperFile?{supportingDocuments}:{})});
  }
  function attachSupplierPaperFile(file:File) {
    const supportingDocuments=[...(draft.supportingDocuments??[]).filter(item=>!item.id.startsWith('supplier-paper-source-')),{id:`supplier-paper-source-${Date.now()}`,name:file.name,category:'Other' as const,type:file.type||'application/octet-stream',size:file.size,file}];
    update({sourceName:file.name,supportingDocuments});
  }
  function extractSupplierPaperWithCopilot() {
    if (!supplierPaperDocument?.file) { toast.error('Upload the Supplier Paper first.'); return; }
    const sourceDraft = { ...draft, sourceName: supplierPaperDocument.name };
    // Keep this handoff quiet: persist the in-progress draft and update the blocker baseline
    // before leaving for Copilot so the user does not get an unrelated unsaved-changes dialog.
    saveDraft(sourceDraft);
    setDraft(sourceDraft);
    draftAtOpen.current = sourceDraft;
    skipNextUnsavedBlocker.current = true;
    stageAiSourceDocument(supplierPaperDocument.file);
    stageAiCreationContext({ draft: sourceDraft, flow: 'supplier-paper', sourceDocumentRequested: true, createdWithCopilot: true });
    void navigate({ to: '/contract-bulk-import', search: { contractId: draft.id } });
  }
  function removeSupplierPaperFile() {
    update({sourceName:'',supportingDocuments:(draft.supportingDocuments??[]).filter(item=>!item.id.startsWith('supplier-paper-source-'))});
  }
  function copyAgreement(id: string, relatedType?: ContractType, renewal = false) {
    const source = CONTRACTS.find(c => c.id === id); if (!source) return;
    const selectedType = relatedType ?? source.type;
    const contractType = selectedType ?? source.type;
    const isRelated = relatedType !== undefined || renewal;
    const template = TEMPLATES.find(t => t.type === contractType) ?? TEMPLATES[0];
    const country = source.country || (/Brazil/i.test(source.legalEntity) ? 'Brazil' : /Germany|Europe/i.test(source.legalEntity) ? 'Germany' : /United Kingdom|UK/i.test(source.legalEntity) ? 'United Kingdom' : /US|United States/i.test(source.legalEntity) ? 'USA' : /Switzerland/i.test(source.legalEntity) ? 'Switzerland' : /Belgium/i.test(source.legalEntity) ? 'Belgium' : '');
    const zone = source.zone || (country === 'Brazil' ? 'SAZ' : country === 'USA' || country === 'United States' ? 'NAZ' : country ? 'EUR' : '');
    const addMonths = (value: string, months: number) => {
      if (!value) return value;
      const parts = value.split('-').map(Number);
      const year = parts[0] ?? 1970;
      const month = parts[1] ?? 1;
      const day = parts[2] ?? 1;
      const target = new Date(Date.UTC(year, month - 1 + months, 1));
      const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
      target.setUTCDate(Math.min(day, lastDay));
      return target.toISOString().slice(0, 10);
    };
    const end = renewal ? addMonths(source.end, source.renewalTermMonths || 12) : source.end;
    const supplier = source.supplier || (source.parentSupplier ? '' : '');
    const title = isRelated ? makeContractName(supplier, contractType, source.start, end, source.zone || zone, source.parentSupplier ?? '', !source.supplier && Boolean(source.parentSupplier)) : `${source.title} (Copy)`;
    setTitleEdited(false);
    update({ templateId: template?.id ?? 'T-MSA', supplier: source.supplier, parentSupplier: source.parentSupplier ?? '', sapOutlineAgreement: source.supplier ? true : false, entity: source.legalEntity, legalEntities: source.legalEntities ?? [source.legalEntity], parentId: isRelated ? source.id : source.parentId ?? '', title, value: String(source.value), ...(source.dagValueBasis ? { valueBasis: source.dagValueBasis } : {}), paymentDays: String(source.paymentTerms), ...(source.paymentTermMethod ? { paymentTermMethod: source.paymentTermMethod } : {}), ...(source.paymentRunFrequency ? { paymentRunFrequency: source.paymentRunFrequency } : {}), currency: source.currency, start: source.start, end, law: source.law, category: source.category, subcategory: source.subcategory, country: source.country || country, zone: source.zone || zone, collaborationModel: (source.collaborationModel ?? collaborationModelFor(country, source.subcategory)) as AuthoringDraft['collaborationModel'], businessUnit: source.businessUnit, costCenter: source.costCenter, sourcingEvent: source.sourcingEvent, businessNeed: source.businessNeed ?? '', businessNeedManuallyEdited: Boolean(source.businessNeed), termType: source.termType, renewalTermMonths: source.renewalTermMonths || 12, terminationNoticeDays: String(source.terminationNoticeDays), clauses: draftTemplateClauses(contractType, approvedLibrary), sourceName: '', origin: source.documentOrigin });
    setSetupErrors([]);
    toast.success(renewal ? 'Renewal draft created with the extended end date.' : `Linked ${contractType} draft created. Review the copied details before continuing.`);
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
      next.title = titleEdited && terms.title ? terms.title : makeContractName(next.supplier, TEMPLATES.find(t => t.id === next.templateId)?.type ?? 'MSA', next.start, next.end, next.zone, next.parentSupplier ?? '', next.sapOutlineAgreement === false);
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
    else if (starter.kind === 'related') copyAgreement(starter.contractId, starter.contractType, starter.renewal);
    else void readAgreementFile(starter.file);
  }, []);
  function addNewClause() {
    const name = newClauseName.trim();
    if (!name || !clausePlainText(newClauseText).trim()) return;
    const id = `CL-MY-${Date.now()}`;
    const clause: DraftClause = { id, name, text: newClauseText.trim(), position: 'Custom', comments: [], schedule: newClauseSchedule };
    const index = Math.max(0, Math.min(clauseInsertAt ?? draft.clauses.length, draft.clauses.length));
    const isCustomRebate=name.toLowerCase().includes('rebate');
    const existingClauses=isCustomRebate?draft.clauses.filter(item=>item.id!=='commercial-rebate'):[...draft.clauses];
    const nextIndex=Math.min(index,existingClauses.length);
    update({ clauses: [...existingClauses.slice(0, nextIndex), clause, ...existingClauses.slice(nextIndex)], ...(isCustomRebate?{rebateTerms:undefined}:{}) });
    const contractType=TEMPLATES.find(template=>template.id===draft.templateId)?.type??'MSA';
    saveClause(personalClause(id,me,name,clausePlainText(newClauseText),contractType,{family:newClauseFamily,categoryScope:clauseScopeFromSelection(newClauseCategorySelection)}));
    setClauseInsertAt(null); setNewClauseName(''); setNewClauseText(''); setClauseCreateOpen(false);
    focusAddedClause(id);
    toast.success(`${name} added to the contract and Buyer clauses`);
  }
  function updateRebateTerms(rebateTerms:NonNullable<AuthoringDraft['rebateTerms']>|undefined, schedule:1|2|3 = 3) {
    const clauses=draft.clauses.filter(clause=>clause.id!=='commercial-rebate');
    if(rebateTerms){
      clauses.push({id:'commercial-rebate',name:'Rebate',text:rebateClauseText(rebateTerms,currency),position:'Custom',comments:[],schedule});
    }
    update({rebateTerms,clauses});
  }
  function updateRebateClauseText(text:string) {
    const existing=draft.clauses.find(clause=>clause.id==='commercial-rebate');
    const clause:DraftClause=existing?{...existing,text,position:'Custom'}:{id:'commercial-rebate',name:'Rebate',text,position:'Custom',comments:[]};
    update({clauses:existing?draft.clauses.map(item=>item.id===clause.id?clause:item):[...draft.clauses,clause]});
  }
  function addComplianceClause(id:string, schedule:1|2|3 = 3) {
    const source=COMPLIANCE_CLAUSE_TEMPLATES[id];
    const clauseId=`compliance-${id}-s${schedule}`;
    if(!source||draft.clauses.some(clause=>clause.id===clauseId))return;
    const clause:DraftClause={id:clauseId,name:source.name,text:source.text,position:'Custom',comments:[],schedule};
    update({clauses:[...draft.clauses,clause]});
    focusAddedClause(clause.id);
    toast.success(`${source.name} clause added`);
  }
  function runClauseQuickAction(id:string, schedule:1|2|3 = 3) {
    if(schedule===2 && id==='rebate') {
      const clauseId='system-rebate-s2';
      if(!draft.clauses.some(clause=>clause.id===clauseId)) update({clauses:[...draft.clauses,{id:clauseId,name:'Rebate',text:REBATE_DEFAULT_TEXT,position:'Standard',comments:[],schedule:2}]});
      focusAddedClause(clauseId);return;
    }
    if(schedule===2 && id==='pricing-table') {
      update({sowPricingVolume:{columns:[{id:'item',label:'Item'},{id:'price',label:'Unit price'},{id:'volume',label:'Volume'}],rows:[['','','']]}});
      focusAddedClause('sow-pricing-table');return;
    }
    if(id==='rebate') { updateRebateTerms({rate:'',threshold:'',frequency:'quarterly'},schedule);focusAddedClause('rebate-terms');return; }
    if(id==='pricing-table') { update({pricingVolume:{columns:[{id:'item',label:'Item'},{id:'price',label:'Unit price'},{id:'volume',label:'Volume'}],rows:[['','','']]}});focusAddedClause('pricing-table');return; }
    addComplianceClause(id,schedule);
  }
  function removeClauseOption(clause:LibraryClause, schedule:1|2|3 = 3) {
    const systemActionId=clause.id.startsWith('system:')?clause.id.slice('system:'.length):'';
    if(schedule===2&&systemActionId==='pricing-table'){setPendingOptionalRemoval('sow-pricing-table');return;}
    if(schedule===2&&systemActionId==='rebate'){setPendingClauseRemoval(draft.clauses.find(item=>item.id==='system-rebate-s2')??null);return;}
    if(systemActionId==='pricing-table'){setPendingOptionalRemoval('pricing-table');return;}
    if(systemActionId==='rebate'){setPendingOptionalRemoval('rebate');return;}
    const draftClause=draft.clauses.find(item=>systemActionId?item.id===`compliance-${systemActionId}-s${schedule}`:item.name===clause.name&&item.schedule===schedule);
    if(draftClause)setPendingClauseRemoval(draftClause);
  }
  function focusAddedClause(id:string) {
    setCoreTermsInitiallyOpen(false);
    setFocusClause(id);
    setEditingClause(id);
    setPendingPreviewScrollId(id);
  }
  function applyFromLibrary(c: LibraryClause, text: string, position: 'Standard' | 'Fallback', insertionIndex = clauseInsertAt ?? draft.clauses.length, schedule: 1 | 2 | 3 = 2) {
    const existing = draft.clauses.find(d => d.name === c.name && d.schedule === schedule);
    let targetId = existing?.id;
    if (existing) editClause(existing.id, { text, position, schedule });
    else {
      const index = Math.max(0, Math.min(insertionIndex, draft.clauses.length));
      const languageKey = draft.bilingualLanguage === 'pt-BR' ? 'pt' : draft.bilingualLanguage === 'es' ? 'es' : undefined;
      const translatedWording = languageKey ? c.translations?.[languageKey] : undefined;
      const id = draft.clauses.some(d => d.id === c.id) ? `${c.id}-schedule-${schedule}` : c.id;
      targetId = id;
      update({ clauses: [...draft.clauses.slice(0, index), { id, name: c.name, text, position, comments: [], schedule }, ...draft.clauses.slice(index)], ...(translatedWording ? { bilingualTranslations: { ...(draft.bilingualTranslations ?? {}), [id]: translatedWording } } : {}) });
    }
    setClauseInsertAt(null); if (step === 'clauses' && targetId) focusAddedClause(targetId);
    toast.success(`${c.name} · ${position} wording from library`);
  }
  function startCreatingClause(index:number, schedule:1 | 2 | 3 = 2) {
    const categorySelection=draft.category
      ? draft.subcategory
        ? CONTRACT_CATEGORY_GROUPS.flatMap(group=>group.items.flatMap(category=>(category.children??[]).filter(item=>item.id===`${draft.category}::${draft.subcategory}`).map(item=>`item:${group.id}:${item.id}`)))
        : CONTRACT_CATEGORY_GROUPS.flatMap(group=>group.items.filter(category=>category.id===draft.category).map(category=>`item:${group.id}:${category.id}`))
      : [];
    setClauseInsertAt(index);setNewClauseSchedule(schedule);setNewClauseName('');setNewClauseText('');setNewClauseFamily(schedule===3?'Commercial':'Legal');setNewClauseCategorySelection(categorySelection);setClauseCreateOpen(true);
  }
  const supplierCreationCandidates=supplierCreationKind==='supplier'?directorySupplierOptions.map(profile=>profile.name):directoryParentOptions;
  const supplierCreationDuplicates=supplierCreationKind?similarSupplierNames(supplierCreation.name,supplierCreationCandidates):[];
  const supplierCreationExactMatch=supplierCreationCandidates.some(name=>name.trim().toLocaleLowerCase()===supplierCreation.name.trim().toLocaleLowerCase());
  const supplierCreationCategory=categoryFromTreeSelection(supplierCreation.categorySelection);
  const supplierCreationZone=zoneFromTreeSelection(supplierCreation.zoneSelection);
  const supplierCoverageOtherSelected=supplierCreation.coverageSelection.includes('group:OTHER');
  const supplierCreationSelectedSuppliers=directorySupplierOptions.filter(profile=>supplierCreation.supplierNames.includes(profile.name));
  const inheritedSupplierContacts=supplierCreationSelectedSuppliers.filter(profile=>profile.email).map(profile=>({value:profile.email,label:`${profile.contact || profile.name} · ${profile.email}`}));
  const supplierCreationReady=Boolean(supplierCreationKind&&supplierCreation.name.trim()&&supplierCreation.reason.trim()&&(supplierCreation.reason!=='Other'||supplierCreation.reasonOther.trim())&&!supplierCreationExactMatch&&(!supplierCreationDuplicates.length||supplierCreationConfirmed)&&(supplierCreation.categorySelection.length>0)&&(supplierCreationKind==='supplier'?supplierCreation.zoneSelection.length>0:(supplierCreation.coverageSelection.length>0&&(!supplierCoverageOtherSelected||supplierCreation.coverageOther.trim())&&(supplierCreation.email.trim()||supplierCreation.inheritedContactEmail))));
  function openSupplierCreation(kind:'supplier'|'parent') {
    const selectedSupplier=directorySupplierOptions.find(profile=>profile.name===draft.supplier);
    const matchingGroupSuppliers=directorySupplierOptions.filter(profile=>profile.parentName===draft.parentSupplier).map(profile=>profile.name);
    setSupplierCreationKind(kind);
    setSupplierCreation({name:'',sapCode:'',categorySelection:categoryTreeSelection(draft.category,draft.subcategory),zoneSelection:zoneTreeSelection(draft.zone,draft.country),coverageSelection:zoneTreeSelection(draft.zone,draft.country),coverageOther:'',contact:'',email:'',parentName:draft.parentSupplier??selectedSupplier?.parentName??'',supplierNames:selectedSupplier?[selectedSupplier.name]:matchingGroupSuppliers,inheritedContactEmail:'',reason:'',reasonOther:''});
    setSupplierCreationConfirmed(false);
  }
  function createSupplierDirectoryRecord() {
    if(!supplierCreationReady||!supplierCreationKind)return;
    if(supplierCreationKind==='supplier'){
      const created={id:supplierCreation.sapCode.trim()||`PENDING-${Date.now()}`,name:supplierCreation.name.trim(),parentName:supplierCreation.parentName,category:supplierCreationCategory.category,subcategory:supplierCreationCategory.subcategory,zone:supplierCreationZone.zone,country:supplierCreationZone.country,headquarters:[supplierCreationZone.country,supplierCreationZone.zone].filter(Boolean).join(' · '),contact:supplierCreation.contact.trim(),contactRole:'Supplier contact',email:supplierCreation.email.trim(),reason:supplierCreation.reason==='Other'?supplierCreation.reasonOther.trim():supplierCreation.reason};
      addSupplierProfile(created);
      const updatedDraft={...draft,supplier:created.name,supplierCode:created.id,parentSupplier:created.parentName,parentId:'',title:titleEdited?draft.title:makeContractName(created.name,type,draft.start,draft.end,draft.zone,created.parentName,draft.sapOutlineAgreement===false)};
      update({supplier:created.name,supplierCode:created.id,parentSupplier:created.parentName,parentId:''});
      const onboardingId=`${draft.id}-supplier-onboarding`;
      if(!obligations.some(item=>item.id===onboardingId)){
        const dueDate=new Date(`${new Date().toISOString().slice(0,10)}T00:00:00Z`);dueDate.setUTCDate(dueDate.getUTCDate()+90);
        const requestedDue=dueDate.toISOString().slice(0,10);
        const due=draft.end&&draft.end<requestedDue?draft.end:requestedDue;
        const recipients=implementationTeamForZone(supplierCreationZone.zone);
        const base=newObligation(onboardingId,{id:draft.id,title:updatedDraft.title,supplier:created.name,start:draft.start||DEMO_AS_OF,end:draft.end||'',stage:'Approval'});
        saveTrackedObligation({...base,type:'Supplier onboarding',detail:`Replace the temporary supplier profile with its approved SAP vendor record and confirm this supplier is linked to the contract and any Outline Agreement. Due within 90 days.`,clauseRef:'Supplier master data onboarding',owner:`Implementation Team · ${supplierCreationZone.zone||'Global'}`,reviewer:draft.owner,party:'Buyer',frequency:'One-time',due,originalDue:due,priority:'High',reminders:[{id:`${onboardingId}-reminder`,kind:'custom',title:'Complete supplier SAP onboarding',date:due,offsets:[{amount:7,unit:'days'}],recipients:recipients.map(person=>person.email),emailEnabled:true,calendarEnabled:true,enabled:true}],events:[{sequence:1,at:new Date().toISOString().slice(0,10),actor:draft.owner,action:'Supplier onboarding obligation created',note:`Implementation team to replace the temporary profile with the SAP supplier within 90 days. Recipients: ${recipients.map(person=>person.email).join(', ')}`} ]});
        saveNotification({id:`${onboardingId}-notice`,kind:'Obligation',title:'New supplier needs SAP onboarding',body:`${created.name} must be matched to its SAP supplier record within 90 days. Implementation team: ${recipients.map(person=>person.name).join(', ')}.`,at:new Date().toISOString(),read:false,target:'obligations',contractId:draft.id,tone:'primary'});
        const withOnboardingActivity={...updatedDraft,activity:[`Supplier created · implementation team notified to complete SAP supplier onboarding within 90 days · ${recipients.map(person=>person.email).join(', ')}`,...draft.activity]};
        saveDraft(withOnboardingActivity);setDraft(withOnboardingActivity);
      }
      toast.success('Supplier profile created', {description:created.id.startsWith('PENDING-')?'Profile marked as onboarding; SAP code can be added after MDM registration.':'Supplier and parent relationship saved.'});
    }else{
      const selectedContact=inheritedSupplierContacts.find(contact=>contact.value===supplierCreation.inheritedContactEmail);
      const created={id:`PG-${Date.now()}`,name:supplierCreation.name.trim(),headquarters:supplierCreation.coverageOther.trim()||supplierCreation.coverageSelection.map(value=>value.replace(/^group:/,'').replace(/^item:/,'').replace(/:/g,' · ')).join(', '),reason:supplierCreation.reason==='Other'?supplierCreation.reasonOther.trim():supplierCreation.reason,category:supplierCreationCategory.category,subcategory:supplierCreationCategory.subcategory,coverage:supplierCreation.coverageSelection,coverageOther:supplierCreation.coverageOther.trim(),contact:supplierCreation.contact.trim()||selectedContact?.label.split(' · ')[0]||'',email:supplierCreation.email.trim()||supplierCreation.inheritedContactEmail,supplierNames:supplierCreation.supplierNames};
      addSupplierParent(created);update({parentSupplier:created.name,supplier:''});
      saveMdmRequest({id:`MDM-${Date.now()}`,contractId:draft.id,supplier:supplierCreation.supplierNames.join(', '),parent:created.name,issue:'Create supplier parent/group',details:`New supplier parent/group created in draft. Coverage: ${created.headquarters}. Category: ${created.category}${created.subcategory?` / ${created.subcategory}`:''}. Supplier contacts: ${created.email||'not provided'}. Please register or align the parent/group in Supplier Master Data.`,createdAt:new Date().toISOString()});
      toast.success('Parent supplier group created',{description:'The Supplier Master Data follow-up was recorded. Email routing is not connected yet.'});
    }
    setSupplierCreationKind(null);setSupplierCreationConfirmed(false);
  }
  function submitMdmRequest() {
    if(!mdmDetails.trim())return;
    saveMdmRequest({id:`MDM-${Date.now()}`,contractId:draft.id,supplier:draft.supplier,parent:draft.parentSupplier??'',issue:mdmIssue,details:mdmDetails.trim(),createdAt:new Date().toISOString()});
    setMdmRequestOpen(false);setMdmDetails('');toast.success('Master data request recorded',{description:'The request is saved in this prototype; no ticket was sent outside Connect.'});
  }
  function editClause(id: string, patch: Partial<DraftClause>) { update({ clauses: draft.clauses.map(c => c.id === id ? { ...c, ...patch } : c) }); }
  function moveDraftClause(id: string, direction: -1 | 1) {
    const from = draft.clauses.findIndex(clause => clause.id === id);
    if (from < 0) return;
    const siblings = draft.clauses.map((clause, index) => clause.schedule === draft.clauses[from]?.schedule ? index : -1).filter(index => index >= 0);
    const siblingPosition = siblings.indexOf(from);
    const to = siblings[siblingPosition + direction];
    if (to === undefined) return;
    const clauses = [...draft.clauses];
    [clauses[from], clauses[to]] = [clauses[to]!, clauses[from]!];
    update({ clauses, clauseOrder: clauses.map(clause => clause.id) });
  }
  function moveSectionClause(section: string, id: string, direction: -1 | 1, entries: ClauseEntry[]) {
    const defaults = entries.map(entry => entry.id);
    const current = [...new Set([...(draft.clauseSectionOrder?.[section] ?? []), ...defaults])].filter(entryId => defaults.includes(entryId));
    const from = current.indexOf(id), to = from + direction;
    if (from < 0 || to < 0 || to >= current.length) return;
    [current[from], current[to]] = [current[to]!, current[from]!];
    update({ clauseSectionOrder: { ...(draft.clauseSectionOrder ?? {}), [section]: current } });
  }
  function setClauseAlert(id: string, alert: DraftClause['alert']) {
    update({ clauses: draft.clauses.map(clause => {
      if (clause.id !== id) return clause;
      if (alert) return { ...clause, alert };
      const { alert: _alert, ...withoutAlert } = clause;
      return withoutAlert;
    }) });
  }
  async function removePendingClause() {
    const clause = pendingClauseRemoval;
    if (!clause) return;
    if (mandatoryTemplateClauseIds.has(clause.id) || (REQUIRED_CLAUSE_NAMES[type] ?? []).includes(clause.name)) { setPendingClauseRemoval(null); toast.error('This clause is mandatory in the selected template and cannot be removed.'); return; }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const row = clauseListRef.current?.querySelector<HTMLElement>(`[data-editor-clause-id="${CSS.escape(clause.id)}"]`);
    const nextIndex = draft.clauses.findIndex(item => item.id === clause.id);
    const nextFocus = draft.clauses[nextIndex + 1]?.id ?? draft.clauses[nextIndex - 1]?.id ?? 'scope';
    pendingClauseScrollId.current = nextFocus === 'scope' ? null : nextFocus;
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
  function pickTemplate(id: string, spendOverride?: { value?: string; valueBasis?: AuthoringDraft['valueBasis']; manuallySelected?: boolean }) {
    const selected = TEMPLATES.find(item => item.id === id);
    if (!selected) return;
    const approved = approvedLibrary.filter(clause => clause.contractTypes.includes(selected.type));
    const entities = draft.legalEntities ?? (draft.entity ? [draft.entity] : []);
    const published = readLegalTemplate(selected.type, draft.category, draft.subcategory, draft.zone, draft.country, draft.collaborationModel, entities);
    const templateApplies = published.configured && legalTemplateAppliesTo(published, draft.category, draft.subcategory, draft.zone, draft.country, draft.collaborationModel, entities);
    const ruleMatches = (rule: PublishedLegalTemplate['clauses'][number]) => {
      if (rule.appliesWhen.field === 'Always') return true;
      const value = rule.appliesWhen.value ?? '';
      return rule.appliesWhen.field === 'Category'
        ? value === `group:${draft.category}` || value === `item:${draft.category}:${draft.subcategory}`
        : value === 'group:GLOBAL' || value === `group:${draft.zone}` || value === `item:${draft.zone}:${draft.country}`;
    };
    const conditionalClauseIds = new Set(published.questions.filter(question => question.effectsEnabled).flatMap(question => question.clauseEffects.map(effect => effect.clauseId)).filter(clauseId => !published.clauses.some(rule => rule.libraryClauseId === clauseId && rule.mandatory)));
    const rawClauses = templateApplies
      ? published.clauses.filter(rule => ruleMatches(rule) && !conditionalClauseIds.has(rule.libraryClauseId)).flatMap(rule => {
        const clause = approved.find(item => item.id === rule.libraryClauseId);
        return clause ? [{ id: clause.id, name: clause.name, text: clause.standard, position: 'Standard' as const, comments: [] }] : [];
      })
      : [];
    const clauses=selected.type==='NDA'&&draft.ndaDirection?rawClauses.map(clause=>clause.name.toLowerCase().includes('confidential')?{...clause,text:ndaDisclosureText(draft.ndaDirection!)}:clause):rawClauses;
    const overrideValue = spendOverride?.value ?? draft.value;
    const overrideUsd = normalizeDagSpendToUsd(Number(overrideValue.replace(/,/g,'')) || 0, currency, spendOverride?.valueBasis ?? draft.valueBasis, draft.start, draft.end);
    update({ templateId: selected.id, clauses, value: isCommercial(selected.type) ? overrideValue : '0', ...(spendOverride?.valueBasis ? { valueBasis: spendOverride.valueBasis } : {}), ...(spendOverride?.value !== undefined ? { noCommittedValue: Number(spendOverride.value.replace(/,/g,'')) <= 0 } : {}), agreementTypeManuallySelected: spendOverride?.manuallySelected ?? draft.agreementTypeManuallySelected ?? false, ...(overrideUsd >= 500_000 ? { sapOutlineAgreement: false } : {}), includeInitialSow: selected.type === 'MSA' ? draft.includeInitialSow ?? true : false });
  }
  useEffect(() => {
    if (frameworkOnlyBySpend && draft.sapOutlineAgreement !== false) update({ sapOutlineAgreement: false });
    const currentType = TEMPLATES.find(item => item.id === draft.templateId)?.type;
    if (spendEditing || draft.agreementTypeManuallySelected || !recommendedCommercialType || !['MSA', 'SOW', 'Short Form'].includes(currentType ?? '') || currentType === recommendedCommercialType) return;
    const matchingTemplate = TEMPLATES.find(item => item.type === recommendedCommercialType);
    if (matchingTemplate) pickTemplate(matchingTemplate.id);
  }, [draft.templateId, draft.sapOutlineAgreement, draft.agreementTypeManuallySelected, recommendedCommercialType, frameworkOnlyBySpend, spendEditing]);
  function applySpendValue(raw: string, basis: AuthoringDraft['valueBasis'] = draft.valueBasis, resolveTemplate = true) {
    const value = parseAmount(raw);
    const amount = Number(value.replace(/,/g,'')) || 0;
    const normalizedUsd = normalizeDagSpendToUsd(amount, currency, basis, draft.start, draft.end);
    const currentType = TEMPLATES.find(item => item.id === draft.templateId)?.type;
    const thresholdDrivenTypes = ['MSA', 'SOW', 'Short Form'];
    const nextType = normalizedUsd < 200_000 ? 'SOW' : normalizedUsd < 500_000 ? 'Short Form' : 'MSA';
    const nextTemplate = TEMPLATES.find(item => item.type === nextType);
    if (resolveTemplate && amount > 0 && thresholdDrivenTypes.includes(currentType ?? '') && nextTemplate && nextTemplate.id !== draft.templateId) {
      pickTemplate(nextTemplate.id, { value, valueBasis: basis, manuallySelected: false });
      return;
    }
    update({ value, valueBasis: basis, noCommittedValue: amount <= 0, ...(thresholdDrivenTypes.includes(currentType ?? '') ? { agreementTypeManuallySelected: false } : {}), ...(normalizedUsd >= 500_000 ? { sapOutlineAgreement: false } : {}) });
  }
  function save() { const saved = saveDraftVersion(draft, note); saveDraft(saved); setDraft(saved); setNote(''); toast.success(`Draft v${saved.versions.length} saved`); return saved; }
  function ask(kind: 'supplier', channel: 'Connect' | 'Word' = 'Connect') {
    const issues = authoringErrors(draft);
    if (kind === 'supplier' && !frameworkCounterparty && !draft.supplier) issues.push('Select a supplier before sending the contract for review.');
    if (kind === 'supplier' && frameworkCounterparty && !draft.parentSupplier) issues.push('Select a parent supplier or group before sending the contract for review.');
    if (kind === 'supplier' && !supplierContacts.some(contact => contact.selected)) issues.push('Select at least one supplier contact before sending the draft.');
    if (kind === 'supplier' && (issues.length || unavailable)) { setErrors([]); setSupplierSendIssues(unavailable ? ['This request is unavailable. Return to intake to continue.'] : issues); return; }
    setSupplierSendIssues([]);
    setErrors(issues);
    if (issues.length || unavailable) return;
    if(kind==='supplier'){setSupplierVersionConfirmed(false);setSupplierLegalAcknowledged(false);setSupplierExternalAcknowledged(false);setSupplierWordExportId('');setSupplierChannel(channel);setConfirm('supplier-confirm');return;}
    setConfirm(kind);
  }
  function reviewSupplierIssue(issue: string) {
    const message = issue.toLowerCase();
    if (message.includes('supplier contact')) {
      supplierContactsRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      window.setTimeout(() => supplierContactsRef.current?.querySelector<HTMLElement>('button')?.focus(), 180);
      return;
    }
    if (message.includes('spend')) { goToStep('clauses', 'committed-value', true); return; }
    if (message.includes('payment')) { goToStep('clauses', 'payment-terms', true); return; }
    if (message.includes('clause') || message.includes('scope')) { goToStep('clauses', 'scope', true); return; }
    const id = message.includes('supplier') ? 'supplier'
      : message.includes('legal entit') ? 'entity'
      : message.includes('category') || message.includes('subcategory') ? 'category'
      : message.includes('zone') ? 'zone'
      : message.includes('signature') ? 'signature-date'
      : message.includes('date') ? 'agreement-period' : 'supplier';
    setPendingSupplierFieldFocus(id);
    goToStep('type');
  }
  function requestLegalSkip() { setConfirm('skipLegal'); }
  function addSupplierContact(newContact:{name:string;role:string;email:string},rememberReviewer:boolean) {
    if (!newContact.name.trim() || !newContact.role.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newContact.email)) {
      setErrors([!newContact.name.trim() ? 'Enter the contact name.' : !newContact.role.trim() ? 'Enter the contact role.' : 'Enter a valid email address, such as name@company.com.']);
      return false;
    }
    setErrors([]);
    if(supplierContacts.some(contact=>contact.email.toLowerCase()===newContact.email.trim().toLowerCase())) { setErrors(['This reviewer is already on the supplier contact list.']); return false; }
    const contact: SupplierReviewer = {...newContact,email:newContact.email.trim(),name:newContact.name.trim(),selected:true,saveForFuture:rememberReviewer};
    const next=[...supplierContacts,contact]; setSupplierContacts(next); if(rememberReviewer) persistSupplierContacts(next);
    const reviewerActivity={...draft,activity:[`Supplier reviewer added: ${contact.name} · ${contact.email}`,...draft.activity]}; saveDraft(reviewerActivity); setDraft(reviewerActivity);
    return true;
  }
  function persistSupplierContacts(contacts = supplierContacts) {
    if (typeof window === 'undefined') return;
    const key=`connect-contracts:supplier-contacts:${supplierContactOwnerKey}`;
    const saved=contacts.filter(c=>c.saveForFuture && !SUPPLIER_PROFILES.find(p=>!frameworkCounterparty&&p.name===draft.supplier&&p.email.toLowerCase()===c.email.toLowerCase()&&!c.replacesProfileEmail)).map(({name,role,email,replacesProfileEmail})=>({name,role,email,...(replacesProfileEmail?{replacesProfileEmail}:{})}));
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
    if(supplierChannel==='Word'){
      const exportSnapshot=draft.wordRedlining?.exports.find(item=>item.id===supplierWordExportId);
      if(!exportSnapshot){toast.error('Download the Word version before continuing to supplier email.');setConfirm('supplier-channel');return;}
      const legalAcknowledged=supplierLegalAcknowledged&&legalDeviationForShare;
      const state={...wordRedlining,activeChannel:'Word' as const,externalCopyOutstanding:true,...(legalAcknowledged?{acknowledgedFingerprints:[...new Set([...(wordRedlining.acknowledgedFingerprints??[]),JSON.stringify(exportSnapshot.content)])]}:{})};
      const reviewers=recipients.map((person,index)=>({id:`word-reviewer-${draft.id}-${index}-${person.email.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,name:person.name,role:person.role,email:person.email,status:'Invited' as const}));
      const shared:AuthoringDraft={...draft,status:'Negotiation',sharedAt:new Date().toISOString(),supplierReviewers:reviewers,wordRedlining:state,activity:[`Buyer marked editable Word v${exportSnapshot.version} as sent to ${recipients.map(person=>person.name).join(', ')} · simulated`,...(legalAcknowledged?[`Buyer acknowledged unapproved Legal wording before Word sharing · v${exportSnapshot.version}`]:[]),...draft.activity]};
      saveDraft(shared);setDraft(shared);draftAtOpen.current=shared;setConfirm(null);setStep('review');setSupplierMessage('');toast.success(`Word v${exportSnapshot.version} marked as sent · simulated.`);return;
    }
    const saved=dirty?saveDraftVersion(draft,'Supplier pre-review'):draft;
    const legalAcknowledged=supplierLegalAcknowledged&&legalDeviationForShare;
    const connectWordState={...wordRedlining,activeChannel:'Connect' as const,...(legalAcknowledged?{acknowledgedFingerprints:[...new Set([...(wordRedlining.acknowledgedFingerprints??[]),JSON.stringify(draftContent(saved))])]}:{})};
    const legalNotRequired=!legalReviewRequired;
    const shared=sendAuthoringDraft({ ...saved, wordRedlining:connectWordState, supplierReviewSkipped: false, ...(legalNotRequired?{legalPreReviewNotRequired:true}:{}) }, { legalValidationRequired: legalReviewRequired });
    if(shared.status!=='Negotiation') { toast.error('Could not start supplier review. Check the required details and save the draft.'); return; }
    const legalReviewers=selectedDagPeople.filter(person=>person.role==='Legal');
    const selectedBusinessOwners=(shared.businessOwners??(shared.businessOwnerName&&shared.businessOwnerEmail?[{name:shared.businessOwnerName,email:shared.businessOwnerEmail,reviewSelected:shared.businessOwnerReviewSelected}]:[])).filter(owner=>owner.reviewSelected);
    const reviewerList=[...recipients.map((person,index)=>({id:`reviewer-${shared.id}-${index}-${person.email.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,name:person.name,role:person.role,email:person.email,status:'Invited' as const})),...selectedBusinessOwners.map((person,index)=>({id:`business-owner-${shared.id}-${index}-${person.email.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,name:person.name,role:'Business owner',email:person.email,status:'Invited' as const})),...legalReviewers.map((person,index)=>({id:`legal-reviewer-${shared.id}-${index}-${person.email.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,name:person.name,role:'Legal',email:person.email,status:'Invited' as const}))];
    const sharedWithMessage={...shared,supplierReviewers:reviewerList,activity:[`Supplier review invitation sent to ${recipients.map(person=>person.name).join(', ')}`,...(selectedBusinessOwners.length?[`Business owner${selectedBusinessOwners.length===1?'':'s'} invited to comment on the shared contract: ${selectedBusinessOwners.map(owner=>owner.name).join(', ')} · simulated`]:[]),...(legalReviewers.length?[`Legal reviewers invited to collaborate on the contract document: ${legalReviewers.map(person=>person.name).join(', ')} · simulated`]:[]),...(supplierMessage.trim()?[`Supplier pre-review message: ${supplierMessage.trim()}`]:[]),...shared.activity]};
    const existing=negotiations.find(item=>item.id===shared.id);
     const generated=newNegotiation(sharedWithMessage);
     const base=existing?{...existing,clauses:generated.clauses}:generated;
     const previousReview=base.supplierReview;
     const nextRound=(previousReview?.round??0)+1;
     const supplierReview:SupplierReviewState={phase:'Supplier review',inviteActive:true,round:nextRound,closed:false,recipients:reviewerList,changes:previousReview?.changes??[],comments:previousReview?.comments??[],activity:[`Supplier review invitation created · round ${nextRound} · simulated`,...(previousReview?.activity??[])]};
     const nextSession:NegotiationSession={...base,title:sharedWithMessage.title,supplier:sharedWithMessage.supplier,status:'Awaiting supplier',round:nextRound,supplierReview,activity:[`Supplier review invitation created · round ${nextRound} · simulated`,...base.activity]};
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
    setConfirm(null);
    setSupplierMessage('');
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
    setStep('approvals');
  }
  function startRequestApprovals() {
    setDagValidationAttempted(true);
    if(requestApprovalRequirements.length){
      toast.error('Complete the highlighted DAG requirements before starting approvals.');
      const firstMissingId = requestApprovalRequirements[0]?.id;
      if (firstMissingId) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-dag-field="${firstMissingId}"]`)?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'}));
      return;
    }
    if(!requiredDagRoles.length){toast.error('No approval groups match these contract details. Check the category, spend, payment term, zone, collaboration model and applicable answers.');return;}
    if(currentApproval)return;
    if(missingDagRoles.length){toast.error(`Select at least one approver for ${missingDagRoles.join(', ')}.`);requestAnimationFrame(()=>document.querySelector<HTMLElement>(`[data-dag-role="${missingDagRoles[0]}"]`)?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'}));return;}
    const reviewers=requiredDagStages.flatMap(stage=>stage.roles.flatMap(role=>selectedDagPeople
      .filter(person=>person.role===role)
      .map(person=>({role,who:person.name,step:stage.step,status:stage.step===requiredDagStages[0]?.step&&!role.toLocaleLowerCase().includes('legal')?'Pending' as const:'Waiting' as const,note:role.toLocaleLowerCase().includes('legal')?'Released when this approval step is reached and the final contract is ready.':''}))));
    const requestSummary:ApprovalRequestSummary={
      contractType:isNoContract?'Deal approval · no contract attached':template?.name??type,
      supplier:draft.supplier,
      legalEntities:(draft.legalEntities?.length?draft.legalEntities:[draft.entity]).join(', '),
      category:[draft.category,draft.subcategory].filter(Boolean).join(' · ')||notProvidedYet,
      zone:[draft.zone,draft.country].filter(Boolean).join(' · ')||notProvidedYet,
      value:commercial?(Number(draft.value)>0?`USD ${fmtMoney(dagSpendUsd)} approval basis`:'No Contract Spend'):'Not applicable',
      term:`${draft.start} to ${draft.end}`,
      paymentTerms:commercial?requestFieldValue(draft.paymentTiers?paymentTiersText(draft.paymentTiers):draft.paymentDays?`${draft.paymentDays} days`:''):'Not applicable',
      paperType:draft.origin==='Supplier paper'?'Supplier paper':'Our paper',
      negotiationDeck:requestFieldValue(draft.supportingDocuments?.filter(file=>file.category==='Project Evidence'||file.category==='Negotiation deck').map(file=>file.name).join(', ')),
      fields:requestPreviewFields,
    };
    const basis=dagApprovalBasis(draft);
    const withdrawnApproval=approvals.find(record=>record.id===draft.id&&record.workflowWithdrawal);
    const version=(withdrawnApproval?.version??0)+1;
    const base:ApprovalRecord={id:draft.id,title:draft.title,supplier:requestSummary.supplier,value:dagSpendUsd,entity:requestSummary.legalEntities,owner:draft.owner,source:'Contract',status:'In review',reason:isNoContract?'Project and spend approvals only. No contract or signature is attached to this deal.':'Early approvals started from a contract request. The final contract will be added after supplier review.',version,phase:'Request',approvalOnly:isNoContract,requestSummary,approvalBasis:basis,legalReleaseReady:false,document:[],reviewers,events:withdrawnApproval?.events??[],submissions:[...(withdrawnApproval?.submissions??[]),{version,note:isNoContract?'Deal approval · no contract attached':'Contract request · early DAG approvals',phase:'Request',requestSummary,document:[]}],supportingDocuments:draft.supportingDocuments??[],signers:[]};
    const record=approvalEvent(base,draft.owner,isNoContract?'Deal submitted for project and spend approvals':'Contract request submitted for early DAG approvals',isNoContract?'No contract or signature is part of this approval request.':'The final contract will follow after supplier review. Legal is held until the final copy is ready.');
    saveDraft(draft);saveApproval(record);setStep('approvals');toast.success(isNoContract?'Deal sent for DAG approval':'Early DAG approvals started · Legal will follow the supplier-reviewed contract');
  }
  const pricingTableIsEmpty = Boolean(draft.pricingVolume && !draft.pricingVolume.rows.some(row => row.some(cell => String(cell ?? '').trim())));
  function finishDraft(skipPricingReminder=false) {
    if (pricingTableIsEmpty && !skipPricingReminder) { setEmptyPricingAction('dag'); return; }
    if(!dagRoute.roles.length){toast.error('No approval groups match these contract details. Check the category, spend, payment term, zone, collaboration model and applicable answers.');setStep('type');return;}
    const saved = dirty ? saveDraftVersion(draft, 'Ready for DAG approval') : draft;
    const roles = [...new Set(dagRoute.roles)];
    const document = saved.clauses.map(c=>({id:c.id,name:c.name,text:clausePlainText(c.text),risk:null}));
    const supplierPending = !saved.supplierPreReviewApproved;
    const acknowledgements = [
      ...(supplierPending ? [{ action:'Supplier approval pending acknowledged', note:'Buyer acknowledged that Supplier has not approved this draft before DAG submission.' }] : []),
    ];
    const noteText = [supplierPending?'Supplier approval pending at DAG handoff.':'',legalSkipped || saved.legalPreReviewSkipped?'Legal pre-review skipped; Legal may still assess the contract during DAG.':'',supplierReviewSkipped || saved.supplierReviewSkipped ? 'Supplier pre-review skipped after confirming supplier alignment.':'',supplierMessage.trim()].filter(Boolean).join(' · ');
    const approvalDraft = { ...saved, ...(!legalReviewRequired?{legalPreReviewNotRequired:true}:{}), ...(acknowledgements.length?{activity:[...acknowledgements.map(event=>`${event.action} by ${saved.owner} · simulated`), ...saved.activity]}:{}) };
    const supplierRedliningComplete=Boolean(saved.supplierPreReviewApproved||supplierReviewSkipped||saved.supplierReviewSkipped);
    const record: ApprovalRecord = { id:saved.id,title:saved.title,supplier:saved.supplier,value:saved.noCommittedValue?0:normalizeDagSpendToUsd(Number(String(saved.value).replace(/,/g,''))||0,saved.currency??'USD',saved.valueBasis,saved.start,saved.end),entity:(saved.legalEntities?.length?saved.legalEntities:[saved.entity]).join(', '),owner:saved.owner,source:'Contract',status:'In review',reason:noteText||'Contract submitted for DAG approval',version:Math.max(1,saved.versions.length),phase:'Contract',legalReleaseReady:true,supplierRedliningComplete,document,reviewers:dagRoute.stages.flatMap(stage=>stage.roles.map(role=>({role,who:selectedDagPeople.find(person=>person.role===role)?.name??'Approver to be assigned',step:stage.step,status:stage.step===dagRoute.stages[0]?.step?'Pending' as const:'Waiting' as const,note:role.toLocaleLowerCase().includes('legal')?'Legal can review when this approval step is reached.':''}))),events:acknowledgements.slice().reverse().map((event,index)=>({sequence:acknowledgements.length-index,who:saved.owner,action:event.action,note:event.note,version:Math.max(1,saved.versions.length)})),submissions:[{version:Math.max(1,saved.versions.length),note:noteText||'Ready for DAG approval',phase:'Contract',document}],supportingDocuments: saved.supportingDocuments ?? [],signers:[]};
    saveDraft(approvalDraft); saveApproval(record);
    persistSupplierContacts();
    setDraft(approvalDraft);draftAtOpen.current=approvalDraft;setFinished(false);setStep('approvals');
  }
  function markReviewCompleted() {
    if(draft.wordRedlining?.activeChannel==='Word'&&draft.wordRedlining.externalCopyOutstanding){toast.error('Upload the supplier-returned Word document and resolve every detected change first.');return;}
    const completionActivity = `Contract review manually completed by ${draft.owner} · simulated`;
    const saved = dirty ? saveDraftVersion(draft, 'Contract review completed') : draft;
    const completedDraft: AuthoringDraft = {
      ...saved,
      supplierPreReviewApproved: true,
      businessOwnerReviewCompleted: true,
      legalPreReviewSkipped: false,
      supplierReviewers: (saved.supplierReviewers ?? []).map(reviewer => ({ ...reviewer, status: 'Submitted' as const })),
      activity: [completionActivity, ...saved.activity],
    };
    const negotiation = negotiations.find(item => item.id === draft.id);
    if (negotiation) {
      const supplierReview = negotiation.supplierReview ? {
        ...negotiation.supplierReview,
        phase: 'Ready for DAG' as const,
        inviteActive: false,
        closed: true,
        recipients: negotiation.supplierReview.recipients.map(recipient => ({ ...recipient, status: 'Submitted' as const })),
        changes: negotiation.supplierReview.changes.map(change => ['Accepted', 'Rejected', 'Confirmed', 'Superseded', 'Legal approved'].includes(change.status) ? change : { ...change, status: 'Accepted' as const }),
        activity: ['Outstanding supplier proposals closed to complete the prototype review · simulated', ...negotiation.supplierReview.activity],
      } : undefined;
      saveNegotiation({
        ...negotiation,
        status: 'Agreed',
        completedAt: new Date().toISOString(),
        ...(supplierReview ? { supplierReview } : {}),
        clauses: negotiation.clauses.map(clause => clause.decision === 'Pending' ? { ...clause, decision: 'Accepted' as const, resolved: clause.proposed } : clause),
        activity: [completionActivity, ...negotiation.activity],
      });
    }
    saveDraft(completedDraft);
    const approval=approvals.find(record=>record.id===draft.id&&record.phase==='Contract');
    if(approval)saveApproval(approvalEvent({...approval,supplierRedliningComplete:true},draft.owner,'Supplier redlining completed','Supplier changes were resolved and the final contract is ready for signature preparation.'));
    setDraft(completedDraft);
    draftAtOpen.current = completedDraft;
    setSupplierReviewSkipped(false);
    setLegalSkipped(Boolean(completedDraft.legalPreReviewSkipped));
    setErrors([]);
    toast.success('Supplier redlining and selected Business Owner review completed · simulated. Legal approval remains in DAG.');
  }
  async function review() { setBusy(true); setFindings(await simulateAI(authoringFindings(draft))); setBusy(false); }
  function createWordExport(acknowledgedLegal=false, sourceDraft:AuthoringDraft=draft, activityLabel='Editable Word copy exported', saveNewVersion=true) {
    const sourceRedlining=sourceDraft.wordRedlining??{exports:[],imports:[]};
    const saved=saveNewVersion?saveDraftVersion(sourceDraft,activityLabel):sourceDraft;
    const content=draftContent(saved);
    const previous=sourceRedlining.exports.at(-1)?.content;
    const previousClauses=new Map((previous?.clauses??[]).map(clause=>[clause.name.toLowerCase(),clause.text]));
    const changed=content.clauses.filter(clause=>previousClauses.has(clause.name.toLowerCase())&&previousClauses.get(clause.name.toLowerCase())!==clause.text).map(clause=>clause.name);
    const added=content.clauses.filter(clause=>!previousClauses.has(clause.name.toLowerCase())).map(clause=>clause.name);
    const removed=(previous?.clauses??[]).filter(clause=>!content.clauses.some(item=>item.name.toLowerCase()===clause.name.toLowerCase())).map(clause=>clause.name);
    const changeSummary=previous? [...changed.map(name=>`Changed: ${name}`),...added.map(name=>`Added: ${name}`),...removed.map(name=>`Removed: ${name}`)]:['Initial contract export'];
    const version=saved.versions.length;
    const snapshot:WordExportSnapshot={id:`word-${sourceDraft.id}-${version}-${Date.now()}`,version,exportedAt:new Date().toISOString(),clauseCount:wordClauseCount(content),changeSummary,content,acknowledgedLegalDeviation:acknowledgedLegal&&legalDeviationForShare};
    const state={...sourceRedlining,exports:[...sourceRedlining.exports,snapshot],externalCopyOutstanding:true,activeChannel:'Word' as const,...(acknowledgedLegal&&legalDeviationForShare?{acknowledgedFingerprints:[...new Set([...(sourceRedlining.acknowledgedFingerprints??[]),JSON.stringify(content)])]}:{})};
    const next={...saved,wordRedlining:state,activity:[`${activityLabel.replace(/ exported$/,'')} · v${version} · ${snapshot.clauseCount} clauses · external copy may circulate`,...saved.activity]};
    saveDraft(next);setDraft(next);draftAtOpen.current=next;
    const safeName=(sourceDraft.title||sourceDraft.id).replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').toLowerCase()||sourceDraft.id.toLowerCase();
    const previewHtml=captureContractPreviewHtml();
    downloadBlob(contractDocxBlob(content,sourceDraft.id,version,previewHtml),`${safeName}-v${version}.docx`);
    setSupplierWordExportId(snapshot.id);
    setDownloadDialogOpen(false);setDownloadAcknowledged(false);
    toast.success(`Editable Word v${version} downloaded. The Connect preview is now marked as potentially out of date.`);
    return snapshot;
  }
  function openWordDownload() {
    if (pricingTableIsEmpty) { setEmptyPricingAction('word-download'); return; }
    setDownloadAcknowledged(false);setDownloadLegalAcknowledged(false);setDownloadDialogOpen(true);
  }
  function continueWithoutPricingRows() {
    const action=emptyPricingAction;setEmptyPricingAction(null);
    if(action==='dag')finishDraft(true);
    if(action==='word-download'){setDownloadAcknowledged(false);setDownloadLegalAcknowledged(false);setDownloadDialogOpen(true);}
    if(action==='supplier-word'){const snapshot=createWordExport(supplierLegalAcknowledged);setSupplierWordExportId(snapshot.id);setConfirm('supplier');}
  }
  function updateWordReviewChange(index:number, patch:Partial<WordClauseChange>) {
    setWordReviewChanges(current=>current.map((change,itemIndex)=>itemIndex===index?{...change,...patch}:change));
  }
  async function loadWordReturn(file:File) {
    setWordUploadFile(file);setWordUploadParagraphs([]);setWordUploadError('');
    if(!file.name.toLowerCase().endsWith('.docx')){setWordUploadError('This file format is not supported. Upload a .docx file to continue.');return;}
    setWordUploadBusy(true);
    try { const paragraphs=await docxParagraphs(file);if(!paragraphs.length)throw new Error('No readable text was found in this Word document. Save it again as .docx and retry.');setWordUploadParagraphs(paragraphs); }
    catch(error) { setWordUploadParagraphs([]);setWordUploadError(error instanceof Error?error.message:'The Word document could not be read. Save it again as .docx and retry.'); }
    finally { setWordUploadBusy(false); }
  }
  function openWordReturn() {
    let baselineExports=wordRedlining.exports;
    if(!baselineExports.length){const content=draftContent(draft);const snapshot:WordExportSnapshot={id:`word-baseline-${draft.id}-${Date.now()}`,version:Math.max(1,draft.versions?.length??1),exportedAt:new Date().toISOString(),clauseCount:wordClauseCount(content),changeSummary:['Current Connect version · baseline captured for comparison'],content,acknowledgedLegalDeviation:false};baselineExports=[snapshot];const next={...draft,wordRedlining:{...wordRedlining,exports:baselineExports}};saveDraft(next);setDraft(next);draftAtOpen.current=next;}
    setWordUploadFile(null);setWordUploadParagraphs([]);setWordUploadError('');setWordUploadBusy(false);setWordCompareBusy(false);setWordReviewMode('upload');setWordReviewChanges([]);setWordCounterproposalOpenIds(new Set());setWordImportId('');setWordBaselineId(baselineExports.at(-1)?.id??'');setWordUploadOpen(true);
  }
  function advanceSupplierChannel() {
    if(supplierChannel==='Connect'){setConfirm('supplier');return;}
    if (pricingTableIsEmpty) { setConfirm(null);setEmptyPricingAction('supplier-word');return; }
    const snapshot=createWordExport(supplierLegalAcknowledged);
    setSupplierWordExportId(snapshot.id);
    setConfirm('supplier');
  }
  async function compareWordReturn() {
    const baseline=wordRedlining.exports.find(item=>item.id===wordBaselineId);
    if(!baseline||!wordUploadFile||!wordUploadParagraphs.length){setWordUploadError('Choose the revised Word file and the Connect version it was based on.');return;}
    setWordUploadError('');
    stageAiSourceDocument(wordUploadFile);
    stageAiCreationContext({ draft, flow: 'word-redlining', baselineExportId: baseline.id, baselineVersion: baseline.version, baselineContent: baseline.content, sourceDocumentRequested: true, createdWithCopilot: true });
    setWordUploadOpen(false);
    toast.success(`Next, use Copilot to compare ${wordUploadFile.name} with Connect v${baseline.version} and return the updated workbook.`);
    void navigate({ to: '/contract-bulk-import', search: { contractId: draft.id } });
  }
  function applyWordChanges() {
    if(wordReviewChanges.some(change=>change.resolution==='Pending'||change.kind==='Added'&&!change.owner||change.resolution==='Counterproposed'&&!change.buyerCounterProposal?.trim())){setWordUploadError('Resolve each change, add wording to every counterproposal, and assign an owner to new clauses.');return;}
    const accepted=wordReviewChanges.filter(change=>change.resolution==='Accepted'||change.resolution==='Counterproposed');
    const counterproposed=wordReviewChanges.some(change=>change.resolution==='Counterproposed');
    const wordingFor=(change:WordClauseChange)=>change.resolution==='Counterproposed'?change.buyerCounterProposal??'':change.proposedText;
    let nextContent=draftContent(draft);
    for(const change of accepted){
      const resolvedText=wordingFor(change);
      if(change.kind==='Added'){
        const name=change.clauseName.trim()||'Custom clause';
        const clause:DraftClause={id:`word-${wordImportId}-${change.id}`,name,text:resolvedText,position:'Custom',comments:[],schedule:change.owner==='Legal'?2:3,...(change.owner?{reviewOwner:change.owner}:{})};
        nextContent={...nextContent,clauses:[...nextContent.clauses,clause]};
      } else if(change.clauseId==='scope') nextContent={...nextContent,scope:change.kind==='Removed'&&change.resolution==='Accepted'?'':resolvedText};
      else if(change.clauseId==='payment-terms') nextContent={...nextContent,paymentTermsClause:change.kind==='Removed'&&change.resolution==='Accepted'?'':resolvedText};
      else if(change.clauseId==='pricing-table') {
        const clauses=nextContent.clauses.filter(clause=>clause.id!=='word-pricing-table');
        if(change.kind==='Removed'&&change.resolution==='Accepted') nextContent={...nextContent,pricingVolume:undefined,clauses};
        else nextContent={...nextContent,pricingVolume:undefined,clauses:[...clauses,{id:'word-pricing-table',name:'Pricing Table',text:resolvedText,position:'Custom',comments:[],schedule:3,reviewOwner:change.owner??'Buyer'}]};
      } else if(change.kind==='Removed'&&change.resolution==='Accepted') nextContent={...nextContent,clauses:nextContent.clauses.filter(clause=>clause.id!==change.clauseId)};
      else nextContent={...nextContent,clauses:nextContent.clauses.map(clause=>clause.id===change.clauseId?{...clause,text:resolvedText,position:'Custom',...(change.owner?{reviewOwner:change.owner}:{})}:clause)};
    }
    const imported=wordRedlining.imports.find(item=>item.id===wordImportId);
    const nextImports=wordRedlining.imports.map(item=>item.id===wordImportId?{...item,status:'Applied' as const,changes:wordReviewChanges}:item);
    const rejected=wordReviewChanges.filter(change=>change.resolution==='Rejected').length;
    const updated={...draft,...nextContent,wordRedlining:{...wordRedlining,imports:nextImports,externalCopyOutstanding:false},activity:[`Supplier returned ${imported?.fileName??'Word document'} · compared with v${wordRedlining.exports.find(item=>item.id===imported?.baselineExportId)?.version??'?'} · ${accepted.length} applied, ${rejected} declined${counterproposed?' · buyer counterproposal prepared':''} · simulated`,...wordReviewChanges.filter(change=>change.kind==='Added'&&change.resolution!=='Rejected').map(change=>`New clause “${change.clauseName||'Custom clause'}” assigned to ${change.owner}`),...draft.activity]};
    const saved=saveDraftVersion(updated,'Supplier Word changes applied');
    saveDraft(saved);setDraft(saved);draftAtOpen.current=saved;setWordUploadOpen(false);setWordReviewMode('upload');
    const approval=approvals.find(record=>record.id===draft.id&&record.phase==='Contract');
    if(approval){
      const nextVersion=approval.version+1;
      const document=[{id:'scope',name:'Scope & Deliverables',text:clausePlainText(saved.scope),risk:null},...saved.clauses.map(clause=>({id:clause.id,name:clause.name,text:clausePlainText(clause.text),risk:null}))];
      const legalControlledWordChanged=accepted.some(change=>{
        if(change.kind==='Added')return change.owner==='Legal';
        if(change.owner==='Legal')return true;
        const existing=saved.clauses.find(clause=>clause.id===change.clauseId);
        if(existing?.reviewOwner==='Legal')return true;
        const baseline=templateBaseline.find(clause=>clause.name.toLowerCase()===change.clauseName.toLowerCase());
        if(!baseline)return false;
        if(change.kind==='Removed'&&change.resolution==='Accepted')return true;
        return !legalWordingMatchesPolicy(change.clauseName,wordingFor(change),baseline.text);
      });
      const reviewers=approval.reviewers.map(reviewer=>{const legal=reviewer.role.toLowerCase().includes('legal');const reset=!legal||legalControlledWordChanged;return {...reviewer,...(reset?{status:'Pending' as const,note:legal?'Legal is reviewing the returned Word changes against the approved standard and fallback wording.':''}:{})};});
      const approvalContent=currentApprovalContent(approval,saved);
      const updatedApproval={...approval,...(approvalContent?{content:approvalContent}:{}),title:saved.title,supplier:saved.supplier,version:nextVersion,status:'In review' as const,supplierRedliningComplete:false,document,reviewers,completedAt:undefined,reason:`Supplier Word changes applied; approval groups are reviewing the returned version.${legalControlledWordChanged?' Legal approval is required for changes outside the approved standard and fallbacks.':' Legal-approved wording is unchanged.'}`,submissions:[...approval.submissions,{version:nextVersion,note:'Returned supplier Word document · buyer-reviewed changes',phase:'Contract' as const,document,...(approvalContent?{content:approvalContent}:{})}]};
      saveApproval(approvalEvent(updatedApproval,draft.owner,'Returned Word version submitted to DAG',`Previously completed DAG roles were reset for the buyer-confirmed returned version. ${legalControlledWordChanged?'Legal was also returned to pending review.':'Prior Legal decision retained because Legal-controlled wording still matches policy.'} Legal can decide in parallel with supplier redlining.`));
    }
    if(counterproposed){
      const counterDraft={...saved,wordRedlining:{...(saved.wordRedlining??{exports:[],imports:[]}),externalCopyOutstanding:false,activeChannel:'Word' as const}};
      createWordExport(false,counterDraft,'Buyer counterproposal Word copy generated',false);
      toast.success('Buyer counterproposal applied and a revised Word document downloaded. Legal-owned wording will be reviewed in DAG.');
    }else toast.success(`${accepted.length} Word change${accepted.length===1?'':'s'} applied to the Connect draft. Review Legal-owned clauses in DAG.`);
  }
  function trackPreviewField(event: React.FocusEvent<HTMLDivElement>) {
    const target=event.target as HTMLElement;
    const editable=target.matches('input:not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]),textarea,select,[contenteditable="true"],[role="combobox"]')&&!target.hasAttribute('disabled');
    const editableContractContent=['type','clauses','terms'].includes(step);
    const externalWordCopy=wordRedlining.externalCopyOutstanding&&wordRedlining.exports.length>0;
    const supplierRoundActive=Boolean(supplierReviewState?.inviteActive&&!supplierReviewState.closed&&supplierEditWarningRoundRef.current!==supplierReviewState.round);
    const showWordConflict=externalWordCopy&&!suppressEditWarningRef.current;
    const showSupplierConflict=supplierRoundActive;
    if(allowNextEditFocus.current)allowNextEditFocus.current=false;
    else if(editable&&editableContractContent&&(showWordConflict||showSupplierConflict)&&!editConflictDialogOpen){
      pendingEditFocus.current=target;
      setEditConflictReason(showSupplierConflict?(showWordConflict?'both':'supplier'):'word');
      setEditConflictDialogOpen(true);target.blur();return;
    }
    const explicit=target.closest<HTMLElement>('[data-preview-field]')?.dataset['previewField'];
    if(explicit){setActivePreviewField(explicit);return;}
    const inputLabel=target.closest('label')?.textContent?.trim().toLowerCase()??'';
    const accessibleText=[target.getAttribute('aria-label'),target.getAttribute('placeholder'),inputLabel].filter(Boolean).join(' ').toLowerCase();
    const match=requestPreviewFields.find(field=>accessibleText.includes(field.label.toLowerCase()));
    if(match){setActivePreviewField(match.label);return;}
    if(target.closest('[data-form-section="agreement-type"]'))setActivePreviewField('Agreement type');
    else if(target.closest('[data-form-section="document-source"]'))setActivePreviewField('Document source');
    else if(target.closest('[data-form-section="classification"]'))setActivePreviewField(accessibleText.includes('zone')?'Zone':'Category');
    else if(target.closest('[data-form-section="contracting-parties"]'))setActivePreviewField(accessibleText.includes('parent')?'Parent supplier / group (optional)':accessibleText.includes('legal entit')?'Buyer legal entities':'Supplier');
    else if(target.closest('[data-form-section="agreement-period"]'))setActivePreviewField(accessibleText.includes('end')?'End date':accessibleText.includes('signature')?'Required signature date (optional)':'Effective date');
    else if(target.closest('[data-form-section="contract-name"]'))setActivePreviewField('Contract name');
    else if(target.closest('[data-form-section="business-context"]'))setActivePreviewField(accessibleText.includes('business owner')?'Business owner':'Why does the business need this agreement?');
    else if(target.closest('[data-form-section="governing-law"]'))setActivePreviewField('Governing law');
    else if(target.closest('[data-form-section="pricing-details"]'))setActivePreviewField('Pricing table');
    else if(target.closest('[data-form-section="scope"]'))setActivePreviewField('Scope');
    else setActivePreviewField('');
  }
  function continueEditingAfterConflictWarning() {
    if((editConflictReason==='word'||editConflictReason==='both')&&suppressEditWarningChecked){
      suppressEditWarningRef.current=true;
      const next={...draft,wordRedlining:{...wordRedlining,suppressEditWarning:true}};saveDraft(next);setDraft(next);
    }
    if((editConflictReason==='supplier'||editConflictReason==='both')&&supplierReviewState)supplierEditWarningRoundRef.current=supplierReviewState.round;
    const target=pendingEditFocus.current;pendingEditFocus.current=null;allowNextEditFocus.current=true;setEditConflictDialogOpen(false);
    window.setTimeout(()=>target?.focus(),30);
  }
  const hl = (_s: StepId) => 'transition-colors';
  const previewFieldHighlight = (field:string) => activePreviewField===field?'rounded-sm bg-primary-soft/70 px-1 transition-colors':'';
  function goToStep(next: StepId, clauseId?: string, editSelected = false, bypassPending = false) {
    const destination: StepId = next === 'legal' ? 'review' : next === 'terms' && !isNoContract ? 'clauses' : next;
    if (!bypassPending && destination !== step && taskEditsPending) {
      setPendingTaskChange({ next, ...(clauseId ? { clauseId } : {}), ...(editSelected ? { editSelected } : {}) });
      return;
    }
    if (next === 'legal' && !legalReviewRequired) {
      const nextDraft=draft.legalPreReviewNotRequired?draft:{...draft,legalPreReviewNotRequired:true,legalPreReviewSkipped:false,activity:[`Legal pre-review not required: approved template unchanged; governing law recorded as a separate clause · simulated`,...draft.activity]};
      if(nextDraft!==draft){saveDraft(nextDraft);setDraft(nextDraft);draftAtOpen.current=nextDraft;}
      setLegalSkipped(false); setErrors([]); setStep('review');
      return;
    }
    const apply = () => {
      if (destination !== step) resetTaskScrollOnChange.current = !clauseId;
      setStep(destination);
      if (destination === 'clauses') {
        setCoreTermsInitiallyOpen(!clauseId);
        setFocusClause(clauseId ?? '');
        setEditingClause(clauseId && editSelected ? clauseId : '');
      } else {
        setFocusClause('');
        setEditingClause('');
      }
    };
    apply();
  }

  function openSetupField(fieldId: string) {
    goToStep('type', undefined, false, true);
    window.setTimeout(() => {
      const target = document.querySelector<HTMLElement>(`[data-form-section="${fieldId}"]`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target?.querySelector<HTMLElement>('input,button,[role="combobox"],textarea')?.focus({ preventScroll: true });
    }, 180);
  }

  function finishCurrentClause(clauseId?: string) {
    const currentId = clauseId || focusClause || 'scope';
    const currentIndex = clauseSequence.indexOf(currentId);
    const currentEntry = orderedClauseEntries.find(entry => entry.id === currentId);
    const currentText = currentId === 'scope' ? clausePlainText(draft.scope)
      : currentId === 'committed-value' ? (Number(draft.value) <= 0 ? 'No Contract Spend' : draft.value)
      : currentId === 'payment-terms' ? draft.paymentDays
      : currentId === 'pricing-table' ? (draft.pricingVolume ? 'Pricing table added' : '')
      : currentId === 'rebate-terms' ? (draft.rebateTerms ? 'Rebate configured' : '')
      : currentId.startsWith('commercial-term-') ? draft.commercialTermOverrides?.[currentId] ?? commercialTermDefaults[currentId] ?? (currentId === 'commercial-term-term' ? `${draft.start} ${draft.end}` : currentId === 'commercial-term-currency' ? currency : '')
      : currentId === 'sow-service-levels' ? draft.sowSections?.serviceLevels ?? ''
      : currentId === 'sow-deliverables' ? draft.sowSections?.deliverables ?? ''
      : currentId === 'sow-charges-payment' ? draft.sowSections?.chargesPayment ?? ''
      : currentId === 'sow-other' ? draft.sowSections?.other ?? ''
      : currentId.startsWith('general-standard-') ? draft.generalStandardOverrides?.[currentId] ?? generalStandardDefaultText(Number(currentId.replace('general-standard-', '')) - 1)
      : clausePlainText(currentEntry?.kind === 'legal' && currentEntry.clause ? currentEntry.clause.text : '');
    if (!currentText.trim()) {
      setClauseError(currentId === 'scope' ? 'Add the contract scope before marking it done.' : 'Complete this clause or remove it before continuing.');
      setEditingClause(currentId);
      return;
    }
    setClauseError('');
    setReviewedClauseIds(current => new Set(current).add(currentId));
    const nextId = clauseSequence[currentIndex + 1];
    if (nextId) {
      setFocusClause(nextId);
      setEditingClause(nextId);
      setPendingPreviewScrollId(nextId);
      return;
    }
    setFocusClause('');
    setEditingClause('');
  }

  const canvasMode = step === 'clauses';
  const contractLanguageName = draft.bilingualLanguage === 'pt-BR' ? 'Portuguese' : draft.bilingualLanguage === 'es' ? 'Spanish' : 'English';
  const translatedClause = (key: string) => draft.bilingualTranslations?.[key] ?? (key === 'rebate-terms' ? draft.bilingualTranslations?.['commercial-rebate'] : undefined) ?? '';
  const bilingualContent = (english: ReactNode, key: string) => !draft.bilingualLanguage ? english : translatedClause(key) ? <div className="whitespace-pre-wrap" dangerouslySetInnerHTML={{__html:clauseHtml(translatedClause(key))}}/> : <span className="text-unfavorable">{contractLanguageName} wording needs review.</span>;
  const localizedClauseTitle = (title: string) => {
    if (!draft.bilingualLanguage) return title;
    const pt: Record<string,string> = { 'Master Services Agreement':'Contrato Mestre de Serviços', 'Statement of Work':'Declaração de Trabalho', 'Contracting parties':'Partes contratantes', 'Payment Terms':'Condições de pagamento', 'Term & Renewal':'Prazo e renovação', 'Auto-Renewal':'Renovação automática', 'Scope & Deliverables':'Escopo e entregáveis', 'Limitation of Liability':'Limitação de responsabilidade', 'Indemnification':'Indenização', 'Termination for Convenience':'Rescisão por conveniência', 'Data Protection':'Proteção de dados', 'Confidentiality':'Confidencialidade', 'Governing Law':'Lei aplicável', 'Service Levels':'Níveis de serviço', 'Price Adjustment':'Reajuste de preços', 'Intellectual Property':'Propriedade intelectual', 'Audit Rights':'Direitos de auditoria', 'Insurance':'Seguro', 'Force Majeure':'Força maior', 'Warranties':'Garantias', 'Rebate':'Rebate', 'Pricing Table':'Tabela de Preços', 'Take-or-Pay / Minimum Volume':'Take-or-pay / volume mínimo', 'Incoterm':'Incoterm', 'Most-Favoured-Nation (MFN)':'Cláusula de nação mais favorecida (MFN)', 'Meet Competition':'Igualação de oferta concorrente', 'Continuous Improvement':'Melhoria contínua', 'Tolling Rights':'Direitos de industrialização por encomenda', 'Sustainability · Eclipse':'Sustentabilidade · Eclipse' };
    const es: Record<string,string> = { 'Master Services Agreement':'Acuerdo Marco de Servicios', 'Statement of Work':'Declaración de Trabajo', 'Contracting parties':'Partes contratantes', 'Payment Terms':'Condiciones de pago', 'Term & Renewal':'Plazo y renovación', 'Auto-Renewal':'Renovación automática', 'Scope & Deliverables':'Alcance y entregables', 'Limitation of Liability':'Limitación de responsabilidad', 'Indemnification':'Indemnización', 'Termination for Convenience':'Terminación por conveniencia', 'Data Protection':'Protección de datos', 'Confidentiality':'Confidencialidad', 'Governing Law':'Ley aplicable', 'Service Levels':'Niveles de servicio', 'Price Adjustment':'Ajuste de precios', 'Intellectual Property':'Propiedad intelectual', 'Audit Rights':'Derechos de auditoría', 'Insurance':'Seguro', 'Force Majeure':'Fuerza mayor', 'Warranties':'Garantías', 'Rebate':'Rebate', 'Pricing Table':'Tabla de precios', 'Take-or-Pay / Minimum Volume':'Take-or-pay / volumen mínimo', 'Incoterm':'Incoterm', 'Most-Favoured-Nation (MFN)':'Cláusula de nación más favorecida (MFN)', 'Meet Competition':'Igualación de oferta competidora', 'Continuous Improvement':'Mejora continua', 'Tolling Rights':'Derechos de maquila', 'Sustainability · Eclipse':'Sostenibilidad · Eclipse' };
    return (draft.bilingualLanguage === 'pt-BR' ? pt : es)[title] ?? title;
  };
  const localizedClauseEditor = (key: string, title: string, englishValue: string, onEnglishChange: (value: string) => void, paymentVariables?: { structure: string; run: string; term: string; onClick: (key: 'structure' | 'run' | 'term') => void }, setupVariables?: { law: string; court: string; terminationNotice: string; onClick: (key: 'law' | 'court' | 'termination-notice') => void }) => draft.bilingualLanguage
    ? <label className="grid gap-1.5 text-sm font-medium">{title} · {contractLanguageName}<Textarea className="min-h-24 bg-muted/30 font-normal" value={translatedClause(key)} onChange={event=>update({bilingualTranslations:{...(draft.bilingualTranslations??{}),[key]:event.target.value}})} placeholder={`Enter ${contractLanguageName} wording`}/></label>
    : <InlineClauseEditor title={`${title} · English`} value={englishValue} onChange={onEnglishChange} paymentVariables={paymentVariables} setupVariables={setupVariables}/>;
  const directAssessmentSelect = (label: string, key: keyof NonNullable<AuthoringDraft['directAssessment']>, options: string[]) => {
    const inferred = key === 'rebateAssessment' ? inferComplianceAnswer('rebate') : undefined;
    const clauseInferred = Boolean(inferred) || key === 'mfn' && hasDirectClause('mfn') || key === 'takeOrPay' && (hasDirectClause('take-or-pay') || hasDirectClause('minimum volume'));
    const rawValue = key === 'priceBreakdownClear' ? (draft.directAssessment?.priceBreakdownClear === undefined ? '' : draft.directAssessment.priceBreakdownClear ? 'Yes' : 'No') : key === 'progressiveDiscount' ? (draft.directAssessment?.progressiveDiscount === undefined ? '' : draft.directAssessment.progressiveDiscount ? 'Yes' : 'No') : key === 'rebateAssessment' ? inferred?.value ?? draft.complianceAnswers?.['rebate'] ?? '' : key === 'mfn' ? effectiveMfnAssessment ?? '' : key === 'takeOrPay' ? effectiveTakeOrPayAssessment ?? '' : key === 'sustainability' ? effectiveSustainabilityAssessment ?? '' : String(draft.directAssessment?.[key] ?? '');
    const updateAnswer = (value: string) => {
      const booleanKey = key === 'priceBreakdownClear' || key === 'progressiveDiscount';
      if (key === 'rebateAssessment') update({ complianceAnswers: { ...(draft.complianceAnswers ?? {}), rebate: value }, directAssessment: { ...(draft.directAssessment ?? {}), rebateAssessment: value as 'Yes' | 'No' } });
      else updateDirectAssessment({ [key]: booleanKey ? (value === 'Yes' ? true : value === 'No' ? false : undefined) : value } as NonNullable<AuthoringDraft['directAssessment']>);
      if (key === 'sustainability') {
        const clause = sustainabilityClause;
        const source = clause && (approvedLibrary.find(item => item.id === clause.id) ?? approvedLibrary.find(item => item.name === clause.name));
        const optionIndex = value === 'Eclipse Advanced' ? 0 : value === 'Minimal or none' ? 1 : -1;
        const sustainabilityOptions = ['Supplier will meet the Eclipse Advanced requirements for this category, including enhanced measurable targets, periodic performance reporting and corrective actions for material gaps.', 'Supplier will meet the minimum applicable legal requirements and the Buyer’s baseline sustainability expectations for this category, without additional category-specific targets unless agreed in writing.'];
        const wording = optionIndex < 0 ? source?.standard ?? SYSTEM_CLAUSE_TEMPLATES['sustainability-eclipse']?.text : source?.fallbacks[optionIndex] ?? sustainabilityOptions[optionIndex];
        if (clause && wording) editClause(clause.id, { text: wording, position: optionIndex < 0 ? 'Standard' : 'Fallback' });
      }
    };
    const specialOption = (option: string) => key === 'sustainability' ? option === 'Eclipse' ? 'Standard' : option === 'Eclipse Advanced' ? 'Advanced' : option === 'Minimal or none' ? 'Minimal' : option : option;
    return <fieldset key={key} className="grid min-w-0 gap-2 border-b px-4 py-3 text-sm last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"><legend className="sr-only">{label}</legend><div className="min-w-0"><p className="font-medium">{label}<RequiredDot/>{clauseInferred&&<span className="ml-2 text-xs font-normal text-muted-foreground">{inferred?.reason ?? 'Set from selected clause'}</span>}</p></div>{options.length <= 3 ? <div className="flex flex-wrap gap-2">{options.map(option=><Button key={option} type="button" size="xSmall" variant="tertiary" selected={rawValue === option} disabled={clauseInferred} onClick={()=>updateAnswer(option)}>{specialOption(option)}</Button>)}</div> : <NativeSelect aria-label={label} value={rawValue} onChange={event=>updateAnswer(event.target.value)}><option value="">Choose an answer</option>{options.map(option=><option key={option} value={option}>{option}</option>)}</NativeSelect>}</fieldset>;
  };
  const taskTwo = step === 'clauses' || step === 'terms';
  const formPanelRef = usePanelRef();
  const previewPanelRef = usePanelRef();
  const formPanelSize = viewportMode === 'small' ? (mobilePane === 'form' ? '100' : '0') : viewportMode === 'notebook' ? (previewVisible ? '70' : '100') : taskTwo ? '55' : '60';
  const previewPanelSize = viewportMode === 'small' ? (mobilePane === 'preview' ? '100' : '0') : viewportMode === 'notebook' ? (previewVisible ? '30' : '0') : taskTwo ? '45' : '40';
  useEffect(() => { formPanelRef.current?.resize(formPanelSize); previewPanelRef.current?.resize(previewPanelSize); }, [formPanelSize, previewPanelSize, formPanelRef, previewPanelRef]);
  useEffect(() => {
    if (step !== 'type' || !draft.collaborationModel) { setSetupTemplateGenerating(false); return; }
    setSetupTemplateGenerating(true);
    const timer = window.setTimeout(() => setSetupTemplateGenerating(false), 620);
    return () => window.clearTimeout(timer);
  }, [step, draft.collaborationModel, draft.category, draft.subcategory, legalTemplate.name]);
  const setupPreview = step === 'type' && Boolean(draft.collaborationModel);
  const requestPreview = isNoContract && (step === 'type' || step === 'terms');
  const taskProgress = (id: StepId) => {
    if (id === 'type') {
      const checks = [draft.title.trim() && draft.title !== 'New Contract', (draft.sapOutlineAgreement??true)?draft.supplier:draft.parentSupplier, draft.category && draft.subcategory, draft.zone, legalEntityValues.length, draft.start, draft.end, draft.businessNeed?.trim(), draft.businessOwners?.length || (draft.businessOwnerName&&draft.businessOwnerEmail), ...(commercial ? [draft.spendReviewed, Number(draft.value.replace(/,/g,'')) <= 0 || draft.valueBasis] : [])];
      const filled = checks.filter(Boolean).length;
      return { filled, total: checks.length, started: filled > 0, done: stepDone.type };
    }
    if (id === 'supporting') {
      const attached = Boolean(draft.supportingDocuments?.some(document => document.category === 'Project Evidence' || document.category === 'Negotiation deck'));
      return { filled: attached ? 1 : 0, total: 1, started: attached, done: stepDone.supporting };
    }
    if (id === 'compliance') {
      const filled = applicableComplianceQuestions.filter(question=>Boolean(effectiveComplianceAnswer(question.id))).length;
      return { filled, total: applicableComplianceQuestions.length, started: filled>0, done: stepDone.compliance };
    }
    if (id === 'risk') {
      const filled = RISK_MANAGEMENT_QUESTIONS.filter((_,index)=>Boolean(effectiveRiskAnswer(index))).length;
      return { filled, total: RISK_MANAGEMENT_QUESTIONS.length, started: filled>0, done: stepDone.risk };
    }
    if (id === 'direct-assessment') return { filled: directAssessmentRequiredValues.filter(value => value !== undefined && value !== null && value !== '').length, total: directAssessmentRequiredValues.length, started: directAssessmentProgress.count > 0, done: stepDone['direct-assessment'] };
    if (id === 'clauses' || id === 'terms') {
      const items = commercial ? [
        Boolean(draft.spendReviewed),
        Number(draft.value.replace(/,/g,'')) <= 0 || Boolean(draft.valueBasis),
        Boolean(draft.paymentDays.trim()),
        Boolean(draft.paymentTermMethod),
        Boolean(draft.paymentRunFrequency),
        allClausesReviewed,
      ] : [allClausesReviewed];
      return { filled: items.filter(Boolean).length, total: items.length, started: items.some(Boolean), done: stepDone.clauses };
    }
    if (id === 'review' || id === 'legal') {
      const filled = [draft.status === 'Negotiation' || supplierReviewSkipped || draft.supplierReviewSkipped || draft.supplierPreReviewApproved, !draft.businessOwnerReviewSelected || draft.businessOwnerReviewCompleted || draft.supplierReviewers?.some(person=>person.role==='Business owner'&&person.status==='Submitted'), draft.legal?.status === 'In review' || legalOk || draft.legalPreReviewSkipped || draft.legalPreReviewNotRequired].filter(Boolean).length;
      return { filled, total: 2, started: filled > 0, done: stepDone.review };
    }
    return { filled: currentApproval ? 1 : 0, total: 1, started: Boolean(currentApproval), done: approvalTaskDone };
  };
  const buyerQuickActions = [{id:'rebate',label:'Rebate'},{id:'pricing-table',label:'Pricing Table'},...Object.entries(COMPLIANCE_CLAUSE_TEMPLATES).map(([id,item])=>({id,label:item.name}))];
  const primaryCommercialSchedule:1|3 = isStandardMsa ? 1 : 3;
  const activeQuickActionIdsForSchedule = (schedule:1|2|3) => [
    ...(schedule===2 ? draft.clauses.some(clause=>clause.id==='system-rebate-s2')?['rebate']:[] : schedule===primaryCommercialSchedule&&(draft.rebateTerms||draft.clauses.some(clause=>clause.id==='commercial-rebate'))?['rebate']:[]),
    ...(schedule===2 ? draft.sowPricingVolume?['pricing-table']:[] : draft.pricingVolume&&schedule===primaryCommercialSchedule?['pricing-table']:[]),
    ...Object.keys(COMPLIANCE_CLAUSE_TEMPLATES).filter(id=>draft.clauses.some(clause=>clause.id===`compliance-${id}-s${schedule}`||(clause.id===`compliance-${id}`&&(clause.schedule??3)===schedule))),
  ];
  const renderClauseAddButton = (label:string, schedule:1|2|3=3, style:'primary'|'secondary'='primary') => <ClauseLibraryPopover index={draft.clauses.length} library={typeLibrary} mine={myClauses} clauses={draft.clauses} onOpen={setClauseInsertAt} onUse={(insertIndex,clause,wording,position)=>applyFromLibrary(clause,wording,position,insertIndex,schedule)} onCreateNew={index=>startCreatingClause(index,schedule)} onQuickAction={runClauseQuickAction} onRemove={removeClauseOption} quickActions={buyerQuickActions} activeQuickActions={activeQuickActionIdsForSchedule(schedule)} schedule={schedule}><Button type="button" variant={style==='secondary'?'secondary':'primary'} size="small" className={style==='secondary'?'h-11 w-full justify-start px-3':''}><Plus className="size-4"/>{label}</Button></ClauseLibraryPopover>;
  const valueBasisControl = <div data-dag-field="value-basis" className={`mt-3 ${dagFieldError('value-basis')}`}><p className="mb-1 text-xs font-medium text-muted-foreground">Value basis<RequiredDot/></p><PillFilterGroup ariaLabel="Value basis" size="small" value={valueBasis} options={[{value:'Total value',label:'Total value'},{value:'Annual value',label:'Annual value'}]} onValueChange={option=>applySpendValue(draft.value, option as AuthoringDraft['valueBasis'])}/></div>;
  const enteredSpendLabel = currency === 'USD' ? fmtAbbreviatedUsd(Number(draft.value.replace(/,/g,'')) || 0) : `${currency} ${fmtMoney(Number(draft.value.replace(/,/g,'')) || 0)}`;
  const valueNormalizationNote = Number(draft.value.replace(/,/g,''))>0 ? <div className="mt-2 space-y-1 text-xs text-muted-foreground">{valueBasis&&<><p>{valueBasis==='Annual value' ? `Annual value × ${durationMonths} months (${(durationMonths/12).toFixed(2)} years)` : 'Total contract value used as entered'}</p><p>Approval basis ≈ <strong className="font-semibold text-foreground">{fmtAbbreviatedUsd(dagSpendUsd)}</strong></p></>}{currency!=='USD'&&<p>FX snapshot · 1 {currency} = USD {fxSnapshot.usdPerUnit.toFixed(6)} · {fxSnapshot.asOf}, {fxSnapshot.quoteTime} · Investing.com</p>}</div> : null;
  const contractSpendEditor = <div data-dag-field="value" className={dagFieldError('value')}><label className="block text-sm font-medium">Contract Spend<RequiredDot/><div className="mt-1 grid grid-cols-[minmax(7.5rem,0.28fr)_minmax(0,1fr)] gap-2"><NativeSelect aria-label="Currency" className="w-full" value={currency} onChange={event => { const nextCurrency=event.target.value; const nextUsd=normalizeDagSpendToUsd(Number(draft.value.replace(/,/g,''))||0,nextCurrency,valueBasis,draft.start,draft.end); update({currency:nextCurrency,...(nextUsd>500_000?{sapOutlineAgreement:false}:{})}); }}>{CURRENCIES.map(value => <option key={value}>{value}</option>)}</NativeSelect><Input aria-label="Contract Spend" inputMode="decimal" value={fmtAmount(draft.value)} onFocus={()=>{setSpendEditing(true);if(!draft.spendReviewed)update({spendReviewed:true});}} onBlur={()=>{setSpendEditing(false);applySpendValue(draft.value,draft.valueBasis,true);}} onChange={event => applySpendValue(event.target.value,draft.valueBasis,false)} placeholder="0.00" className="min-w-0 text-right tabular-nums"/></div></label>{valueBasisControl}{Number(draft.value) > 0 ? <span className="mt-1 block text-xs text-muted-foreground">Entered amount · {enteredSpendLabel}</span> : <span role="status" className="mt-1 block text-xs text-muted-foreground">No Contract Spend</span>}{valueNormalizationNote}</div>;
  const paymentTermsSetupEditor = <div className="mt-3 space-y-4"><div data-payment-structure><PaymentTiersEditor optional={Number(draft.value) <= 0} value={draft.paymentTiers} onChange={value => update({ paymentTiers: value })} modeOpen={paymentPopover === 'structure'} onModeOpenChange={open => setPaymentPopover(open ? 'structure' : null)}/></div><div className="grid gap-4 sm:grid-cols-2"><div><label data-dag-field="payment" className={`block text-sm font-medium ${dagFieldError('payment')}`}>Term<RequiredDot/><div className="mt-1"><InputGroup className="h-10"><InputGroupInput aria-label="Term in days" inputMode="numeric" data-payment-term-trigger value={draft.paymentDays} onChange={event => update({ paymentDays: event.target.value.replace(/[^0-9]/g, '') })} placeholder="Number of days" className="px-3"/><InputGroupAddon align="inline-end"><InputGroupText>days</InputGroupText></InputGroupAddon></InputGroup></div></label><div data-dag-field="payment-basis" className={`mt-3 ${dagFieldError('payment-basis')}`}><p className="text-xs font-medium text-muted-foreground">Due date basis<RequiredDot/></p><div className="mt-1 flex flex-wrap gap-2"><HoverCard openDelay={200}><HoverCardTrigger asChild><button type="button" data-payment-term-method="Net" aria-pressed={paymentTermMethod === 'Net'} onClick={() => update({ paymentTermMethod: 'Net' })} style={{order:2}} className={`rounded-full border px-3 py-1 text-xs transition-colors ${paymentTermMethod === 'Net' ? 'border-primary bg-primary-soft text-foreground' : 'border-input bg-background hover:border-primary hover:bg-primary-soft'}`}>Net</button></HoverCardTrigger><HoverCardContent className="max-w-64 text-xs leading-5">Counts the selected number of calendar days from the invoice date.</HoverCardContent></HoverCard><HoverCard openDelay={200}><HoverCardTrigger asChild><button type="button" data-payment-term-method="End of month" aria-pressed={paymentTermMethod === 'End of month'} onClick={() => update({ paymentTermMethod: 'End of month' })} style={{order:1}} className={`rounded-full border px-3 py-1 text-xs transition-colors ${paymentTermMethod === 'End of month' ? 'border-primary bg-primary-soft text-foreground' : 'border-input bg-background hover:border-primary hover:bg-primary-soft'}`}>End of month</button></HoverCardTrigger><HoverCardContent className="max-w-72 text-xs leading-5">Uses the last day of the invoice month as the baseline, then adds the selected number of calendar days.</HoverCardContent></HoverCard></div></div></div><label data-form-section="payment-run" data-dag-field="payment-run" className={`block scroll-mt-5 text-sm font-medium ${dagFieldError('payment-run')}`}>Payment run frequency<RequiredDot/><Select open={paymentPopover === 'run'} onOpenChange={open => setPaymentPopover(open ? 'run' : null)} value={draft.paymentRunFrequency ?? ''} onValueChange={value => update({ paymentRunFrequency: value })}><SelectTrigger data-payment-run-trigger className="mt-1"><SelectValue placeholder="Not set"/></SelectTrigger><SelectContent><SelectItem value="1x month">1x month</SelectItem><SelectItem value="2x month">2x month</SelectItem><SelectItem value="3x month">3x month</SelectItem><SelectItem value="4x month">4x month</SelectItem></SelectContent></Select></label></div><ClauseReminderControl mode="obligation" alert={draft.paymentTermAlert} targetName="Payment terms" onChange={paymentTermAlert => update({ paymentTermAlert })} /></div>;
  return <div className="flex h-full min-h-0 flex-col gap-5 overflow-hidden">
    {finished && <DraftCompletionOverlay draft={draft} templateName={template?.name} legalPending={legalReviewRequired && !legalOk}/>}
    <Heading className="min-h-14 shrink-0 border-b pb-2">
      <HeadingContent className="flex min-w-0 items-center gap-2.5">
        <IconButton icon={<ArrowLeft className="size-4" />} label="Back to contracts" onClick={() => navigate({ to: '/my-contracts' })} className="shrink-0 bg-transparent" />
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <HeadingTitle level={1} className="truncate">{draft.title || 'Untitled contract'}</HeadingTitle>
          <HeadingDescription className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-support">
            <span className="tabular-nums">{draft.id}</span><span aria-hidden="true">·</span>
            <Pill tone={currentApproval?.phase==='Request'||sharedReviewActive ? 'primary' : 'neutral'}>{currentApproval?.phase==='Request'?'DAG in progress':sharedReviewActive ? 'Supplier review' : 'Draft'}</Pill>
            <span aria-live="polite">{taskEditsPending ? 'Unsaved changes' : 'All changes saved'}</span>
          </HeadingDescription>
        </div>
      </HeadingContent>
      <HeadingActions className="gap-1.5">
        {currentApproval ? <HeadingStatus className="hidden text-support text-muted-foreground sm:inline-flex">DAG in progress · {currentApproval.reviewers.filter(reviewer=>reviewer.status==="Approved").length}/{currentApproval.reviewers.length} approved</HeadingStatus> : null}
        <Popover><PopoverTrigger asChild><Button size="small" variant="tertiary" className="h-8 gap-1.5 px-2.5 text-xs"><Share2 className="size-3.5"/>Share Document</Button></PopoverTrigger><PopoverContent align="end" className="w-72 space-y-1.5 p-2"><p className="px-2 py-1 text-xs font-semibold text-muted-foreground">Send to supplier</p><Button type="button" variant="ghost" className="h-auto w-full justify-start gap-2.5 py-2 text-left" onClick={()=>ask('supplier','Connect')}><ExternalLink className="size-4 shrink-0"/><span><span className="block text-sm font-medium">Send online document link</span><span className="block text-xs font-normal text-muted-foreground">Supplier reviews in Connect</span></span></Button><Button type="button" variant="ghost" className="h-auto w-full justify-start gap-2.5 py-2 text-left" onClick={()=>ask('supplier','Word')}><WordDocumentIcon/><span><span className="block text-sm font-medium">Send editable Word document</span><span className="block text-xs font-normal text-muted-foreground">Download a .docx and email it</span></span></Button><DropdownMenuSeparator/><p className="px-2 py-1 text-xs font-semibold text-muted-foreground">Copy a link</p><Button type="button" variant="ghost" className="w-full justify-start" onClick={async()=>{const link=`${window.location.origin}/supplier-review/${encodeURIComponent(draft.id)}`;try{await navigator.clipboard.writeText(link);toast.success('Supplier link copied');}catch{toast.error('Could not copy the supplier link');}}}><Copy className="size-4"/>Copy supplier link</Button><Button type="button" variant="ghost" className="w-full justify-start" onClick={async()=>{const link=`${window.location.origin}/contract-creation?contractId=${encodeURIComponent(draft.id)}&step=review`;try{await navigator.clipboard.writeText(link);toast.success('Internal link copied');}catch{toast.error('Could not copy the internal link');}}}><Copy className="size-4"/>Copy internal link</Button></PopoverContent></Popover>
        <DropdownMenu><DropdownMenuTrigger asChild><Button size="small" variant="tertiary" className="h-8 gap-1.5 px-2.5 text-xs" aria-label="Word document actions"><WordDocumentIcon/>Download / Upload<ChevronDown className="size-3.5"/></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-64"><DropdownMenuItem onSelect={()=>openWordDownload()}><Download className="size-4"/>Download Word<span className="ml-auto text-xs text-muted-foreground">Editable copy</span></DropdownMenuItem><DropdownMenuSeparator/><DropdownMenuItem disabled={step!=='review'} onSelect={()=>openWordReturn()}><Upload className="size-4"/>Upload revised Word<span className="ml-auto text-xs text-muted-foreground">Review changes</span></DropdownMenuItem></DropdownMenuContent></DropdownMenu>
        <Button size="small" variant="tertiary" className="h-8 gap-1.5 px-2.5 text-xs" onClick={() => setHistory(true)}><History className="size-3.5"/>History</Button>
      </HeadingActions>
    </Heading>
    {!canvasMode && intake && <div className="rounded-md border-l-4 border-primary bg-primary-soft/40 p-3 text-sm"><b>From request {intake.id}</b> · {intake.supplier} · needed by {intake.neededBy}<p className="text-xs text-muted-foreground">{intake.purpose}</p></div>}
    {!canvasMode && unavailable && <div className="rounded-md bg-unfavorable-soft p-3 text-sm">This request must finish intake review before drafting.</div>}
    {!canvasMode && draft.legal?.status === 'Changes proposed' && <div className="border-l-4 border-primary bg-primary-soft/40 p-3 text-sm"><strong>Legal returned v{draft.legal.version} to Procurement</strong><p className="mt-1 whitespace-pre-wrap">{draft.legal.note}</p></div>}
    <nav aria-label="Creation tasks" className="-mx-1 shrink-0">
      <Select value={step} onValueChange={value=>goToStep(value as StepId)}><div className="flex items-center gap-3 px-1 py-1 min-[1024px]:hidden"><div className="min-w-0 flex-1"><span className="mb-1 block text-[11px] text-muted-foreground">Current task</span><SelectTrigger className="h-10"><SelectValue /></SelectTrigger></div><div className="shrink-0 text-right"><span className="text-xs text-muted-foreground">{taskList.findIndex(task=>task.id===step)+1} of {taskList.length}<br/>tasks</span>{step!=='approvals'&&<div className="mt-1 flex gap-1"><Button type="button" size="sm" variant={mobilePane==='form'?'secondary':'ghost'} className="h-7 px-2 text-[11px]" onClick={()=>setMobilePane('form')}>Form</Button><Button type="button" size="sm" variant={mobilePane==='preview'?'secondary':'ghost'} className="h-7 px-2 text-[11px]" onClick={()=>setMobilePane('preview')}>Preview</Button></div>}</div></div><SelectContent>{taskList.map(task=><SelectItem key={task.id} value={task.id}>{task.title}</SelectItem>)}</SelectContent></Select>
      <ol className="hidden h-11 items-stretch gap-5 overflow-x-auto border-b px-1 min-[1024px]:flex min-[1440px]:gap-6">{taskList.map(task=>{const meta=taskProgress(task.id);const active=step===task.id;const status=meta.done?'Completed':meta.started?'In progress':task.id==='approvals'&&requestApprovalRequirements.length?'Not started · missing details':'Not started';return <li key={task.id} className="flex shrink-0"><button type="button" aria-current={active?'step':undefined} aria-label={`${task.title}, ${status}, ${meta.filled} of ${meta.total}`} onClick={()=>goToStep(task.id)} className={`relative flex items-center gap-2 border-b-[3px] px-1 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${active?'border-primary text-foreground':'border-transparent text-muted-foreground hover:text-foreground'}`}><span className="relative grid size-5 shrink-0 place-items-center" aria-hidden="true"><svg viewBox="0 0 28 28" className="absolute inset-0 size-5 -rotate-90"><circle cx="14" cy="14" r="11" fill="none" stroke="currentColor" strokeOpacity=".18" strokeWidth="3"/><circle cx="14" cy="14" r="11" fill="none" stroke={meta.done?'var(--favorable)':'var(--primary)'} strokeWidth="3" strokeDasharray={`${2*Math.PI*11}`} strokeDashoffset={`${2*Math.PI*11*(1-meta.filled/meta.total)}`} strokeLinecap="round"/></svg>{meta.done?<Check className="relative size-2.5 text-favorable"/>:<span className="relative text-[7px] font-semibold tabular-nums">{meta.filled}/{meta.total}</span>}</span><span className="whitespace-nowrap text-[13px] font-medium">{task.title}</span></button></li>;})}</ol>
    </nav>
    {step!=='approvals'&&<div className="hidden justify-end min-[1024px]:flex min-[1440px]:hidden"><Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={()=>setPreviewVisible(value=>!value)}>{previewVisible?<><EyeOff className="size-3.5"/>Hide preview</>:<><Eye className="size-3.5"/>Show preview</>}</Button></div>}
    {step==='approvals' ? (
      <section data-authoring-scroll data-form-section="dag-start" className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-card p-5 sm:p-6">
        {currentApproval ? <div className="flex h-full min-h-0 flex-1 flex-col gap-3"><ApprovalWorkspace key={draft.id} contractId={draft.id}/></div> : <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(300px,0.9fr)]">
          <section className="min-w-0 space-y-5 rounded-md border bg-card p-5 sm:p-6">
              <div><h2 className="text-base font-semibold">Approval groups</h2><p className="mt-1 text-xs text-muted-foreground">Review the required roles, then add or change people for this request before starting.</p></div>
            {!requiredDagStages.length&&<div role="status" className="rounded-md border border-unfavorable/40 bg-unfavorable-soft/30 p-3 text-sm"><p className="font-medium">No approval groups match this request yet.</p><p className="mt-1 text-xs text-muted-foreground">Check Category and subcategory, Contract Spend, payment term, Zone and country, Collaboration Model, contract type, entity and applicable compliance answers.</p></div>}
            {requiredDagStages.map(stage=><section key={stage.step} className="space-y-3 rounded-md border p-3"><div><h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Step {stage.step}</h3><p className="mt-1 text-xs text-muted-foreground">Roles in this step can approve in parallel.</p></div><div className="space-y-3">{stage.roles.map(role=>{
              const picker=(className?:string)=><DagApproverPicker role={role} users={platformDagApprovers} buttonClassName={className ?? 'h-8 w-auto shrink-0'} onSelect={user=>addDagApprover(user,role)} onInvite={email=>createApproverAccess(role,email)}/>;
              const people=scopedDagApprovers.filter(person=>person.role===role);
              return <section key={role} data-dag-role={role} className={`space-y-2 ${dagValidationAttempted&&missingDagRoles.includes(role)?"rounded-sm outline outline-1 outline-unfavorable outline-offset-2":""}`}>
                <div className="flex items-center justify-between gap-3"><p className="text-xs font-medium text-foreground">{role}</p>{picker()}</div>
                {people.length>0?<div className="divide-y rounded-md border">{people.map(person=><label key={dagApproverKey(person)} className="flex min-w-0 cursor-pointer items-center gap-3 p-3"><Checkbox checked={selectedDagApprovers.includes(dagApproverKey(person))} onCheckedChange={checked=>toggleDagApprover(person,checked===true)} aria-label={`Select ${person.name} for ${role} approval`}/><span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary" aria-hidden="true">{person.name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{person.name}</span><span className="block truncate text-xs text-muted-foreground">{person.email}</span></span></label>)}</div>:<div className="flex min-h-14 items-center gap-3 rounded-md border px-3 py-2"><Users className="size-4 shrink-0 text-muted-foreground"/><span className="flex-1 text-sm text-muted-foreground">No approvers added</span></div>}
              </section>;
            })}</div></section>)}
            {dagValidationAttempted&&missingDagRoles.length>0&&<p role="alert" className="text-xs text-unfavorable">Select at least one approver for {missingDagRoles.join(', ')}.</p>}
          </section>
          <aside className="min-w-0 space-y-3"><Button type="button" variant="primary" size="medium" className="h-11 w-full justify-center active:scale-[.98]" onClick={startRequestApprovals}><Send className="size-4"/>Start DAG</Button>
            <section className="space-y-4 rounded-md border bg-card p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><h2 className="text-base font-semibold">Requirements to start</h2><span className="text-xs text-muted-foreground">{dagReadyRequirements} of {allDagRequirements.length} ready</span></div><div className="h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width]" style={{width:`${dagReadyRequirements/Math.max(1,allDagRequirements.length)*100}%`}}/></div><ul className="space-y-1">{allDagRequirements.map(requirement=><li key={requirement.id}><button type="button" onClick={()=>focusDagRequirement(requirement)} className={`flex w-full items-center gap-2 rounded-sm px-1 py-1.5 text-left text-sm hover:bg-muted ${requirement.missing&&dagValidationAttempted?'text-unfavorable':''}`}><span className="grid size-4 shrink-0 place-items-center">{requirement.missing?<CircleDashed className="size-3.5"/>:<Check className="size-3.5 text-favorable"/>}</span><span className="min-w-0 flex-1">{requirement.label}</span><span className="text-xs text-muted-foreground">{requirement.missing?'Required':'Complete'}</span>{requirement.missing&&<ChevronRight className="size-3.5 text-muted-foreground"/>}</button></li>)}</ul></section>
          </aside>
        </div>}
      </section>):<div className="min-h-0 min-w-0 flex-1"><ResizablePanelGroup orientation="horizontal" className="h-full min-h-0 items-stretch gap-0 overflow-hidden rounded-md"><ResizablePanel panelRef={formPanelRef} defaultSize={formPanelSize} minSize={viewportMode==='small'||(viewportMode==='notebook'&&!previewVisible)?'0':'38'} collapsible collapsedSize="0" className={`flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-card ${viewportMode==='small'||(viewportMode==='notebook'&&!previewVisible)?'':'min-w-[560px]'}`}><div data-authoring-scroll className="flex min-h-0 min-w-0 flex-1 overscroll-contain overflow-y-auto bg-card">
      <div className="min-w-0 flex-1 px-5" onFocusCapture={trackPreviewField} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setActivePreviewField('');}}>
    {/* LEFT · guided builder */}
    <div className="min-w-0">
      <section className="flex min-h-full flex-col bg-card px-3 py-2 sm:px-5">
        <div className="min-h-0 flex-1 pb-5">
        {step === 'review' ? <div className="mb-6 flex min-w-0 flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-2xl font-semibold">{taskList.find(task => task.id === step)?.title}</h2></div><div className="flex min-w-0 flex-wrap justify-start gap-2"><Popover><PopoverTrigger asChild><Button type="button" size="small" variant="tertiary" className="min-w-0 justify-center"><Share2 className="size-4"/>Share Document</Button></PopoverTrigger><PopoverContent align="end" className="w-72 space-y-1.5 p-2"><p className="px-2 py-1 text-xs font-semibold text-muted-foreground">Send to supplier</p><Button type="button" variant="ghost" className="h-auto w-full justify-start gap-2.5 py-2 text-left" onClick={()=>ask('supplier','Connect')}><ExternalLink className="size-4 shrink-0"/><span><span className="block text-sm font-medium">Send online document link</span><span className="block text-xs font-normal text-muted-foreground">Supplier reviews in Connect</span></span></Button><Button type="button" variant="ghost" className="h-auto w-full justify-start gap-2.5 py-2 text-left" onClick={()=>ask('supplier','Word')}><WordDocumentIcon/><span><span className="block text-sm font-medium">Send editable Word document</span><span className="block text-xs font-normal text-muted-foreground">Download a .docx and email it</span></span></Button><DropdownMenuSeparator/><p className="px-2 py-1 text-xs font-semibold text-muted-foreground">Copy a link</p><Button type="button" variant="ghost" className="w-full justify-start" onClick={async()=>{const link=`${window.location.origin}/supplier-review/${encodeURIComponent(draft.id)}`;try{await navigator.clipboard.writeText(link);toast.success('Supplier link copied');}catch{toast.error('Could not copy the supplier link');}}}><Copy className="size-4"/>Copy supplier link</Button><Button type="button" variant="ghost" className="w-full justify-start" onClick={async()=>{const link=`${window.location.origin}/contract-creation?contractId=${encodeURIComponent(draft.id)}&step=review`;try{await navigator.clipboard.writeText(link);toast.success('Internal link copied');}catch{toast.error('Could not copy the internal link');}}}><Copy className="size-4"/>Copy internal link</Button></PopoverContent></Popover><DropdownMenu><DropdownMenuTrigger asChild><Button type="button" size="small" variant="tertiary"><WordDocumentIcon/>Download / Upload<ChevronDown className="size-3.5"/></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-64"><DropdownMenuItem onSelect={()=>openWordDownload()}><Download className="size-4"/>Download Word</DropdownMenuItem><DropdownMenuSeparator/><DropdownMenuItem onSelect={()=>openWordReturn()}><Upload className="size-4"/>Upload revised Word</DropdownMenuItem></DropdownMenuContent></DropdownMenu><Button type="button" size="small" variant="secondary" className="min-w-0 justify-center" onClick={()=>{openCurrentSharedDocument('review');}}><ExternalLink className="size-4"/>Open Shared Document</Button></div></div> : <><div className="mb-1 flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-2xl font-semibold">{taskList.find(task => task.id === step)?.title}</h2><p className="mb-6 text-[13px] text-muted-foreground">{taskList.find(task => task.id === step)?.hint}</p></div>{(step === 'type' || step === 'clauses') && <div className="flex shrink-0 flex-wrap gap-2">{step === 'clauses' && <Button type="button" size="small" variant="tertiary" onClick={openWordDownload}><WordDocumentIcon/>Download Word</Button>}<Button type="button" size="small" variant="secondary" onClick={()=>{if(taskEditsPending)saveTaskEdits();stageAiCreationContext({draft,createdWithCopilot:true});void navigate({to:'/contract-bulk-import',search:{contractId:draft.id}});}}><Sparkles className="size-4"/>Fill with AI</Button></div>}</div></>}
        {extracting && <p role="status" className="-mt-3 mb-4 text-xs text-muted-foreground">Reading document and extracting suggested details…</p>}
        {step === 'type' && draft.sourceName && !extracting && <p className="-mt-3 mb-4 rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">Started from <span className="font-medium text-foreground">{draft.sourceName}</span>. Review any extracted values before continuing.</p>}

        {step === 'type' && <div className="space-y-8">
            {commercial && <section data-form-section="contract-spend" className="scroll-mt-5 border-t pt-5"><h3 className="text-section-title font-semibold">Contract Spend<RequiredDot/></h3><p className="mb-3 mt-1 text-xs text-muted-foreground">Enter the committed value and basis. This helps determine the setup and approval path.</p>{contractSpendEditor}</section>}
            {commercial && <section data-form-section="payment-terms" className="scroll-mt-5 border-t pt-5"><h3 className="text-section-title font-semibold">Payment Terms</h3><p className="mb-3 mt-1 text-xs text-muted-foreground">Set the payment schedule and the wording used in the agreement.</p>{paymentTermsSetupEditor}</section>}
          {!isNoContract && <section data-form-section="agreement-type" className="scroll-mt-5 border-t pt-6">
            <h3 className="text-section-title font-semibold">Agreement type<RequiredDot /></h3>
            <OptionSelect label="Agreement type" value={draft.templateId} onValueChange={id=>pickTemplate(id,{manuallySelected:true})} className="mt-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3" optionClassName="min-h-12 px-3 py-2" options={[...spendAwareTemplates].sort((a,b)=>AGREEMENT_TYPE_ORDER.indexOf(a.type)-AGREEMENT_TYPE_ORDER.indexOf(b.type)).map(t=>({value:t.id,title:<span className="flex flex-wrap items-baseline gap-x-1.5"><span className="font-semibold">{t.type}</span><span aria-hidden="true" className="text-muted-foreground">·</span><span className="text-muted-foreground">{t.name}</span></span>}))}/>
            {type==='NDA'&&<div data-dag-field="nda-direction" className={`mt-4 space-y-2 rounded-md border p-3 ${dagFieldError('nda-direction')}`}><p className="text-sm font-medium">Who will disclose confidential information?<RequiredDot /></p><PillFilterGroup ariaLabel="NDA disclosure direction" size="small" value={draft.ndaDirection??''} options={[{value:'One-way',label:'One-way NDA',description:'Only the supplier discloses confidential information to AB InBev.'},{value:'Two-way',label:'Two-way NDA',description:'Both AB InBev and the supplier may disclose confidential information.'}]} onValueChange={option=>update({ndaDirection:option,clauses:draft.clauses.map(clause=>clause.name.toLowerCase().includes('confidential')?{...clause,text:ndaDisclosureText(option)}:clause)})}/></div>}
            {type==='MSA'&&<div className="mt-4 space-y-2 rounded-md border p-3"><p className="text-sm font-medium">{isSaasMsa?'Include a SaaS Software Order (Schedule 2)?':'Include a Statement of Work with this MSA?'}</p><p className="text-xs text-muted-foreground">{isSaasMsa?'Add the subscription order and its service, territory, charge and term details inside this MSA.':'Add a project-specific SOW to this agreement now, or create a separate SOW linked to this MSA later.'}</p><PillFilterGroup ariaLabel={isSaasMsa?'Include a SaaS Software Order':'Include a Statement of Work'} size="small" value={(draft.includeInitialSow??true)?'Yes':'No'} options={[{value:'Yes',label:isSaasMsa?'Yes · include Schedule 2':'Yes · include an SOW'},{value:'No',label:isSaasMsa?'No · MSA only':'No · MSA only'}]} onValueChange={value=>update({includeInitialSow:value==='Yes'})}/></div>}
          </section>}
          {parentAgreementAtTop&&<section data-form-section="parent" className="scroll-mt-5 border-t pt-5"><div data-dag-field="parent" className={dagFieldError('parent')}>{parentAgreementField}</div><p className="mt-1 text-xs text-muted-foreground">Selecting the parent fills in matching supplier, classification, entity, dates and commercial details.</p></section>}
          <section data-form-section="document-source" className="scroll-mt-5 border-t pt-6">
            <div className="flex flex-wrap items-center gap-2"><h3 className="text-section-title font-semibold">Document source<RequiredDot /></h3><TooltipProvider delayDuration={200}><Tooltip><TooltipTrigger asChild><button type="button" aria-label="About document source" className="rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Info className="size-4" /></button></TooltipTrigger><TooltipContent side="right" className="w-72 space-y-2 text-xs leading-relaxed"><p><b>Our paper</b> starts from the company’s contract template.</p><p><b>Supplier paper</b> starts from a document provided by the supplier.</p><p><b>No paper</b> starts project and spend approvals without attaching a contract document. The contract can be added later.</p></TooltipContent></Tooltip></TooltipProvider></div>
            <div className="mt-3"><PillFilterGroup ariaLabel="Document source" size="medium" value={draft.origin==='Supplier paper'?'Supplier paper':'Our paper'} options={[{value:'Our paper',label:'Our paper',tooltip:'Start from the company’s contract template.'},{value:'Supplier paper',label:'Supplier paper',tooltip:'Start from a document provided by the supplier.'},{value:'No paper',label:'No paper',disabled:true,tooltip:'This option is disabled for your user profile.'}]} onValueChange={source=>selectDocumentSource(source==='Our paper'?'Buyer template':'Supplier paper')}/></div>
            {draft.origin==='Supplier paper'&&<div className={`mt-4 rounded-md border p-3 ${!supplierPaperDocument?'border-unfavorable bg-unfavorable-soft/30':''}`}><div className="flex flex-wrap items-center gap-3"><div className="min-w-0 flex-1"><p className="text-sm font-medium">Supplier paper document<RequiredDot /></p><p className="mt-1 text-xs text-muted-foreground">Upload the supplier-provided contract, then use Copilot to fill in the contract details and compare its clauses with Connect.</p>{supplierPaperDocument&&<p className="mt-2 truncate text-xs font-medium text-favorable">Attached · {supplierPaperDocument.name}</p>}</div><label className="shrink-0 cursor-pointer rounded-md border bg-background px-3 py-2 text-xs font-medium hover:bg-muted focus-within:ring-2 focus-within:ring-ring">{supplierPaperDocument?'Replace document':'Upload document'}<input className="sr-only" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" aria-label="Upload supplier paper document" onChange={event=>{const file=event.currentTarget.files?.[0];if(file)attachSupplierPaperFile(file);event.currentTarget.value='';}}/></label>{supplierPaperDocument&&<Button type="button" size="icon" variant="ghost" className="size-8" aria-label="Remove supplier paper document" onClick={removeSupplierPaperFile}><X className="size-4"/></Button>}</div>{supplierPaperDocument&&<div className="mt-3 border-t pt-3"><Button type="button" size="small" variant="secondary" onClick={extractSupplierPaperWithCopilot}><Sparkles className="size-4"/>Extract details with Copilot<ArrowRight className="size-4"/></Button></div>}</div>}
          </section>
          <section data-form-section="classification" className="scroll-mt-5 border-t pt-6">
            <h3 className="text-section-title font-semibold">Classification</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div data-dag-field="category" className={dagFieldError('category')}><TreeMultiSelect label="Category & subcategory" emptyLabel="Select category and subcategory" groups={CONTRACT_CATEGORY_GROUPS} value={categoryTreeSelection(draft.category,draft.subcategory)} singleItemSelection allowGroupSelection={false} fieldSize="medium" onApply={selection=>{const next=categoryFromTreeSelection(selection);const suggested=collaborationModelFor(draft.country,next.subcategory);update({...next,bilingualLanguage:undefined,bilingualTranslations:undefined,...(!draft.collaborationModelManual?{collaborationModel:suggested}:{})});}}/></div>
              <div data-dag-field="zone" className={dagFieldError('zone')}><TreeMultiSelect label="Zone & country" emptyLabel="Select one or more zones or countries" groups={CONTRACT_ZONE_GROUPS} value={zoneTreeSelectionForDraft(draft)} fieldSize="medium" onApply={selection=>{const selections=zoneSelectionsFromTree(selection);const primary=selections[0];const country=primary?.countries.length===1?primary.countries[0]:'';const zone=primary?.zone??'';const suggested=collaborationModelFor(country,draft.subcategory);const entities=entitiesSuggestedForSelections(selections,draft.sapOutlineAgreement??true);update({zone,country,zoneCountrySelections:selections,legalEntities:entities,entity:entities[0]??'',implementationTeamMembers:undefined,...(!draft.collaborationModelManual?{collaborationModel:suggested}:{})});}}/></div>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div data-dag-field="collaboration-model" data-collaboration-model className={`${availableContractLanguages.length>1?'':'sm:col-span-2'} ${dagFieldError('collaboration-model')}`}><p className="mb-1 text-sm font-medium">Collaboration Model<RequiredDot /></p><SearchSelect ariaLabel="Collaboration Model" placeholder="Search collaboration models…" emptyLabel="Select a model" fieldSize="medium" isInvalid={Boolean(dagFieldError('collaboration-model'))} value={draft.collaborationModel??''} options={collaborationModelOptions} onChange={value=>{const nextIsGpo=isGpoCollaboration(value);const previousIsGpo=isGpoCollaboration(draft.collaborationModel);update({collaborationModel:value as NonNullable<AuthoringDraft['collaborationModel']>,collaborationModelManual:true,...(nextIsGpo&&!previousIsGpo?{implementationTeamShared:true,implementationTeamMembers:undefined}:!nextIsGpo&&previousIsGpo?{implementationTeamShared:undefined,implementationTeamMembers:undefined}:{})});}}/>{draft.collaborationModel&&!draft.collaborationModelManual&&<p className="mt-1 text-xs text-muted-foreground">Suggested from the selected country and procurement subcategory. You can change it.</p>}</div>
              {availableContractLanguages.length>1&&<div data-form-section="contract-language"><p className="mb-1 text-sm font-medium">Contract language</p><PillFilterGroup ariaLabel="Contract language" size="small" value={draft.bilingualLanguage??'en'} options={[{value:'en',label:'English'},...(availableContractLanguages.includes('pt')?[{value:'pt-BR',label:'Portuguese'}]:[]),...(availableContractLanguages.includes('es')?[{value:'es',label:'Spanish'}]:[])]} onValueChange={value=>chooseContractLanguage(value==='pt-BR'?'pt-BR':value==='es'?'es':undefined)}/></div>}
            </div>
          </section>
          <section data-form-section="contracting-parties" className="scroll-mt-5 border-t pt-6">
            <h3 className="text-section-title font-semibold">Contracting parties</h3>
            <div className="mt-4 space-y-5">
              <div data-dag-field="sap-record" className="space-y-2">
                <p className="text-sm font-medium">Who will this agreement cover?</p>
                <PillFilterGroup ariaLabel="Agreement coverage" size="medium" value={frameworkOnlyBySpend?'supplier-group':(draft.sapOutlineAgreement??true)?'one-supplier':'supplier-group'} options={[{value:'supplier-group',label:'Framework',description:'Use a longer-term agreement with a supplier, supplier group, or multiple suppliers. It can cover multiple legal entities.'},{value:'one-supplier',label:'Direct Buying',disabled:frameworkOnlyBySpend,description:frameworkOnlyBySpend?'Legal requires Framework coverage at USD 500,000 and above.':'Use this for a specific purchase with one supplier. It is usually not intended for a long-term supplier relationship.'}]} onValueChange={selected=>{const isDirectBuying=selected==='one-supplier';const entities=draft.zone==='GHQ'?entitiesSuggestedForZone(draft.zone,draft.country??'',isDirectBuying):(draft.legalEntities??entitiesSuggestedForZone(draft.zone??'',draft.country??'',isDirectBuying));update({sapOutlineAgreement:isDirectBuying,legalEntities:entities,entity:entities[0]??''});}}/>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
              <div data-dag-field="parent-supplier" className={`text-sm font-medium ${dagFieldError('parent-supplier')}`}>
                <p>Parent supplier or group {draft.sapOutlineAgreement===false&&<RequiredDot />}</p>
                <SearchSelect ariaLabel="Parent supplier or group" placeholder="Search parent suppliers…" className="mt-2" value={draft.parentSupplier ?? ''} emptyLabel="Select a parent supplier or group" options={directoryParentOptions} onChange={value=>{const supplier=directorySupplierOptions.find(profile=>profile.id===draft.supplierCode)||directorySupplierOptions.find(profile=>profile.name===draft.supplier);const remainsInParent=supplier&&(matchingSupplierContexts(supplier).some(context=>context.parentName===value)||(!supplier.contexts?.length&&supplier.parentName===value));update({parentSupplier:value,...(supplier&&!remainsInParent?{supplier:'',supplierCode:''}:{})});}} footer={<div className="flex items-center gap-2"><Button type="button" size="xSmall" variant="tertiary" outlined={false} disabled={!directoryPermissions.createParent} onClick={()=>openSupplierCreation('parent')}><Plus className="size-4"/>Create parent group</Button>{!directoryPermissions.createParent&&<p className="px-1 pt-1.5 text-xs text-muted-foreground">Enable this permission in Settings → Access & AI.</p>}</div>} />
              </div>
              <div data-dag-field="supplier" className={`text-sm font-medium ${dagFieldError('supplier')}`}>
                <p>Supplier {(draft.sapOutlineAgreement??true)&&<RequiredDot />}</p>
                <SearchSelect ariaLabel="Supplier" placeholder={draft.parentSupplier?`Search suppliers in ${draft.parentSupplier}…`:'Search suppliers…'} className="mt-2" value={supplierSelectValue} options={supplierSelectOptions} onChange={value=>{const profile=directorySupplierOptions.find(item=>item.id===value);const context=profile?matchingSupplierContexts(profile).find(item=>!draft.parentSupplier||item.parentName===draft.parentSupplier):undefined;update({supplier:profile?.name??value,supplierCode:profile?profile.supplierCode??profile.id:'',parentSupplier:context?.parentName||profile?.parentName||draft.parentSupplier||'',parentId:''});}} renderOptionAction={option=>{const profile=directorySupplierOptions.find(item=>item.id===option.value);return profile&&SUPPLIER_PROFILES.some(item=>item.name===profile.name)?<button type="button" onClick={()=>setSupplierProfileName(profile.name)} className="shrink-0 rounded px-2 py-1.5 text-xs font-medium text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">View profile<ExternalLink className="ml-1 inline size-3"/></button>:null;}} footer={<div className="flex items-center gap-2"><Button type="button" size="xSmall" variant="tertiary" outlined={false} disabled={!directoryPermissions.createSupplier} onClick={()=>openSupplierCreation('supplier')}><Plus className="size-4"/>Create supplier</Button>{!directoryPermissions.createSupplier&&<p className="px-1 pt-1.5 text-xs text-muted-foreground">Enable this permission in Settings → Access & AI.</p>}</div>} />
              </div>
              </div>
              <div className="-mt-2"><Button type="button" size="xSmall" variant="tertiary" outlined={false} onClick={()=>setMdmRequestOpen(true)}><TicketCheck className="size-3.5"/>Report a supplier data issue</Button></div>
              {!parentAgreementAtTop&&<div data-dag-field="parent" className={dagFieldError('parent')}>{parentAgreementField}</div>}
              <div data-dag-field="entity" className={`block w-full min-w-0 text-sm font-medium ${dagFieldError('entity')}`}><p>Buyer legal entities<RequiredDot /></p><TreeMultiSelect label="Buyer legal entities" showLabelInTrigger={false} fieldSize="medium" emptyLabel="Select legal entities" groups={LEGAL_ENTITY_GROUPS} value={legalEntityValues.filter(entity=>legalEntityOptions.includes(entity)).flatMap(entity=>LEGAL_ENTITY_GROUPS.filter(group=>group.items.some(item=>item.label===entity)).map(group=>`item:${group.id}:${entity}`))} onApply={selection => { const entities = selection.filter(item => item.startsWith('item:')).map(item => { const delimiter=item.indexOf(':',5); return delimiter<0?'':item.slice(delimiter+1); }).filter(Boolean); update({ entity: entities[0] ?? '', legalEntities: entities, ...(draft.country!==undefined?{country:draft.country}:{}), ...(draft.zone!==undefined?{zone:draft.zone}:{}) }); }} /></div>
            </div>
          </section>
          <section data-form-section="agreement-period" className="scroll-mt-5 border-t pt-6">
            <h3 className="text-section-title font-semibold">Agreement period</h3>
            <div className="mb-4 space-y-3">
              <div><p className="text-sm font-medium">Contract term</p><div className="mt-2"><PillFilterGroup ariaLabel="Contract term type" size="medium" value={draft.termType??'Fixed Term'} options={[{value:'Fixed Term',label:'Fixed Term',description:'The contract expires on the date you choose. An optional notice period gives both parties time to renegotiate or decide whether to extend.'},{value:'Automatic Renewal',label:'Automatically Renew',icon:<ShieldCheck className="size-3.5"/>,disabled:!draft.legalEnabledTermOptions?.includes('Automatic Renewal'),description:draft.legalEnabledTermOptions?.includes('Automatic Renewal')?'Enabled by Legal for this contract. The Buyer can select this term.':canConfigureTermOptions?'Disabled by Legal team settings. Enable this option for this contract to let the Buyer select it.':'Disabled by Legal team settings. Ask Legal to enable it for this contract.',...(canConfigureTermOptions&&!draft.legalEnabledTermOptions?.includes('Automatic Renewal')?{action:<Button type="button" size="xSmall" variant="tertiary" className="shrink-0 whitespace-nowrap" aria-label="Enable automatic renewal for this contract" onClick={()=>enableLegalTermOption('Automatic Renewal')}>Enable for this contract</Button>}: {})},{value:'Perpetual',label:'Perpetual',icon:<ShieldCheck className="size-3.5"/>,disabled:!draft.legalEnabledTermOptions?.includes('Perpetual'),description:draft.legalEnabledTermOptions?.includes('Perpetual')?'Enabled by Legal for this contract. The Buyer can select this term.':canConfigureTermOptions?'Disabled by Legal team settings. Enable this option for this contract to let the Buyer select it.':'Disabled by Legal team settings. Ask Legal to enable it for this contract.',...(canConfigureTermOptions&&!draft.legalEnabledTermOptions?.includes('Perpetual')?{action:<Button type="button" size="xSmall" variant="tertiary" className="shrink-0 whitespace-nowrap" aria-label="Enable perpetual term for this contract" onClick={()=>enableLegalTermOption('Perpetual')}>Enable for this contract</Button>}: {})}]} onValueChange={value=>{setCustomDuration(false);const end=value==='Perpetual'?'':draft.end||(draft.start?endDateAfterMonths(draft.start,12):'');update({termType:value,...(end!==draft.end?{end}:{})});}}/></div>
              </div>
              {draft.termType==='Automatic Renewal'&&<div className="grid gap-3 rounded-md border p-3"><div><span className="text-sm font-medium">Renew for</span><div className="mt-2 flex flex-wrap gap-2">{[3,6,12,24,36].map(months=><button key={months} type="button" aria-pressed={(draft.renewalTermMonths??12)===months} onClick={()=>update({renewalTermMonths:months})} className={`rounded-full border px-3 py-1 text-xs ${(draft.renewalTermMonths??12)===months?'border-primary bg-primary text-primary-foreground':'border-input bg-background hover:border-primary hover:bg-primary-soft'}`}>{months} months</button>)}<label className="flex items-center gap-1 text-xs text-muted-foreground">Custom <Input type="number" aria-label="Custom renewal period in months" min="1" max="600" fieldSize="small" className="w-20" value={[3,6,12,24,36].includes(draft.renewalTermMonths??12)?'':draft.renewalTermMonths??12} placeholder="Months" onChange={event=>update({renewalTermMonths:Math.min(600,Math.max(1,Number(event.target.value)||1))})}/></label></div></div><div><div className="flex items-center gap-1 text-sm font-medium">Automatic renewals<TooltipProvider delayDuration={200}><Tooltip><TooltipTrigger asChild><button type="button" aria-label="About automatic renewal limits" className="rounded-sm text-muted-foreground hover:text-foreground"><Info className="size-3.5"/></button></TooltipTrigger><TooltipContent className="max-w-64 text-xs">How many times the agreement renews automatically if it is not ended or terminated earlier.</TooltipContent></Tooltip></TooltipProvider></div><div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Automatic renewal limit"><button type="button" aria-pressed={draft.renewalLimit==null} onClick={()=>update({renewalLimit:null})} className={`rounded-full border px-3 py-1 text-xs ${draft.renewalLimit==null?'border-primary bg-primary text-primary-foreground':'border-input bg-background hover:border-primary hover:bg-primary-soft'}`}>No limits</button><button type="button" aria-pressed={draft.renewalLimit!=null} onClick={()=>update({renewalLimit:Math.max(1,draft.renewalLimit??1)})} className={`rounded-full border px-3 py-1 text-xs ${draft.renewalLimit!=null?'border-primary bg-primary text-primary-foreground':'border-input bg-background hover:border-primary hover:bg-primary-soft'}`}>Set a limit</button>{draft.renewalLimit!=null&&<label className="flex items-center gap-2 text-xs text-muted-foreground"><Input type="number" aria-label="Maximum number of automatic renewals" min="1" max="99" className="h-8 w-20" value={draft.renewalLimit} onChange={event=>update({renewalLimit:Math.min(99,Math.max(1,Number(event.target.value)||1))})}/>renewals</label>}</div></div></div>}
            </div>
                        <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div data-dag-field="term" className={`text-sm font-medium ${dagFieldError('term')}`}><label htmlFor="contract-effective-date">Effective date<RequiredDot /></label><DateInput id="contract-effective-date" max={maxFutureDate} className="mt-2" value={draft.start} onChange={e => update({ start: e.target.value, ...(!isCustomDuration && selectedDurationMonths ? { end: e.target.value ? endDateAfterMonths(e.target.value, selectedDurationMonths) : '' } : {}) })} />{effectiveDateTooFar&&<span role="status" className="mt-2 block text-xs font-normal text-primary">This date is far in the future. Is it correct?</span>}</div>
              {draft.termType!=='Perpetual'&&<div className={`min-w-0 ${isCustomDuration?'space-y-3':''}`}>
                 {isCustomDuration&&<div data-dag-field="term" className={`text-sm font-medium ${dagFieldError('term')}`}><label htmlFor="contract-end-date">{draft.termType==='Automatic Renewal'?'Initial term end date':'End date'}<RequiredDot /></label><DateInput id="contract-end-date" min={draft.start ? dayAfter(draft.start) : undefined} max={endDateLimit} className="mt-2" value={draft.end} onChange={e=>update({end:e.target.value})}/>{endDateTooLong&&<span role="status" className="mt-2 block text-xs font-normal text-primary">This date is far in the future. Are you sure it’s correct?</span>}</div>}
                <div><p className="text-sm font-medium">Duration<RequiredDot /></p>{durationOptions}</div>
              </div>}
            </div>
            {!dateRangeValid&&draft.start&&draft.end&&<p role="alert" className="mt-2 text-xs text-unfavorable">The dates must be in a valid order, no more than 50 years ahead, and the signature date must be on or before the effective date.</p>}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label data-form-section="notice-period" className="text-sm font-medium">Notice Deadline <Input type="number" min="0" step="1" inputMode="numeric" aria-label="Notice period in days" className="mt-2" value={draft.terminationNoticeDays??''} onChange={event=>update({terminationNoticeDays:event.target.value.replace(/[^0-9]/g,'')})} placeholder="Number of days"/>{draft.terminationNoticeDays&&draft.end&&draft.start&&draft.termType!=='Perpetual'&&noticeDeadline(draft.end,draft.terminationNoticeDays)<draft.start?<span role="alert" className="mt-2 block text-xs font-normal text-unfavorable">The notice deadline falls before the effective date. Reduce the notice period or extend the agreement.</span>:draft.terminationNoticeDays&&draft.end&&draft.termType!=='Perpetual'?<span role="status" className="mt-2 block text-xs font-normal text-muted-foreground">Give notice by {displayDate(noticeDeadline(draft.end,draft.terminationNoticeDays))}.</span>:draft.terminationNoticeDays&&draft.termType==='Perpetual'?<span role="status" className="mt-2 block text-xs font-normal text-muted-foreground">Notice is given under the termination conditions in the agreement.</span>:null}</label>
               <div data-dag-field="signature-date" className="text-sm font-medium"><label htmlFor="contract-required-signature-date">Required signature date</label><DateInput id="contract-required-signature-date" max={draft.start||undefined} className="mt-2" value={draft.requiredSignatureDate ?? ''} onChange={e => update({ requiredSignatureDate: e.target.value })} /></div>
            </div>
            {draft.termType==='Fixed Term'&&<div className="mt-4 space-y-3">
              <div className="flex items-center gap-2"><label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={!!draft.extensionOption} onChange={event=>update({extensionOption:event.target.checked,extensionDurationDefined:event.target.checked?!!draft.extensionDurationDefined:false,extensionMonths:event.target.checked?draft.extensionMonths??null:null})}/>Extension option in contract</label><Popover><PopoverTrigger asChild><button type="button" aria-label="About extension options" className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Info className="size-4"/></button></PopoverTrigger><PopoverContent side="top" align="start" className="max-w-xs text-xs leading-relaxed">Select this when the signed contract lets the parties extend the term. If the contract sets a maximum length, add it below so the renewal step can respect it.</PopoverContent></Popover></div>
              {draft.extensionOption&&<div className="ml-6 flex flex-wrap items-center gap-x-5 gap-y-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!draft.extensionDurationDefined} onChange={event=>update({extensionDurationDefined:event.target.checked,extensionMonths:event.target.checked?draft.extensionMonths??null:null})}/>Contract sets an extension length</label>{draft.extensionDurationDefined&&<label className="flex items-center gap-2 text-sm font-medium">Maximum extension<Input type="number" min="1" max="600" fieldSize="small" className="w-24" value={draft.extensionMonths??''} onChange={event=>update({extensionMonths:event.target.value?Math.min(600,Math.max(1,Number(event.target.value)||1)):null})} placeholder="Months"/><span className="text-xs font-normal text-muted-foreground">months</span></label>}</div>}
            </div>}
            {isStandardMsa && (draft.includeInitialSow ?? true) && <div className="mt-5 rounded-md border bg-muted/20 p-3" data-form-section="sow-period">
              <div className="flex items-start justify-between gap-3"><div><h4 className="text-sm font-semibold">SOW period</h4><p className="mt-1 text-xs text-muted-foreground">Defaults to the Agreement Period. Set different dates for this SOW when needed.</p></div>{(draft.sowStart || draft.sowEnd) && <Button type="button" size="sm" variant="tertiary" onClick={() => update({ sowStart: undefined, sowEnd: undefined })}>Use agreement dates</Button>}</div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">SOW effective date<DateInput className="mt-2" value={draft.sowStart ?? draft.start} onChange={event => update({ sowStart: event.target.value, sowEnd: draft.sowEnd ?? draft.end })}/></label><label className="text-sm font-medium">SOW end date<DateInput className="mt-2" value={draft.sowEnd ?? draft.end} onChange={event => update({ sowStart: draft.sowStart ?? draft.start, sowEnd: event.target.value })}/></label></div>
            </div>}
            <div className="mt-4"><TermTimeline type={draft.termType??'Fixed Term'} start={draft.start} end={draft.end} noticeDays={termNoticeDays(draft)} renewalMonths={draft.renewalTermMonths??12}/>{draft.termType!=='Perpetual'&&<details className="mt-2 rounded-md border"><summary className="flex cursor-pointer list-none items-center gap-2 rounded-md px-3 py-2.5 text-sm font-medium hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Bell className="size-4 text-muted-foreground"/>Configure Reminders<ChevronDown className="ml-auto size-4 text-muted-foreground"/></summary><div className="space-y-3 border-t px-3 py-3"><p className="text-xs text-muted-foreground">Following your profile settings · email reminders.</p>{profileAlertDays.map((days,index)=><label key={index} className="flex flex-wrap items-center gap-2 text-sm"><span className="w-16 font-medium">Alert {index+1}</span><Input type="number" min="1" max="730" aria-label={`Alert ${index+1} days before`} className="h-9 w-24" value={days} onChange={event=>{const next=profileAlertDays.map((item,i)=>i===index?Math.max(1,Math.min(730,Number(event.target.value)||1)):item).sort((a,b)=>b-a);setProfileAlertDays(next);localStorage.setItem('connect-profile-term-alert-days',JSON.stringify(next));update({alertDays:next});}}/><span className="text-xs text-muted-foreground">days before {termNoticeDays(draft)>0?'notice deadline':draft.termType==='Automatic Renewal'?'renewal date':'end date'}</span></label>)}</div></details>}</div>
          </section>
          <section data-form-section="contract-ownership" className="scroll-mt-5 border-t pt-6">
            <h3 className="text-section-title font-semibold">Contract ownership</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div><p className="mb-1 text-sm font-medium">Contract owner<RequiredDot /></p><SearchSelect ariaLabel="Contract owner" placeholder="Search colleagues…" fieldSize="medium" value={draft.owner} options={[...new Set([...CONTRACT_OWNERS, draft.owner].filter(Boolean))]} onChange={owner => { const contractEditors = owner !== me ? [...new Set([...(draft.contractEditors ?? []), me])] : (draft.contractEditors ?? []); update({ owner, contractEditors }); toast.success(owner !== me ? `${owner} assigned; you remain an editor` : `${owner} assigned as contract owner`); }} /></div>
              <div><p className="mb-1 text-sm font-medium">Additional editors</p><SearchMultiSelect ariaLabel="Additional editors" placeholder="Search colleagues…" emptyLabel="Search and add people" fieldSize="medium" options={[...new Set([...CONTRACT_OWNERS, ...selectedEditors])]} value={selectedEditors} onChange={editors=>{update({contractEditors:editors});if(editors.length)toast.success('Editor access updated');}} /></div>
            </div>
            {isGpoCollaboration(draft.collaborationModel) && <div className="mt-4 rounded-md border bg-muted/20 p-2.5">
              <div className="flex items-center gap-2">
                <Checkbox id="share-implementation-team" checked={implementationSharingEnabled} onCheckedChange={checked=>update({implementationTeamShared:checked===true})} className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <label htmlFor="share-implementation-team" className="cursor-pointer text-sm font-medium">Share progress with the regional implementation team</label>
                </div>
                <TooltipProvider delayDuration={200}><Tooltip><TooltipTrigger asChild><button type="button" aria-label="About implementation team visibility" className="mt-0.5 rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Info className="size-4" /></button></TooltipTrigger><TooltipContent side="left" className="max-w-80 space-y-1.5 text-xs leading-relaxed"><p>The selected implementation contacts receive an email when the contract is created and when its status changes. It includes the creator, contract owner, current stage and an illustrative average of 31 days to signature.</p><p>They get visibility only; they are not contract editors. Email delivery is simulated in this prototype.</p></TooltipContent></Tooltip></TooltipProvider>
              </div>
              {implementationSharingEnabled && <div className="mt-3 border-t pt-3">
                <div className="flex items-center justify-between gap-3"><p className="text-xs font-medium text-muted-foreground">Recipients · {draft.zone || 'Global'}</p><Button type="button" size="icon" variant={editingImplementationTeam ? 'secondary' : 'ghost'} className="size-8 shrink-0" aria-label={editingImplementationTeam ? 'Done editing implementation team recipients' : 'Edit implementation team recipients'} title={editingImplementationTeam ? 'Done' : 'Edit recipients'} onClick={()=>setEditingImplementationTeam(value=>!value)}>{editingImplementationTeam ? <Check className="size-4" /> : <Pencil className="size-3.5" />}</Button></div>
                {editingImplementationTeam ? <SearchMultiSelect ariaLabel="Implementation team recipients" placeholder="Search people…" emptyLabel="Select people to notify" fieldSize="medium" className="h-auto min-h-11 w-full items-start py-1.5" options={implementationTeamOptions} value={implementationTeamSelected} onChange={members=>update({implementationTeamMembers:members})} /> : <ul className="mt-2 flex flex-wrap gap-2">{implementationTeamSelected.map(person=><li key={person} className="rounded-md border bg-background px-2.5 py-1.5 text-xs"><span className="block font-medium">{person.split(' · ')[0]}</span><span className="block text-muted-foreground">{person.split(' · ').slice(1).join(' · ')}</span></li>)}</ul>}
              </div>}
            </div>}
          </section>
          <section data-form-section="business-context" className="scroll-mt-5 border-t pt-6">
            <h3 className="text-section-title font-semibold">Business context</h3>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <div data-dag-field="business-owner" className={`text-sm font-medium sm:col-span-2 ${businessContextRequired?dagFieldError('business-owner'):''}`}><p>Business owner{businessContextRequired&&<RequiredDot />}</p><div className="mt-2"><DagApproverPicker role="Business owner" purpose="comment" buttonLabel="Search by name or email" buttonClassName="h-11 w-full justify-start rounded-md border bg-background px-3 text-sm font-normal shadow-none" showPlus={false} users={platformDagApprovers} onSelect={person=>setBusinessOwner(person,false)} onInvite={email=>createBusinessOwnerAccess(email,false)}/></div>{businessOwnerEntries.length>0&&<ul className="mt-2 space-y-1">{businessOwnerEntries.map(owner=><li key={owner.email} className="flex items-center justify-between gap-2 rounded-sm border px-2 py-1.5 text-xs"><span className="min-w-0"><span className="block truncate font-medium">{owner.name}</span><span className="block truncate text-muted-foreground">{owner.email}</span></span><button type="button" className="rounded-sm px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground" onClick={()=>{const next=businessOwnerEntries.filter(item=>item.email.toLowerCase()!==owner.email.toLowerCase());update({businessOwners:next,businessOwnerName:next[0]?.name??'',businessOwnerEmail:next[0]?.email??'',businessOwnerReviewSelected:next.some(item=>item.reviewSelected)});}}>Remove</button></li>)}</ul>}</div>
              <label data-dag-field="business-need" className={`text-sm font-medium sm:col-span-2 ${businessContextRequired?dagFieldError('business-need'):''}`}>Business description{businessContextRequired&&<RequiredDot />}<textarea className={`${field} mt-2 min-h-24 resize-y`} value={draft.businessNeed ?? ''} onChange={e => {setBusinessNeedManuallyEdited(true);update({ businessNeed: e.target.value,businessNeedManuallyEdited:true });}} placeholder="Explain the business outcome or need this agreement supports." /></label>
            </div>
          </section>
          <section data-form-section="contract-name" className="scroll-mt-5 border-t pt-6">
            <h3 className="text-section-title font-semibold">Contract name<RequiredDot /></h3>
            <p className="mt-1 text-[13px] text-muted-foreground">Generated from supplier, type, dates and zone.</p>
            <div data-dag-field="name" className={`mt-3 flex gap-2 ${dagFieldError('name')}`}><Input aria-label="Contract name" className="min-w-0" value={draft.title} onChange={e => { setTitleEdited(true); update({ title: e.target.value }); }} /><Button type="button" variant="tertiary" size="icon" aria-label="Regenerate contract name" title="Regenerate contract name" onClick={() => { setTitleEdited(false); update({ title: makeContractName(draft.supplier, type, draft.start, draft.end, draft.zone, draft.parentSupplier ?? '', draft.sapOutlineAgreement === false) }); }}><RotateCcw className="size-4" /></Button></div>{titleEdited&&<p className="mt-2 text-xs text-muted-foreground">Save system name · <TooltipProvider><Tooltip><TooltipTrigger asChild><button type="button" aria-label="About the system contract name" className="inline-flex align-middle"><Info className="size-3.5"/></button></TooltipTrigger><TooltipContent className="max-w-64">The system keeps the standardized contract name for search and reporting. Your edited title remains the contract name.</TooltipContent></Tooltip></TooltipProvider></p>}
          </section>
          <section data-form-section="legal-template-questions" className="scroll-mt-5 border-t pt-6"><div className="flex items-center gap-2"><h3 className="text-section-title font-semibold">Legal requirements</h3><TooltipProvider delayDuration={200}><Tooltip><TooltipTrigger asChild><button type="button" aria-label="About Legal requirements" className="rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Info className="size-4" /></button></TooltipTrigger><TooltipContent side="right" className="w-72 text-xs leading-relaxed">Answer Legal’s template questions and choose the governing law for this agreement.</TooltipContent></Tooltip></TooltipProvider></div>{isSaasMsa && <div data-dag-field="software-name" className={`mt-4 grid gap-2 border-b pb-4 ${dagFieldError('software-name')}`}><label htmlFor="saas-software-name" className="text-sm font-medium">Software or platform name</label><Input id="saas-software-name" value={draft.softwareName ?? ''} onChange={event => update({ softwareName: event.target.value })} placeholder="Enter the software or platform name" aria-label="Software or platform name" /></div>}{templateQuestions.length > 0 && <><p className="mt-1 text-[13px] text-muted-foreground">Questions configured by Legal for this agreement.</p><div className="mt-4 space-y-4">{!templateApplies ? <p className="rounded-sm border border-dashed p-3 text-xs text-muted-foreground">No additional questions apply to the selected category and zone.</p> : templateQuestions.filter(question=>questionVisible(question) && question.effectsEnabled && question.clauseEffects.some(effect=>Boolean(effect.clauseId))).map(question => <div key={question.id} data-dag-field={`question-${question.id}`} className={`grid gap-2 border-b pb-4 last:border-0 ${dagFieldError(`question-${question.id}`)}`}><label className="text-sm font-medium">{question.label}{question.required && <RequiredDot />}</label>{question.type === 'Yes / no' ? <div className="flex gap-2">{['Yes', 'No'].map(answer => <Button key={answer} type="button" variant="tertiary" size="xSmall" selected={templateAnswers[question.id] === answer} onClick={() => { const nextAnswers = { ...templateAnswers, [question.id]: answer }; setTemplateAnswers(nextAnswers); applyQuestionEffects(nextAnswers, question.id); }} >{answer}</Button>)}</div> : ['Multiple choice', 'Checkboxes'].includes(question.type) ? <div className="flex flex-wrap gap-2">{question.options.filter(Boolean).map(option => { const selected = question.type === 'Checkboxes' ? legalQuestionAnswerValues(templateAnswers[question.id], question.type).includes(option) : templateAnswers[question.id] === option; return <Button key={option} type="button" variant="tertiary" size="xSmall" selected={selected} onClick={() => setLegalQuestionAnswer(question, option)} >{option}</Button>; })}</div> : question.type === 'Dropdown' ? <NativeSelect aria-label={question.label} className="h-9 max-w-md rounded-sm border bg-background px-2" value={templateAnswers[question.id] ?? ""} onChange={event => setLegalQuestionAnswer(question, event.target.value)}><option value="">Choose an option</option>{question.options.filter(Boolean).map(option => <option key={option} value={option}>{option}</option>)}</NativeSelect> : null}</div>)}</div></>}<div data-form-section="governing-law" className="mt-6 border-t pt-5 text-sm font-medium">Governing law<RequiredDot /><div className="mt-2 flex flex-wrap gap-2">{['England and Wales','New York','Illinois','Belgium','Other'].map(law=><Button key={law} type="button" variant="tertiary" size="xSmall" selected={(!draft.otherGoverningLaw&&draft.law===law)||(law==='Other'&&!!draft.otherGoverningLaw)} onClick={()=>{const other=law==='Other';update({law:other?'Other':law,otherGoverningLaw:other,clauses:draft.clauses.map(c=>c.name==='Governing Law'?{...c,text:other?'':`This Agreement is governed by the laws of ${law}.`,position:law==='England and Wales'?'Standard':'Fallback'}:c)});}} >{law}</Button>)}{draft.otherGoverningLaw&&<Input aria-label="Other governing law" className="mt-2 basis-full max-w-sm" value={draft.law==='Other'?'':draft.law} onChange={event=>{const law=event.target.value;update({law,clauses:draft.clauses.map(c=>c.name==='Governing Law'?{...c,text:law?`This Agreement is governed by the laws of ${law}.`:''}:c)});}} placeholder="Enter governing law"/>}</div></div></section>          {setupErrors.length > 0 && <div role="status" className="rounded-md border bg-muted/40 p-3 text-sm"><p className="font-medium">Some required details are still missing</p><p className="mt-1 text-xs text-muted-foreground">You can continue for now. Add these details before continuing.</p><ul className="mt-1 list-inside list-disc text-xs text-muted-foreground">{setupErrors.map(e => <li key={e}>{e}</li>)}</ul></div>}
        </div>}

        {step === 'compliance' && <div data-form-section="compliance-questions" className="space-y-5">
          <TooltipProvider delayDuration={200}><div className="divide-y rounded-md border">{applicableComplianceQuestions.map(question=>{const inference=inferComplianceAnswer(question.id);const answer=inference?.value??effectiveComplianceAnswer(question.id);return <div key={question.id} data-compliance-question={question.id} className={`grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center ${dagFieldError(`compliance-${question.id}`)}`}><div><p className="text-sm leading-5">{question.label}<RequiredDot/>{inference&&<span className="ml-2 text-xs text-muted-foreground">Set from contract details</span>}</p>{'description' in question&&question.description&&<p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">{question.description}</p>}<div className="flex gap-2">{(['Yes','No'] as const).map(option=><Tooltip key={option}><TooltipTrigger asChild><span tabIndex={inference?0:-1}><Button type="button" variant="tertiary" size="xSmall" selected={answer===option} disabled={Boolean(inference)} onClick={()=>update({complianceAnswers:{...(draft.complianceAnswers??{}),[question.id]:option}})} >{option}</Button></span></TooltipTrigger>{inference&&<TooltipContent side="top" className="max-w-72 text-xs">{inference.reason} Edit the source detail or clause to change this answer.</TooltipContent>}</Tooltip>)}</div></div></div>;})}</div></TooltipProvider>
        </div>}

        {step === 'risk' && <div data-form-section="risk-questions" className="space-y-5">
          <TooltipProvider delayDuration={200}><div className="divide-y rounded-md border">{RISK_MANAGEMENT_QUESTIONS.map((question,index)=>{const id=`risk-${index+1}`;const inference=inferRiskAnswer(index);const answer=inference?.value??effectiveRiskAnswer(index);const options=[{label:'No',value:'0'},{label:'Partly',value:'0.5'},{label:'Yes',value:'1'}] as const;return <div key={id} data-risk-question={id} className={`grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center ${dagFieldError(id)}`}><p className="text-sm leading-5">{question}<RequiredDot/>{inference&&<span className="ml-2 text-xs text-muted-foreground">Set from contract details</span>}</p><div className="flex gap-2">{options.map(option=><Tooltip key={option.value}><TooltipTrigger asChild><span tabIndex={inference?0:-1}><Button type="button" variant="tertiary" size="xSmall" selected={answer===option.value} disabled={Boolean(inference)} onClick={()=>update({riskAnswers:{...(draft.riskAnswers??{}),[id]:option.value}})} >{option.label}</Button></span></TooltipTrigger>{inference&&<TooltipContent side="top" className="max-w-72 text-xs">{inference.reason} Edit the source detail or clause to change this answer.</TooltipContent>}</Tooltip>)}</div></div>;})}</div></TooltipProvider>
          {RISK_MANAGEMENT_QUESTIONS.some((_,index)=>Boolean(effectiveRiskAnswer(index)))&&<p className="text-xs text-muted-foreground">Current score · {RISK_MANAGEMENT_QUESTIONS.reduce((sum,_,index)=>sum+(Number(effectiveRiskAnswer(index))||0),0).toFixed(1)} / {RISK_MANAGEMENT_QUESTIONS.length}</p>}
        </div>}

        {step === 'direct-assessment' && isDirectProcurement && <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">Complete the commercial assessment for this direct procurement contract.</p><Pill tone="primary">{directAssessmentComplete ? 'Complete' : `${directAssessmentRequiredValues.filter(value => value !== undefined && value !== null && value !== '').length} / ${directAssessmentRequiredValues.length} answered`}</Pill></div>
          <section className="overflow-hidden rounded-md border bg-card"><h3 className="border-b bg-muted/20 px-4 py-3 text-sm font-semibold">Term</h3><div className="divide-y"><div className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"><p className="text-sm font-medium">ABI market / location</p><p className="text-sm text-muted-foreground">{draft.country||'Choose country in Contract Setup'}</p></div><div className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"><p className="text-sm font-medium">Duration</p><p className="text-sm text-muted-foreground">{draft.start||'Start date not set'} → {draft.end||'End date not set'}</p></div><div className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"><p className="text-sm font-medium">Option to extend</p><p className="text-sm text-muted-foreground">{draft.extensionOption===undefined?'Not selected':draft.extensionOption?'Yes':'No'}</p></div><div className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"><p className="text-sm font-medium">Contract spend</p><p className="text-sm text-muted-foreground">{Number(draft.value)>0?`${currency} ${fmtAmount(draft.value)} · ${draft.valueBasis??'basis not selected'}`:'Not set'}</p></div></div></section>
          <section className="overflow-hidden rounded-md border bg-card"><h3 className="border-b bg-muted/20 px-4 py-3 text-sm font-semibold">Volume</h3><div className="divide-y">{directAssessmentSelect('Type','volumeContractType',['Requirements based · no volume commitment','Volume based · flexibility up/down','Fixed volume · no tolerance/no out'])}{directAssessmentSelect('Tolerance','volumeTolerance',['Better than ±10%','Between ±5% and ±10% / downside flexibility','Worse than ±5%'])}{directAssessmentSelect('Take-or-pay / minimum volume','takeOrPay',['Do not include','Include'])}</div></section>
          <section className="overflow-hidden rounded-md border bg-card"><h3 className="border-b bg-muted/20 px-4 py-3 text-sm font-semibold">Price</h3><div className="divide-y"><label className="grid gap-2 border-b px-4 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(220px,auto)] sm:items-center"><span className="font-medium">Price structure · commodity, conversion, freight and other costs<RequiredDot/></span><Textarea className="min-h-16 sm:w-80" value={draft.directAssessment?.priceStructure??''} onChange={event=>updateDirectAssessment({priceStructure:event.target.value})} rows={2} placeholder="Describe the price components"/></label>{directAssessmentSelect('Clear breakdown of price components','priceBreakdownClear',['Yes','No'])}<label className="grid gap-2 border-b px-4 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(220px,auto)] sm:items-center"><span className="font-medium">Additional brokens<RequiredDot/></span><Input className="sm:w-80" value={draft.directAssessment?.additionalBrokens??''} onChange={event=>updateDirectAssessment({additionalBrokens:event.target.value})} placeholder="For example: N/A or +10 p.p. to 30%"/></label>{directAssessmentSelect('Currency / FX exposure','currencyFxExposure',['100% local currency','>50% local currency','<50% local currency'])}{directAssessmentSelect('Incoterm','incoterm',['EXW','FCA','CPT','CIP','DAP','DPU','DDP','FAS','FOB','CFR','CIF'])}<label className="grid gap-2 border-b px-4 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(220px,auto)] sm:items-center"><span className="font-medium">Conversion price ($/mt)<RequiredDot/></span><Input className="sm:w-80" value={draft.directAssessment?.conversionPrice??''} onChange={event=>updateDirectAssessment({conversionPrice:event.target.value})} inputMode="decimal" placeholder="Enter price or N/A"/></label><label className="grid gap-2 border-b px-4 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(220px,auto)] sm:items-center"><span className="font-medium">Commodity / index / “M”<RequiredDot/></span><Textarea className="min-h-16 sm:w-80" value={draft.directAssessment?.commodityIndex??''} onChange={event=>updateDirectAssessment({commodityIndex:event.target.value})} rows={2} placeholder="Commodity, published index, period and definition"/></label>{directAssessmentSelect('Index transparency','commodityIndexAssessment',['Clear and traceable index','Partial transparency','No traceable index'])}{directAssessmentSelect('PAF','pafApplication',['Flat or price reduction','Maximum 50% of CPI/PPI','Above 50% of CPI/PPI'])}{directAssessmentSelect('PAF index / origin aligned to FX','pafFxAligned',['Aligned','Not aligned'])}</div></section>
          <section className="overflow-hidden rounded-md border bg-card"><h3 className="border-b bg-muted/20 px-4 py-3 text-sm font-semibold">Payment terms</h3><div className="divide-y"><div className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"><p className="text-sm font-medium">Current payment terms</p><p className="text-sm text-muted-foreground">{draft.paymentDays?`${draft.paymentTermMethod??'Basis not set'} ${draft.paymentDays} days${draft.paymentRunFrequency?` · ${draft.paymentRunFrequency}`:''}`:'Not set'}</p></div>{directAssessmentSelect('Progressive discount if payment terms are shorter','progressiveDiscount',['Yes','No'])}</div></section>
          <section className="overflow-hidden rounded-md border bg-card"><h3 className="border-b bg-muted/20 px-4 py-3 text-sm font-semibold">Other commercial protections</h3><div className="divide-y">{directAssessmentSelect('Rebate','rebateAssessment',['Yes','No'])}{directAssessmentSelect('MFN','mfn',['Included','Not included'])}{directAssessmentSelect('Meet Competition','meetCompetition',['Included','Not included','Not desired / not applicable'])}{directAssessmentSelect('Continuous Improvement','continuousImprovement',['Specific category commitment','Generic commitment','Not included'])}{directAssessmentSelect('Tolling Rights','tollingRights',['Included or not relevant','Partly included','Not included and relevant'])}{directAssessmentSelect('Sustainability','sustainability',['Eclipse Advanced','Eclipse','Minimal or none'])}</div></section>
          <p className="text-xs leading-5 text-muted-foreground">Answers inferred from a selected clause or Contract Setup are filled in automatically.</p>
        </div>}
        {step === 'clauses' && <div className="space-y-5">
          <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 bg-card py-3"><h2 id="clauses-heading" className="text-section-title font-semibold">Contract clauses</h2>{!isStandardMsa && renderClauseAddButton('Add a New Clause')}</div>
          {!commercial && <p className="text-sm text-muted-foreground">A {type} has no Contract Spend — just dates and law.</p>}
          <ol ref={clauseListRef} aria-label="Contract clauses" className="space-y-0">{orderedClauseEntries.filter(entry => entry.kind !== 'committed-value').map((entry, index) => {
            if (entry.kind === 'schedule') {
              const group = groups.find(item => item.schedule === entry.schedule)!;
              const expanded = expandedSchedules.has(entry.id);
              return <li key={entry.id} className="mb-2 list-none rounded-md border bg-muted/20 px-3 py-2.5" aria-label={`${group.title} · ${group.subtitle}`}>
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" aria-expanded={expanded} onClick={() => setExpandedSchedules(current => { const next = new Set(current); if (next.has(entry.id)) next.delete(entry.id); else next.add(entry.id); return next; })} className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-sm text-left transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <ChevronDown className={`size-4 shrink-0 transition-transform ${expanded ? '' : '-rotate-90'}`} />
                    <span className="font-semibold">{group.title}</span><span className="text-sm text-muted-foreground">{group.subtitle}</span><span className="ml-auto text-xs tabular-nums text-muted-foreground">{entry.count} {entry.count === 1 ? 'clause' : 'clauses'}</span>
                  </button>
                  {entry.schedule === (isStandardMsa ? 1 : 3) && commercial && <div className="flex flex-wrap items-center gap-2">
                    {!draft.pricingVolume && <Button type="button" variant="tertiary" size="sm" onClick={() => { update({ pricingVolume: { columns: [{ id: 'item', label: 'Item' }, { id: 'price', label: 'Unit price' }, { id: 'volume', label: 'Volume' }], rows: [['', '', '']] } }); focusAddedClause('pricing-table'); }}><Plus className="size-4"/>Pricing table</Button>}
                  {!activeQuickActionIdsForSchedule(entry.schedule).includes('rebate') && <Button type="button" variant="tertiary" size="sm" onClick={() => runClauseQuickAction('rebate', entry.schedule)}><Plus className="size-4"/>Rebate</Button>}
                  </div>}
                  {!(isStandardMsa && entry.schedule === 3) && <ClauseLibraryPopover index={draft.clauses.length} library={typeLibrary} mine={myClauses} clauses={draft.clauses} onOpen={setClauseInsertAt} onUse={(insertIndex,clause,wording,position)=>applyFromLibrary(clause,wording,position,insertIndex,entry.schedule)} onCreateNew={index=>startCreatingClause(index,entry.schedule)} onQuickAction={runClauseQuickAction} onRemove={removeClauseOption} quickActions={buyerQuickActions} activeQuickActions={activeQuickActionIdsForSchedule(entry.schedule)} schedule={entry.schedule}>
                    <Button type="button" size="sm" variant="tertiary" className="shrink-0"><Plus className="size-4"/>Add clause</Button>
                  </ClauseLibraryPopover>}
                </div>
              </li>;
            }
            if (entry.kind === 'commercial-divider') return <li key={entry.id} className="list-none py-3"><div className="flex items-center gap-3" aria-label="Commercial Terms section divider"><span className="h-px flex-1 bg-border"/><span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Commercial Terms</span><span className="h-px flex-1 bg-border"/></div><div className="mt-3">{renderClauseAddButton('Add commercial clause', 1, 'secondary')}</div></li>;
            if (entry.kind === 'commercial-term') {
              const key = entry.id;
              const optional = ['commercial-term-charges', 'commercial-term-service-levels-or-any-applicable-kpis-and-service-credits', 'commercial-term-specifications'].includes(key);
              const fixed = key === 'commercial-term-term' || key === 'commercial-term-currency' || key === 'commercial-term-software';
              const value = draft.commercialTermOverrides?.[key] ?? commercialTermDefaults[key] ?? '';
              const supplierFill = Boolean(value && /Supplier to complete this section/i.test(value));
              const removed = draft.commercialTermRemoved?.includes(key);
              return <li key={key} data-editor-clause-id={key} data-clause={key} onClick={event => { if (event.target instanceof HTMLElement && !event.target.closest('button,textarea')) { setFocusClause(key); setEditingClause(key); setPendingPreviewScrollId(key); } }} className={`mb-2 cursor-pointer rounded-md border bg-card p-3 transition-colors duration-150 hover:border-primary/35 hover:bg-muted/30 ${focusClause === key ? 'border-primary/50 shadow-sm' : ''}`}><div className="flex items-center gap-3"><button type="button" aria-expanded={focusClause === key} onClick={() => { const open = focusClause === key; setFocusClause(open ? '' : key); setEditingClause(open ? '' : key); if (!open) setPendingPreviewScrollId(key); }} className="flex min-w-0 flex-1 items-center gap-2 text-left font-medium">{clauseNumberBadge(previewClauseNumbers.get(key))}{entry.name}</button>{removed && <Pill tone="unfavorable">Removed · Legal review</Pill>}{supplierFill && !removed && <Pill tone="neutral">Supplier information</Pill>}<Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Move ${entry.name} up`} onClick={() => moveSectionClause('commercial-terms', key, -1, commercialTermEntries)}><ArrowUp className="size-4"/></Button><Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Move ${entry.name} down`} onClick={() => moveSectionClause('commercial-terms', key, 1, commercialTermEntries)}><ArrowDown className="size-4"/></Button>{optional && !removed && <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Remove ${entry.name}`} onClick={() => update({ commercialTermRemoved: [...new Set([...(draft.commercialTermRemoved ?? []), key])] })}><X className="size-4"/></Button>}{removed ? <Button type="button" size="sm" variant="tertiary" onClick={() => update({ commercialTermRemoved: (draft.commercialTermRemoved ?? []).filter(item => item !== key) })}>Restore</Button> : <Button type="button" variant={focusClause === key ? 'secondary' : 'ghost'} size="icon" className="size-8" aria-label={`Edit ${entry.name}`} onClick={() => { setFocusClause(key); setEditingClause(key); setPendingPreviewScrollId(key); }}><Pencil className="size-4"/></Button>}</div>{focusClause === key && !removed && fixed && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-sm bg-muted/40 px-3 py-2 text-xs text-muted-foreground"><span>{key === 'commercial-term-term' ? `Effective date and end date come from Contract Setup: ${draft.start || 'not set'} – ${draft.end || 'not set'}.` : key === 'commercial-term-software' ? `Software name comes from Legal requirements: ${draft.softwareName?.trim() || 'not set'}.` : `Currency comes from Contract Setup: ${currency}.`}</span><Button type="button" size="sm" variant="tertiary" onClick={() => openSetupField(key === 'commercial-term-term' ? 'agreement-period' : key === 'commercial-term-software' ? 'legal-template-questions' : 'contract-spend')}><ExternalLink className="size-3.5"/>Edit in Contract Setup</Button></div>}{focusClause === key && !removed && !fixed && <><Textarea autoFocus value={value} onChange={event => update({ commercialTermOverrides: { ...(draft.commercialTermOverrides ?? {}), [key]: event.target.value } })} placeholder={`Enter ${entry.name.toLowerCase()}.`} className="mt-3 min-h-20" aria-label={entry.name}/><div className="mt-2 flex items-center gap-2">{!['Term', 'Currency'].includes(entry.name) && <Button type="button" size="sm" variant="tertiary" onClick={() => update({ commercialTermOverrides: { ...(draft.commercialTermOverrides ?? {}), [key]: 'Supplier to complete this section with the relevant information.' }, commercialTermRemoved: (draft.commercialTermRemoved ?? []).filter(item => item !== key) })}>Supplier will complete this</Button>}</div></>}</li>;
            }
            if (entry.kind === 'general-standard-divider') return <li key={entry.id} className="list-none py-3"><div className="flex items-center gap-3" aria-label="General Standard Terms divider"><span className="h-px flex-1 bg-border"/><span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">General Standard Terms</span><span className="h-px flex-1 bg-border"/></div></li>;
            if (entry.kind === 'general-standard') {
              const section = activeGeneralStandardTerms[entry.sectionIndex!];
              const isConditional = section.title === 'Approval Process';
              const selectedStandard = focusClause === entry.id;
              const removed = draft.generalStandardRemoved?.includes(entry.id) ?? false;
              const counters: number[] = [];
              const paragraphs = section.paragraphs.map((paragraph, paragraphIndex) => {
                let marker = '';
                if (paragraph.level >= 1 && paragraph.numberPattern) {
                  counters[paragraph.level] = (counters[paragraph.level] ?? 0) + 1;
                  counters.splice(paragraph.level + 1);
                  const toNumber = (value: number, format: string) => format === 'lowerLetter' || format === 'upperLetter' ? String.fromCharCode((format === 'upperLetter' ? 65 : 97) + (value - 1) % 26) : format === 'lowerRoman' ? ['','i','ii','iii','iv','v','vi','vii','viii','ix','x'][value] ?? String(value) : String(value);
                  marker = paragraph.numberPattern.replace(/%(\d+)/g, (_match, token) => { const level = Number(token) - 1; const value = level === 0 ? entry.sectionIndex! + 1 : counters[level] ?? 0; return toNumber(value, level === paragraph.level ? paragraph.numberFormat : 'decimal'); });
                }
                return <div key={paragraphIndex} className="flex gap-2 whitespace-pre-wrap text-xs leading-5" style={{ paddingLeft: `${Math.max(0, paragraph.level - 1) * 14}px` }}>{marker && <span className="w-10 shrink-0 text-right tabular-nums text-muted-foreground">{marker}</span>}<span className="min-w-0">{paragraph.runs.map((run, runIndex) => { const emphasize = run.bold && run.text.trim().length < 100 && run.text.trim().endsWith(':'); return run.href ? <a key={runIndex} href={run.href} target="_blank" rel="noreferrer" className={`text-primary underline underline-offset-2 ${emphasize ? 'font-semibold' : ''}`}>{run.text}</a> : <span key={runIndex} className={emphasize ? 'font-semibold' : ''}>{run.text}</span>; })}</span></div>;
              });
              const setupField = entry.sectionIndex === 18 ? 'agreement-period' : entry.sectionIndex === 27 ? 'governing-law' : undefined;
              return <li key={entry.id} data-editor-clause-id={entry.id} data-clause={entry.id} onClick={event => { if (event.target instanceof HTMLElement && !event.target.closest('button,textarea,[contenteditable="true"]')) { setFocusClause(entry.id); setPendingPreviewScrollId(entry.id); } }} className={`mb-2 cursor-pointer rounded-md border bg-card p-3 transition-colors duration-150 hover:border-primary/35 hover:bg-muted/30 ${selectedStandard ? 'border-primary/50 shadow-sm' : ''}`}><div className="flex items-center gap-3"><button type="button" aria-expanded={selectedStandard} onClick={() => { const open = selectedStandard; setFocusClause(open ? '' : entry.id); if (!open) setPendingPreviewScrollId(entry.id); }} className="flex min-w-0 flex-1 items-center gap-2 text-left font-medium">{clauseNumberBadge(entry.sectionIndex! + 1)}{entry.name}</button>{removed && <Pill tone="unfavorable">Removed · Legal review</Pill>}{!removed && isConditional && <Pill tone="neutral">Conditional</Pill>}{!removed && !isConditional && <Pill tone="primary">Required</Pill>}<Pill tone="neutral"><ShieldCheck className="mr-1 size-3.5 text-blue-600"/>From Legal Template</Pill>{setupField && !removed && <Button type="button" size="sm" variant="tertiary" onClick={() => openSetupField(setupField)}><ExternalLink className="size-3.5"/>Edit in Contract Setup</Button>}{removed ? <Button type="button" size="sm" variant="tertiary" onClick={() => update({ generalStandardRemoved: (draft.generalStandardRemoved ?? []).filter(id => id !== entry.id) })}>Restore</Button> : <><Button type="button" variant={selectedStandard ? 'secondary' : 'ghost'} size="icon" className="size-8" aria-label={`Edit ${entry.name}`} onClick={() => { setFocusClause(entry.id); setEditingClause(entry.id); setPendingPreviewScrollId(entry.id); }}><Pencil className="size-4"/></Button><Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Remove ${entry.name}`} title="Remove from this draft and send to Legal review" onClick={() => update({ generalStandardRemoved: [...new Set([...(draft.generalStandardRemoved ?? []), entry.id])] })}><X className="size-4"/></Button></>}</div>{selectedStandard && !removed && <div className="mt-3 space-y-3 border-t pt-3">{[18,27].includes(entry.sectionIndex!) ? localizedClauseEditor(entry.id, entry.name, setupAwareStandardText(draft.generalStandardOverrides?.[entry.id] ?? generalStandardDefaultText(entry.sectionIndex!), entry.sectionIndex!), value => update({ generalStandardOverrides: { ...(draft.generalStandardOverrides ?? {}), [entry.id]: value } }), undefined, { ...setupVariableLabels, onClick: focusSetupVariable }) : <Textarea autoFocus value={draft.generalStandardOverrides?.[entry.id] ?? generalStandardDefaultText(entry.sectionIndex!)} onChange={event => update({ generalStandardOverrides: { ...(draft.generalStandardOverrides ?? {}), [entry.id]: event.target.value } })} className="min-h-48 font-serif text-xs leading-5" aria-label={`${entry.name} wording`}/>}<div className="flex justify-end"><Button type="button" size="sm" onClick={() => finishCurrentClause(entry.id)}><Check className="size-4"/>Done</Button></div></div>}</li>;
            }
            if (entry.kind === 'sample-sow') return <li key={entry.id} className="list-none py-3"><div className="flex items-center gap-3" aria-label={`${sowScheduleLabel} section divider`}><span className="h-px flex-1 bg-border"/><span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{sowScheduleLabel}</span><span className="h-px flex-1 bg-border"/></div><div className="mt-3">{renderClauseAddButton(isSaasMsa?'Add Software Order clause':'Add SOW clause', 2, 'secondary')}</div></li>;
            if (entry.kind === 'sow-section') {
              const value = draft.sowSections?.[entry.field!] ?? (isSaasMsa && entry.field === 'chargesPayment' ? 'The charges payable shall be calculated in accordance with the Commercial Terms.' : '');
              return <li key={entry.id} data-editor-clause-id={entry.id} data-clause={entry.id} onClick={event => { if (event.target instanceof HTMLElement && !event.target.closest('button,textarea')) { setFocusClause(entry.id); setEditingClause(entry.id); setPendingPreviewScrollId(entry.id); } }} className={`mb-2 cursor-pointer rounded-md border bg-card p-3 transition-colors duration-150 hover:border-primary/35 hover:bg-muted/30 ${focusClause === entry.id ? 'border-primary/50 shadow-sm' : ''}`}>
                <div className="flex items-center gap-3"><button type="button" aria-expanded={focusClause === entry.id} onClick={() => { const open = focusClause === entry.id; setFocusClause(open ? '' : entry.id); setEditingClause(open ? '' : entry.id); if (!open) setPendingPreviewScrollId(entry.id); }} className="flex min-w-0 flex-1 items-center gap-2 text-left font-medium">{clauseNumberBadge(sowClauseNumbers.get(entry.id))}{entry.name}</button>{draft.sowSectionRemoved?.includes(entry.id)?<Pill tone="unfavorable">Removed · Legal review</Pill>:<Pill tone="primary">Required</Pill>}<Pill tone="neutral"><ShieldCheck className="mr-1 size-3.5 text-blue-600"/>From Legal Template</Pill>{draft.sowSectionRemoved?.includes(entry.id)?<Button type="button" size="sm" variant="tertiary" onClick={()=>update({sowSectionRemoved:(draft.sowSectionRemoved??[]).filter(id=>id!==entry.id)})}>Restore</Button>:<Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Remove ${entry.name} from SOW`} title="Remove from this SOW" onClick={()=>update({sowSectionRemoved:[...new Set([...(draft.sowSectionRemoved??[]),entry.id])]})}><X className="size-4"/></Button>}<Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Move ${entry.name} up`} onClick={() => moveSectionClause('sample-sow', entry.id, -1, sowSectionEntries)}><ArrowUp className="size-4"/></Button><Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Move ${entry.name} down`} onClick={() => moveSectionClause('sample-sow', entry.id, 1, sowSectionEntries)}><ArrowDown className="size-4"/></Button><Button type="button" variant={focusClause === entry.id ? 'secondary' : 'ghost'} size="icon" className="size-8" aria-label={`Edit ${entry.name}`} onClick={() => { setFocusClause(entry.id); setEditingClause(entry.id); setPendingPreviewScrollId(entry.id); }}><Pencil className="size-4"/></Button>{focusClause === entry.id && <Button type="button" size="sm" className="h-8" onClick={() => finishCurrentClause(entry.id)}><Check className="size-4"/>Done</Button>}</div>
                {focusClause === entry.id && <Textarea autoFocus value={value} onChange={event => update({ sowSections: { serviceLevels: '', deliverables: '', chargesPayment: '', other: '', ...(draft.sowSections ?? {}), [entry.field!]: event.target.value } })} placeholder={entry.field === 'userSubscriptions' ? 'Insert number of User Subscriptions required.' : entry.field === 'territories' ? 'Insert Territory or Territories, if relevant.' : entry.field === 'approvedSubprocessors' ? 'Insert details of any approved Sub-processors, if required.' : `Enter ${entry.name.toLowerCase()} for this SOW`} className="mt-3 min-h-24" aria-label={entry.name}/>}
              </li>;
            }
            const c = entry.kind === 'legal' ? entry.clause : undefined;
            const alertClause = c ?? draft.clauses.find(clause => clause.id === entry.id) ?? (entry.kind === 'rebate-terms' ? draft.clauses.find(clause => clause.id === 'commercial-rebate') : undefined);
            const obligationHint = temporalObligationHint(alertClause?.name ?? entry.name, alertClause?.text ?? (entry.kind === 'rebate-terms' ? `rebate ${draft.rebateTerms?.frequency ?? ''}` : ''));
            const obligationClauseId = alertClause?.id ?? (entry.kind === 'rebate-terms' ? 'commercial-rebate' : undefined);
            const obligationDisabled = Boolean(obligationClauseId && draft.autoObligationOptOutClauseIds?.includes(obligationClauseId));
            const required = ['scope', 'committed-value', 'payment-terms', 'sow-service-levels', 'sow-deliverables', 'sow-charges-payment', 'sow-other'].includes(entry.id) || Boolean(isStandardMsa && entry.schedule === 3) || Boolean(c && entry.schedule !== 2 && (mandatoryTemplateClauseIds.has(c.id) || (REQUIRED_CLAUSE_NAMES[type] ?? []).includes(c.name)));
            const approved = c ? approvedLibrary.find(item => item.id === c.id && item.contractTypes.includes(type)) ?? approvedLibrary.find(item => item.name.toLocaleLowerCase() === c.name.toLocaleLowerCase() && item.contractTypes.includes(type)) ?? (c.name.toLocaleLowerCase().includes('sustainability') ? { standard: SYSTEM_CLAUSE_TEMPLATES['sustainability-eclipse']!.text, fallbacks: ['Supplier will meet the Eclipse Advanced requirements for this category, including enhanced measurable targets, periodic performance reporting and corrective actions for material gaps.', 'Supplier will meet the minimum applicable legal requirements and the Buyer’s baseline sustainability expectations for this category, without additional category-specific targets unless agreed in writing.'] } : undefined) : undefined;
            const discussionChange=sharedChangeForClause(entry.id,entry.name);
            const selected = focusClause === entry.id || coreTermsInitiallyOpen && ['committed-value', 'payment-terms'].includes(entry.id), isEditing = editingClause === entry.id;
            const activate = () => { setCoreTermsInitiallyOpen(false); if (focusClause === entry.id) { setFocusClause(''); setEditingClause(''); } else { setFocusClause(entry.id); setEditingClause(entry.id); setPendingPreviewScrollId(entry.id); } setClauseError(''); };
            const hiddenBySchedule = collapsedScheduleEntries.has(entry.id);
            const entryNumber = (entry.schedule===2 ? sowClauseNumbers.get(entry.id) : undefined) ?? previewClauseNumbers.get(entry.id) ?? orderedClauseEntries.slice(0, index).filter(item => item.kind !== 'schedule' && item.kind !== 'committed-value' && item.kind !== 'sample-sow').length + 1;
            const nextClause = draft.clauses.find(clause => orderedClauseEntries.slice(index).some(item => item.id === clause.id));
            const clauseInsertionIndex = nextClause ? draft.clauses.findIndex(clause => clause.id === nextClause.id) : draft.clauses.length;
            const group = groups.find(item => item.schedule === entry.schedule)!;
            return <Fragment key={entry.id}>{!hiddenBySchedule && <li className="-my-1 list-none" aria-label={`Add a clause to ${group.title}`}><div className="flex items-center"><ClauseLibraryPopover index={clauseInsertionIndex} library={typeLibrary} mine={myClauses} clauses={draft.clauses} onOpen={setClauseInsertAt} onUse={(insertIndex,clause,wording,position)=>applyFromLibrary(clause,wording,position,insertIndex,entry.schedule)} onCreateNew={index=>startCreatingClause(index,entry.schedule)} onQuickAction={runClauseQuickAction} onRemove={removeClauseOption} quickActions={buyerQuickActions} activeQuickActions={activeQuickActionIdsForSchedule(entry.schedule)} schedule={entry.schedule}><ClauseInsertion aria-label={`Add a clause before ${entry.name} in ${group.title}`} onClick={()=>setClauseInsertAt(clauseInsertionIndex)}/></ClauseLibraryPopover></div></li>}
            <li hidden={hiddenBySchedule} data-editor-clause-id={entry.id} role="group" tabIndex={selected ? undefined : 0} aria-label={selected ? undefined : `Open ${entry.name} clause`} onClick={event=>{if(selected)return;const target=event.target as HTMLElement;if(target.closest('button,a,input,select,textarea,[role="combobox"],[data-radix-popper-content-wrapper]'))return;activate();}} onKeyDown={event=>{if(!selected&&event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();activate();}}} className={`scroll-mt-5 mb-2 rounded-md border bg-card p-3 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected ? 'border-primary/50 shadow-sm' : 'cursor-pointer hover:border-primary/35 hover:bg-muted/30'}`}>
            <div className="flex items-start gap-3">{clauseNumberBadge(entryNumber)}<button type="button" aria-expanded={selected} className={`min-w-0 flex-1 text-left ${selected ? 'text-primary' : ''}`} onClick={activate}><span className="flex flex-wrap items-center gap-2"><span className="font-medium">{entry.name}</span>{required && <Pill tone="primary">Required</Pill>}{c?.position === 'Standard' && <Pill tone="neutral"><ShieldCheck className="mr-1 size-3.5 text-blue-600"/>From Legal Template</Pill>}{c?.position === 'Fallback' && <Pill tone="primary">Legal option</Pill>}{c?.position === 'Custom' && <Pill tone="unfavorable">Edited</Pill>}{c?.supplierInformation && <Pill tone="neutral">Supplier information</Pill>}</span></button><div className="flex shrink-0 items-center gap-1">{c && <><Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Move ${entry.name} up`} onClick={() => moveDraftClause(c.id, -1)}><ArrowUp className="size-4"/></Button><Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Move ${entry.name} down`} onClick={() => moveDraftClause(c.id, 1)}><ArrowDown className="size-4"/></Button></>}<Button type="button" variant={isEditing ? 'secondary' : 'ghost'} size="icon" className="size-8" aria-label={selected ? `Collapse ${entry.name}` : `Edit ${entry.name}`} onClick={activate}><Pencil className="size-4"/></Button>{selected && <Button type="button" size="sm" className="h-8" onClick={() => finishCurrentClause(entry.id)}><Check className="size-4"/>Done</Button>}{c && <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Remove ${entry.name}`} title={required ? 'Required by this template' : 'Remove clause'} disabled={required} onClick={() => setPendingClauseRemoval(c)}><X className="size-4"/></Button>}{entry.schedule===2&&entry.kind==='scope'&&(draft.sowSectionRemoved?.includes('scope')?<Button type="button" size="sm" variant="tertiary" onClick={()=>update({sowSectionRemoved:(draft.sowSectionRemoved??[]).filter(id=>id!=='scope')})}>Restore</Button>:<Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Remove Services from SOW" onClick={()=>update({sowSectionRemoved:[...new Set([...(draft.sowSectionRemoved??[]),'scope'])]})}><X className="size-4"/></Button>)}{entry.kind === 'pricing-table' && <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Remove pricing table" title="Remove pricing table" onClick={() => setPendingOptionalRemoval(entry.id==='sow-pricing-table'?'sow-pricing-table':'pricing-table')}><X className="size-4"/></Button>}{entry.kind === 'rebate-terms' && <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Remove rebate" title="Remove rebate" onClick={() => setPendingOptionalRemoval('rebate')}><X className="size-4"/></Button>}</div></div>
              {selected && entry.kind === 'scope' && <div data-form-section="scope" className="mt-3 space-y-3 border-t pt-3"><div className="flex justify-end"><Popover open={scopeAiOpen} onOpenChange={setScopeAiOpen}><PopoverTrigger asChild><Button type="button" size="sm" variant="tertiary"><Sparkles className="size-4"/>Edit with AI</Button></PopoverTrigger><PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] space-y-3"><h3 className="text-sm font-semibold">Describe the change</h3><Textarea value={scopeAiPrompt} onChange={event => setScopeAiPrompt(event.target.value)} placeholder="For example: add monthly reporting and define a 5-day acceptance window." rows={4} aria-label="Instructions for editing the scope"/><p className="text-xs text-muted-foreground">AI suggestions are not connected in this prototype yet.</p><div className="flex justify-end"><Button type="button" size="sm" disabled={!scopeAiPrompt.trim()} onClick={() => { setScopeAiOpen(false); toast.info('Your instruction is ready for the contract AI connection. The draft was not changed.'); }}>Save instructions</Button></div></PopoverContent></Popover></div>{isEditing ? localizedClauseEditor('scope','Scope & deliverables',draft.scope,text=>{setClauseError('');update({scope:text});}) : bilingualContent(<p className="whitespace-pre-wrap rounded-md bg-muted/30 px-4 py-3 text-sm">{clausePlainText(draft.scope)}</p>,'scope')}</div>}
              {selected && entry.kind === 'committed-value' && <ClauseReminderControl mode="obligation" alert={draft.spendAlert} targetName="Contract Spend" onChange={spendAlert => update({ spendAlert })} />}
{selected && entry.kind === 'payment-terms' && <div className="mt-3 space-y-3 border-t pt-3"><div className="rounded-sm bg-muted/30 p-3"><p className="text-xs font-medium text-muted-foreground">Payment schedule · {draft.paymentRunFrequency ?? 'Payment run not set'}</p><p className="mt-1 text-sm font-medium">{draft.paymentTiers ? paymentTiersText(draft.paymentTiers) : draft.paymentDays ? `${draft.paymentTermMethod ?? 'Basis not set'} ${draft.paymentDays} days` : 'Payment schedule not set'}</p><div data-dag-field="payment-basis" className={`mt-3 ${dagFieldError('payment-basis')}`}><p className="text-xs font-medium text-muted-foreground">Due date basis<RequiredDot/></p><div className="mt-1 flex flex-wrap gap-2"><button type="button" data-payment-term-method="Net" aria-pressed={paymentTermMethod === 'Net'} onClick={() => update({ paymentTermMethod: 'Net' })} style={{order:2}} className={`rounded-full border px-3 py-1 text-xs transition-colors ${paymentTermMethod === 'Net' ? 'border-primary bg-primary-soft text-foreground' : 'border-input bg-background hover:border-primary hover:bg-primary-soft'}`}>Net</button><button type="button" data-payment-term-method="End of month" aria-pressed={paymentTermMethod === 'End of month'} onClick={() => update({ paymentTermMethod: 'End of month' })} style={{order:1}} className={`rounded-full border px-3 py-1 text-xs transition-colors ${paymentTermMethod === 'End of month' ? 'border-primary bg-primary-soft text-foreground' : 'border-input bg-background hover:border-primary hover:bg-primary-soft'}`}>End of month</button></div></div></div>{localizedClauseEditor('payment-terms','Payment terms wording',draft.paymentTermsClause ?? DEFAULT_PAYMENT_TERMS_CLAUSE,paymentTermsClause => update({ paymentTermsClause }),{...paymentVariableLabels,onClick:focusPaymentVariable})}<Button type="button" size="sm" variant="tertiary" onClick={() => openSetupField('payment-terms')}><ExternalLink className="size-3.5"/>Edit payment schedule in Contract Setup</Button></div>}

              {selected && entry.kind === 'committed-value' && <div className="mt-3 flex justify-end border-t pt-3"><Button type="button" size="sm" variant="tertiary" onClick={() => openSetupField('contract-spend')}><ExternalLink className="size-3.5"/>Edit in Contract Setup</Button></div>}
              {selected && entry.kind === 'pricing-table' && <div data-form-section={entry.id==='sow-pricing-table'?'sow-pricing-details':'pricing-details'} className="mt-3 border-t pt-3"><PricingVolumeEditor value={(entry.id==='sow-pricing-table'?draft.sowPricingVolume:draft.pricingVolume)!} onChange={value => update(entry.id==='sow-pricing-table'?{sowPricingVolume:value}:{pricingVolume:value})}/></div>}
              {selected && entry.kind === 'rebate-terms' && <div data-form-section="rebate-clause" className="mt-3 space-y-3 border-t pt-3">{localizedClauseEditor('rebate-terms','Rebate wording',draft.clauses.find(clause=>clause.id==='commercial-rebate')?.text??rebateClauseText(draft.rebateTerms!,currency),updateRebateClauseText)}</div>}
              {selected && entry.kind === 'pricing-table' && draft.bilingualLanguage && <label className="mt-3 grid gap-1.5 border-t pt-3 text-sm font-medium">Pricing details · {contractLanguageName}<Textarea className="min-h-20 bg-muted/30 font-normal" value={translatedClause('pricing-table')} onChange={event=>update({bilingualTranslations:{...(draft.bilingualTranslations??{}),'pricing-table':event.target.value}})} placeholder={`Enter ${contractLanguageName} pricing details`}/></label>}
              {selected && c && <div className="mt-3 border-t pt-3">{isEditing && localizedClauseEditor(c.id,c.name,c.text,text=>{setClauseError('');editClause(c.id,{text,position:'Custom'});})}{isStandardMsa && entry.schedule === 1 && !['payment terms', 'term', 'currency'].includes(c.name.trim().toLowerCase()) && <Button type="button" size="sm" variant="tertiary" className="mt-2" onClick={() => editClause(c.id, { text: 'Supplier to complete this section with the relevant information.', supplierInformation: true, position: 'Custom' })}>Supplier will complete this</Button>}{approved && <div className="mt-3 flex flex-wrap items-center gap-2"><span className="mr-1 text-xs text-muted-foreground">Legal options</span><Button type="button" size="xSmall" variant="tertiary" selected={c.position === 'Standard'} onClick={() => { editClause(c.id, { text: approved.standard, position: 'Standard' }); if (c.name.toLocaleLowerCase().includes('sustainability')) updateDirectAssessment({ sustainability: 'Eclipse' }); setEditingClause(c.id); setClauseEditorRevision(current => current + 1); }}>Standard{c.position === 'Standard' ? ' · In use' : ''}</Button>{approved.fallbacks.map((fallback, fallbackIndex) => { const active = c.position === 'Fallback' && c.text === fallback; const sustainabilityOption = c.name.toLocaleLowerCase().includes('sustainability'); const optionLabel = sustainabilityOption ? (fallbackIndex === 0 ? 'Advanced' : 'Minimal') : `Option ${fallbackIndex + 1}`; return <Button key={fallbackIndex} type="button" size="xSmall" variant="tertiary" selected={active} onClick={() => { editClause(c.id, { text: fallback, position: 'Fallback' }); if (sustainabilityOption) updateDirectAssessment({ sustainability: fallbackIndex === 0 ? 'Eclipse Advanced' : 'Minimal or none' }); setEditingClause(c.id); setClauseEditorRevision(current => current + 1); }}>{optionLabel}{active ? ' · In use' : ''}</Button>; })}</div>}{clauseError && <p role="alert" className="mt-2 text-xs text-unfavorable">{clauseError}</p>}</div>}
              {selected && alertClause && <ClauseReminderControl mode="obligation" alert={alertClause.alert} targetName={alertClause.name} onChange={alert => setClauseAlert(alertClause.id, alert)} />}
               {selected && obligationHint && obligationClauseId && <div className="mt-3 flex items-start gap-3 rounded-md border border-primary/20 bg-primary-soft/30 p-3"><Checkbox checked={!obligationDisabled} aria-label={`Create an automatic obligation from ${alertClause?.name ?? entry.name}`} onCheckedChange={checked=>{const current=draft.autoObligationOptOutClauseIds??[];update({autoObligationOptOutClauseIds:checked===true?current.filter(id=>id!==obligationClauseId):[...new Set([...current,obligationClauseId])]});}} className="mt-0.5"/><div className="min-w-0 text-sm"><p className="font-medium">Track this as an obligation?</p><p className="mt-1 text-xs leading-5 text-muted-foreground">This clause says “{obligationHint.frequency.toLowerCase()}.” Connect can track it as a {obligationHint.type.toLowerCase()} obligation and create a reminder for its next due date after the contract is signed. Turn this off if it does not need tracking.</p><p className="mt-1 text-xs font-medium text-foreground">Suggested: {obligationHint.type} · {obligationHint.frequency}</p></div></div>}
              {discussionChange&&<p className="mb-1 mt-2 rounded-sm border border-primary/30 bg-primary-soft/30 px-3 py-2 text-xs leading-5 text-muted-foreground"><span className="font-medium text-foreground">This wording is in discussion with {discussionChange.status==='Legal review'?'Legal':discussionChange.status==='Countered'||discussionChange.status==='Awaiting supplier'?'the supplier':'the review team'}.</span> You can still edit it. Saving creates a new contract version, closes this review round and requires sharing the updated version to continue.</p>}
            </li></Fragment>;
          })}</ol>
          {!isStandardMsa && <div className="mt-2">{renderClauseAddButton('Add a New Clause',3,'secondary')}</div>}

        </div>}

        {isNoContract && step === 'terms' && <div className="space-y-5">
          <section data-form-section="commercial-terms" className="scroll-mt-5 border-b pb-4"><h3 className="text-section-title font-semibold">Commercial clauses</h3></section>

          {commercial && <section className="border-t pt-4"><h3 className="text-base font-semibold">Payment terms</h3><div className="mt-3"><PaymentTiersEditor optional={Number(draft.value) <= 0} value={draft.paymentTiers} onChange={v => update({ paymentTiers: v })} /></div><div className="mt-4 grid gap-4 sm:grid-cols-2"><div><label data-dag-field="payment" className={`block text-sm font-medium ${dagFieldError('payment')}`}>Term<RequiredDot/><div className="mt-1"><InputGroup className="h-10"><InputGroupInput aria-label="Term in days" inputMode="numeric" value={draft.paymentDays} onChange={e => update({ paymentDays: e.target.value.replace(/[^0-9]/g, '') })} placeholder="Number of days" className="px-3"/><InputGroupAddon align="inline-end"><InputGroupText>days</InputGroupText></InputGroupAddon></InputGroup></div></label><div data-dag-field="payment-basis" className={`mt-3 ${dagFieldError('payment-basis')}`}><p className="text-xs font-medium text-muted-foreground">Due date basis<RequiredDot/></p><div className="mt-1 flex flex-wrap gap-2"><HoverCard openDelay={200}><HoverCardTrigger asChild><button type="button" data-payment-term-method="Net" aria-pressed={paymentTermMethod==='Net'} onClick={()=>update({paymentTermMethod:'Net'})} style={{order:2}} className={`rounded-full border px-3 py-1 text-xs ${paymentTermMethod==='Net'?'border-primary bg-primary-soft':'border-input bg-background hover:border-primary hover:bg-primary-soft'}`}>Net</button></HoverCardTrigger><HoverCardContent className="max-w-64 text-xs leading-5">Counts the selected number of calendar days from the invoice date.</HoverCardContent></HoverCard><HoverCard openDelay={200}><HoverCardTrigger asChild><button type="button" data-payment-term-method="End of month" aria-pressed={paymentTermMethod==='End of month'} onClick={()=>update({paymentTermMethod:'End of month'})} style={{order:1}} className={`rounded-full border px-3 py-1 text-xs ${paymentTermMethod==='End of month'?'border-primary bg-primary-soft':'border-input bg-background hover:border-primary hover:bg-primary-soft'}`}>End of month</button></HoverCardTrigger><HoverCardContent className="max-w-72 text-xs leading-5">Uses the last day of the invoice month as the baseline, then adds the selected number of calendar days.</HoverCardContent></HoverCard></div></div></div><label data-form-section="payment-run" data-dag-field="payment-run" className={`block scroll-mt-5 text-sm font-medium ${dagFieldError('payment-run')}`}>Payment run frequency<RequiredDot/><Select value={draft.paymentRunFrequency??''} onValueChange={value=>update({paymentRunFrequency:value})}><SelectTrigger data-payment-run-trigger className="mt-1"><SelectValue placeholder="Not set"/></SelectTrigger><SelectContent><SelectItem value="1x month">1x month</SelectItem><SelectItem value="2x month">2x month</SelectItem><SelectItem value="3x month">3x month</SelectItem><SelectItem value="4x month">4x month</SelectItem></SelectContent></Select></label></div></section>}
          {!commercial && <p className="rounded-md bg-muted p-3 text-sm">A {type} has no Contract Spend — just dates and law.</p>}
        </div>}

        {step === 'review' && <div className="flex flex-col gap-5">
          <Card role="region" data-form-section="legal-pre-review" className="order-4 space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">{!legalReviewRequired||legalOk||draft.legalPreReviewSkipped?<Check className="size-5"/>:<Scale className="size-5"/>}</span><h3 className="text-base font-semibold">Legal review</h3><ReviewStatusTag status={legalReviewStatus} reviewer="Legal" {...(draft.legalPreReviewSkipped?{descriptionOverride:'Pre-DAG Legal review was closed in the prototype. Final Legal approval remains part of DAG.'}:supplierRequestedLegal?{descriptionOverride:'Supplier changes require Legal review.'}:{})}/>{legalReviewRequired&&<DagApproverPicker role="Legal" purpose="comment" buttonLabel="Add Legal reviewer" users={platformDagApprovers} buttonClassName="ml-auto" onSelect={person=>addDagApprover(person,'Legal')} onInvite={email=>createApproverAccess('Legal',email)}/>}</div>
            {governingLawClauseChanged&&<p className="border-l-2 border-primary/40 pl-3 text-xs text-muted-foreground">Governing Law clause set to <span className="font-medium text-foreground">{draft.law}</span>.</p>}
            {legalReviewRequired && templateChanges.length>0 && <div className="divide-y rounded-md border">{templateChanges.map(change=><div key={`${change.label}-${change.detail}`} className="flex items-center justify-between gap-3 px-3 py-2 text-sm"><span className="font-medium">{change.label}</span><span className="text-right text-xs text-muted-foreground">{change.detail}</span></div>)}</div>}
            {legalPending && <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/30 p-3 text-sm"><span>Legal Reviewer is reviewing version {draft.legal?.version}.</span><span className="text-xs text-muted-foreground">Awaiting review</span></div>}
            {legalReviewRequired && selectedDagPeople.some(person=>person.role==='Legal') && <div className="basis-full divide-y">{selectedDagPeople.filter(person=>person.role==='Legal').map(person=><Card key={dagApproverKey(person)} orientation="horizontal" selected={selectedDagApprovers.includes(dagApproverKey(person))} className="items-center gap-3 p-2"><Checkbox checked={selectedDagApprovers.includes(dagApproverKey(person))} onCheckedChange={checked=>toggleDagApprover(person,checked===true)} aria-label={`Select ${person.name} for Legal review`}/><IdentityAvatar name={person.name} size="small" showName={false}/><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{person.name}</span><span className="block truncate text-xs text-muted-foreground">{person.email}</span></span><span className="text-xs text-muted-foreground">Will be invited</span></Card>)}</div>}
            {canAct(persona, 'draft.validateLegal') && legalPending && <div className="flex justify-end"><Button type="button" size="sm" variant="tertiary" onClick={() => { const done=validateDraftByLegal({ ...draft, legalPreReviewSkipped: false }); saveDraft(done); setDraft(done); setLegalSkipped(false); toast.success(`Legal validated v${done.legal?.version}`); }}><ShieldCheck className="size-4"/>Mark review complete</Button></div>}
          </Card>
          <Card role="region" ref={supplierContactsRef} data-form-section="supplier-review" className="order-1 scroll-mt-5 space-y-3 p-4" aria-label={frameworkCounterparty ? 'Parent supplier review' : 'Supplier review'}>
            <div className="flex flex-wrap items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary"><Building2 className="size-5"/></span><h3 className="text-base font-semibold">{frameworkCounterparty ? 'Parent supplier review' : 'Supplier review'}</h3><ReviewStatusTag status={supplierReviewStatus} reviewer="Supplier"/><div className="ml-auto flex flex-nowrap items-center gap-2"><SupplierReviewerPopover onAdd={addSupplierContact} buttonClassName=""/>{!sharedReviewActive&&<Popover open={supplierSendIssues.length>0} onOpenChange={open=>{if(!open)setSupplierSendIssues([])}}><PopoverAnchor asChild><Button type="button" size="sm" onClick={()=>ask('supplier')}><Send className="size-4"/>Send to {frameworkCounterparty ? 'Parent supplier' : 'Supplier'}{supplierContacts.filter(contact=>contact.selected).length>1?'s':''}</Button></PopoverAnchor><PopoverContent align="end" className="w-80 space-y-3"><div><p className="text-sm font-semibold">Complete before sending</p><p className="mt-1 text-xs text-muted-foreground">These fields need your attention.</p></div><ul className="space-y-1">{supplierSendIssues.map(issue=><li key={issue}><button type="button" className="flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-sm text-destructive hover:bg-destructive/5" onClick={()=>{setSupplierSendIssues([]);reviewSupplierIssue(issue);}}><span>{issue}</span><ArrowRight className="size-3.5"/></button></li>)}</ul></PopoverContent></Popover>}</div>{supplierContacts.length>0&&<div className="basis-full grid gap-2">{supplierContacts.map((contact,index)=>{return <Card key={`${contact.email}-${index}`} orientation="horizontal" selected={contact.selected} className="items-center gap-3 p-2"><Checkbox id={`supplier-reviewer-${index}`} checked={contact.selected} onCheckedChange={checked=>{setSupplierContacts(items=>items.map((item,i)=>i===index?{...item,selected:checked===true}:item));setErrors([]);}} aria-label={`Select ${contact.name} to review`}/><IdentityAvatar name={contact.name} size="medium" showName={false} /><label htmlFor={`supplier-reviewer-${index}`} className="min-w-0 flex-1 cursor-pointer"><span className="block truncate text-sm font-medium">{contact.name} <span className="font-normal text-muted-foreground">· {contact.role}</span></span><span className="block truncate text-xs text-muted-foreground">{contact.email}</span></label><Button type="button" size="icon" variant="ghost" className="size-8 shrink-0" aria-label={`Edit ${contact.name}'s supplier profile`} title="Edit reviewer profile" onClick={()=>{setSupplierContactForm({name:contact.name,role:contact.role,email:contact.email});setEditingSupplierContact(contact.email);}}><Pencil className="size-4"/></Button></Card>})}</div>}</div>
            {sharedReviewActive&&hasSupplierFeedback&&<TooltipProvider delayDuration={250}><Tooltip><TooltipTrigger asChild><button type="button" onClick={()=>{openCurrentSharedDocument('review');}} className="w-full cursor-pointer space-y-2 rounded-md border border-primary/40 bg-primary-soft/20 p-3 text-left transition-colors hover:bg-primary-soft/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="flex items-center gap-2 text-sm font-semibold"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft text-primary"><TriangleAlert className="size-4"/></span>Supplier feedback</span><ul className="list-disc space-y-1 pl-9 text-xs text-muted-foreground">{supplierFeedbackChanges.slice(0,3).map(change=><li key={change.id}><strong className="text-foreground">{change.clauseName}</strong> · {change.kind} proposed by {change.reviewerName}{change.assignedTo&&change.assignmentStatus!=='Resolved'?` · Needs ${change.assignedTo==='Legal'?'Legal':'Business Owner'}`:''}</li>)}{supplierFeedbackComments.slice(-3).map(comment=><li key={comment.id}><strong className="text-foreground">{comment.authorName}</strong> · {comment.clauseName}: {comment.text}</li>)}</ul></button></TooltipTrigger><TooltipContent side="top" align="end" className="flex max-w-80 items-center gap-2 text-xs">Click to view the supplier’s comments and change proposals<ChevronRight className="size-4 shrink-0"/></TooltipContent></Tooltip></TooltipProvider>}
          </Card>
          <Card role="region" className="order-5 space-y-3 p-4" aria-label="Business owner review"><div className="flex flex-wrap items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary"><Briefcase className="size-5"/></span><h3 className="text-base font-semibold">Business owner review</h3><ReviewStatusTag status={draft.businessOwnerReviewCompleted||draft.supplierReviewers?.some(person=>person.role==='Business owner'&&person.status==='Submitted')?'Validated':draft.supplierReviewers?.some(person=>person.role==='Business owner'&&person.status==='Reviewing')?'In progress':draft.supplierReviewers?.some(person=>person.role==='Business owner'&&person.status==='Invited')?'Waiting review':businessOwnerEntries.some(owner=>owner.reviewSelected)?'In progress':'Not started'} reviewer="Business owner"/><div className="ml-auto flex flex-nowrap items-center gap-2"><DagApproverPicker role="Business owner" purpose="comment" buttonLabel="Add Business Owner" buttonClassName="w-auto justify-center" users={platformDagApprovers} onSelect={person=>setBusinessOwner(person,false)} onInvite={createBusinessOwnerAccess}/>{!draft.activity.some(event=>/^Business owners? invited to review the shared contract/.test(event))&&<TooltipProvider delayDuration={250}><Tooltip><TooltipTrigger asChild><span tabIndex={0}><Button type="button" size="sm" disabled={!businessOwnerEntries.some(owner=>owner.reviewSelected)} onClick={()=>{const owners=businessOwnerEntries.filter(owner=>owner.reviewSelected);const invited=owners.map((owner,index)=>({id:`business-owner-${draft.id}-${index}-${owner.email.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,name:owner.name,role:'Business owner',email:owner.email,status:'Invited' as const}));const next={...draft,supplierReviewers:[...(draft.supplierReviewers??[]).filter(person=>person.role!=='Business owner'),...invited],activity:[`Business owner${invited.length===1?'':'s'} invited to review the shared contract · simulated`,...draft.activity]};saveDraft(next);setDraft(next);toast.success(`Invitation sent to ${invited.length} business owner${invited.length===1?'':'s'} · simulated`);}}><Send className="size-4"/>Send to Business Owner{businessOwnerEntries.filter(owner=>owner.reviewSelected).length>1?'s':''}</Button></span></TooltipTrigger>{!businessOwnerEntries.some(owner=>owner.reviewSelected)&&<TooltipContent side="top" className="text-xs">Add a Business Owner before sending.</TooltipContent>}</Tooltip></TooltipProvider>}</div></div>{businessOwnerEntries.length>0&&<div className="divide-y">{businessOwnerEntries.map(owner=>{return <Card key={owner.email} orientation="horizontal" selected={!!owner.reviewSelected} className="items-center gap-3 p-2"><Checkbox checked={!!owner.reviewSelected} onCheckedChange={checked=>{const next=businessOwnerEntries.map(item=>item.email.toLowerCase()===owner.email.toLowerCase()?{...item,reviewSelected:checked===true}:item);update({businessOwners:next,businessOwnerReviewSelected:next.some(item=>item.reviewSelected)});}} aria-label={`Invite ${owner.name} to comment on the contract`}/><IdentityAvatar name={owner.name} size="small" showName={false} /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{owner.name}</span><span className="block truncate text-xs text-muted-foreground">{owner.email}</span></span></Card>})}</div>}</Card>
          <div className="order-6">{validationSummary('supplier')}</div>
        </div>}

        {step === 'supporting' && <div data-form-section="supporting-documents" className="space-y-5">
          <SupportingDocumentsSection documents={draft.supportingDocuments ?? []} onAdd={addSupportingFiles} onRemove={removeSupportingDocument} highlightMissing={dagValidationAttempted} />
          {validationSummary('DAG')}
        </div>}

        </div>
      </section>

    </div>
    </div></div><footer className="flex shrink-0 items-center justify-between gap-3 border-t bg-card px-4 py-3"><div>{step === 'review' && !stepDone.review && <TooltipProvider delayDuration={250}><Tooltip><TooltipTrigger asChild><Button type="button" variant="tertiary" onClick={markReviewCompleted}><Check className="size-4"/>Mark Review as Completed</Button></TooltipTrigger><TooltipContent side="top" className="max-w-72 text-xs">Closes outstanding pre-signature review items in the prototype. Final Legal approval remains part of DAG.</TooltipContent></Tooltip></TooltipProvider>}{step === 'review' && <Button type="button" size="sm" variant="ghost" onClick={()=>window.open(`/supplier-review/${encodeURIComponent(draft.id)}`,"_blank","noopener,noreferrer")}><Eye className="size-4"/>Preview supplier view · prototype</Button>}</div><Popover open={donePopoverOpen} onOpenChange={setDonePopoverOpen}><PopoverTrigger asChild><Button type="button" onClick={saveTaskEdits} variant="primary" className={doneCelebration?"bg-favorable text-white hover:bg-favorable motion-safe:animate-bounce":""}><Check className="size-4"/>Done</Button></PopoverTrigger><PopoverContent side="top" align="end" className="w-72"><PopoverMessage tone="success" title={nextTaskAfterDone ? "Nice work. Next up:" : "Step saved"} description={nextTaskAfterDone ? nextTaskAfterDone.title === "Clauses" ? "Add spend and payment terms, then review the clauses." : nextTaskAfterDone.title === "Supporting documents" ? "Attach the supporting documents for this contract." : nextTaskAfterDone.title === "Contract Redlining" ? "Review the contract with the supplier." : nextTaskAfterDone.title : "Your changes are saved."}>{nextTaskAfterDone&&<Button type="button" size="sm" className="w-full" onClick={()=>{setDonePopoverOpen(false);goToStep(nextTaskAfterDone.id);}}>Continue to {nextTaskAfterDone.title}</Button>}</PopoverMessage></PopoverContent></Popover></footer></ResizablePanel><ResizableHandle withHandle className={`z-10 mx-1 rounded-full ${viewportMode==='small'||(viewportMode==='notebook'&&!previewVisible)?'hidden':''}`}/><ResizablePanel panelRef={previewPanelRef} defaultSize={previewPanelSize} minSize={viewportMode==='small'||(viewportMode==='notebook'&&!previewVisible)?'0':viewportMode==='notebook'?'25':'28'} collapsible collapsedSize="0" className={`min-w-0 overflow-hidden ${viewportMode==='small'||(viewportMode==='notebook'&&!previewVisible)?'':viewportMode==='notebook'?'min-w-[280px]':'min-w-[360px]'}`}><div className="h-full min-w-0 overflow-hidden">
    {/* RIGHT · live contract */}
    <div className="h-full min-w-0">
      <div className="flex h-full flex-col overflow-hidden rounded-lg border bg-muted/40">
        <div className="flex min-h-10 shrink-0 flex-wrap items-center gap-2 border-b bg-card px-3 py-1 text-xs">
          {step === 'review' && sharedReviewActive ? <button type="button" className="inline-flex min-w-0 items-center gap-2 rounded-sm text-left font-semibold hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={()=>{openCurrentSharedDocument('review');}} aria-label="Open shared document and comments"><FileText className="size-4 shrink-0" /><span className="truncate">Contract preview</span></button> : <><FileText className="size-4" /><span className="font-semibold">{isNoContract && requestPreview ? 'Deal preview' : 'Contract preview'}</span></>}
          <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">{legalOk && <span className="inline-flex items-center gap-1 text-xs font-medium text-favorable"><ShieldCheck className="size-3"/>Legal validated</span>}<Button type="button" size="icon" variant="ghost" className="size-8 max-[1439px]:inline-flex min-[1440px]:hidden" aria-label={previewVisible?'Hide preview':'Show preview'} onClick={()=>setPreviewVisible(value=>!value)}>{previewVisible?<EyeOff className="size-4"/>:<Eye className="size-4"/>}</Button></div>
        </div>
        <div ref={docRef} className="flex-1 overflow-y-auto p-4 sm:p-8">
          {canvasMode && allClausesReviewed && <div role="status" className="mx-auto mb-4 flex max-w-4xl items-center gap-2 rounded-md bg-favorable-soft px-3 py-2 font-sans text-sm"><Check className="size-4 text-favorable"/><span className="font-medium">All clauses reviewed</span></div>}
          {contractPages.map((pageClauses, pageIndex) => {
            const firstPage = pageIndex === 0;
            return <article key={pageIndex} aria-label={`Contract preview page ${pageIndex + 1}`} className={`mx-auto mb-6 flex min-h-[842px] w-full max-w-[595px] flex-col rounded-sm border border-border/70 bg-white ${isStandardMsa ? 'px-12 py-9 [font-family:Arial,sans-serif] text-[11px] leading-[1.5] sm:px-[72px]' : 'px-8 py-9 font-sans text-[13px] leading-relaxed sm:px-12'} text-[#20242b] shadow-md`}>
              <header className="mb-7 flex min-h-12 items-center border-b pb-4 font-sans">
                {abinbevLogoUnavailable ? <span role="img" aria-label="AB InBev" className="text-lg font-bold tracking-tight text-[#20242b]">AB InBev</span> : <img src={abinbevLogo} alt="AB InBev" className="h-8 max-w-40 object-contain object-left" onError={() => setAbinbevLogoUnavailable(true)} />}
              </header>
              {firstPage && (requestPreview ? <section className="space-y-5 font-sans">
                <header className="border-b pb-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{isNoContract ? 'Deal approval' : 'Draft contract'} · {draft.id}</p><h2 className="mt-2 font-serif text-2xl font-bold">{doc.title || 'Untitled agreement'}</h2><p className="mt-2 text-sm leading-6">{isNoContract ? 'Project and spend approval details.' : <>Agreement between <b>{requestFieldValue((doc.legalEntities?.length ? doc.legalEntities : [doc.entity]).filter(Boolean).join(', '))}</b> and <b>{requestFieldValue(draft.supplier)}</b>.</>}</p></header>
                {['Contract setup','Supporting documents','Commercial terms'].map(section=><section key={section} className="rounded-sm border px-4 py-3"><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{section}</h3><dl className="grid grid-cols-2 gap-x-5 text-sm">{requestPreviewFields.filter(item=>item.section===section).map(item=><div key={item.label} className="border-t py-2"><dt className="text-xs text-muted-foreground">{item.label}</dt><dd className="mt-1 whitespace-pre-wrap break-words font-medium">{item.value}</dd></div>)}</dl></section>)}
                <p className="border-t pt-3 text-[11px] leading-5 text-muted-foreground">This preview updates as you add contract details. Legal wording will appear here as clauses are added.</p>
              </section> : setupPreview ? <section className="space-y-6 font-sans text-sm">
                <header className="border-b pb-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{draft.bilingualLanguage === 'pt-BR' ? 'Nº de referência do contrato' : draft.bilingualLanguage === 'es' ? 'N.º de referencia del contrato' : 'Agreement reference no.'} {draft.id}</p><h2 className={`mt-4 text-center text-xl font-bold uppercase tracking-wide ${previewFieldHighlight('Contract name')}`}>{localizedClauseTitle((legalTemplate.configured && legalTemplate.name && !legalTemplate.name.endsWith('All scopes') ? legalTemplate.name : template?.name ?? doc.title) || 'Untitled agreement')}</h2><p className="mt-5 text-center text-xs font-bold uppercase tracking-widest">{draft.bilingualLanguage === 'pt-BR' ? 'Entre' : draft.bilingualLanguage === 'es' ? 'Entre' : 'Between'}</p><ol className="mt-2 list-decimal space-y-1 pl-6 leading-6"><li><b className={previewFieldHighlight('Buyer legal entities')}>{(doc.legalEntities?.length ? doc.legalEntities : [doc.entity]).filter(Boolean).join(', ') || 'Buyer legal entity not set'}</b> (the “Buyer”)</li><li><b className={previewFieldHighlight('Supplier')}>{doc.supplier || 'Supplier not selected'}</b> (the “Supplier”)</li></ol><p className="mt-4 text-center text-xs font-bold uppercase tracking-widest">{draft.bilingualLanguage === 'pt-BR' ? 'As partes acordam o seguinte' : draft.bilingualLanguage === 'es' ? 'Se acuerda lo siguiente' : 'It is agreed as follows'}</p></header>
                <dl className="divide-y">{requestPreviewFields.filter(item=>item.section==='Contract setup'&&item.value!==notProvidedYet).map(item=><div key={item.label} className="grid gap-1 py-2 sm:grid-cols-[minmax(130px,0.7fr)_1.3fr]"><dt className="text-xs text-muted-foreground">{item.label}</dt><dd className={`break-words font-medium ${activePreviewField===item.label?'rounded-sm bg-primary-soft/70 px-1 transition-colors':''}`}>{item.value}</dd></div>)}</dl>
                {false && <section aria-label="Selected legal template" className="border-t pt-4">
                  <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><FileText className="size-3.5"/>Selected Legal template</div>
                  {setupTemplateGenerating ? <div role="status" className="space-y-2"><p className="flex items-center gap-2 text-xs text-muted-foreground"><LoaderCircle className="size-3.5 animate-spin"/>Preparing {legalTemplate.name && !legalTemplate.name.endsWith('All scopes') ? legalTemplate.name : template?.name || 'the selected template'}…</p>{[1,2,3].map(line=><div key={line} className="h-2 rounded-full bg-muted motion-safe:animate-pulse" style={{width:`${92-line*13}%`,animationDelay:`${line*90}ms`}}/>)}</div> : <div className="animate-in fade-in duration-300"><h3 className="font-serif text-base font-bold">{legalTemplate.name && !legalTemplate.name.endsWith('All scopes') ? legalTemplate.name : template?.name || 'Selected agreement template'}</h3>{doc.clauses.slice(0,5).map((clause,index)=><section key={clause.id} className="mt-3 border-l-2 border-primary/50 pl-3"><h4 className="text-xs font-semibold">{index+1}. {localizedClauseTitle(clause.name)}</h4><p className="mt-1 line-clamp-3 whitespace-pre-wrap text-[11px] leading-5 text-muted-foreground">{clause.text || 'Standard Legal wording will appear here.'}</p></section>)}</div>}
                </section>}
              </section> : <div className="w-full">
                {!isStandardMsa && <p className="text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Agreement reference no. {draft.id}</p>}
                <p role="heading" aria-level={2} className={`mt-3 text-center text-xl font-bold uppercase tracking-wide leading-tight ${previewFieldHighlight('Contract name')}`}>{isStandardMsa ? standardMsaTitle : (isSaasMsa ? 'Master Agreement (Software as a Service)' : template?.name ?? doc.title) || 'Untitled agreement'}</p>
                {isStandardMsa ? <section className="mt-5 font-serif text-[11px] leading-[1.5]">
                  <p>This agreement is made on <strong>{doc.start || '[Effective Date]'}</strong>{doc.end ? <> and continues until <strong>{doc.end}</strong></> : null}.</p>
                  <p className="mt-3 font-bold uppercase tracking-wide">Between</p>
                  <ol className="mt-2 list-decimal space-y-2 pl-5 text-justify">
                    {(doc.legalEntities?.length ? doc.legalEntities : [doc.entity]).filter(Boolean).map((entity, index) => <li key={`${entity}-${index}`}><strong>{entity}</strong>, a company which has its registered office at <span className="text-muted-foreground">[registered office address]</span> ({index === 0 ? 'AB InBev International' : entity})</li>)}
                    <li><strong>{doc.supplier || '[Vendor Entity Name]'}</strong>, a company which has its registered office at <span className="text-muted-foreground">[registered office address]</span> (the Service Provider)</li>
                  </ol>
                  <p className="mt-5 font-bold uppercase tracking-wide">It is agreed as follows</p>
                  <h3 className="mt-3 font-bold uppercase tracking-wide">1. Master Agreement and Structure</h3>
                  <p className="mt-2 text-justify">1.1 AB InBev International and AmBev Luxembourg are subsidiaries of Anheuser Busch InBev SA/NV, created to function as global procurement organisations on behalf of the AB InBev Group. AB InBev International and AmBev Luxembourg have been appointed by AB InBev Affiliates to negotiate terms on which AB InBev Affiliates will be entitled to purchase Services from the Service Provider or Local Service Providers.</p>
                  <p className="mt-2 text-justify">1.2 This Agreement is a master agreement negotiated between the parties on behalf of their respective groups. It sets out the terms to apply to individual SoWs placed by AB InBev Affiliates on Local Service Providers (both as defined in Schedule 3) and comprises this cover sheet as signed by the parties (which may be signed electronically) and the following Schedules, each of which is attached to this cover sheet and incorporated into this Agreement:</p>
                  <ol className="mt-2 list-[lower-alpha] space-y-1 pl-5"><li>Schedule 1: Commercial Terms</li><li>Schedule 2: Sample SoW</li><li>Schedule 3: General Standard Terms</li></ol>
                  <p className="mt-2 text-justify">1.3 By signing this Agreement, and subject to compliance with its terms, AB InBev and the Service Provider each agree that any and all SoWs or other transactions between the Service Provider or Local Service Providers and AB InBev or any AB InBev Affiliate which relate to the Services will be on the terms set out in this Agreement.</p>
                  <p className="mt-2 text-justify">1.4 SoWs are legally binding contracts between (i) the AB InBev Affiliate placing the SoW and (ii) the relevant Service Provider. The SoW process is as specified in the General Standard Terms in Schedule 3.</p>
                  <p className="mt-2 text-justify">1.5 No terms and conditions of the Service Provider, or Local Service Providers, whether appearing on any order confirmation or other documentation, shall apply in any capacity whatsoever in connection with the provision of any Services.</p>
                  <p className="mt-2 text-justify">1.6 Subject to clause 1.7, specifically negotiated and agreed terms in a SoW or Schedule 1 prevail over the standard terms of Schedule 3 only where the negotiated term expressly identifies the specific provision of Schedule 3 it overrides.</p>
                  <p className="mt-2 text-justify">1.7 Standard Terms 13 (Intellectual Property), 16 (Liability), 22 (Confidentiality), 23 (Data Protection), 24 (Compliance) and 25 (Responsible Sourcing Policies and Business Integrity) cannot be varied in a SoW or otherwise by agreement between the Service Provider or any Local Service Provider and an AB InBev Affiliate.</p>
                  <p className="mt-2 text-justify">1.8 Capitalised terms in this Agreement have the meanings set out in Schedule 3, unless a different meaning is stated.</p>
                  <h3 className="mt-5 font-bold uppercase tracking-wide">2. Term</h3>
                  <p className="mt-2 text-justify">2.1 This Agreement will be binding on the parties from the Effective Date and will continue in force for the Term, subject to any extension under the Commercial Terms in Schedule 1 or earlier termination in accordance with its terms.</p>
                  <p className="mt-5 font-bold">The parties have indicated their acceptance of this Agreement by signing below.</p>
                  <p className="mt-1">This Agreement is executed by the parties’ duly authorised officers or representatives, as follows:</p>
                  <div className="mt-3 grid grid-cols-2 border-l border-t border-[#20242b] text-[10px]">{[...(doc.legalEntities?.length ? doc.legalEntities : [doc.entity]).filter(Boolean).map((entity, index) => ({ entity, side: 'AB InBev', index })), { entity: doc.supplier || 'Vendor Entity Name', side: 'Service Provider', index: 0 }].flatMap((party, partyIndex) => [0, 1].map(signerIndex => <div key={`${party.side}-${party.index}-${signerIndex}`} className="min-h-32 border-b border-r border-[#20242b] p-3"><p className="font-bold">Signed for and on behalf of<br/>{party.entity}</p><p className="mt-4">Name: __________________________</p><p className="mt-2">Title: ___________________________</p><p className="mt-2">Date: ___________________________</p><span className="sr-only">{partyIndex + 1}, signatory {signerIndex + 1}</span></div>))}</div>
                </section> : <>
                  {!doc.clauses.some(clause => clause.name.toLowerCase() === 'identification') && <><p className="mt-5 text-center text-xs font-bold uppercase tracking-widest">Between</p><ol className="mt-2 list-decimal space-y-1 pl-6"><li><b className={previewFieldHighlight('Buyer legal entities')}>{(doc.legalEntities?.length ? doc.legalEntities : [doc.entity]).filter(Boolean).join(', ') || 'Buyer legal entity not set'}</b> (“Buyer”)</li><li><b className={previewFieldHighlight('Supplier')}>{doc.supplier || 'Supplier not selected'}</b> (“Supplier”)</li></ol></>}
                  <p className="mt-4 text-center text-xs font-bold uppercase tracking-widest">It is agreed as follows</p>
                  <p className="mt-3">{draft.bilingualLanguage === 'pt-BR' ? 'Data de vigência' : draft.bilingualLanguage === 'es' ? 'Fecha de vigencia' : 'Effective date'}: <b className={previewFieldHighlight('Effective date')}>{doc.start || '—'}</b> · {draft.bilingualLanguage === 'pt-BR' ? 'Data final' : draft.bilingualLanguage === 'es' ? 'Fecha de finalización' : 'End date'}: <b className={previewFieldHighlight('End date')}>{draft.termType==='Perpetual'?'Perpetual':doc.end||'—'}</b>.</p>
                </>}

              </div>)}
                  {!requestPreview && step !== 'type' && pageClauses.map((entry) => {
                if (entry.kind === 'schedule') {
                  const group = groups.find(item => item.schedule === entry.schedule)!;
                  return <div key={entry.id} className="my-7 break-after-avoid border-y border-[#c8cdd4] py-3 font-sans">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#657080]">{group.title}</p>
                    <h2 className="mt-1 text-base font-bold text-[#20242b]">{group.subtitle}</h2>
                    {isStandardMsa && entry.schedule === 1 && <div className="mt-3 border-t border-[#c8cdd4] font-serif text-[11px] leading-[1.5]">{orderedClauseEntries.filter(item => item.kind === 'commercial-term' && !draft.commercialTermRemoved?.includes(item.id)).map(item => { const key = item.id; const custom = draft.commercialTermOverrides?.[key]?.trim(); const fallback = key === 'commercial-term-term' ? `This Agreement shall commence with effect from ${doc.start || '[Effective Date]'} and continue until ${doc.end || '[Expiry Date]'}, unless terminated earlier in accordance with its terms.${extensionOptionText(draft) ? ` ${extensionOptionText(draft)}` : ''}` : key === 'commercial-term-currency' ? `${currency}, unless agreed otherwise in a relevant SoW.` : commercialTermDefaults[key] ?? ''; const value = custom || fallback; return <section key={key} data-clause={key} className="border-b border-[#c8cdd4] py-2"><h3 className="mb-1 flex items-center gap-2 font-sans text-sm font-semibold">{clauseNumberBadge(previewClauseNumbers.get(item.id))}{item.name}</h3><div className="whitespace-pre-wrap text-justify">{value}{custom && /Supplier to complete this section/i.test(custom) && <span className="ml-2 rounded bg-[#eef1f4] px-1.5 py-0.5 font-sans text-[9px] font-semibold uppercase tracking-wide text-[#596273]">Supplier information</span>}</div></section>; })}{orderedClauseEntries.filter(item=>item.schedule===1&&['legal','pricing-table','rebate-terms'].includes(item.kind)).map(renderCommercialExtraRow)}</div>}
                  </div>;
                }
                if (isStandardMsa && entry.schedule===1 && ['legal','pricing-table','rebate-terms'].includes(entry.kind)) return null;
                if (entry.kind === 'sample-sow' && isSaasMsa) return <section key={entry.id} data-clause={entry.id} aria-label="Schedule 2 SaaS Software Order" className="mt-3 break-inside-avoid font-serif text-[11px] leading-[1.45]">
                  <h2 className="text-center text-sm font-bold uppercase tracking-wide">Schedule 2 — SaaS Software Order</h2>
                  <p className="mt-3 rounded-sm bg-[#fff4a8] px-2 py-1 italic">Call-off subscription order for an AB InBev Affiliate seeking access to the software application or platform.</p>
                  <p className="mt-3 font-bold uppercase">This SaaS Software Order (“Software Order”) is entered into on {(doc.sowStart ?? doc.start) || '[Effective Date]'} between:</p>
                  <table className="mt-2 w-full border-collapse text-left text-[10px]"><tbody>
                    <tr><th className="w-[26%] border border-[#20242b] p-2 align-top">AB InBev Affiliate</th><td className="border border-[#20242b] p-2">{(doc.legalEntities?.length ? doc.legalEntities : [doc.entity]).filter(Boolean).join(', ') || '[Insert full entity name and address for relevant ABI entity seeking access to the Software and Services.]'}</td></tr>
                    <tr><th className="border border-[#20242b] p-2 align-top">Service Provider</th><td className="border border-[#20242b] p-2">{doc.supplier || '[Insert full name and address of Service Provider entity]'}</td></tr>
                    <tr><th className="border border-[#20242b] p-2 align-top">Authorised Representatives</th><td className="border border-[#20242b] p-2"><div className="grid grid-cols-2 gap-3"><div><strong>AB InBev Affiliate</strong><br/>Full name, title and contact details</div><div><strong>Service Provider</strong><br/>Full name, title and contact details</div></div></td></tr>
                  </tbody></table>
                  <p className="mt-3 text-justify">This Software Order is made pursuant to and incorporates the Master Agreement (Software as a Service) between the parties. It is a separate legally binding contract for the subscription and services described below.</p>
                  <table className="mt-3 w-full border-collapse text-left text-[10px]"><tbody>
                    <tr data-clause="sow-user-subscriptions"><th className="w-[28%] border border-[#20242b] p-2 align-top">1. User Subscriptions</th><td className="border border-[#20242b] p-2">{draft.sowSections?.userSubscriptions?.trim() || <span className="italic text-[#8a6d00]">[Insert number of User Subscriptions required.]</span>}</td></tr>
                    <tr data-clause="sow-territories"><th className="border border-[#20242b] p-2 align-top">2. Territories</th><td className="border border-[#20242b] p-2">{draft.sowSections?.territories?.trim() || <span className="italic text-[#8a6d00]">[Insert Territory or Territories, if relevant.]</span>}</td></tr>
                    <tr data-clause="sow-charges-payment"><th className="border border-[#20242b] p-2 align-top">3. Charges and Payment Terms</th><td className="border border-[#20242b] p-2 whitespace-pre-wrap">{draft.sowSections?.chargesPayment?.trim() || 'The charges payable shall be calculated in accordance with the Commercial Terms.'}</td></tr>
                    <tr data-clause="sow-approved-subprocessors"><th className="border border-[#20242b] p-2 align-top">4. Approved Sub-processors</th><td className="border border-[#20242b] p-2">{draft.sowSections?.approvedSubprocessors?.trim() || <span className="italic text-[#8a6d00]">[Insert details of any approved Sub-processors, if required.]</span>}</td></tr>
                    <tr data-clause="sow-other"><th className="border border-[#20242b] p-2 align-top">5. Other (including any local mandatory terms)</th><td className="border border-[#20242b] p-2">{draft.sowSections?.other?.trim() || <span className="italic text-[#8a6d00]">[Insert any local mandatory terms, other relevant commercial terms, and departures from the Master Agreement.]</span>}</td></tr>
                    {draftClauseEntries.filter(item=>item.schedule===2).map(item=><tr key={item.id} data-clause={item.clause?.id}><th className="border border-[#20242b] p-2 align-top">{item.name}</th><td className="border border-[#20242b] p-2 whitespace-pre-wrap" dangerouslySetInnerHTML={{__html:clauseHtml(item.clause?.text??'')}}/></tr>)}
                  </tbody></table>
                  <p className="mt-3 text-justify">This Software Order consists of the terms set out above and the relevant terms of the Master Agreement. This Software Order shall be effective from {doc.sowStart ?? doc.start ?? '[Insert Date]'} and will continue until {doc.sowEnd ?? doc.end ?? '[Insert Date]'}, subject to earlier termination in accordance with the terms of the Master Agreement.</p>
                  <p className="mt-3">The parties have indicated their acceptance of this Software Order by signing below.</p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-[9px]">{[0,1,2,3].map(index=><div key={index} className="min-h-28 border border-[#20242b] p-2"><p className="font-bold">Signed for and on behalf of {index < 2 ? (doc.legalEntities?.length ? doc.legalEntities : [doc.entity]).filter(Boolean).join(', ') || 'AB InBev Affiliate' : doc.supplier || 'Service Provider'}</p><p className="mt-4">Name: _______________________</p><p>Title: ________________________</p><p>Date: ________________________</p></div>)}</div>
                </section>;
                if (entry.kind === 'sample-sow' && !isSaasMsa) return <section key={entry.id} aria-label="Schedule 2 sample statement of work" className="mt-3 break-inside-avoid font-serif text-[11px] leading-[1.5]">
                  <p className="text-center font-bold uppercase tracking-wide">{isSaasMsa?'This SaaS Software Order (“Software Order”)':'This Statement of Work (“SoW”)'} is entered into on {doc.start || '[Effective Date]'}</p>
                  <p className="mt-3 font-bold uppercase">Between</p>
                  <dl className="mt-2 grid grid-cols-2 border border-[#20242b] text-[10px]"><dt className="border-b border-r border-[#20242b] p-2 font-bold">AB InBev Affiliate</dt><dd className="border-b border-[#20242b] p-2">{(doc.legalEntities?.length ? doc.legalEntities : [doc.entity]).filter(Boolean).join(', ') || '[Insert full entity name and address for relevant ABI entity procuring Services.]'}</dd><dt className="border-b border-r border-[#20242b] p-2 font-bold">Service Provider</dt><dd className="border-b border-[#20242b] p-2">{doc.supplier || '[Insert full entity name and address of Service Provider entity.]'}</dd><dt className="border-r border-[#20242b] p-2 font-bold">Authorised Representatives</dt><dd className="grid grid-cols-2 gap-2 p-2"><span>AB InBev Affiliate<br/>(Full name, title, and contact details)</span><span>Service Provider<br/>(Full name, title, and contact details)</span></dd></dl>
                  <p className="mt-3 text-justify">This SoW is made pursuant to the Master Agreement (Services) dated [ ] between {(doc.legalEntities?.length ? doc.legalEntities : [doc.entity]).filter(Boolean).join(', ') || '[AB InBev Affiliate]'} and {doc.supplier || '[Service Provider]'} (“Master Agreement”), the terms of which are incorporated into this SoW. This SoW is a separate legally binding contract to the Master Agreement.</p>
                  <table className="mt-3 w-full border-collapse text-left text-[10px]"><tbody>
                  {!draft.sowSectionRemoved?.includes('scope')&&<tr data-clause="scope"><th className="w-[30%] border border-[#20242b] bg-[#f1f2f4] p-2 align-top"><span className="mr-2 inline-flex align-middle">{clauseNumberBadge(sowClauseNumbers.get('scope'))}</span>Services</th><td className="border border-[#20242b] p-2 whitespace-pre-wrap">{clausePlainText(doc.scope)}</td></tr>}
                    {!draft.sowSectionRemoved?.includes('sow-service-levels')&&<tr data-clause="sow-service-levels"><th className="border border-[#20242b] bg-[#f1f2f4] p-2 align-top"><span className="mr-2 inline-flex align-middle">{clauseNumberBadge(sowClauseNumbers.get('sow-service-levels'))}</span>Service Levels and Service Credits</th><td className="border border-[#20242b] p-2 whitespace-pre-wrap">{draft.sowSections?.serviceLevels ?? ''}</td></tr>}
                    {!draft.sowSectionRemoved?.includes('sow-deliverables')&&<tr data-clause="sow-deliverables"><th className="border border-[#20242b] bg-[#f1f2f4] p-2 align-top"><span className="mr-2 inline-flex align-middle">{clauseNumberBadge(sowClauseNumbers.get('sow-deliverables'))}</span>Deliverables</th><td className="border border-[#20242b] p-2 whitespace-pre-wrap">{draft.sowSections?.deliverables ?? ''}</td></tr>}
                    {!draft.sowSectionRemoved?.includes('sow-charges-payment')&&<tr data-clause="sow-charges-payment"><th className="border border-[#20242b] bg-[#f1f2f4] p-2 align-top"><span className="mr-2 inline-flex align-middle">{clauseNumberBadge(sowClauseNumbers.get('sow-charges-payment'))}</span>Charges and Payment Terms</th><td className="border border-[#20242b] p-2 whitespace-pre-wrap">{draft.sowSections?.chargesPayment ?? ''}</td></tr>}
                    {!draft.sowSectionRemoved?.includes('sow-other')&&<tr data-clause="sow-other"><th className="border border-[#20242b] bg-[#f1f2f4] p-2 align-top"><span className="mr-2 inline-flex align-middle">{clauseNumberBadge(sowClauseNumbers.get('sow-other'))}</span>Other</th><td className="border border-[#20242b] p-2 whitespace-pre-wrap">{draft.sowSections?.other ?? ''}</td></tr>}
                    {draftClauseEntries.filter(item=>item.schedule===2).map(item=><tr key={item.id} data-clause={item.clause?.id}><th className="border border-[#20242b] bg-[#f1f2f4] p-2 align-top"><span className="mr-2 inline-flex align-middle">{clauseNumberBadge(sowClauseNumbers.get(item.id))}</span>{item.name}</th><td className="border border-[#20242b] p-2 whitespace-pre-wrap" dangerouslySetInnerHTML={{__html:clauseHtml(item.clause?.text??'')}}/></tr>)}
                  </tbody></table>
                  {draft.sowPricingVolume&&<section data-clause="sow-pricing-table" className="mt-3"><h3 className="mb-2 flex items-center gap-2 font-bold"><span className="inline-flex align-middle">{clauseNumberBadge(sowClauseNumbers.get('sow-pricing-table'))}</span>Pricing Table</h3><table className="w-full border-collapse text-left text-[10px]"><thead><tr>{draft.sowPricingVolume.columns.map(column=><th key={column.id} className="border border-[#20242b] p-1.5">{column.label||'—'}</th>)}</tr></thead><tbody>{draft.sowPricingVolume.rows.map((row,rowIndex)=><tr key={rowIndex}>{draft.sowPricingVolume?.columns.map((column,columnIndex)=><td key={column.id} className="border border-[#20242b] p-1.5">{row[columnIndex]||'—'}</td>)}</tr>)}</tbody></table></section>}
                  <p className="mt-3 text-justify">This {isSaasMsa?'Software Order':'SoW'} consists of the terms set out above and the relevant terms of the Master Agreement. This {isSaasMsa?'Software Order':'SoW'} will be effective from {doc.start || '[ ]'} and will continue until {doc.end || '[ ]'}, subject to earlier termination in accordance with its terms.</p>
                  <p className="mt-3">The parties have indicated their acceptance of this {isSaasMsa?'Software Order':'SoW'} by signing below.</p><div className="mt-3 grid grid-cols-2 gap-2 text-[9px]">{[0,1,2,3].map(index=><div key={index} className="min-h-28 border border-[#20242b] p-2"><p className="font-bold">Signed for and on behalf of {index < 2 ? (doc.legalEntities?.length ? doc.legalEntities : [doc.entity]).filter(Boolean).join(', ') || 'AB InBev Affiliate' : doc.supplier || 'Service Provider'}</p><p className="mt-4">Name: _______________________</p><p>Title: ________________________</p><p>Date: ________________________</p></div>)}</div>
                </section>;
                if (entry.kind === 'general-standard-divider') return null;
                if (entry.kind === 'general-standard') {
                  const section = activeGeneralStandardTerms[entry.sectionIndex!];
                  const counters: number[] = [];
                  const protectedSetupWording = [18, 27].includes(entry.sectionIndex!) ? setupAwareStandardText(draft.generalStandardOverrides?.[entry.id] ?? generalStandardDefaultText(entry.sectionIndex!), entry.sectionIndex!) : '';
                  return <section key={entry.id} data-clause={entry.id} aria-label={`General Standard ${entry.sectionIndex! + 1}: ${section.title}`} className="mt-5 break-inside-avoid font-serif text-[11px] leading-[1.5] [&_span.font-semibold]:font-normal [&_a.font-semibold]:font-normal"><h3 className="mb-2 flex items-center gap-2 border-b border-[#aeb5bf] pb-1 font-sans text-sm font-bold">{clauseNumberBadge(entry.sectionIndex! + 1)}{section.title}</h3>{protectedSetupWording ? <div className="whitespace-pre-wrap text-justify" dangerouslySetInnerHTML={{ __html: setupClauseHtml(protectedSetupWording, setupVariableLabels) }} /> : draft.generalStandardOverrides?.[entry.id] ? <div className="whitespace-pre-wrap text-justify">{draft.generalStandardOverrides[entry.id]}</div> : <div className="space-y-1">{section.paragraphs.map((paragraph, paragraphIndex) => { let marker = ''; if (paragraph.level >= 1 && paragraph.numberPattern) { counters[paragraph.level] = (counters[paragraph.level] ?? 0) + 1; counters.splice(paragraph.level + 1); const toNumber = (value: number, format: string) => format === 'lowerLetter' || format === 'upperLetter' ? String.fromCharCode((format === 'upperLetter' ? 65 : 97) + (value - 1) % 26) : format === 'lowerRoman' ? ['','i','ii','iii','iv','v','vi','vii','viii','ix','x'][value] ?? String(value) : String(value); marker = paragraph.numberPattern.replace(/%(\d+)/g, (_match, token) => { const level = Number(token) - 1; return toNumber(level === 0 ? entry.sectionIndex! + 1 : counters[level] ?? 0, level === paragraph.level ? paragraph.numberFormat : 'decimal'); }); } return <div key={paragraphIndex} className="flex gap-2 whitespace-pre-wrap text-justify" style={{ paddingLeft: `${Math.max(0, paragraph.level - 1) * 14}px` }}>{marker && <span className="w-10 shrink-0 text-right tabular-nums">{marker}</span>}<span className="min-w-0">{paragraph.runs.map((run, runIndex) => run.href ? <a key={runIndex} href={run.href} target="_blank" rel="noreferrer" className={`text-[#174c9c] underline underline-offset-2 ${run.bold ? 'font-semibold' : ''}`}>{run.text}</a> : <span key={runIndex} className={run.bold ? 'font-semibold' : ''}>{run.text}</span>)}</span></div>; })}</div>}</section>;
                }
                const number = previewClauseNumbers.get(entry.id);
                const c = entry.clause ?? doc.clauses.find(clause=>clause.id===entry.id);
                const selected = focusClause === entry.id && step === 'clauses';
                const title = <h3 className="flex items-center gap-2 font-sans text-sm font-bold">{clauseNumberBadge(number)}{localizedClauseTitle(entry.name)}{isStandardMsa && entry.schedule === 2 && <span className="rounded bg-[#eef1f4] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#596273]">From Legal Template</span>}{c && c.position !== 'Standard' && <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${c.position === 'Custom' ? 'bg-[#fce9e8] text-[#9f332d]' : 'bg-[#fff4d6] text-[#76530b]'}`}>{c.position === 'Custom' ? 'Edited' : c.position}</span>}{c?.supplierInformation && <span className="rounded bg-[#eef1f4] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#596273]">Supplier information</span>}</h3>;
                if (entry.kind === 'scope') return <section key={entry.id} data-clause="scope" onClick={() => { if (canvasMode) { setFocusClause('scope'); setEditingClause('scope'); } }} className={`group relative mt-2 break-inside-avoid rounded px-3 py-2 transition-colors ${selected ? 'bg-primary-soft/50 ring-2 ring-primary/50' : canvasMode ? 'hover:bg-muted/50' : 'cursor-pointer hover:bg-muted/60'}`}>
                  {title}{bilingualContent(<div className={`whitespace-pre-wrap ${hl('clauses')}`} dangerouslySetInnerHTML={{ __html: clauseHtml(doc.scope) || '<span class="text-muted-foreground">Describe the scope…</span>' }} />, 'scope')}
                  {canvasMode && reviewedClauseIds.has('scope') && <span className="mt-2 inline-flex items-center gap-1 font-sans text-xs font-medium text-favorable"><Check className="size-4"/>Reviewed</span>}
                </section>;
                if (entry.kind === 'committed-value') return <section key={entry.id} data-clause={entry.id} className={`mt-2 break-inside-avoid rounded-sm px-3 py-2 ${previewFieldHighlight('Contract Spend')}`}>{title}<p className="mt-1 text-base font-semibold">{Number(doc.value) > 0 ? `${fmtMoney(Number(doc.value))} ${currency}` : 'No Contract Spend'}</p></section>;
                if (entry.kind === 'payment-terms') return isStandardMsa ? <section key={entry.id} data-clause={entry.id} aria-label="Payment terms clause" className="break-inside-avoid border-b border-[#c8cdd4] py-2 font-serif text-[11px] leading-[1.5]"><h3 className="mb-1 flex items-center gap-2 font-sans text-sm font-semibold">{clauseNumberBadge(previewClauseNumbers.get(entry.id))}Payment Terms</h3><div className="text-justify">Invoices shall be paid in the next scheduled payment run following {draft.paymentTermMethod === 'End of month' ? 'one hundred and fifty (150) days from the end of the month' : `${draft.paymentDays || 'one hundred and fifty (150)'} days`} in which the applicable AB InBev Affiliate has received a correctly submitted invoice from the Service Provider, unless otherwise required under the General Standard Terms or otherwise agreed in a SoW (if applicable).</div></section> : <section key={entry.id} data-clause={entry.id} aria-label="Payment terms clause" className={`mt-2 break-inside-avoid rounded-sm px-3 py-2 ${previewFieldHighlight('Payment terms')}`}>{title}{bilingualContent(<div className="mt-1" dangerouslySetInnerHTML={{__html:paymentClauseHtml(doc.paymentTermsClause ?? DEFAULT_PAYMENT_TERMS_CLAUSE,paymentVariableLabels)}}/>, 'payment-terms')}</section>;
                if (c?.id === 'term-conditions' || ['auto-renewal', 'term & renewal'].includes(entry.name.trim().toLowerCase())) return <section key={entry.id} data-clause="term-conditions" aria-label="Term and renewal clause" className={`mt-2 break-inside-avoid rounded-sm px-3 py-2 ${hl('clauses')}`}>{title}{bilingualContent(<p className="whitespace-pre-wrap">{termClauseText(draft)}</p>, c?.id ?? entry.id)}{draft.terminationNoticeDays&&draft.termType!=='Perpetual'&&draft.end&&<p className="mt-2 font-sans text-xs leading-5"><span className="font-semibold">Notice period:</span> At least {draft.terminationNoticeDays} days before {draft.termType==='Automatic Renewal'?'renewal':'expiry'} · last notice date <span className="font-semibold">{displayDate(noticeDeadline(draft.end,draft.terminationNoticeDays))}</span>.</p>}</section>;
                if (entry.kind === 'pricing-table') { const pricingVolume=entry.id==='sow-pricing-table'?draft.sowPricingVolume:doc.pricingVolume; return <section key={entry.id} data-clause={entry.id} className={`mt-2 min-w-0 max-w-full break-inside-avoid overflow-hidden rounded-sm px-3 py-2 ${hl('clauses')}`}>{title}<div className="mt-2 max-w-full overflow-x-auto"><table className="w-full table-fixed border-collapse text-left text-[11px] leading-snug"><thead><tr>{pricingVolume?.columns.map(column => <th key={column.id} className="max-w-40 break-words border border-foreground/30 bg-muted/60 px-2 py-1.5 font-bold">{column.label || '—'}</th>)}</tr></thead><tbody>{pricingVolume?.rows.length ? pricingVolume.rows.map((row, rowIndex) => <tr key={rowIndex}>{pricingVolume?.columns.map((column, columnIndex) => <td key={column.id} className="max-w-40 break-words border border-foreground/25 px-2 py-1.5">{row[columnIndex] || '—'}</td>)}</tr>) : <tr><td colSpan={pricingVolume?.columns.length ?? 1} className="border border-foreground/25 px-2 py-2 text-muted-foreground">No pricing rows added.</td></tr>}</tbody></table></div>{entry.id!=='sow-pricing-table'&&draft.bilingualLanguage&&draft.bilingualTranslations?.['pricing-table']&&<div className="mt-3 border-t pt-2"><span className="mb-1 block font-sans text-[10px] font-semibold uppercase tracking-wide text-[#657080]">{secondaryLanguageName}</span><div className="whitespace-pre-wrap" dangerouslySetInnerHTML={{__html:clauseHtml(draft.bilingualTranslations['pricing-table'])}}/></div>}</section>; }
                if (entry.kind === 'rebate-terms') return <section key={entry.id} data-clause={entry.id} aria-label="Rebate clause" className={`mt-2 break-inside-avoid rounded px-3 py-2 ${hl('clauses')}`}>{title}{bilingualContent(<div className="mt-1 whitespace-pre-wrap" dangerouslySetInnerHTML={{__html:clauseHtml(rebatePreviewText)}}/>, 'rebate-terms')}</section>;
                if (!c) return null;
                const required = mandatoryTemplateClauseIds.has(c.id) || (REQUIRED_CLAUSE_NAMES[type] ?? []).includes(c.name);
                return <section key={entry.id} data-clause={c.id} onClick={() => { if (canvasMode) { setFocusClause(c.id); setEditingClause(c.id); } }} className={`group relative mt-2 break-inside-avoid rounded px-3 py-2 transition-colors duration-150 ease-out ${selected ? 'bg-primary-soft/50 shadow-sm ring-2 ring-primary/50' : canvasMode ? 'hover:bg-muted/50' : 'cursor-pointer hover:bg-muted/60'}`}>
                  <div className="flex items-start gap-2"><h3 className="flex min-w-0 flex-1 flex-wrap items-center gap-2 font-sans text-sm font-bold">{c.id.startsWith('CL-SAAS-') ? localizedClauseTitle(c.name) : `${number}. ${localizedClauseTitle(c.name)}` }{required && canvasMode && <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[10px] font-medium">Required</span>}{c.position !== 'Standard' && <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${c.position === 'Custom' ? 'bg-unfavorable-soft text-unfavorable' : 'bg-primary-soft'}`}>{c.position === 'Custom' ? 'Edited' : c.position}</span>}{c.comments.length > 0 && <MessageSquare className="size-3 text-muted-foreground"/>}</h3>{canvasMode && reviewedClauseIds.has(c.id) && <span className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-favorable"><Check className="size-4"/>Reviewed</span>}</div>
                  {bilingualContent(<div className="whitespace-pre-wrap" dangerouslySetInnerHTML={{__html:clauseHtml(c.text) || '<span class="text-muted-foreground">Write this clause…</span>'}} />, c.id)}
                  {selected && c.comments.map((text, index) => <p key={index} className="mt-2 rounded bg-background/70 p-2 font-sans text-xs"><span className="font-semibold">L. Coelho:</span> {text}</p>)}
                </section>;
              })}

              <footer className="mt-auto flex justify-end border-t pt-3 font-sans text-[10px] text-muted-foreground">Page {pageIndex + 1} of {contractPages.length}</footer>
            </article>;
          })}
          <p className="mt-3 text-center text-[11px] text-muted-foreground">{requestPreview?'Request details reflect the information available so far; open fields are marked “Not provided yet”.':'Fictional presentation document · edits are made in the clause editor.'}</p>
        </div>
      </div>
    </div>
    </div></ResizablePanel></ResizablePanelGroup></div>}

    <AlertDialog open={downloadDialogOpen} onOpenChange={open=>{if(!open){setDownloadDialogOpen(false);setDownloadAcknowledged(false);setDownloadLegalAcknowledged(false);}}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Download an editable Word copy?</AlertDialogTitle><AlertDialogDescription>This creates a versioned .docx snapshot. A copy may circulate outside Connect, so the preview will be marked as potentially out of date until the returned file is reconciled.</AlertDialogDescription></AlertDialogHeader><div className="space-y-3 rounded-md border p-3"><label className="flex cursor-pointer items-start gap-2 text-sm"><Checkbox checked={downloadAcknowledged} onCheckedChange={value=>setDownloadAcknowledged(value===true)} className="mt-0.5"/><span>I understand this Word copy may be edited or shared outside Connect.</span></label>{legalDeviationForShare&&<label className="flex cursor-pointer items-start gap-2 border-t pt-3 text-sm"><Checkbox checked={downloadLegalAcknowledged} onCheckedChange={value=>setDownloadLegalAcknowledged(value===true)} className="mt-0.5"/><span>This draft differs from the approved Legal standard or fallbacks. I acknowledge the deviation and will route it for DAG Legal review.</span></label>}</div><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><Button type="button" disabled={!downloadAcknowledged||legalDeviationForShare&&!downloadLegalAcknowledged} onClick={()=>createWordExport(downloadLegalAcknowledged)}><WordDocumentIcon/>Download .docx</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={clauseCreateOpen} onOpenChange={open=>{if(!open)setClauseCreateOpen(false);}}><AlertDialogContent className="max-h-[90vh] overflow-y-auto"><AlertDialogHeader><AlertDialogTitle>Create a clause</AlertDialogTitle><AlertDialogDescription>Add buyer wording to this contract and save it to the clause library for reuse.</AlertDialogDescription></AlertDialogHeader><div className="space-y-4"><label className="grid gap-1.5 text-sm font-medium">Clause name<Input autoFocus value={newClauseName} onChange={event=>setNewClauseName(event.target.value)} placeholder="e.g. Service credits"/></label><label className="grid gap-1.5 text-sm font-medium">Clause text<Textarea className="min-h-40" value={newClauseText} onChange={event=>setNewClauseText(event.target.value)} placeholder="Write the clause wording…"/></label><label className="grid gap-1.5 text-sm font-medium">Available for categories<TreeMultiSelect label="Clause categories" showLabelInTrigger={false} fieldSize="medium" emptyLabel="All categories" groups={CONTRACT_CATEGORY_GROUPS} value={newClauseCategorySelection} onApply={setNewClauseCategorySelection}/></label><label className="grid gap-1.5 text-sm font-medium">Clause type<Select value={newClauseFamily} onValueChange={setNewClauseFamily}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="Commercial">Commercial</SelectItem><SelectItem value="Risk">Risk</SelectItem><SelectItem value="Operational">Operational</SelectItem><SelectItem value="Other">Other</SelectItem></SelectContent></Select></label><p className="text-xs text-muted-foreground">{newClauseCategorySelection.length ? `Available for ${draft.subcategory || draft.category}` : 'Available for all categories'} · Schedule {newClauseSchedule}</p></div><AlertDialogFooter><Button type="button" variant="tertiary" onClick={()=>setClauseCreateOpen(false)}>Cancel</Button><Button type="button" disabled={!newClauseName.trim()||!clausePlainText(newClauseText).trim()} onClick={addNewClause}>Create and add clause</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={supplierCreationKind!==null} onOpenChange={open=>{if(!open)setSupplierCreationKind(null);}}>
      <AlertDialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>{supplierCreationKind==='supplier'?'Create supplier profile':'Create parent supplier group'}</AlertDialogTitle>
          <AlertDialogDescription>{supplierCreationKind==='supplier'?'Add the supplier details and explain why it needs a new profile.':'Add the parent group details. Similar directory entries will be checked before saving.'}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-4">
          <label className="grid gap-1.5 text-sm font-medium">{supplierCreationKind==='supplier'?'Supplier name':'Parent supplier or group name'}<RequiredDot/><Input autoFocus value={supplierCreation.name} onChange={event=>setSupplierCreation(value=>({...value,name:event.target.value}))} placeholder={supplierCreationKind==='supplier'?'Enter the legal supplier name':'Enter the parent group name'}/></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium">Category & subcategory<RequiredDot/><TreeMultiSelect label="Category & subcategory" showLabelInTrigger={false} fieldSize="medium" emptyLabel="Select a subcategory" groups={CONTRACT_CATEGORY_GROUPS} value={supplierCreation.categorySelection} singleItemSelection allowGroupSelection={false} onApply={selection=>setSupplierCreation(current=>({...current,categorySelection:selection}))}/></label>
            {supplierCreationKind==='supplier'?
              <label className="grid gap-1.5 text-sm font-medium">Zone & country<RequiredDot/><TreeMultiSelect label="Zone & country" showLabelInTrigger={false} fieldSize="medium" emptyLabel="Select a zone" groups={CONTRACT_ZONE_GROUPS} value={supplierCreation.zoneSelection} onApply={selection=>setSupplierCreation(current=>({...current,zoneSelection:selection}))}/></label>
              : <div className="grid gap-1.5 text-sm font-medium">Coverage Region<RequiredDot/><TreeMultiSelect label="Coverage Region" showLabelInTrigger={false} fieldSize="medium" emptyLabel="Select coverage regions" groups={[...CONTRACT_ZONE_GROUPS,{id:'OTHER',label:'Other',items:[]}]} value={supplierCreation.coverageSelection} emptyGroupText="Enter the region in the field below." onApply={selection=>setSupplierCreation(current=>({...current,coverageSelection:selection}))}/>{supplierCoverageOtherSelected&&<Input aria-label="Other coverage region" value={supplierCreation.coverageOther} onChange={event=>setSupplierCreation(current=>({...current,coverageOther:event.target.value}))} placeholder="Describe the coverage region"/>}</div>}
          </div>
          {supplierCreationKind==='supplier'?<>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium">SAP supplier code · Optional<Input value={supplierCreation.sapCode} onChange={event=>setSupplierCreation(value=>({...value,sapCode:event.target.value}))} placeholder="Add when available"/></label>
              <div className="grid gap-1.5 text-sm font-medium">Parent supplier · Optional<SearchSelect ariaLabel="Parent supplier" placeholder="Search parent suppliers…" className="h-10" value={supplierCreation.parentName} emptyLabel="No parent group selected" options={directoryParentOptions} onChange={value=>setSupplierCreation(current=>({...current,parentName:value}))}/></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium">Primary contact<Input value={supplierCreation.contact} onChange={event=>setSupplierCreation(value=>({...value,contact:event.target.value}))} placeholder="Contact name"/></label>
              <label className="grid gap-1.5 text-sm font-medium">Contact email<Input type="email" value={supplierCreation.email} onChange={event=>setSupplierCreation(value=>({...value,email:event.target.value}))} placeholder="name@company.com"/></label>
            </div>
          </>:<>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5 text-sm font-medium">Suppliers in this group<SearchMultiSelect ariaLabel="Suppliers in this parent group" placeholder="Search suppliers…" emptyLabel="Search and add suppliers" options={directorySupplierOptions.map(profile=>profile.name)} value={supplierCreation.supplierNames} onChange={supplierNames=>setSupplierCreation(current=>({...current,supplierNames,inheritedContactEmail:current.inheritedContactEmail}))}/></div>
              <div className="grid gap-1.5 text-sm font-medium">Parent contact<Input value={supplierCreation.contact} onChange={event=>setSupplierCreation(value=>({...value,contact:event.target.value}))} placeholder="Contact name"/></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium">Parent contact email<Input type="email" value={supplierCreation.email} onChange={event=>setSupplierCreation(value=>({...value,email:event.target.value,inheritedContactEmail:event.target.value?'':value.inheritedContactEmail}))} placeholder="name@company.com"/></label>
              <div className="grid gap-1.5 text-sm font-medium">Use a supplier contact when no parent email is available<SearchSelect ariaLabel="Inherited supplier contact" placeholder="Search selected supplier contacts…" className="h-10" value={supplierCreation.email?'':supplierCreation.inheritedContactEmail} emptyLabel={inheritedSupplierContacts.length?'Select a supplier contact':'Add suppliers with contact emails'} options={inheritedSupplierContacts} disabled={!inheritedSupplierContacts.length} onChange={value=>setSupplierCreation(current=>({...current,inheritedContactEmail:value,email:''}))}/><span className="text-xs font-normal text-muted-foreground">Choose one contact from the suppliers selected above.</span></div>
            </div>
          </>}
          <label className="grid gap-1.5 text-sm font-medium">Reason for creation<RequiredDot/><Select value={supplierCreation.reason||'__none__'} onValueChange={value=>setSupplierCreation(current=>({...current,reason:value==='__none__'?'':value,reasonOther:value==='Other'?current.reasonOther:''}))}><SelectTrigger><SelectValue placeholder="Choose a reason"/></SelectTrigger><SelectContent>{(supplierCreationKind==='supplier'?['New supplier, onboarding in progress','New supplier, not registered in MDM','Existing supplier data needs correction','Other']:['New parent group','Existing supplier group missing from directory','Parent supplier data needs correction','Other']).map(reason=><SelectItem key={reason} value={reason}>{reason}</SelectItem>)}</SelectContent></Select></label>
          {supplierCreation.reason==='Other'&&<label className="grid gap-1.5 text-sm font-medium">Explain the reason<RequiredDot/><Input value={supplierCreation.reasonOther} onChange={event=>setSupplierCreation(current=>({...current,reasonOther:event.target.value}))} placeholder="Describe why this record is needed"/></label>}
          {supplierCreationDuplicates.length>0&&<div role="status" className="space-y-2 rounded-md border border-primary/30 bg-primary-soft/30 p-3 text-sm"><p className="font-medium">Similar records already exist</p><ul className="list-inside list-disc text-xs text-muted-foreground">{supplierCreationDuplicates.map(name=><li key={name}>{name}</li>)}</ul>{supplierCreationExactMatch?<p className="text-xs text-unfavorable">A record with this exact name already exists. Select it from the directory instead.</p>:<label className="flex cursor-pointer items-start gap-2 border-t border-primary/20 pt-2 text-xs"><Checkbox checked={supplierCreationConfirmed} onCheckedChange={value=>setSupplierCreationConfirmed(value===true)} className="mt-0.5"/><span>I checked these matches and confirmed this is a different record.</span></label>}</div>}
          {supplierCreationKind==='supplier'&&<p className="text-xs text-muted-foreground">New supplier records without an SAP code are marked as onboarding and can be linked after MDM registration.</p>}
        </div>
        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><Button type="button" disabled={!supplierCreationReady} onClick={createSupplierDirectoryRecord}>{supplierCreationKind==='supplier'?'Create supplier':'Create parent group'}</Button></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>    <AlertDialog open={mdmRequestOpen} onOpenChange={setMdmRequestOpen}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Request supplier master data support</AlertDialogTitle><AlertDialogDescription>Describe the supplier or parent relationship that needs correction. This prototype records the request locally; it does not send an external ticket.</AlertDialogDescription></AlertDialogHeader><div className="space-y-3"><p className="rounded-md bg-muted/40 p-3 text-sm">{draft.supplier||'No supplier selected'} {draft.parentSupplier&&<>· {draft.parentSupplier}</>}</p><label className="grid gap-1.5 text-sm font-medium">What needs attention?<Select value={mdmIssue} onValueChange={setMdmIssue}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{['Supplier is linked to the wrong parent group','Supplier has no parent group','Parent group has no supplier records','Supplier or parent profile details are incorrect','Other master data issue'].map(issue=><SelectItem key={issue} value={issue}>{issue}</SelectItem>)}</SelectContent></Select></label><label className="grid gap-1.5 text-sm font-medium">Details<Textarea autoFocus className="min-h-24" value={mdmDetails} onChange={event=>setMdmDetails(event.target.value)} placeholder="Describe what should be corrected and any known correct value."/></label></div><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><Button type="button" disabled={!mdmDetails.trim()} onClick={submitMdmRequest}>Record master data request</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={wordUploadOpen} onOpenChange={open=>{if(!open){setWordUploadOpen(false);setWordUploadError('');}}}>
      <AlertDialogContent className={wordReviewMode==='diff'?'max-h-[92vh] w-[min(78rem,calc(100vw-2rem))] max-w-none overflow-y-auto':'max-h-[92vh] w-[min(58rem,calc(100vw-2rem))] max-w-none overflow-y-auto'}>
        <AlertDialogHeader><AlertDialogTitle>{wordReviewMode==='upload'?'Upload the supplier’s revised Word':'Review imported changes'}</AlertDialogTitle><AlertDialogDescription>{wordReviewMode==='upload'?'Choose the version the supplier reviewed and upload their .docx. Copilot will compare both versions and update this contract; you will check the imported fields and clause changes before completing the review.':'Check the imported wording and verify the required contract fields before completing the review.'}</AlertDialogDescription></AlertDialogHeader>
        {wordReviewMode==='upload' ? <div className="space-y-4">
          <label className="grid gap-1.5 text-sm font-medium">Version sent to supplier<Select value={wordBaselineId} onValueChange={setWordBaselineId}><SelectTrigger className="h-11"><SelectValue placeholder="Select the version the supplier reviewed"/></SelectTrigger><SelectContent>{wordRedlining.exports.map(snapshot=><SelectItem key={snapshot.id} value={snapshot.id}>Version {snapshot.version} · {new Date(snapshot.exportedAt).toLocaleDateString()} · {snapshot.clauseCount} clauses</SelectItem>)}</SelectContent></Select></label>
          {wordBaselineId&&(()=>{const snapshot=wordRedlining.exports.find(item=>item.id===wordBaselineId);return snapshot?<div className="-mt-1 text-xs text-muted-foreground">Initial contract export · {snapshot.changeSummary.join(' · ')||`${snapshot.clauseCount} clauses`}</div>:null})()}
          <div className="grid gap-2 text-sm font-medium"><span>Supplier’s revised document</span>
            <UploadDropzone title="Choose a Word file" description="or drag and drop the supplier’s revised .docx here" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" multiple={false} ariaLabel="Choose or drop the supplier’s revised Word document" onFiles={files=>{const file=files?.[0];if(file)void loadWordReturn(file);}} />
          </div>
          {wordUploadFile&&<div className={`flex items-center gap-3 rounded-md border p-3 ${wordUploadError?'border-destructive':'border-border'}`}><WordDocumentIcon className="size-6 shrink-0"/><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{wordUploadFile.name}</p><p className={`text-xs ${wordUploadError?'text-destructive':'text-muted-foreground'}`}>{wordUploadBusy?'Reading document…':wordUploadError?'Unsupported or unreadable file':'Ready for Copilot review'}</p></div><Button type="button" size="icon" variant="ghost" className="size-8 shrink-0" aria-label="Remove selected file" onClick={()=>{setWordUploadFile(null);setWordUploadParagraphs([]);setWordUploadError('');setWordUploadBusy(false);}}><X className="size-4"/></Button></div>}
          {wordUploadBusy&&<div className="grid min-h-24 place-items-center rounded-md border bg-muted/15 p-4 text-center"><div><LoaderCircle className="mx-auto size-5 animate-spin text-muted-foreground"/><p className="mt-2 text-sm font-semibold">Reading revised document…</p><p className="mt-1 text-xs text-muted-foreground">Preparing it for comparison with the selected version.</p></div></div>}
          {wordUploadError&&<p role="alert" className="text-sm text-destructive">{wordUploadError}</p>}
        </div> : <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-muted/40 px-3 py-2.5"><div><p className="text-sm font-semibold">{wordUploadFile?.name||'Returned Word document'}</p><p className="text-xs text-muted-foreground">Compared with Connect v{wordRedlining.exports.find(item=>item.id===wordBaselineId)?.version??'—'}</p></div><p className="text-xs font-medium">{wordReviewChanges.filter(change=>change.resolution!=='Pending').length} of {wordReviewChanges.length} decisions made</p></div>
          {!wordReviewChanges.length?<div className="rounded-md border border-favorable/30 bg-favorable-soft/40 p-4 text-sm"><b>No clause changes detected</b><p className="mt-1 text-muted-foreground">The returned file matches the selected Connect version.</p></div>:<div className="max-h-[56vh] space-y-3 overflow-y-auto pr-1">{wordReviewChanges.map((change,index)=>{const counterOpen=wordCounterproposalOpenIds.has(change.id);const baseline=wordRedlining.exports.find(item=>item.id===wordBaselineId)?.version??'—';const stateLabel=change.resolution==='Accepted'?'Agreed':change.resolution==='Rejected'?'Kept Connect wording':change.resolution==='Counterproposed'?'Counterproposal ready':'Decision needed';return <section key={change.id} className="rounded-md border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{change.clauseName||'Custom clause'}</h3><p className="mt-0.5 text-xs text-muted-foreground">{change.kind==='Added'?'New clause in returned file':change.kind==='Removed'?'Clause removed by supplier':'Compared with Connect v'+baseline}</p></div><span className={'rounded-sm px-2 py-1 text-xs font-medium '+(change.resolution==='Pending'?'bg-muted text-muted-foreground':change.resolution==='Rejected'?'bg-muted text-foreground':change.resolution==='Counterproposed'?'bg-primary-soft text-primary':'bg-favorable-soft text-favorable')}>{stateLabel}</span></div>
            {change.kind==='Added'&&<label className="mt-3 grid max-w-sm gap-1 text-xs font-medium">Clause title<Input value={change.clauseName} onChange={event=>updateWordReviewChange(index,{clauseName:event.target.value})} placeholder="Custom clause"/></label>}
            <div className="mt-4 grid gap-3 lg:grid-cols-2">{change.kind!=='Added'&&<div className="rounded-sm bg-muted/35 p-3"><p className="mb-2 text-xs font-semibold text-muted-foreground">Connect wording</p><WordDiffText original={change.originalText} proposed={change.proposedText||''} side="original"/></div>}{change.kind!=='Removed'&&<div className="rounded-sm border border-favorable/25 bg-background p-3"><p className="mb-2 text-xs font-semibold text-muted-foreground">Supplier’s wording</p><WordDiffText original={change.originalText} proposed={change.proposedText} side="proposed"/></div>}{change.kind==='Removed'&&<div className="rounded-sm border border-unfavorable/20 bg-unfavorable-soft/30 p-3 text-sm text-unfavorable">Supplier removed this clause.</div>}</div>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3"><Button type="button" size="sm" className="bg-favorable-soft text-favorable hover:bg-favorable-soft/80" aria-pressed={change.resolution==='Accepted'} onClick={()=>{updateWordReviewChange(index,{resolution:'Accepted'});setWordCounterproposalOpenIds(current=>{const next=new Set(current);next.delete(change.id);return next;});}}><Check className="size-4"/>Agree</Button><Button type="button" size="sm" variant="tertiary" aria-pressed={counterOpen||change.resolution==='Counterproposed'} onClick={()=>{setWordCounterproposalOpenIds(current=>{const next=new Set(current);next.has(change.id)?next.delete(change.id):next.add(change.id);return next;});if(!change.buyerCounterProposal)updateWordReviewChange(index,{buyerCounterProposal:change.originalText||change.proposedText});}}><MessageSquare className="size-4"/>Counterproposal</Button>
            <Popover><PopoverTrigger asChild><Button type="button" size="sm" variant="ghost"><Users className="size-4"/>{change.owner?'Assigned to '+change.owner:'Assign to'}</Button></PopoverTrigger><PopoverContent align="start" className="w-48 space-y-1 p-2"><p className="px-2 py-1 text-xs font-semibold text-muted-foreground">Who should resolve this?</p><Button type="button" size="sm" variant="ghost" className="w-full justify-start" onClick={()=>updateWordReviewChange(index,{owner:'Buyer'})}>Buyer</Button><Button type="button" size="sm" variant="ghost" className="w-full justify-start" onClick={()=>updateWordReviewChange(index,{owner:'Legal'})}><Scale className="size-4"/>Legal</Button></PopoverContent></Popover>{change.resolution!=='Pending'&&<Button type="button" size="sm" variant="ghost" className="ml-auto text-muted-foreground" onClick={()=>updateWordReviewChange(index,{resolution:'Pending'})}><RotateCcw className="size-3.5"/>Undo</Button>}</div>
            {counterOpen&&<div className="mt-3 space-y-2 rounded-sm bg-muted/30 p-3"><div><p className="text-sm font-semibold">Buyer counterproposal</p><p className="text-xs text-muted-foreground">This updates the contract preview and creates a revised Word copy.</p></div><Textarea className="min-h-32 bg-background" value={change.buyerCounterProposal??change.originalText??change.proposedText} onChange={event=>updateWordReviewChange(index,{buyerCounterProposal:event.target.value,resolution:"Pending"})} aria-label={'Buyer counterproposal for '+change.clauseName}/><div className="flex justify-end"><Button type="button" size="sm" onClick={()=>{if(!change.buyerCounterProposal?.trim()){setWordUploadError('Add the buyer’s proposed wording before saving this counterproposal.');return;}updateWordReviewChange(index,{resolution:'Counterproposed'});setWordUploadError('');setWordCounterproposalOpenIds(current=>{const next=new Set(current);next.delete(change.id);return next;});}}><Check className="size-4"/>Save counterproposal</Button></div></div>}
          </section>})}</div>}
          {wordUploadError&&<p role="alert" className="rounded-md bg-unfavorable-soft p-3 text-sm text-unfavorable">{wordUploadError}</p>}
        </div>}
        {wordCompareBusy&&<div className="grid min-h-24 place-items-center rounded-md border bg-muted/15 p-4 text-center" role="status"><div><LoaderCircle className="mx-auto size-5 animate-spin text-muted-foreground"/><p className="mt-2 text-sm font-semibold">Comparing contract versions…</p><p className="mt-1 text-xs text-muted-foreground">Identifying changes in the supplier’s document.</p></div></div>}
        <AlertDialogFooter><AlertDialogCancel disabled={wordCompareBusy}>Cancel</AlertDialogCancel><Button type="button" disabled={!wordUploadFile||wordUploadBusy||wordCompareBusy||Boolean(wordUploadError)||!wordBaselineId||!wordUploadParagraphs.length} onClick={()=>void compareWordReturn()}><Sparkles className="size-4"/>Continue with Copilot review<ArrowRight className="size-4"/></Button></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <AlertDialog open={editConflictDialogOpen} onOpenChange={open=>{if(!open){setEditConflictDialogOpen(false);pendingEditFocus.current=null;}}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{editConflictReason==='supplier'?'The supplier is reviewing an earlier version':'A document version may be in circulation'}</AlertDialogTitle><AlertDialogDescription>{editConflictReason==='supplier'?'The supplier will keep reviewing the version already shared. You can continue editing; when you save, Connect creates a new version, closes this review round and you’ll need to send the new version to resume supplier review.':editConflictReason==='both'?'The supplier is reviewing the shared version, and an exported Word copy may also be in circulation. You can continue editing; saving creates a new version and requires sharing it again.': 'You are about to edit the Connect version while an exported Word copy may be with the supplier. Your edit updates Connect only and can conflict with changes made in Word.'}</AlertDialogDescription></AlertDialogHeader>{(editConflictReason==='word'||editConflictReason==='both')&&<label className="flex cursor-pointer items-start gap-2 text-sm"><Checkbox checked={suppressEditWarningChecked} onCheckedChange={value=>setSuppressEditWarningChecked(value===true)} className="mt-0.5"/><span>Do not show the Word copy warning again for this contract</span></label>}<AlertDialogFooter><AlertDialogCancel>Keep current version</AlertDialogCancel><AlertDialogAction onClick={event=>{event.preventDefault();continueEditingAfterConflictWarning();}}>Continue editing</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={!!externalBusinessOwnerInvite} onOpenChange={open=>{if(!open)setExternalBusinessOwnerInvite('');}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>External collaborator needs an access request</AlertDialogTitle><AlertDialogDescription>{externalBusinessOwnerInvite} is outside AB InBev. Add this person as a Business Owner contact, then open an access request before they can use the platform.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={event=>{event.preventDefault();const email=externalBusinessOwnerInvite;setExternalBusinessOwnerInvite('');createBusinessOwnerAccess(email,false,true);}}>Add contact</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={restartSupplierRedliningOpen} onOpenChange={open=>{if(!open){setRestartSupplierRedliningOpen(false);setPendingRedliningNextTask(undefined);setPendingTaskChange(null);}}}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>{supplierAcceptedCurrentVersion?'Create a new version after supplier agreement?':'Save a new version and send it to the supplier?'}</AlertDialogTitle><AlertDialogDescription>{supplierAcceptedCurrentVersion?'The supplier agreed to the previous version. Saving creates a new version, keeps that agreement in history and requires sharing the updated document for review.': 'The supplier is reviewing an earlier version. Saving creates a new version, closes this review round, preserves its comments and decisions in history, and requires you to share the updated version to continue.'}</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><AlertDialogCancel>Keep current version</AlertDialogCancel><AlertDialogAction onClick={event=>{event.preventDefault();confirmSupplierRedliningRestart();}}>Save new version</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
    <AlertDialog open={!!pendingTaskChange} onOpenChange={open=>{if(!open)setPendingTaskChange(null);}}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>Apply your changes before switching tasks?</AlertDialogTitle><AlertDialogDescription>Your edits in {taskList.find(task=>task.id===step)?.title ?? 'this task'} have not been marked Done.</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><Button type="button" variant="ghost" onClick={()=>resolveTaskChange('stay')}>Continue editing</Button><Button type="button" variant="tertiary" onClick={()=>resolveTaskChange('discard')}>Discard changes</Button><Button type="button" onClick={()=>resolveTaskChange('save')}>Save and switch</Button></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
    <AlertDialog open={!!pendingDagResetSave} onOpenChange={open=>{if(!open){setPendingDagResetSave(null);setPendingTaskChange(null);}}}><AlertDialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
      <AlertDialogHeader><AlertDialogTitle>Save changes and withdraw this DAG round?</AlertDialogTitle><AlertDialogDescription className="max-w-lg text-sm leading-5">These changes affect the approval basis. Saving withdraws the current round and starts a new one.</AlertDialogDescription></AlertDialogHeader>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Changes that require a new approval</p><Popover><PopoverTrigger asChild><Button type="button" size="icon" variant="ghost" aria-label="About DAG reset rules" className="size-7 shrink-0 text-muted-foreground"><Info className="size-4"/></Button></PopoverTrigger><PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] space-y-3 p-3 text-xs leading-5"><p>Earlier approvers return to pending. Legal stays waiting until the required reviews are ready. Approver assignments and activity history are kept.</p><div><p className="font-semibold text-foreground">These changes keep existing approvals</p><p className="mt-1">Spend changes under 10% that do not change the selected DAG roles; contract dates, payment terms, pricing tables, governing law, contract owner, editors and additional Business Owner reviewers.</p></div></PopoverContent></Popover></div>
        <ul className="divide-y rounded-md border">{pendingDagResetSave?.impacts.map((impact,index)=><li key={`${impact.label}-${index}`} className="space-y-1.5 p-3"><div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"><span className="font-semibold">{impact.label}</span><span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground"><span className="max-w-40 truncate">{impact.before}</span><ChevronRight className="size-3 shrink-0"/><span className="max-w-40 truncate font-medium text-foreground">{impact.after}</span></span></div><p className="text-xs text-muted-foreground">{impact.detail}</p></li>)}</ul>
      </div>
      <AlertDialogFooter><Button type="button" variant="ghost" onClick={()=>{setPendingDagResetSave(null);setPendingTaskChange(null);}}>Continue editing</Button><AlertDialogAction onClick={event=>{event.preventDefault();confirmDagResetSave();}}>Save changes &amp; withdraw DAG</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
    <AlertDialog open={blocker.status==='blocked'} onOpenChange={open=>{if(!open)blocker.reset?.();}}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>Save this draft before leaving?</AlertDialogTitle><AlertDialogDescription>Your changes are saved as a draft so you can continue later. You can also discard this work and leave.</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><Button type="button" variant="ghost" onClick={()=>blocker.reset?.()}>Keep editing</Button><Button type="button" variant="tertiary" onClick={()=>{if(hasSavedDraftAtOpen)saveDraft(draftAtOpen.current);else discardDraft(draft.id);blocker.proceed?.();}}>Leave without saving</Button><Button type="button" onClick={()=>{saveDraft(draft);draftAtOpen.current=draft;blocker.proceed?.();}}>Save draft and leave</Button></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
    <AlertDialog open={confirm==='supplier-confirm'} onOpenChange={open=>{if(!open)setConfirm(null)}}><AlertDialogContent className="max-h-[92vh] w-[min(56rem,calc(100vw-2rem))] max-w-none overflow-y-auto"><AlertDialogHeader><AlertDialogTitle>Review this contract version before sharing</AlertDialogTitle><AlertDialogDescription>Check the fields and clauses below. {frameworkCounterparty ? 'The parent supplier will receive this saved version ' : 'The supplier will receive this saved version '}{supplierChannel==='Word'?'as an editable Word file':'through a secure online document link'}.</AlertDialogDescription></AlertDialogHeader><div className="max-h-[55vh] overflow-y-auto rounded-md border bg-muted/20 p-4"><article className="mx-auto min-h-[420px] max-w-2xl bg-background p-6 font-serif text-sm leading-6"><h2 className="text-center text-xl font-bold">{draft.title}</h2><p className="mt-4">This agreement is made between <strong>{(draft.legalEntities?.length?draft.legalEntities:[draft.entity]).filter(Boolean).join(', ')||'Buyer legal entity not set'}</strong> and <strong>{counterpartyName}</strong>.</p><dl className="my-4 grid grid-cols-2 gap-3 border-y py-3 font-sans text-xs"><div><dt className="text-muted-foreground">Agreement type</dt><dd>{template?.name??type}</dd></div><div><dt className="text-muted-foreground">Contract spend</dt><dd>{Number(draft.value)>0?`${currency} ${fmtAmount(draft.value)}`:'No committed value'}</dd></div><div><dt className="text-muted-foreground">Effective date</dt><dd>{draft.start||'Not set'}</dd></div><div><dt className="text-muted-foreground">End date</dt><dd>{draft.end||'Not set'}</dd></div><div><dt className="text-muted-foreground">Payment terms</dt><dd>{draft.paymentDays?`${draft.paymentDays} days`:'Not set'}</dd></div><div><dt className="text-muted-foreground">Governing law</dt><dd>{draft.law||'Not set'}</dd></div></dl>{draft.scope&&<section className="mb-4"><h3 className="font-sans font-semibold">Scope & deliverables</h3><p className="whitespace-pre-wrap">{clausePlainText(draft.scope)}</p></section>}{draft.clauses.map((clause,index)=><section key={clause.id} className="border-t py-3"><h3 className="font-sans font-semibold">{index+1}. {clause.name}</h3><p className="mt-1 whitespace-pre-wrap">{clausePlainText(clause.text)}</p></section>)}</article></div><label className="flex cursor-pointer items-start gap-2 text-sm"><Checkbox checked={supplierVersionConfirmed} onCheckedChange={value=>setSupplierVersionConfirmed(value===true)} className="mt-0.5"/><span>I reviewed this version and confirm it is ready to share with the supplier.</span></label><AlertDialogFooter><AlertDialogCancel>Keep editing</AlertDialogCancel><Button type="button" disabled={!supplierVersionConfirmed} onClick={()=>setConfirm('supplier-channel')}>{supplierChannel==='Word'?'Continue with Word':'Continue with online link'}</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={!!confirm&&confirm!=='supplier-confirm'} onOpenChange={o => !o && setConfirm(null)}><AlertDialogContent className={confirm === 'supplier' || confirm === 'supplier-channel' ? 'max-h-[92vh] w-[min(64rem,calc(100vw-2rem))] max-w-none overflow-y-auto' : 'max-h-[90vh] overflow-y-auto'}>
      <AlertDialogHeader><AlertDialogTitle>{confirm === 'dag' ? 'Submit this contract to DAG?' : confirm === 'procurement' ? 'Return proposal to Procurement?' : confirm === 'skipLegal' ? 'Skip Legal pre-review?' : confirm === 'skipSupplier' ? 'Proceed without supplier pre-review?' : confirm === 'supplier-channel' ? 'Choose how to share this version' : confirm === 'supplier' ? `Email preview · ${draft.supplier}` : `Send to ${draft.supplier}?`}</AlertDialogTitle>
      <AlertDialogDescription>{confirm === 'dag' ? 'Legal can review and decide in parallel with supplier redlining. Signature remains unavailable until redlining and all required approvals are complete.' : confirm === 'supplier-channel' ? `Choose how ${frameworkCounterparty ? 'the parent supplier' : 'the supplier'} will review this version. You’ll see the message before completing the simulated send.` : confirm === 'supplier' ? 'Review the recipient list and message before sending. Supplier email and the reply are simulated in this prototype.' : confirm === 'procurement' ? 'Your proposed changes and note will be saved for Procurement. This does not validate the contract or send a message outside this demo.' : confirm === 'skipLegal' ? 'Continue without waiting for a pre-DAG Legal response. Legal can still assess the contract during DAG approval and request changes. Coordinate with Legal if an early review is needed.' : confirm === 'skipSupplier' ? `Continue only if ${counterpartyName} is aligned with the terms in this draft. Legal will stay on hold until the final contract has completed supplier review.` : `The current contract draft will be shared with ${counterpartyName}. Sending is simulated in this prototype.`}</AlertDialogDescription></AlertDialogHeader>
      {confirm === 'supplier-channel' && <div className="mt-3 space-y-4">
        <div className="grid gap-3"><button type="button" aria-pressed={supplierChannel==='Connect'} onClick={()=>setSupplierChannel('Connect')} className={`flex items-start gap-3 rounded-md border p-4 text-left transition-colors ${supplierChannel==='Connect'?'border-primary bg-primary-soft/30':'hover:bg-muted/40'}`}><span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted/50"><ExternalLink className="size-5"/></span><span className="min-w-0 flex-1"><span className="block font-semibold">Connect shared document</span><span className="mt-1 block text-sm text-muted-foreground">The supplier receives a direct link to Connect, where they can review the contract, comment and propose edits in the platform.</span></span><span className={`mt-1 size-4 shrink-0 rounded-full border ${supplierChannel==='Connect'?'border-primary bg-primary ring-2 ring-primary/20':''}`} aria-hidden="true"/></button><button type="button" aria-pressed={supplierChannel==='Word'} onClick={()=>setSupplierChannel('Word')} className={`flex items-start gap-3 rounded-md border p-4 text-left transition-colors ${supplierChannel==='Word'?'border-primary bg-primary-soft/30':'hover:bg-muted/40'}`}><span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted/50"><WordDocumentIcon className="size-6"/></span><span className="min-w-0 flex-1"><span className="block font-semibold">Editable Word document</span><span className="mt-1 block text-sm text-muted-foreground">Download a versioned .docx and attach it to an email outside Connect. Upload the returned file to compare changes.</span></span><span className={`mt-1 size-4 shrink-0 rounded-full border ${supplierChannel==='Word'?'border-primary bg-primary ring-2 ring-primary/20':''}`} aria-hidden="true"/></button></div>
        {supplierChannel==='Word'&&<div className="space-y-3 rounded-md border p-3"><label className="flex cursor-pointer items-start gap-2 text-sm"><Checkbox checked={supplierExternalAcknowledged} onCheckedChange={value=>setSupplierExternalAcknowledged(value===true)} className="mt-0.5"/><span>I understand a copy will circulate outside Connect. I will upload the returned Word file and compare it before signature.</span></label>{legalDeviationForShare&&<label className="flex cursor-pointer items-start gap-2 border-t pt-3 text-sm"><Checkbox checked={supplierLegalAcknowledged} onCheckedChange={value=>setSupplierLegalAcknowledged(value===true)} className="mt-0.5"/><span>This version differs from the approved Legal standard or fallbacks. I acknowledge that Legal has not approved this wording and will route it for DAG review.</span></label>}</div>}
      </div>}
      {confirm === 'supplier' && <div className="mt-3 overflow-hidden rounded-lg border bg-background shadow-sm">
        <div className="bg-[#f4c542] px-5 py-4 text-[#20242b]"><div className="flex items-center justify-between gap-3"><span className="text-sm font-extrabold tracking-tight">ONE CONNECT</span><span className="text-[10px] font-semibold tracking-wide">AB INBEV · CONTRACTS</span></div><h3 className="mt-4 text-lg font-bold">Contract review requested</h3><p className="mt-1 text-sm">Open the secure review link to view the contract and share comments.</p></div>
        <div className="space-y-3 p-5 text-sm">
          <div className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2"><p><span className="font-medium text-foreground">To</span> · {supplierContacts.filter(contact=>contact.selected).map(contact=>`${contact.name} <${contact.email}>`).join(', ')}</p><p><span className="font-medium text-foreground">From</span> · {draft.owner}</p></div>
            <div className="border-t pt-3"><p className="text-xs font-medium text-muted-foreground">Subject</p><p className="mt-1 font-semibold">Contract redlining · {draft.title}</p></div>
            <div className="rounded-md bg-muted/40 p-3"><p>Hello {supplierContacts.filter(contact=>contact.selected).map(contact=>contact.name.split(/\s+/)[0]).join(', ') || counterpartyName},</p><p className="mt-2">{supplierChannel==='Word'?'Please review the attached editable Word contract and return the revised .docx to us.':'Please redline the contract draft and share your comments or proposed changes with us. You’ll receive a secure link to open the shared document.'}</p><p className="mt-2">Contract: <span className="font-medium">{draft.title}</span><br/>{frameworkCounterparty?'Parent supplier / group':'Supplier'}: <span className="font-medium">{counterpartyName}</span></p>{supplierMessage.trim()&&<p className="mt-3 border-t pt-3"><span className="font-medium">Message from {draft.owner}:</span><br/>{supplierMessage}</p>}</div>
          <p className="flex items-center gap-2 rounded-md border bg-muted/20 p-3 text-xs text-muted-foreground"><ExternalLink className="size-4 shrink-0"/>{supplierChannel==='Word'?'Attach the downloaded Word document to your email. The email is not sent by this prototype.':'The supplier will receive a secure link to the shared document.'}</p>
          <label className="block text-sm font-medium">Message to supplier <span className="font-normal text-muted-foreground">(optional)</span><textarea autoFocus className={`${field} min-h-20 resize-y`} rows={3} value={supplierMessage} onChange={e=>setSupplierMessage(e.target.value)} placeholder="Add a message to accompany the draft…"/></label>
          <p className="text-[11px] text-muted-foreground">Email preview · sending is simulated in this prototype</p>
        </div>
      </div>}
      {confirm === 'dag' && <div className="mt-3 space-y-3">
        {!draft.supplierPreReviewApproved && <div className="space-y-3 rounded-lg border border-primary/40 bg-primary-soft/50 p-4"><div className="flex items-start gap-2 text-sm"><Clock3 className="mt-0.5 size-4 shrink-0 text-primary"/><p><span className="font-semibold">Supplier approval is still pending.</span> The supplier has not approved this draft. You can submit to DAG while their response is outstanding.</p></div><label className="flex cursor-pointer items-start gap-2 border-t border-primary/20 pt-3 text-xs"><Checkbox checked={dagSupplierAcknowledged} onCheckedChange={checked=>setDagSupplierAcknowledged(checked===true)} className="mt-0.5"/><span>I acknowledge that the supplier has not approved the draft and want to continue to DAG.</span></label></div>}
      </div>}
      <AlertDialogFooter><AlertDialogCancel>{confirm==='supplier'?'Edit message':'Go back'}</AlertDialogCancel>{confirm==='supplier-channel'?<Button type="button" disabled={supplierChannel==='Word'&&(!supplierExternalAcknowledged||legalDeviationForShare&&!supplierLegalAcknowledged)} onClick={advanceSupplierChannel}>{supplierChannel==='Word'?<><WordDocumentIcon/>Download Word and preview email</>:'Continue to email'}</Button>:confirm==='supplier'?<Button type="button" onClick={sendSupplier}>{supplierChannel==='Word'?'Mark email as sent · simulated':'Send to supplier · simulated'}</Button>:<AlertDialogAction disabled={confirm === 'dag' && !draft.supplierPreReviewApproved && !dagSupplierAcknowledged} onClick={() => { const k = confirm; setConfirm(null); if (k === 'dag') finishDraft(); else if (k === 'procurement') { const returned = returnDraftToProcurement(draft, legalNote); saveDraft(returned); setDraft(returned); setLegalNote(''); toast.success('Proposal returned to Procurement · simulated'); } else if (k === 'skipLegal') { const next = { ...draft, legalPreReviewSkipped: true, activity: [`Legal pre-review explicitly skipped by ${draft.owner}; Legal may still review the contract during DAG · simulated`, ...draft.activity] }; saveDraft(next); setDraft(next); setLegalSkipped(true); setErrors([]); setStep('review'); } else if (k === 'skipSupplier') { const next = { ...draft, supplierReviewSkipped: true, activity: [`Supplier pre-review skipped by ${draft.owner} after confirming supplier alignment · simulated`, ...draft.activity] }; saveDraft(next); setDraft(next); setSupplierReviewSkipped(true); setErrors([]); setStep('review'); } }}>{confirm === 'dag' ? 'Submit to DAG' : confirm === 'procurement' ? 'Return to Procurement' : confirm === 'skipLegal' ? 'Skip Legal pre-review' : 'Proceed without supplier pre-review'}</AlertDialogAction>}</AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
    <AlertDialog open={emptyPricingAction !== null} onOpenChange={open=>{if(!open)setEmptyPricingAction(null)}}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>Pricing Table has no line items</AlertDialogTitle><AlertDialogDescription>This draft includes a Pricing Table clause, but no prices or items have been entered. You can fill it now, or continue with the table empty. This is a reminder only; it will not block the Word document or DAG approval.</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><AlertDialogCancel onClick={()=>{setEmptyPricingAction(null);goToStep('clauses','pricing-table',true);}}>Fill Pricing Table</AlertDialogCancel><Button type="button" onClick={continueWithoutPricingRows}>Continue anyway</Button></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
    <AlertDialog open={pendingClauseRemoval !== null} onOpenChange={open => { if (!open) setPendingClauseRemoval(null); }}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>Remove this clause?</AlertDialogTitle><AlertDialogDescription>{pendingClauseRemoval ? `Remove “${pendingClauseRemoval.name}” from this draft? You can add it again from the clause library.` : 'Remove this clause from the draft?'}</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><AlertDialogCancel>Keep clause</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={event => { event.preventDefault(); void removePendingClause(); }}>Remove clause</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
<AlertDialog open={pendingOptionalRemoval !== null} onOpenChange={open=>{if(!open)setPendingOptionalRemoval(null)}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove {pendingOptionalRemoval==='pricing-table'?'pricing table':pendingOptionalRemoval==='sow-pricing-table'?'SOW pricing table':'rebate'}?</AlertDialogTitle><AlertDialogDescription>This will remove it from the contract draft. You can add it again later.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Keep it</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={event=>{event.preventDefault();if(pendingOptionalRemoval==='pricing-table')update({pricingVolume:undefined});if(pendingOptionalRemoval==='sow-pricing-table')update({sowPricingVolume:undefined});if(pendingOptionalRemoval==='rebate')updateRebateTerms(undefined);setPendingOptionalRemoval(null)}}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <Sheet open={editingSupplierContact !== null} onOpenChange={open => { if (!open) setEditingSupplierContact(null); }}><SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg"><div className="space-y-5 pt-4"><div className="flex items-center gap-3"><IdentityAvatar name={supplierContactForm.name || 'Reviewer'} size="large" showName={false} /><div><SheetTitle>{supplierContactForm.name || 'Reviewer profile'}</SheetTitle><SheetDescription>{supplierContactForm.role} · {draft.supplier}</SheetDescription></div></div><p className="text-sm text-muted-foreground">Update this reviewer’s contact information for future contract reviews with this supplier.</p><label className="grid gap-1 text-sm font-medium">Email address<Input autoFocus type="email" value={supplierContactForm.email} onChange={event=>setSupplierContactForm(form=>({...form,email:event.target.value}))}/></label><div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="tertiary" onClick={()=>setEditingSupplierContact(null)}>Cancel</Button><Button type="button" onClick={saveSupplierContactEdit}><Save className="size-4"/>Save profile</Button></div></div></SheetContent></Sheet>
    <Sheet open={supplierProfileName !== null} onOpenChange={open => { if (!open) setSupplierProfileName(null); }}><SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">{supplierProfileName && (() => { const profile = SUPPLIER_PROFILES.find(item => item.name === supplierProfileName); const contracts = CONTRACTS.filter(item => item.supplier === supplierProfileName); return <div className="space-y-5 pt-4"><SheetTitle className="flex items-center gap-3"><IdentityAvatar name={supplierProfileName} size="large" showName={false} />{supplierProfileName}</SheetTitle><SheetDescription>Supplier profile · staying in contract setup</SheetDescription>{profile && <div className="grid grid-cols-2 gap-3 text-sm"><div className="rounded-md border p-3"><span className="text-muted-foreground">Category</span><p className="mt-1 font-medium">{profile.category}</p></div><div className="rounded-md border p-3"><span className="text-muted-foreground">Headquarters</span><p className="mt-1 font-medium">{profile.headquarters}</p></div><div className="rounded-md border p-3"><span className="text-muted-foreground">Contact</span><p className="mt-1 font-medium">{profile.contact}</p></div><div className="rounded-md border p-3"><span className="text-muted-foreground">Relationship owner</span><p className="mt-1 font-medium">{profile.owner}</p></div></div>}<section><h3 className="mb-2 text-sm font-semibold">Existing contracts</h3><div className="divide-y rounded-md border">{contracts.map(item => <div key={item.id} className="p-3"><p className="font-medium">{item.title}</p><p className="mt-1 text-xs text-muted-foreground">{item.id} · {item.type} · {item.stage}</p></div>)}</div></section></div>; })()}</SheetContent></Sheet>
    <Sheet open={history} onOpenChange={setHistory}><SheetContent className="overflow-y-auto"><SheetTitle>Versions & activity</SheetTitle><SheetDescription>Restore an earlier version into the working draft.</SheetDescription>
      <div className="mt-4 space-y-3">{[...draft.versions].reverse().map(v => <div key={v.version} className="border-b pb-3"><div className="text-sm font-semibold">v{v.version} · {v.note}</div><Button variant="link" size="sm" className="px-0" onClick={() => { update(v.content); setHistory(false); toast.info(`Restored v${v.version}`); }}>Restore</Button></div>)}{!draft.versions.length && <p className="text-sm text-muted-foreground">No versions saved yet.</p>}</div>
      <div className="mt-6 flex items-center justify-between"><h3 className="text-sm font-semibold">Review activity</h3><span className="text-xs text-muted-foreground">{new Set([...(currentNegotiation?.activity ?? []), ...draft.activity]).size} events</span></div><ul className="mt-2 space-y-2 border-l pl-4 text-xs text-muted-foreground">{Array.from(new Set([...(currentNegotiation?.activity ?? []), ...draft.activity])).map((activity, i) => <li key={`${i}-${activity}`} className="relative border-b pb-2 last:border-0"><span className={`absolute -left-[21px] top-0.5 size-2.5 rounded-full border-2 bg-background ${/legal validated|complete|agreed version/i.test(activity) ? 'border-favorable' : /change|proposal|requested/i.test(activity) ? 'border-primary' : 'border-muted-foreground/50'}`} />{activity}</li>)}</ul>
    </SheetContent></Sheet>
  </div>;
}
