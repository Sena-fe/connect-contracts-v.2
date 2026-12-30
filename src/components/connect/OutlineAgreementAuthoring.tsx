import { NativeSelect } from "@/components/ui/select";
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { ChevronDown, Copy, FilePlus2, FileText, Search, Sparkles, ArrowLeft, ArrowRight, Check, FileSpreadsheet, FileDown, Plus, Send, Settings2, Trash2, ScrollText, MoreHorizontal, Pencil, RefreshCw, ClipboardList } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PopoverMessage } from '@/components/ui/popover-message';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Pill } from '@/components/connect/primitives';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Checkbox } from '@/components/ui/checkbox';
import { CONTRACTS, CONTRACT_OWNERS, DEMO_AS_OF, SUPPLIERS, SUPPLIER_PROFILES, approvalEvent, fmtMoney, type ApprovalRecord } from '@/data/contracts';
import { collaborationModelFor, normalizeDagSpendToUsd, resolveDagApprovalRoles } from '@/data/dag-reference-data';
import { CONTRACT_CATEGORY_GROUPS, CONTRACT_ZONE_GROUPS } from '@/data/contract-setup-options';
import { consumedPct, nextOaId, oaStatus, released, type OaLine, type OaType, type OutlineAgreement } from '@/lib/outline-agreements';
import { usePersona } from '@/components/connect/PersonaContext';
import { useRequests } from '@/components/connect/RequestContext';
import { TreeMultiSelect } from '@/components/connect/TreeMultiSelect';
import { SearchMultiSelect } from '@/components/connect/SearchMultiSelect';

const CURRENCIES = ['USD','EUR','GBP','BRL','MXN','CAD','AUD','JPY','CHF'] as const;
const UOMS = ['EA','KG','G','LB','L','ML','M','CM','BOX','BAG','ROLL','PAL','HR','H','DAY','SET','T','K','TRIP'] as const;
const IMPLEMENTATION_OWNER_OPTIONS = [...CONTRACT_OWNERS, 'NAZ Implementation Lead', 'NAZ Implementation Partner', 'SAZ Implementation Lead', 'SAZ Implementation Partner', 'EUR Implementation Lead', 'EUR Implementation Partner', 'MAZ Implementation Lead', 'MAZ Implementation Partner', 'AFR Implementation Lead', 'AFR Implementation Partner', 'APAC Implementation Lead', 'APAC Implementation Partner', 'Global Implementation Lead', 'Global Implementation Partner'];
const PLANTS = [
  { id: '1000', name: 'Austin Brewery', city: 'Austin, TX' }, { id: '1100', name: 'Chicago Distribution', city: 'Chicago, IL' },
  { id: '1200', name: 'São Paulo Brewery', city: 'São Paulo, BR' }, { id: '1300', name: 'Monterrey Plant', city: 'Monterrey, MX' },
  { id: '1400', name: 'Rotterdam Hub', city: 'Rotterdam, NL' }, { id: '1500', name: 'Toronto Packaging', city: 'Toronto, CA' },
];
function outlineDagRoles(agreement: OutlineAgreement) {
  return resolveDagApprovalRoles({
    category: agreement.category ?? '', subcategory: agreement.subcategory ?? '', zone: agreement.zone ?? '', country: agreement.country ?? '',
    collaborationModel: collaborationModelFor(agreement.country, agreement.subcategory) ?? '',
    valueUsd: normalizeDagSpendToUsd(agreement.targetValue, agreement.currency, 'Total value', agreement.start, agreement.end),
    paymentDays: agreement.paymentTerms?.match(/\d+(?:\.\d+)?/)?.[0] ?? '', contractEntity: agreement.companyCode ?? '',
  });
}
function makeOaDag(agreement: OutlineAgreement, reason: string, owner: string, assignments: Record<string, string[]> = {}): ApprovalRecord {
  const roles = outlineDagRoles(agreement).roles;
  const fields = [
    ['Agreement description', agreement.description], ['Agreement type', `${agreement.type} contract`], ['Supplier', agreement.supplier], ['Supplier ID', agreement.supplierId ?? '—'], ['Company code', agreement.companyCode ?? '—'], ['Linked legal contract', agreement.contractId ?? 'Not linked'],
    ['Purchasing organization', agreement.purchasingOrg ?? '—'], ['Purchasing group', agreement.purchasingGroup ?? '—'],
    ['Category', agreement.category ?? '—'], ['Subcategory', agreement.subcategory ?? '—'], ['Zone', agreement.zone ?? '—'], ['Country', agreement.country ?? '—'],
    ['Target value', agreement.type === 'Value' ? `${agreement.currency} ${agreement.targetValue.toLocaleString('en-US')}` : 'Quantity target is defined per item'], ['Valid from', agreement.start], ['Valid to', agreement.end], ['Payment terms', agreement.paymentTerms ?? '—'],
  ].map(([label, value]) => ({ section: 'Outline Agreement details', label: label!, value: value! }));
  const itemText = agreement.lines.length ? agreement.lines.map(line => [
    `${line.itemNumber ?? '—'} · ${line.material} · ${line.description ?? '—'}`,
    `Category: ${line.itemCategory ?? '—'} · Plant: ${line.plant ?? agreement.plant ?? '—'} · Material group: ${line.materialGroup ?? '—'}`,
    `Target quantity: ${line.targetQty} ${line.unit} · Net price: ${line.currency ?? agreement.currency} ${line.unitPrice} per ${line.priceUnit ?? 1} ${line.priceUnitOfMeasure ?? line.unit}`,
    `Pricing conditions: ${line.pricingConditions?.length ? line.pricingConditions.map(condition => `${condition.conditionType} ${condition.amount} (${condition.calculationType})`).join('; ') : 'None'} · Account assignment: ${line.accountAssignment ?? '—'} · Validation: ${line.validationStatus ?? '—'}`,
  ].join('\n')).join('\n\n') : 'No items have been added.';
  const document = [{ id: `${agreement.id}-items`, name: `Outline Agreement Items · ${agreement.lines.length}`, text: itemText, risk: null }];
  const requestSummary = { contractType: `${agreement.type} contract`, supplier: agreement.supplier, legalEntities: agreement.companyCode ?? '—', category: [agreement.category, agreement.subcategory].filter(Boolean).join(' · ') || '—', zone: [agreement.zone, agreement.country].filter(Boolean).join(' · ') || '—', value: agreement.type === 'Value' ? `${agreement.currency} ${agreement.targetValue.toLocaleString('en-US')}` : 'Target quantity per item', term: `${agreement.start} to ${agreement.end}`, paymentTerms: agreement.paymentTerms ?? '—', paperType: 'Outline Agreement', negotiationDeck: '', fields };
  const record: ApprovalRecord = {
    id: agreement.id, title: `Outline Agreement · ${agreement.description}`, supplier: agreement.supplier, value: agreement.targetValue, entity: agreement.companyCode ?? '—', owner,
    source: 'Contract', status: 'In review', reason, version: 1, phase: 'Request', approvalOnly: true, requestSummary,
    legalReleaseReady: true, document, reviewers: roles.flatMap(role => (assignments[role] ?? []).map(who => ({ role, who, status: 'Pending', note: 'Outline Agreement review · prototype' }))),
    events: [], submissions: [{ version: 1, note: reason, phase: 'Request', requestSummary, document }], signers: [],
  };
  return approvalEvent(record, owner, 'Outline Agreement submitted for DAG', reason);
}

type StartKind = 'ai' | 'copy' | 'scratch';
const supplierDefaults = (supplier: string) => {
  const profile = SUPPLIER_PROFILES.find(item => item.name === supplier);
  const suffix = profile?.id?.slice(-2) ?? '01';
  return { purchasingOrg: 'US01', purchasingGroup: `P${suffix}`, companyCode: supplier ? 'US10' : '' };
};
const parseMoneyInput = (value: string) => Number(value.replace(/[^\d.,-]/g, '').replace(/,/g, '')) || 0;
const formatMoneyInput = (value: number, currency: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
const aiLines = (): OaLine[] => [
  { itemNumber: '10', material: 'MAT-100042', description: 'Pilsner malt, 25 kg bag', itemCategory: 'Standard', materialGroup: 'RAW-MALT', unit: 'KG', targetQty: 48000, unitPrice: 0.82, priceUnit: 1, priceUnitOfMeasure: 'KG', currency: 'USD', plant: '', accountAssignment: 'K · Cost center', validationStatus: 'Review plant' },
  { itemNumber: '20', material: 'MAT-100118', description: 'Food-grade CO₂', itemCategory: 'Standard', materialGroup: 'PACK-GAS', unit: 'KG', targetQty: 12000, unitPrice: 1.16, priceUnit: 1, priceUnitOfMeasure: 'KG', currency: 'USD', plant: '', accountAssignment: 'K · Cost center', validationStatus: 'Review plant' },
];

async function readXlsx(file: File): Promise<string[][]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= Math.max(0, bytes.length - 65_557) && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('This file is not a valid Excel workbook.');
  const count = view.getUint16(end + 10, true); let cursor = view.getUint32(end + 16, true);
  const entries = new Map<string, { method: number; compressedSize: number; localOffset: number }>();
  for (let i = 0; i < count; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break;
    const method = view.getUint16(cursor + 10, true), compressedSize = view.getUint32(cursor + 20, true), nameLength = view.getUint16(cursor + 28, true), extraLength = view.getUint16(cursor + 30, true), commentLength = view.getUint16(cursor + 32, true), localOffset = view.getUint32(cursor + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    entries.set(name, { method, compressedSize, localOffset }); cursor += 46 + nameLength + extraLength + commentLength;
  }
  async function xml(path: string) {
    const entry = entries.get(path); if (!entry) return null;
    const offset = entry.localOffset; const nameLength = view.getUint16(offset + 26, true), extraLength = view.getUint16(offset + 28, true), start = offset + 30 + nameLength + extraLength;
    const compressed = bytes.slice(start, start + entry.compressedSize);
    if (entry.method === 0) return new DOMParser().parseFromString(new TextDecoder().decode(compressed), 'application/xml');
    if (entry.method !== 8 || typeof DecompressionStream === 'undefined') throw new Error('This workbook uses a compression format this browser cannot read.');
    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new DOMParser().parseFromString(await new Response(stream).text(), 'application/xml');
  }
  const [sheet, sharedDoc] = await Promise.all([xml('xl/worksheets/sheet1.xml'), xml('xl/sharedStrings.xml')]);
  if (!sheet) throw new Error('The workbook has no first worksheet.');
  const shared = [...(sharedDoc?.getElementsByTagName('si') ?? [])].map(item => [...item.getElementsByTagName('t')].map(text => text.textContent ?? '').join(''));
  const columnIndex = (address: string) => { let value = 0; for (const letter of address.match(/^[A-Z]+/i)?.[0]?.toUpperCase() ?? '') value = value * 26 + letter.charCodeAt(0) - 64; return value - 1; };
  return [...sheet.getElementsByTagName('row')].map(row => {
    const cells: string[] = [];
    for (const cell of [...row.getElementsByTagName('c')]) {
      const index = columnIndex(cell.getAttribute('r') ?? 'A1'); const type = cell.getAttribute('t');
      const raw = cell.getElementsByTagName(type === 'inlineStr' ? 't' : 'v')[0]?.textContent ?? '';
      cells[index] = type === 's' ? shared[Number(raw)] ?? '' : raw;
    }
    return cells;
  });
}

export function CreateOaWorkflow({ trigger, contractId, fixedSupplier, directFromContract = false }: { trigger?: React.ReactNode; contractId?: string; fixedSupplier?: string; directFromContract?: boolean }) {
  const navigate = useNavigate();
  const { outlineAgreements, saveOutlineAgreement, drafts, saveDraft } = useRequests();
  const { persona } = usePersona();
  const [menuOpen, setMenuOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<StartKind>('scratch');
  const [query, setQuery] = useState('');
  const [supplier, setSupplier] = useState(fixedSupplier ?? '');
  const [linked, setLinked] = useState(contractId ?? '');
  const [type, setType] = useState<OaType>('Value');
  const [description, setDescription] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [target, setTarget] = useState('');
  const [targetEditing, setTargetEditing] = useState(false);
  const [paymentTerms, setPaymentTerms] = useState('');
  const [purchasingOrg, setPurchasingOrg] = useState('');
  const [purchasingGroup, setPurchasingGroup] = useState('');
  const [companyCode, setCompanyCode] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [zone, setZone] = useState('');
  const [country, setCountry] = useState('');
  const [contractOwner, setContractOwner] = useState('');
  const [implementationOwners, setImplementationOwners] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const contractOptions = [
    ...CONTRACTS.filter(contract => !drafts.some(draft => draft.id === contract.id && !draft.demoTask)).map(contract => ({ id:contract.id, title:contract.title, supplier:contract.supplier, start:contract.start, end:contract.end, currency:contract.currency??'USD', value:contract.value, category:contract.category, subcategory:contract.subcategory, zone:contract.zone, country:contract.country, legalEntity:contract.legalEntity, owner:contract.procurementOwner || contract.owner, implementationOwners:[] as string[], stage:contract.stage as string|undefined, supplierSelectionStatus:undefined as 'Onboarded'|'Selecting'|'Onboarding'|undefined })),
    ...drafts.filter(draft => !draft.demoTask).map(draft => ({ id:draft.id, title:draft.title, supplier:draft.supplier, start:draft.start, end:draft.end, currency:draft.currency??'USD', value:Number(draft.value)||0, category:draft.category??'', subcategory:draft.subcategory??'', zone:draft.zone, country:draft.country, legalEntity:draft.entity, owner:draft.owner, implementationOwners:draft.implementationTeamMembers?.map(person=>person.split(' · ')[0] ?? person)??[], stage:undefined as string|undefined, supplierSelectionStatus:draft.supplierSelectionStatus })),
  ];
  const presetContract = contractOptions.find(contract => contract.id === (contractId ?? linked));
  const sourceOa = outlineAgreements.find(agreement => agreement.id === query);
  const contracts = contractOptions.filter(contract => (!contract.stage || !['Expired', 'Terminated'].includes(contract.stage)) && (!supplier || contract.supplier === supplier || contract.supplierSelectionStatus === 'Onboarding'));
  const matchingOas = useMemo(() => outlineAgreements.filter(agreement => `${agreement.id} ${agreement.description} ${agreement.supplier}`.toLowerCase().includes(query.toLowerCase())).slice(0, 12), [outlineAgreements, query]);
  const matchingContracts = contractOptions.filter(contract => `${contract.id} ${contract.title} ${contract.supplier}`.toLowerCase().includes(query.toLowerCase())).slice(0, 12);
  function begin(next: StartKind) {
    setKind(next); setQuery(''); setSupplier(fixedSupplier ?? ''); setLinked(contractId ?? ''); setType('Value'); setDescription(''); setStart(''); setEnd(''); setTarget(''); setTargetEditing(false); setCurrency('USD'); setPaymentTerms(''); setPurchasingOrg(''); setPurchasingGroup(''); setCompanyCode(''); setCategory(''); setSubcategory(''); setZone(''); setCountry(''); setContractOwner(''); setImplementationOwners([]); setBusy(false); setMenuOpen(false); setOpen(true);
    if (contractId) chooseContract(contractId);
  }
  function chooseContract(id: string) {
    const contract = contractOptions.find(item => item.id === id);
    if (!contract) return;
    setLinked(contract.id); setSupplier(contract.supplier); setContractOwner(contract.owner ?? ''); setImplementationOwners(contract.implementationOwners ?? []); setDescription(`${contract.title} · purchasing agreement`); setStart(contract.start ?? ''); setEnd(contract.end ?? ''); setCurrency(contract.currency ?? 'USD'); setTarget(String(contract.value ?? '')); setTargetEditing(false); setCategory(contract.category ?? ''); setSubcategory(contract.subcategory ?? '');
    const legalEntity = contract.legalEntity ?? '';
    const contractCountry = contract.country || (/Brazil/i.test(legalEntity) ? 'Brazil' : /Belgium/i.test(legalEntity) ? 'Belgium' : /Switzerland/i.test(legalEntity) ? 'Switzerland' : /Germany/i.test(legalEntity) ? 'Germany' : /United Kingdom/i.test(legalEntity) ? 'United Kingdom' : /United States|US\)/i.test(legalEntity) ? 'United States' : '');
    const contractZone = contract.zone || (contractCountry === 'Brazil' ? 'SAZ' : contractCountry === 'United States' ? 'NAZ' : contractCountry ? 'EUR' : '');
    setCountry(contractCountry); setZone(contractZone);
    const defaults = supplierDefaults(contract.supplier); setPurchasingOrg(defaults.purchasingOrg); setPurchasingGroup(defaults.purchasingGroup); setCompanyCode(defaults.companyCode);
  }
  function chooseOa(oa: OutlineAgreement) {
    setSupplier(oa.supplier); setLinked(oa.contractId ?? ''); setContractOwner(oa.contractOwner ?? ''); setImplementationOwners(oa.implementationOwners ?? []); setType(oa.type); setDescription(`${oa.description} · copy`); setStart(oa.start); setEnd(oa.end); setCurrency(oa.currency); setTarget(String(oa.targetValue)); setTargetEditing(false); setPaymentTerms(oa.paymentTerms ?? ''); setPurchasingOrg(oa.purchasingOrg ?? ''); setPurchasingGroup(oa.purchasingGroup ?? ''); setCompanyCode(oa.companyCode ?? ''); setCategory(oa.category ?? ''); setSubcategory(oa.subcategory ?? ''); setZone(oa.zone ?? ''); setCountry(oa.country ?? '');
  }
  function updateSupplier(value: string) {
    setSupplier(value); const defaults = supplierDefaults(value); setPurchasingOrg(defaults.purchasingOrg); setPurchasingGroup(defaults.purchasingGroup); setCompanyCode(defaults.companyCode);
    const linkedOnboardingDraft = drafts.find(draft => draft.id === linked && draft.supplierSelectionStatus === 'Onboarding');
    if (linked && !linkedOnboardingDraft && contractOptions.find(contract => contract.id === linked)?.supplier !== value) setLinked('');
  }
  async function createDraft() {
    const supplierName = supplier || (presetContract?.supplier ?? '');
    if (!supplierName || !description.trim() || !start || !end || end < start || (type === 'Value' && parseMoneyInput(target) <= 0)) return;
    setBusy(true);
    const previous = kind === 'copy' ? (sourceOa ?? outlineAgreements.find(agreement => agreement.id === query)) : undefined;
    const lines = kind === 'ai' ? [] : previous?.lines.length ? previous.lines.map((line, index) => ({ ...line, itemNumber: line.itemNumber ?? String((index + 1) * 10), ...(line.pricingConditions ? { pricingConditions: line.pricingConditions.map(condition => ({ ...condition })) } : {}) })) : aiLines();
    const agreement: OutlineAgreement = {
      id: nextOaId(outlineAgreements), supplier: supplierName, ...(SUPPLIER_PROFILES.find(profile => profile.name === supplierName)?.id ? { supplierId: SUPPLIER_PROFILES.find(profile => profile.name === supplierName)!.id } : {}), contractId: linked || null, type, description: description.trim(), start, end,
      targetValue: type === 'Value' ? parseMoneyInput(target) : previous?.targetValue ?? lines.reduce((sum, line) => sum + line.targetQty * line.unitPrice / Math.max(1, line.priceUnit ?? 1), 0), currency, lines, lifecycleStatus: 'Draft', sourceKind: kind,
      purchasingOrg, purchasingGroup, companyCode, category, subcategory, zone, country, ...(contractOwner ? { contractOwner } : {}), implementationOwners, ...(paymentTerms.trim() ? { paymentTerms: paymentTerms.trim() } : {}), releases: [],
      history: [{ at: DEMO_AS_OF, by: persona, text: kind === 'ai' ? 'Draft generated from a legal contract for review' : kind === 'copy' ? `Draft copied from ${previous?.id ?? 'an existing agreement'}` : 'Draft started from scratch' }],
    };
    const linkedDraft = drafts.find(draft => draft.id === agreement.contractId && draft.supplierSelectionStatus === 'Onboarding');
    if (linkedDraft && SUPPLIER_PROFILES.some(profile => profile.name === supplierName)) {
      saveDraft({ ...linkedDraft, supplier:supplierName, supplierSelectionStatus:'Onboarded', supplierToBeSelected:false, parentId:'', activity:[...linkedDraft.activity, `Approved supplier ${supplierName} selected in ${agreement.id}`] });
    }
    saveOutlineAgreement(agreement); setOpen(false); toast.success(linkedDraft ? `Draft ${agreement.id} created · contract supplier updated` : `Draft ${agreement.id} created`);
    await navigate({ to: '/outline-agreements/$id', params: { id: agreement.id } });
  }
  const valid = Boolean(supplier && implementationOwners.length > 0 && description.trim() && start && end && end >= start && (type === 'Quantity' || parseMoneyInput(target) > 0));
  const actionLabel = kind === 'ai' ? 'Generate outline agreement' : kind === 'copy' ? 'Copy outline agreement' : 'Start from scratch';

  return <>
    {directFromContract ? <span className="inline-flex" onClick={() => begin('ai')}>{trigger ?? <Button type="button">Create outline agreement</Button>}</span> : <Popover open={menuOpen} onOpenChange={setMenuOpen}>
      <PopoverTrigger asChild>{trigger ?? <Button type="button" aria-haspopup="menu" aria-expanded={menuOpen}>Create New<ChevronDown className="size-4" /></Button>}</PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-1.5">
        <p className="px-2.5 pb-1.5 pt-2 text-xs font-medium text-muted-foreground">Start a new outline agreement</p>
        <button type="button" onClick={() => begin('ai')} className="flex w-full items-start gap-3 rounded-md px-2.5 py-2.5 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Sparkles className="mt-0.5 size-4 text-primary"/><span><span className="block text-sm font-medium">Generate from legal contract</span><span className="mt-0.5 block text-xs text-muted-foreground">Suggest agreement details and items with AI.</span></span></button>
        <button type="button" onClick={() => begin('copy')} className="flex w-full items-start gap-3 rounded-md px-2.5 py-2.5 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Copy className="mt-0.5 size-4 text-muted-foreground"/><span><span className="block text-sm font-medium">Copy an outline agreement</span><span className="mt-0.5 block text-xs text-muted-foreground">Reuse its details in a new draft.</span></span></button>
        <button type="button" onClick={() => begin('scratch')} className="flex w-full items-start gap-3 rounded-md px-2.5 py-2.5 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><FilePlus2 className="mt-0.5 size-4 text-muted-foreground"/><span><span className="block text-sm font-medium">Start from scratch</span><span className="mt-0.5 block text-xs text-muted-foreground">Create a blank purchasing agreement.</span></span></button>
      </PopoverContent>
    </Popover>}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>{actionLabel}</DialogTitle><DialogDescription>{directFromContract ? `Starting from ${presetContract?.title ?? 'this contract'}. Contract details are prefilled for review.` : kind === 'ai' ? 'Choose a legal contract. Suggested fields are prefilled for your review before item authoring.' : kind === 'copy' ? 'Choose an existing agreement to reuse its available details.' : 'Enter the agreement header details. You can add items in the next step.'}</DialogDescription></DialogHeader>
        {kind === 'ai' && !directFromContract && <div className="space-y-2"><div className="relative"><Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground"/><Input aria-label="Search legal contracts" className="pl-9" placeholder="Search contracts or suppliers" value={query} onChange={event => setQuery(event.target.value)}/></div><div className="max-h-36 overflow-y-auto rounded-md border">{matchingContracts.map(contract => <button type="button" key={contract.id} onClick={() => chooseContract(contract.id)} className={`flex w-full items-center gap-3 border-b px-3 py-2.5 text-left last:border-0 hover:bg-muted ${linked === contract.id ? 'bg-primary-soft/60' : ''}`}><FileText className="size-4 text-muted-foreground"/><span><span className="block text-sm font-medium">{contract.title}</span><span className="text-xs text-muted-foreground">{contract.id} · {contract.supplier}{contract.supplierSelectionStatus === 'Onboarding' ? ' · Setup pending' : ''}</span></span></button>)}</div></div>}
        {kind === 'copy' && <div className="space-y-2"><div className="relative"><Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground"/><Input aria-label="Search outline agreements to copy" className="pl-9" placeholder="Search by number, description or supplier" value={query} onChange={event => setQuery(event.target.value)}/></div><div className="max-h-36 overflow-y-auto rounded-md border">{matchingOas.map(agreement => <button type="button" key={agreement.id} onClick={() => { setQuery(agreement.id); chooseOa(agreement); }} className={`flex w-full items-center justify-between gap-3 border-b px-3 py-2.5 text-left last:border-0 hover:bg-muted ${query === agreement.id ? 'bg-primary-soft/60' : ''}`}><span><span className="block text-sm font-medium">{agreement.id} · {agreement.description}</span><span className="text-xs text-muted-foreground">{agreement.supplier}</span></span><span className="text-xs tabular-nums">{fmtMoney(agreement.targetValue)}</span></button>)}</div></div>}
        {kind === 'ai' && linked && <div className="flex items-center gap-2 rounded-md border border-primary/20 bg-primary-soft/40 px-3 py-2 text-xs text-primary"><Sparkles className="size-4"/>AI suggestions will be available to review and edit in the draft.</div>}
        {(kind === 'scratch' || (kind === 'ai' && linked) || (kind === 'copy' && query && outlineAgreements.some(agreement => agreement.id === query))) && <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm sm:col-span-2">Agreement type<NativeSelect aria-label="Agreement type" className="h-10 rounded-md border bg-background px-3" value={type} onChange={event => setType(event.target.value as OaType)}><option value="Value">Value contract</option><option value="Quantity">Quantity contract</option></NativeSelect></label>
          <label className="grid gap-1 text-sm">Supplier<NativeSelect aria-label="Supplier" className="h-10 rounded-md border bg-background px-3" value={supplier} disabled={Boolean(fixedSupplier || presetContract && presetContract.supplierSelectionStatus !== 'Onboarding')} onChange={event => updateSupplier(event.target.value)}><option value="">Choose supplier</option>{SUPPLIERS.map(name => <option key={name} value={name}>{name}{SUPPLIER_PROFILES.find(profile => profile.name === name) ? ` · ${SUPPLIER_PROFILES.find(profile => profile.name === name)?.id}` : ''}</option>)}</NativeSelect><span className="text-xs text-muted-foreground">Supplier ID · {SUPPLIER_PROFILES.find(profile => profile.name === supplier)?.id ?? 'Selected with supplier'}</span></label>
          <label className="grid gap-1 text-sm">Company code<Input value={companyCode} onChange={event => setCompanyCode(event.target.value)} placeholder="Select supplier first"/></label>
          <label className="grid gap-1 text-sm">Purchasing organization<Input value={purchasingOrg} onChange={event => setPurchasingOrg(event.target.value)} placeholder="Select supplier first"/></label>
          <label className="grid gap-1 text-sm">Purchasing group<Input value={purchasingGroup} onChange={event => setPurchasingGroup(event.target.value)} placeholder="Select supplier first"/></label>
          <label className="grid gap-1 text-sm">Owner 1 · Contract owner<Input value={contractOwner} readOnly disabled placeholder={linked ? 'Inherited from linked contract' : 'No legal contract linked'}/><span className="text-xs text-muted-foreground">Inherited from the linked legal contract.</span></label>
          <div className="grid gap-1 text-sm"><span>Owner 2 · Implementation</span><SearchMultiSelect ariaLabel="Implementation owners" placeholder="Search people…" emptyLabel="Select implementation owners" fieldSize="medium" options={IMPLEMENTATION_OWNER_OPTIONS} value={implementationOwners} onChange={setImplementationOwners}/><span className="text-xs text-muted-foreground">The linked contract’s implementation team is prefilled when available.</span></div>
          <div className="grid gap-1 text-sm"><span>Category & subcategory</span><TreeMultiSelect label="Category & subcategory" showLabelInTrigger={false} emptyLabel="Select a subcategory" groups={CONTRACT_CATEGORY_GROUPS} value={category && subcategory ? CONTRACT_CATEGORY_GROUPS.flatMap(group=>group.items.flatMap(item=>item.children??[]).filter(child=>child.id===`${category}::${subcategory}`).map(child=>`item:${group.id}:${child.id}`)) : []} singleItemSelection allowGroupSelection={false} onApply={selection=>{const child=selection.find(item=>item.startsWith('item:'));const payload=child?.slice(5)??'';const familyEnd=payload.indexOf(':');const encoded=familyEnd>=0?payload.slice(familyEnd+1):'';const pair=encoded.indexOf('::');setCategory(pair>=0?encoded.slice(0,pair):'');setSubcategory(pair>=0?encoded.slice(pair+2):'')}}/></div>
          <div className="grid gap-1 text-sm"><span>Zone & country</span><TreeMultiSelect label="Zone & country" showLabelInTrigger={false} emptyLabel="Select a zone" groups={CONTRACT_ZONE_GROUPS} value={zone ? [country ? `item:${zone}:${country}` : `group:${zone}`] : []} onApply={selection=>{const child=selection.find(item=>item.startsWith('item:'));const [nextZone='',nextCountry='']=child?child.slice(5).split(':'):[selection.find(item=>item.startsWith('group:'))?.slice(6)??''];setZone(nextZone);setCountry(nextCountry)}}/></div>
          <label className="grid gap-1 text-sm">Valid from<Input aria-label="Valid from" type="date" value={start} onChange={event => setStart(event.target.value)}/></label>
          <label className="grid gap-1 text-sm">Valid to<Input aria-label="Valid to" type="date" value={end} onChange={event => setEnd(event.target.value)}/></label>
          <label className="grid gap-1 text-sm">{type === 'Value' ? 'Target value' : 'Target quantity'}{type === 'Value' ? <div className="flex h-10 overflow-hidden rounded-md border"><NativeSelect aria-label="Currency" className="w-24 border-r bg-muted/40 px-2" value={currency} onChange={event => setCurrency(event.target.value)}>{['USD','BRL','EUR','GBP','MXN'].map(code => <option key={code}>{code}</option>)}</NativeSelect><Input aria-label="Target value amount" className="h-full rounded-none border-0 tabular-nums" inputMode="decimal" value={targetEditing ? target : target ? formatMoneyInput(parseMoneyInput(target), currency) : ''} onFocus={() => setTargetEditing(true)} onChange={event => setTarget(event.target.value.replace(/[^\d.,-]/g, ''))} onBlur={() => { setTarget(String(parseMoneyInput(target))); setTargetEditing(false); }} placeholder={formatMoneyInput(0, currency)}/></div> : <p className="rounded-md border bg-muted/30 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">Set a target quantity for each material or service in the Items step. Item quantities and prices determine an indicative total.</p>}</label>
          <label className="grid gap-1 text-sm">Payment terms<Input value={paymentTerms} onChange={event => setPaymentTerms(event.target.value)} placeholder="e.g. Net 30"/></label>
          <label className="grid gap-1 text-sm sm:col-span-2">Linked legal contract <span className="text-xs text-muted-foreground">Optional</span><NativeSelect aria-label="Linked legal contract" className="h-10 rounded-md border bg-background px-3" value={linked} disabled={Boolean(contractId)} onChange={event => { setLinked(event.target.value); if (kind === 'ai') chooseContract(event.target.value); }}><option value="">No linked contract</option>{contracts.map(contract => <option key={contract.id} value={contract.id}>{contract.id} · {contract.title}</option>)}</NativeSelect></label>
          {linked && drafts.some(draft => draft.id === linked && draft.supplierSelectionStatus === 'Onboarding')&&<p className="sm:col-span-2 -mt-2 text-xs text-muted-foreground">Creating this Outline Agreement will replace the temporary supplier on the linked contract with the approved supplier selected above.</p>}
          <label className="grid gap-1 text-sm sm:col-span-2">Agreement description<Textarea className="min-h-24 resize-y" value={description} onChange={event => setDescription(event.target.value)} placeholder="e.g. Annual packaging supply"/></label>
        </div>}
        <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="button" disabled={!valid || busy || ((kind === 'ai' || kind === 'copy') && !linked && kind === 'ai')} onClick={createDraft}>{kind === 'ai' ? <><Sparkles/>Generate and continue</> : 'Continue to items'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}

const MATERIALS = [
  { id: 'MAT-100201', description: 'Corrugated carton 40x30', group: 'PACK-CARTON', category: 'Standard', unit: 'EA', price: 1.2 },
  { id: 'MAT-100202', description: 'Pallet wrap film', group: 'PACK-FILM', category: 'Standard', unit: 'ROLL', price: 18 },
  { id: 'SRV-200021', description: 'Freight lane BR-MX', group: 'LOG-FREIGHT', category: 'Service', unit: 'TRIP', price: 2400 },
  { id: 'SRV-200022', description: 'Cloud compute hour', group: 'IT-CLOUD', category: 'Service', unit: 'HR', price: 0.9 },
  { id: 'MAT-100203', description: 'Aluminium can body', group: 'PACK-CAN', category: 'Standard', unit: 'K', price: 42 },
  { id: 'MAT-100204', description: 'Crown cork 26mm', group: 'PACK-CLOSURE', category: 'Standard', unit: 'K', price: 6.5 },
  { id: 'MAT-100205', description: 'Glass bottle 330ml amber', group: 'PACK-GLASS', category: 'Standard', unit: 'EA', price: 0.21 },
  { id: 'MAT-100206', description: 'Shrink sleeve label', group: 'PACK-LABEL', category: 'Standard', unit: 'K', price: 11 },
  { id: 'MAT-100207', description: 'CO2 food grade', group: 'RAW-GAS', category: 'Standard', unit: 'T', price: 140 },
  { id: 'SRV-200023', description: 'Forklift maintenance visit', group: 'MRO-SERV', category: 'Service', unit: 'EA', price: 310 },
  { id: 'MAT-100208', description: 'Malt pilsner', group: 'RAW-MALT', category: 'Standard', unit: 'T', price: 520 },
  { id: 'MAT-100209', description: 'Hop pellets T90', group: 'RAW-HOPS', category: 'Standard', unit: 'KG', price: 14 },
  { id: 'MAT-100042', description: 'Pilsner malt, 25 kg bag', group: 'RAW-MALT', category: 'Standard', unit: 'KG', price: 0.82 },
  { id: 'MAT-100118', description: 'Food-grade CO₂', group: 'PACK-GAS', category: 'Standard', unit: 'KG', price: 1.16 },
  { id: 'SRV-200014', description: 'Forklift preventive maintenance', group: 'MRO-SERV', category: 'Service', unit: 'H', price: 85 },
];
const blankLine = (index: number): OaLine => ({ itemNumber: String((index + 1) * 10), material: '', description: '', itemCategory: 'Standard', plant: '', materialGroup: '', unit: 'EA', targetQty: 0, unitPrice: 0, priceUnit: 1, priceUnitOfMeasure: 'EA', currency: 'USD', pricingConditions: [], accountAssignment: '', validationStatus: 'Incomplete' });

export function OutlineAgreementDraftEditor({ agreement, draft = true }: { agreement: OutlineAgreement; draft?: boolean }) {
  const navigate = useNavigate();
  const { persona } = usePersona();
  const { saveOutlineAgreement, approvals, saveApproval, repositoryRecords, drafts } = useRequests();
  const [tab, setTab] = useState('items');
  const [detailsEditing, setDetailsEditing] = useState(draft);
  const [itemsEditing, setItemsEditing] = useState(draft);
  const [targetValueInput, setTargetValueInput] = useState(() => formatMoneyInput(agreement.targetValue, agreement.currency));
  const [importing, setImporting] = useState(false);
  const [aiReview, setAiReview] = useState(agreement.sourceKind === 'ai');
  const [aiTyping, setAiTyping] = useState(agreement.sourceKind === 'ai');
  const aiStarted = useRef(false);
  const [syncing, setSyncing] = useState(false);
  const [sendIssuesOpen, setSendIssuesOpen] = useState(false);
  const [sendReviewOpen, setSendReviewOpen] = useState(false);
  const [sendValidationAttempted, setSendValidationAttempted] = useState(false);
  const [detailsConfirmOpen, setDetailsConfirmOpen] = useState(false);
  const [approverDialogOpen, setApproverDialogOpen] = useState(false);
  const [pendingDag, setPendingDag] = useState<{ agreement: OutlineAgreement; reason: string; newDraft?: boolean } | null>(null);
  const [dagAssignments, setDagAssignments] = useState<Record<string, string[]>>({});
  const [selectedAmendmentId, setSelectedAmendmentId] = useState('');
  const [amendmentAttested, setAmendmentAttested] = useState(false);
  const [baseline, setBaseline] = useState(agreement);
  const approvalRecord = approvals.find(record => record.id === agreement.id);
  const linkedDraft = drafts.find(draft => draft.id === agreement.contractId);
  const linkedContract = CONTRACTS.find(contract => contract.id === agreement.contractId);
  const contractOwner = agreement.contractOwner || linkedDraft?.owner || linkedContract?.procurementOwner || linkedContract?.owner || '';
  const implementationOwners = agreement.implementationOwners ?? linkedDraft?.implementationTeamMembers?.map(person => person.split(' · ')[0] ?? person) ?? [];
  const amendmentApprovalComplete = approvalRecord?.status === 'Approved';
  const amendments = repositoryRecords.flatMap(record => record.amendments.map(amendment => ({ recordId: record.id, amendment })));
  const selectedAmendment = amendments.find(item => item.amendment.id === selectedAmendmentId);
  const sensitiveFields = ['supplier','companyCode','purchasingOrg','purchasingGroup','category','subcategory','zone','country','targetValue','currency','start','end','paymentTerms'] as const;
  const changedSensitiveFields = sensitiveFields.filter(field => (baseline[field] ?? '') !== (agreement[field] ?? ''));
  const changedLabels: Record<typeof sensitiveFields[number], string> = { supplier: 'Supplier', companyCode: 'Company code', purchasingOrg: 'Purchasing organization', purchasingGroup: 'Purchasing group', category: 'Category', subcategory: 'Subcategory', zone: 'Zone', country: 'Country', targetValue: 'Target value', currency: 'Currency', start: 'Valid from', end: 'Valid to', paymentTerms: 'Payment terms' };
  const amendmentText = selectedAmendment ? `${selectedAmendment.amendment.title} ${selectedAmendment.amendment.reason}` : '';
  const amendmentAmount = amendmentText.match(/(?:USD|EUR|GBP|BRL|MXN|[$€£])\s*([\d,]+(?:\.\d+)?)/i)?.[1];
  const amendmentAmountValue = amendmentAmount ? Number(amendmentAmount.replace(/,/g,'')) : undefined;
  const expectedSpendDelta = Math.abs(agreement.targetValue - baseline.targetValue);
  const amendmentSupplier = selectedAmendment ? CONTRACTS.find(contract => contract.id === selectedAmendment.recordId)?.supplier : undefined;
  const amendmentMismatches = selectedAmendment ? [
    ...(selectedAmendment.amendment.status !== 'Reviewed' ? ['Amendment has not completed review.'] : []),
    ...(amendmentSupplier && amendmentSupplier !== agreement.supplier ? ['Supplier does not match the agreement.'] : []),
    ...(changedSensitiveFields.includes('targetValue') && (!amendmentAmountValue || Math.min(Math.abs(amendmentAmountValue - expectedSpendDelta), Math.abs(amendmentAmountValue - agreement.targetValue)) > Math.max(1, expectedSpendDelta * 0.05)) ? ['The amendment text does not confirm the new spend or spend difference.'] : []),
    ...(changedSensitiveFields.includes('start') && !amendmentText.includes(agreement.start) ? ['The new validity start is not present in the amendment details.'] : []),
    ...(changedSensitiveFields.includes('end') && !amendmentText.includes(agreement.end) ? ['The new validity end is not present in the amendment details.'] : []),
    ...(changedSensitiveFields.includes('paymentTerms') && !amendmentText.toLowerCase().includes((agreement.paymentTerms ?? '').toLowerCase()) ? ['The new payment terms are not present in the amendment details.'] : []),
  ] : [];
  const lines = agreement.lines ?? [];
  const editableDetails = draft || detailsEditing;
  const editableItems = draft || itemsEditing;
  const validLines = lines.filter(line => line.material && (line.description || MATERIALS.some(material => material.id === line.material || material.description === line.material)) && line.targetQty > 0 && line.plant);
  const update = (next: Partial<OutlineAgreement>) => { saveOutlineAgreement({ ...agreement, ...next }); if (sendValidationAttempted) setSendIssuesOpen(false); };
  const beginDag = (next: OutlineAgreement, reason: string, newDraft = false) => {
    const roles = outlineDagRoles(next).roles;
    const defaults = Object.fromEntries(roles.map(role => [role, []]));
    setPendingDag({ agreement: next, reason, newDraft }); setDagAssignments(defaults); setApproverDialogOpen(true);
  };
  const startPendingDag = () => {
    if (!pendingDag) return;
    saveApproval(makeOaDag(pendingDag.agreement, pendingDag.reason, persona, dagAssignments));
    const { lifecycleStatus: _draftStatus, ...submitted } = pendingDag.agreement;
    const next: OutlineAgreement = { ...submitted, syncStatus: 'Pending Approval', history: [...pendingDag.agreement.history, { at: DEMO_AS_OF, by: persona, text: pendingDag.newDraft ? 'Submitted for DAG approval before SAP creation' : 'Sensitive changes submitted for DAG approval' }] };
    saveOutlineAgreement(next); setDetailsEditing(false); setDetailsConfirmOpen(false); setApproverDialogOpen(false); setPendingDag(null); setAmendmentAttested(false); setSelectedAmendmentId('');
    toast.success(pendingDag.newDraft ? 'DAG started · SAP creation waits for approval' : 'DAG started · SAP update waits for approval');
    void navigate({ to: '/approvals-signature', search: { contractId: next.id, step: 'approvals' } });
  };
  const valueOfItems = (items: OaLine[]) => items.reduce((sum, line) => sum + line.targetQty * line.unitPrice / Math.max(1, line.priceUnit ?? 1), 0);
  const updateLines = (nextLines: OaLine[]) => update({ lines: nextLines, ...(agreement.type === 'Quantity' ? { targetValue: valueOfItems(nextLines) } : {}) });
  const updateLine = (index: number, next: Partial<OaLine>) => updateLines(lines.map((line, i) => i === index ? { ...line, ...next } : line));
  const addLine = () => updateLines([...lines, blankLine(lines.length)]);
  const removeLine = (index: number) => updateLines(lines.filter((_, i) => i !== index));
  const beginDetailsEdit = () => { setBaseline(agreement); setDetailsEditing(true); setTab('details'); };
  const confirmDetailsSave = () => {
    const alignedAmendment = Boolean(selectedAmendment && selectedAmendment.amendment.status === 'Reviewed' && amendmentAttested && amendmentMismatches.length === 0);
    const dagRequired = changedSensitiveFields.length > 0 && !alignedAmendment;
    const reason = dagRequired
      ? selectedAmendment && amendmentMismatches.length ? `Amendment discrepancy · ${amendmentMismatches.join(' ')}` : 'Sensitive Outline Agreement terms changed and require a new DAG review.'
      : selectedAmendment ? `Changes reconciled to reviewed amendment ${selectedAmendment.amendment.id}.` : 'Non-sensitive Outline Agreement details updated.';
    const next: OutlineAgreement = { ...agreement, syncStatus: dagRequired ? 'Pending Approval' : 'Pending SAP', history: [...agreement.history, { at: DEMO_AS_OF, by: persona, text: dagRequired ? 'Sensitive changes submitted for DAG approval' : 'Changes saved · waiting to send to SAP' }] };
    if (dagRequired) { setDetailsConfirmOpen(false); beginDag(next, reason); return; }
    saveOutlineAgreement(next); setDetailsEditing(false); setDetailsConfirmOpen(false); setAmendmentAttested(false); setSelectedAmendmentId('');
    toast.success('Details saved · ready to send to SAP');
  };
  const lineValue = valueOfItems(lines);
  const unlinkedSuggestions = agreement.contractId ? [] : CONTRACTS.filter(contract => contract.supplier === agreement.supplier && !['Expired','Terminated'].includes(contract.stage));
  const canSubmitToSap = !draft && (agreement.syncStatus === 'Pending SAP' || agreement.syncStatus === 'Pending Approval' && amendmentApprovalComplete);
  const submissionIssues = () => {
    const issues: { key: string; label: string; tab: 'details' | 'items' }[] = [];
    if (!agreement.description.trim()) issues.push({ key: 'description', label: 'Agreement description', tab: 'details' });
    if (!agreement.start || !agreement.end || agreement.end < agreement.start) issues.push({ key: 'validity', label: 'Valid from / Valid to', tab: 'details' });
    if (agreement.type === 'Value' && agreement.targetValue <= 0) issues.push({ key: 'target-value', label: 'Target value', tab: 'details' });
    if (!lines.length) issues.push({ key: 'items', label: 'Add at least one item', tab: 'items' });
    lines.forEach((line, index) => {
      const item = line.itemNumber ?? String((index + 1) * 10);
      if (!line.material || !(line.description || MATERIALS.some(material => material.id === line.material || material.description === line.material))) issues.push({ key: `item-${index}-material`, label: `Item ${item} · Material / service`, tab: 'items' });
      if (!(line.targetQty > 0)) issues.push({ key: `item-${index}-quantity`, label: `Item ${item} · Target quantity`, tab: 'items' });
      if (!line.plant) issues.push({ key: `item-${index}-plant`, label: `Item ${item} · Plant`, tab: 'items' });
    });
    return issues;
  };
  const missingFieldKeys = new Set(sendValidationAttempted ? submissionIssues().map(issue => issue.key) : []);
  const pendingDagRule = pendingDag ? outlineDagRoles(pendingDag.agreement) : undefined;
  const pendingDagRoles = pendingDagRule?.roles ?? [];
  const missingApproverRoles = pendingDagRoles.filter(role => !(dagAssignments[role]?.length));
  const missingDagRule = Boolean(pendingDag && (!pendingDagRule?.config || !pendingDagRoles.length));

  useEffect(() => { setTargetValueInput(formatMoneyInput(agreement.targetValue, agreement.currency)); }, [agreement.id]);

  useEffect(() => {
    if (agreement.sourceKind !== 'ai' || lines.length > 0 || aiStarted.current) return;
    aiStarted.current = true;
    const suggested = aiLines(); let index = 0; let inserted: OaLine[] = [];
    const timer = window.setInterval(() => {
      const next = suggested[index++];
      if (next) { inserted = [...inserted, next]; saveOutlineAgreement({ ...agreement, lines: inserted, ...(agreement.type === 'Quantity' ? { targetValue: valueOfItems(inserted) } : {}) }); }
      if (index >= suggested.length) { window.clearInterval(timer); window.setTimeout(() => setAiTyping(false), 320); }
    }, 620);
    return () => window.clearInterval(timer);
  }, [agreement.id, agreement.sourceKind, lines.length]);

  async function importWorkbook(file: File | undefined) {
    if (!file) return;
    setImporting(true);
    try {
      const workbookRows = await readXlsx(file);
      if (workbookRows.length < 2) throw new Error('The workbook has no item rows.');
      const headerMap = new Map<string, number>();
      workbookRows[0]?.forEach((cell, column) => headerMap.set(cell.trim().toLowerCase().replace(/[^a-z0-9]/g, ''), column));
      const value = (row: string[], ...keys: string[]) => {
        const column = keys.map(key => headerMap.get(key.toLowerCase().replace(/[^a-z0-9]/g, ''))).find(Boolean);
        return column !== undefined ? row[column]?.trim() ?? '' : '';
      };
      const imported: OaLine[] = [];
      workbookRows.slice(1).forEach(row => {
        const material = value(row, 'Material', 'Material Service ID', 'Service ID');
        const master = MATERIALS.find(item => item.id === material);
        if (!material && !value(row, 'Description')) return;
        imported.push({ itemNumber: value(row, 'Item Number') || String(imported.length * 10 + 10), material, description: value(row, 'Description') || master?.description || '', itemCategory: value(row, 'Item Category') || master?.category || 'Standard', plant: value(row, 'Plant'), materialGroup: value(row, 'Material Group') || master?.group || '', targetQty: Number(value(row, 'Target Quantity')) || 0, unit: value(row, 'Order Unit of Measure', 'Order Unit') || master?.unit || 'EA', unitPrice: Number(value(row, 'Net Price')) || master?.price || 0, priceUnit: Number(value(row, 'Price Unit')) || 1, priceUnitOfMeasure: value(row, 'Price Unit of Measure') || master?.unit || 'EA', currency: value(row, 'Currency') || agreement.currency, accountAssignment: value(row, 'Account Assignment'), validationStatus: value(row, 'Plant') ? 'Ready to validate' : 'Review plant' });
      });
      if (!imported.length) throw new Error('No agreement items were found in the workbook.');
      updateLines(imported); toast.success(`${imported.length} items imported from Excel`);
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not read this workbook.'); }
    finally { setImporting(false); }
  }

  function focusSubmissionIssue(issue: { key: string; label: string; tab: 'details' | 'items' }, closePopover = true) {
    setTab(issue.tab); if (closePopover) setSendIssuesOpen(false);
    window.setTimeout(() => {
      const target = document.querySelector<HTMLElement>(`[data-oa-error-target="${issue.key}"]`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target?.querySelector<HTMLElement>('button,input,textarea,select')?.focus({ preventScroll: true });
    }, 120);
  }

  function requestSapSubmission() {
    if (!draft && !canSubmitToSap) return;
    setSendValidationAttempted(true);
    const issues = submissionIssues();
    if (issues.length) {
      setSendIssuesOpen(true);
      focusSubmissionIssue(issues[0]!, false);
      return;
    }
    setSendIssuesOpen(false); setSendReviewOpen(true);
  }

  function downloadItemsCsv() {
    const headers = ['Item number','Material / service ID','Description','Item category','Plant','Material group','Target quantity','Order unit','Net price','Price unit','Price unit of measure','Currency','Pricing conditions','Account assignment','Validation status'];
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = lines.map(line => [line.itemNumber, line.material, line.description, line.itemCategory, line.plant, line.materialGroup, line.targetQty, line.unit, line.unitPrice, line.priceUnit, line.priceUnitOfMeasure, line.currency ?? agreement.currency, (line.pricingConditions ?? []).map(condition => `${condition.conditionType} ${condition.amount}`).join('; '), line.accountAssignment, line.validationStatus]);
    const csv = [headers, ...rows].map(row => row.map(escape).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `outline-agreement-${agreement.id}-items.csv`; link.click(); URL.revokeObjectURL(url);
  }

  function confirmSendToSap() {
    if (draft && !agreement.contractId) {
      beginDag(agreement, 'New Outline Agreement has no linked legal contract.', true);
      return;
    }
    setSyncing(true);
    window.setTimeout(() => {
      const { lifecycleStatus: _draftStatus, syncStatus: _syncStatus, ...activeAgreement } = agreement;
      saveOutlineAgreement({ ...activeAgreement, history: [...agreement.history, { at: DEMO_AS_OF, by: persona, text: 'Submitted to SAP · simulated demo action' }] });
      toast.success('Outline agreement sent to SAP · simulated'); setSyncing(false);
      void navigate({ to: '/outline-agreements/$id', params: { id: agreement.id } });
    }, 700);
  }

  return <div className="mx-auto w-full max-w-[1500px] space-y-5">
    <Link to="/outline-agreements" className="mb-1 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4"/>All Outline Agreements</Link>
    <section className="overflow-hidden rounded-md border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-4 p-5">
        <div className="flex min-w-0 items-start gap-4"><span className="grid size-14 shrink-0 place-items-center rounded-md bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-200"><ScrollText className="size-7" aria-hidden="true"/></span><div className="min-w-0"><div className="mb-2 flex flex-wrap items-center gap-2"><span className="font-mono text-xs text-muted-foreground">{agreement.id}</span><span className="text-muted-foreground">·</span><span className="text-xs text-muted-foreground">{agreement.type} contract</span></div><h1 className="text-xl font-semibold tracking-tight">{agreement.description || 'New outline agreement'}</h1><div className="mt-2 flex flex-wrap items-center gap-2"><Pill tone={draft ? 'neutral' : oaStatus(agreement) === 'Active' ? 'favorable' : oaStatus(agreement) === 'Consumed' || oaStatus(agreement) === 'Expired' ? 'unfavorable' : 'neutral'}>{draft ? 'Draft' : oaStatus(agreement)}</Pill><Pill>{agreement.supplier}</Pill>{agreement.category && <Pill>{agreement.category}{agreement.subcategory ? ` · ${agreement.subcategory}` : ''}</Pill>}{agreement.zone && <Pill>{agreement.zone}{agreement.country ? ` · ${agreement.country}` : ''}</Pill>}{agreement.amendmentSync === 'Required' && <Pill tone="unfavorable">Amendment update needed</Pill>}</div></div></div>
        <div className="flex shrink-0 items-center gap-2">
          {(draft || canSubmitToSap) && <>{draft && <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm hover:bg-muted"><FileSpreadsheet className="size-4"/>From Excel<input type="file" accept=".xlsx" className="sr-only" disabled={importing} onChange={event => { void importWorkbook(event.target.files?.[0]); event.currentTarget.value = ''; }}/></label>}<Popover open={sendIssuesOpen} onOpenChange={setSendIssuesOpen}><PopoverAnchor asChild><Button type="button" disabled={syncing} onClick={requestSapSubmission}><Send className="size-4"/>{syncing ? 'Sending…' : draft ? 'Send to SAP' : agreement.syncStatus === 'Pending Approval' ? 'Send approved changes to SAP' : 'Send changes to SAP'}</Button></PopoverAnchor><PopoverContent align="end" className="w-80"><PopoverMessage tone="danger" title="Complete before sending" description="These fields need your attention."><ul className="space-y-1">{submissionIssues().map(issue=><li key={issue.key}><button type="button" className="flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-sm text-destructive hover:bg-destructive/5" onClick={()=>focusSubmissionIssue(issue)}><span>{issue.label}</span><ArrowRight className="size-3.5"/></button></li>)}</ul></PopoverMessage></PopoverContent></Popover></>}
          <DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="outline" size="icon" aria-label="More outline agreement actions"><MoreHorizontal className="size-4"/></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={beginDetailsEdit}><Pencil className="size-4"/>Edit Outline Agreement Details</DropdownMenuItem><DropdownMenuItem onSelect={() => {setTab('items');setItemsEditing(true)}}><ClipboardList className="size-4"/>Edit items</DropdownMenuItem><DropdownMenuItem onSelect={() => {setTab('items');setItemsEditing(true);addLine()}}><Plus className="size-4"/>Add item</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
        </div>
      </div>
      <dl className="grid gap-px border-t bg-border sm:grid-cols-2 xl:grid-cols-7">
        <div className="min-w-0 bg-card p-4"><dt className="text-xs text-muted-foreground">Supplier</dt><dd className="mt-1 truncate text-sm font-semibold">{agreement.supplier}</dd><p className="mt-1 text-xs text-muted-foreground">Supplier ID · {agreement.supplierId ?? SUPPLIER_PROFILES.find(profile => profile.name === agreement.supplier)?.id ?? 'Not set'}</p></div>
        <div className="min-w-0 bg-card p-4"><dt className="text-xs text-muted-foreground">Owner 1 · Contract</dt><dd className="mt-1 truncate text-sm font-semibold">{contractOwner || '—'}</dd><p className="mt-1 text-xs text-muted-foreground">{agreement.contractId ? 'Inherited from linked legal contract' : 'No legal contract linked'}</p></div>
        <div className="min-w-0 bg-card p-4"><dt className="text-xs text-muted-foreground">Owner 2 · Implementation</dt><dd className="mt-1 truncate text-sm font-semibold">{implementationOwners.join(', ') || '—'}</dd><p className="mt-1 text-xs text-muted-foreground">Implementation / Ops</p></div>
        <div className="bg-card p-4"><dt className="text-xs text-muted-foreground">Validity</dt><dd className="mt-1 text-sm font-semibold">{agreement.start || '—'} → {agreement.end || '—'}</dd></div>
        <div className="bg-card p-4"><dt className="text-xs text-muted-foreground">{agreement.type === 'Quantity' ? 'Indicative item value' : 'Target value'}</dt><dd className="mt-1 text-sm font-semibold tabular-nums">{formatMoneyInput(agreement.type === 'Quantity' ? lineValue : agreement.targetValue, agreement.currency)}</dd><p className="mt-1 text-xs text-muted-foreground">{agreement.type === 'Quantity' ? 'Based on item quantities and prices' : 'Purchasing limit'}</p></div>
        <div className="bg-card p-4"><dt className="text-xs text-muted-foreground">Consumption</dt><dd className="mt-1 text-sm font-semibold tabular-nums">{fmtMoney(released(agreement))} · {consumedPct(agreement)}%</dd><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className={`h-full ${consumedPct(agreement) >= 100 ? 'bg-destructive' : consumedPct(agreement) >= 90 ? 'bg-primary' : 'bg-favorable'}`} style={{width:`${Math.min(100,consumedPct(agreement))}%`}}/></div></div>
        <div className="min-w-0 bg-card p-4"><dt className="text-xs text-muted-foreground">Legal contract</dt>{agreement.contractId ? <dd className="mt-1 truncate text-sm font-semibold"><Link to="/repository/$id" params={{id:agreement.contractId}} className="hover:text-primary hover:underline">{agreement.contractId} · {CONTRACTS.find(contract => contract.id === agreement.contractId)?.title ?? 'View contract'}</Link></dd> : <dd className="mt-1"><NativeSelect aria-label="Link a legal contract" className="h-8 w-full min-w-0 rounded-md border bg-background px-2 text-xs" value="" onChange={event => {if(event.target.value) update({contractId:event.target.value})}}><option value="">Not linked · Link contract</option>{CONTRACTS.filter(contract => contract.supplier === agreement.supplier && !['Expired','Terminated'].includes(contract.stage)).map(contract=><option key={contract.id} value={contract.id}>{contract.id} · {contract.title}</option>)}</NativeSelect></dd>}</div>
      </dl>
    </section>
    {aiReview && <div className="flex items-start gap-3 rounded-md border border-primary/30 bg-primary-soft/35 p-3 text-sm"><Sparkles className={`mt-0.5 size-4 shrink-0 text-primary ${aiTyping ? 'animate-pulse' : ''}`}/><div className="flex-1"><p className="font-medium">{aiTyping ? 'AI is extracting agreement items' : 'AI draft ready for review'}</p><p className="mt-0.5 text-xs text-muted-foreground">{aiTyping ? 'Reading the legal contract and matching materials…' : `Suggestions from ${agreement.contractId ?? 'the legal contract'} are prefilled. Review each item and complete the fields marked for review before sending.`}</p></div>{!aiTyping && <Button type="button" variant="ghost" size="sm" onClick={() => setAiReview(false)}>Dismiss</Button>}</div>}
    {approvalRecord && <section className="rounded-md border bg-card p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><div className="flex items-center gap-2"><h2 className="text-sm font-semibold">DAG</h2><Pill tone={approvalRecord.status==='Approved'?'favorable':approvalRecord.status==='Changes requested'?'unfavorable':'primary'}>{approvalRecord.status==='In review'?'In progress':approvalRecord.status}</Pill></div><p className="mt-1 text-xs text-muted-foreground">{approvalRecord.reviewers.filter(reviewer=>reviewer.status==='Approved').length} of {approvalRecord.reviewers.length} approvers complete · {approvalRecord.reason}</p></div><Button asChild type="button" size="sm" variant="outline"><Link to="/approvals-signature" search={{contractId:agreement.id,step:'approvals'}}>View DAG</Link></Button></div><ol className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{approvalRecord.reviewers.map(reviewer=><li key={reviewer.role} className="flex min-w-0 items-center justify-between gap-2 rounded-sm bg-muted/30 px-3 py-2"><span className="min-w-0"><span className="block truncate text-xs font-medium">{reviewer.role}</span><span className="block truncate text-[11px] text-muted-foreground">{reviewer.who}</span></span><Pill tone={reviewer.status==='Approved'?'favorable':reviewer.status==='Changes requested'?'unfavorable':'neutral'}>{reviewer.status}</Pill></li>)}</ol>{amendmentApprovalComplete && agreement.syncStatus === 'Pending Approval' && <p className="mt-3 text-xs text-favorable">Approved · ready to send to SAP.</p>}</section>}
    {agreement.syncStatus === 'Pending SAP' && <div className="rounded-md border border-sky-500/30 bg-sky-50 px-4 py-3 text-sm text-sky-950 dark:bg-sky-950/25 dark:text-sky-100"><strong>Changes saved.</strong> Send the approved agreement details to SAP when ready.</div>}
    {(agreement.amendmentSync === 'Required' || (!draft && consumedPct(agreement) >= 100)) && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-500/40 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100"><span><strong>{agreement.amendmentSync === 'Required' ? 'Contract amendment needs an agreement update.' : 'Target fully consumed.'}</strong> {agreement.amendmentSync === 'Required' ? 'Review linked prices and validity against the latest amendment.' : 'Review an amendment to increase the target before the next call-off.'}</span><Button type="button" size="sm" variant="outline" onClick={() => toast('Amendment review opened · simulated')}>{agreement.amendmentSync === 'Required' ? 'Review amendment' : 'Start amendment'}</Button></div>}
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="h-auto justify-start gap-1 bg-transparent p-0"><TabsTrigger value="items" className="rounded-none border-b-2 border-transparent px-4 py-2.5 data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none">Items <span className="ml-2 text-xs text-muted-foreground">{lines.length}</span></TabsTrigger><TabsTrigger value="details" className="rounded-none border-b-2 border-transparent px-4 py-2.5 data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none">Details</TabsTrigger><TabsTrigger value="orders" className="rounded-none border-b-2 border-transparent px-4 py-2.5 data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none">Release Orders</TabsTrigger></TabsList>
      <TabsContent value="details" className="mt-3 space-y-4">
    <section className="overflow-hidden rounded-lg border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3"><div><h2 className="text-sm font-semibold">Agreement details</h2><p className="mt-0.5 text-xs text-muted-foreground">Purchasing document header and organizational data</p></div>{!draft && <Button type="button" size="sm" variant={editableDetails ? 'default' : 'outline'} onClick={() => {if(editableDetails){setDetailsConfirmOpen(true)}else beginDetailsEdit()}}>{editableDetails ? 'Save details' : 'Edit details'}</Button>}</div>
      <div className="grid gap-x-4 gap-y-4 p-4 sm:grid-cols-2">
        <Field label="Agreement type" className="sm:col-span-2"><NativeSelect aria-label="Agreement type" disabled={!editableDetails} className="h-9 rounded-md border bg-background px-3 text-sm disabled:bg-muted/40" value={agreement.type} onChange={event => {const nextType=event.target.value as OaType;update({type:nextType,...(nextType==='Quantity'?{targetValue:lineValue}:{})});}}><option value="Value">Value contract</option><option value="Quantity">Quantity contract</option></NativeSelect></Field>
        <Field label="Supplier"><NativeSelect aria-label="Supplier" disabled={!editableDetails} className="h-9 rounded-md border bg-background px-3 text-sm disabled:bg-muted/40" value={agreement.supplier} onChange={event => {const supplierName=event.target.value;const supplierId=SUPPLIER_PROFILES.find(profile=>profile.name===supplierName)?.id;update({supplier:supplierName,...(supplierId?{supplierId}:{})});}}>{SUPPLIERS.map(name => <option key={name}>{name}</option>)}</NativeSelect><span className="text-[11px] font-normal text-muted-foreground">Supplier ID · {agreement.supplierId ?? SUPPLIER_PROFILES.find(profile => profile.name === agreement.supplier)?.id ?? 'Not set'}</span></Field>
        <Field label="Company code"><Input disabled={!editableDetails} value={agreement.companyCode ?? ''} onChange={event => update({ companyCode: event.target.value })}/></Field>
        <Field label="Purchasing organization"><Input disabled={!editableDetails} value={agreement.purchasingOrg ?? ''} onChange={event => update({ purchasingOrg: event.target.value })}/></Field>
        <Field label="Purchasing group"><Input disabled={!editableDetails} value={agreement.purchasingGroup ?? ''} onChange={event => update({ purchasingGroup: event.target.value })}/></Field>
        <Field label="Owner 1 · Contract owner"><Input readOnly disabled value={contractOwner} placeholder={agreement.contractId ? 'Inherited from linked contract' : 'No legal contract linked'}/></Field>
        <Field label="Owner 2 · Implementation"><SearchMultiSelect ariaLabel="Implementation owners" placeholder="Search people…" emptyLabel="Select implementation owners" fieldSize="medium" disabled={!editableDetails} options={IMPLEMENTATION_OWNER_OPTIONS} value={implementationOwners} onChange={implementationOwners=>update({implementationOwners})}/></Field>
        <div className="grid content-start gap-1.5 text-xs font-medium"><span>Category & subcategory</span><TreeMultiSelect disabled={!editableDetails} label="Category & subcategory" showLabelInTrigger={false} emptyLabel="Select a subcategory" triggerClassName="h-9" groups={CONTRACT_CATEGORY_GROUPS} value={agreement.category && agreement.subcategory ? CONTRACT_CATEGORY_GROUPS.flatMap(group=>group.items.flatMap(item=>item.children??[]).filter(child=>child.id===`${agreement.category}::${agreement.subcategory}`).map(child=>`item:${group.id}:${child.id}`)) : []} singleItemSelection allowGroupSelection={false} onApply={selection=>{const child=selection.find(item=>item.startsWith('item:'));const payload=child?.slice(5)??'';const familyEnd=payload.indexOf(':');const encoded=familyEnd>=0?payload.slice(familyEnd+1):'';const pair=encoded.indexOf('::');const category=pair>=0?encoded.slice(0,pair):'';const subcategory=pair>=0?encoded.slice(pair+2):'';update({category,subcategory})}}/></div>
        <div className="grid content-start gap-1.5 text-xs font-medium"><span>Zone & country</span><TreeMultiSelect disabled={!editableDetails} label="Zone & country" showLabelInTrigger={false} emptyLabel="Select a zone" triggerClassName="h-9" groups={CONTRACT_ZONE_GROUPS} value={agreement.zone ? [agreement.country ? `item:${agreement.zone}:${agreement.country}` : `group:${agreement.zone}`] : []} onApply={selection=>{const child=selection.find(item=>item.startsWith('item:'));const [zone='',country='']=child?child.slice(5).split(':'):[selection.find(item=>item.startsWith('group:'))?.slice(6)??''];update({zone,country})}}/></div>
        <Field label="Valid from"><Input data-oa-error-target="validity" aria-invalid={missingFieldKeys.has('validity')} disabled={!editableDetails} className={missingFieldKeys.has('validity')?'border-destructive ring-1 ring-destructive/40 animate-pulse':''} type="date" value={agreement.start} onChange={event => update({ start: event.target.value })}/></Field>
        <Field label="Valid to"><Input data-oa-error-target="validity" aria-invalid={missingFieldKeys.has('validity')} disabled={!editableDetails} className={missingFieldKeys.has('validity')?'border-destructive ring-1 ring-destructive/40 animate-pulse':''} type="date" value={agreement.end} onChange={event => update({ end: event.target.value })}/></Field>
        <Field label={agreement.type === 'Quantity' ? 'Indicative item value' : 'Target value'}><div data-oa-error-target="target-value" className={`flex h-9 overflow-hidden rounded-md border ${missingFieldKeys.has('target-value')?'border-destructive ring-1 ring-destructive/40 animate-pulse':''}`}><NativeSelect aria-label="Currency" disabled={!editableDetails} className="w-20 border-r bg-muted/40 px-2 text-sm disabled:opacity-70" value={agreement.currency} onChange={event => {update({currency:event.target.value});setTargetValueInput(formatMoneyInput(agreement.targetValue,event.target.value))}}>{['USD','BRL','EUR','GBP','MXN'].map(code => <option key={code}>{code}</option>)}</NativeSelect><Input aria-label={agreement.type === 'Quantity' ? 'Indicative item value' : 'Target value'} aria-invalid={missingFieldKeys.has('target-value')} className="h-full rounded-none border-0 tabular-nums" type="text" inputMode="decimal" disabled={!editableDetails || agreement.type === 'Quantity'} value={agreement.type === 'Quantity' ? formatMoneyInput(lineValue,agreement.currency) : targetValueInput} onChange={event => {setTargetValueInput(event.target.value);update({targetValue:parseMoneyInput(event.target.value)})}} onBlur={() => setTargetValueInput(formatMoneyInput(agreement.targetValue,agreement.currency))}/></div>{agreement.type === 'Quantity' && <span className="text-[11px] font-normal text-muted-foreground">Quantity contracts set a target quantity per item; this total is derived.</span>}</Field>
        <Field label="Payment terms"><Input disabled={!editableDetails} value={agreement.paymentTerms ?? ''} onChange={event => update({ paymentTerms: event.target.value })} placeholder="e.g. Net 30"/></Field>
        <Field label="Linked legal contract" className="sm:col-span-2"><NativeSelect aria-label="Linked legal contract" disabled={!editableDetails} className="h-9 rounded-md border bg-background px-3 text-sm disabled:bg-muted/40" value={agreement.contractId ?? ''} onChange={event => {const id=event.target.value||null;const linked=CONTRACTS.find(contract=>contract.id===id);const linkedDraft=drafts.find(draft=>draft.id===id);update({ contractId:id, contractOwner: linkedDraft?.owner || linked?.procurementOwner || linked?.owner || '', implementationOwners:linkedDraft?.implementationTeamMembers?.map(person=>person.split(' · ')[0] ?? person) ?? [] });}}><option value="">No contract</option>{CONTRACTS.filter(contract => contract.supplier === agreement.supplier).map(contract => <option key={contract.id} value={contract.id}>{contract.id} · {contract.title}</option>)}</NativeSelect></Field>
        <Field label="Agreement description" className="sm:col-span-2"><Textarea data-oa-error-target="description" aria-invalid={missingFieldKeys.has('description')} disabled={!editableDetails} className={`min-h-24 resize-y ${missingFieldKeys.has('description')?'border-destructive ring-1 ring-destructive/40 animate-pulse':''}`} value={agreement.description} onChange={event => update({ description: event.target.value })}/></Field>
      </div>
    </section>
    {unlinkedSuggestions.length > 0 && <section className="rounded-md border bg-card p-4"><h2 className="text-sm font-semibold">Link a legal contract</h2><p className="mt-1 text-xs text-muted-foreground">Optional contracts for {agreement.supplier}.</p><div className="mt-3 flex flex-wrap gap-2">{unlinkedSuggestions.slice(0,4).map(contract => <Button key={contract.id} type="button" variant="outline" size="sm" onClick={() => update({contractId:contract.id})}>{contract.id} · {contract.title}</Button>)}</div></section>}
      </TabsContent>
      <TabsContent value="items" className="mt-3">
    <section className="overflow-hidden rounded-lg border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3"><div><h2 className="text-sm font-semibold">Outline Agreement Items <span className="ml-1 text-muted-foreground">{lines.length}</span></h2><p className="mt-0.5 text-xs text-muted-foreground">Choose a material or service to fill master data. Plant is entered for each item.</p></div><div className="flex flex-wrap items-center gap-2"><p className="mr-2 text-xs text-muted-foreground">{agreement.type === 'Quantity' ? 'Indicative item value' : 'Items total'} <strong className="ml-1 text-foreground">{formatMoneyInput(lineValue,agreement.currency)}</strong></p>{(!draft && !editableItems) && <Button type="button" size="sm" variant="outline" onClick={() => setItemsEditing(true)}>Edit items</Button>}{editableItems && <Button type="button" size="sm" variant="outline" onClick={addLine}><Plus className="size-3.5"/>Add item</Button>}<Button type="button" size="sm" variant="outline" disabled={!lines.length} onClick={downloadItemsCsv}><FileDown className="size-3.5"/>Download CSV</Button>{draft && <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border px-3 text-xs hover:bg-muted"><FileSpreadsheet className="size-3.5"/>Import from Excel<input type="file" accept=".xlsx" className="sr-only" disabled={importing} onChange={event => { void importWorkbook(event.target.files?.[0]); event.currentTarget.value = ''; }}/></label>}{!draft && editableItems && <Button type="button" size="sm" onClick={() => {update({syncStatus:'Pending SAP',history:[...agreement.history,{at:DEMO_AS_OF,by:persona,text:'Items saved · waiting to send to SAP'}]});setItemsEditing(false);toast.success('Items saved · ready to send to SAP')}}>Save items</Button>}</div></div>
      {lines.length === 0 ? <div data-oa-error-target="items" className={`px-6 py-12 text-center ${missingFieldKeys.has('items')?'rounded-md ring-2 ring-destructive/25 animate-pulse':''}`}><FileSpreadsheet className="mx-auto size-7 text-muted-foreground/70"/><p className="mt-3 text-sm font-medium">No items yet</p><p className="mt-1 text-xs text-muted-foreground">Add a row or import an Excel workbook with your purchasing items.</p><Button type="button" variant="outline" size="sm" className="mt-4" onClick={addLine}><Plus className="size-3.5"/>Add first item</Button></div> : <div className="max-h-[620px] overflow-auto"><table className="min-w-[1850px] w-full border-separate border-spacing-0 text-left text-xs"><thead className="sticky top-0 z-10 bg-muted/95 text-[10px] uppercase tracking-wide text-muted-foreground"><tr>{['Item','Material / service ID','Description','Item category','Plant','Material group','Target quantity','Order unit','Net price','Price unit','Price UoM','Currency','Pricing conditions','Account assignment','Validation',''].map(header => <th key={header} className="border-b px-2.5 py-2 font-medium">{header}</th>)}</tr></thead><tbody>{lines.map((line, index) => { const master = MATERIALS.find(material => material.id === line.material || material.description === line.material); const plant = line.plant || ''; const description = line.description || master?.description || ''; const materialError=missingFieldKeys.has(`item-${index}-material`); const plantError=missingFieldKeys.has(`item-${index}-plant`); const quantityError=missingFieldKeys.has(`item-${index}-quantity`); return <tr key={`${line.itemNumber}-${index}`} className="group align-top hover:bg-muted/25">
        <td className="border-b px-2.5 py-2.5 font-medium tabular-nums">{line.itemNumber ?? String((index + 1) * 10)}</td>
        <td className="border-b px-2 py-2"><div data-oa-error-target={`item-${index}-material`} className={materialError?'rounded-sm ring-2 ring-destructive/25 animate-pulse':''}><SearchablePicker invalid={materialError} disabled={!editableItems} ariaLabel={`Material or service, item ${index + 1}`} placeholder="Choose material" searchPlaceholder="Search by material name, ID or group" value={master?.id ?? line.material} options={MATERIALS.map(material=>({value:material.id,label:material.description,detail:`${material.group} · ${material.unit}`}))} onChange={value=>{const selected=MATERIALS.find(material=>material.id===value);updateLine(index,selected?{material:selected.id,description:selected.description,materialGroup:selected.group,itemCategory:selected.category,unit:selected.unit,unitPrice:selected.price,priceUnit:1,priceUnitOfMeasure:selected.unit,currency:agreement.currency,validationStatus:'Review plant'}:{material:value})}}/></div></td>
        <td className="border-b px-2 py-2"><Input disabled={!editableItems} aria-label={`Description, item ${index + 1}`} className="h-8 w-48" value={description} onChange={event => updateLine(index,{description:event.target.value})}/></td>
        <td className="border-b px-2 py-2"><NativeSelect disabled={!editableItems} aria-label={`Item category, item ${index + 1}`} className="h-8 w-28 rounded-sm border bg-background px-2" value={line.itemCategory ?? master?.category ?? 'Standard'} onChange={event => updateLine(index,{itemCategory:event.target.value})}><option>Standard</option><option>Service</option><option>Subcontracting</option><option>Consignment</option></NativeSelect></td>
        <td className="border-b px-2 py-2"><div data-oa-error-target={`item-${index}-plant`} className={plantError?'rounded-sm ring-2 ring-destructive/25 animate-pulse':''}><SearchablePicker invalid={plantError} disabled={!editableItems} ariaLabel={`Plant, item ${index + 1}`} placeholder="Choose plant" searchPlaceholder="Search plant name, ID or city" value={plant} options={PLANTS.map(option=>({value:option.id,label:option.name,detail:option.city}))} onChange={value=>updateLine(index,{plant:value,validationStatus:'Ready to validate'})}/></div></td>
        <td className="border-b px-2 py-2"><Input disabled={!editableItems} aria-label={`Material group, item ${index + 1}`} className="h-8 w-28" value={line.materialGroup ?? master?.group ?? ''} onChange={event => updateLine(index,{materialGroup:event.target.value})}/></td>
        <td className="border-b px-2 py-2"><div data-oa-error-target={`item-${index}-quantity`} className={quantityError?'rounded-sm ring-2 ring-destructive/25 animate-pulse':''}><Input disabled={!editableItems} aria-label={`Target quantity, item ${index + 1}`} aria-invalid={quantityError} className={`h-8 w-24 ${quantityError?'border-destructive':''}`} type="number" min="0" value={line.targetQty || ''} onChange={event => updateLine(index,{targetQty:Number(event.target.value)||0})}/></div></td>
        <td className="border-b px-2 py-2"><NativeSelect disabled={!editableItems} aria-label={`Order unit, item ${index + 1}`} className="h-8 w-20 rounded-sm border bg-background px-1.5" value={line.unit} onChange={event=>updateLine(index,{unit:event.target.value})}>{Array.from(new Set([...UOMS,line.unit])).map(unit=><option key={unit}>{unit}</option>)}</NativeSelect></td>
        <td className="border-b px-2 py-2"><Input disabled={!editableItems} aria-label={`Net price, item ${index + 1}`} className="h-8 w-24" type="number" min="0" step="0.01" value={line.unitPrice || ''} onChange={event => updateLine(index,{unitPrice:Number(event.target.value)||0})}/></td>
        <td className="border-b px-2 py-2"><Input disabled={!editableItems} aria-label={`Price unit, item ${index + 1}`} className="h-8 w-16" type="number" min="1" value={line.priceUnit ?? 1} onChange={event => updateLine(index,{priceUnit:Number(event.target.value)||1})}/></td>
        <td className="border-b px-2 py-2"><NativeSelect disabled={!editableItems} aria-label={`Price unit of measure, item ${index + 1}`} className="h-8 w-20 rounded-sm border bg-background px-1.5" value={line.priceUnitOfMeasure ?? line.unit} onChange={event=>updateLine(index,{priceUnitOfMeasure:event.target.value})}>{Array.from(new Set([...UOMS,line.priceUnitOfMeasure ?? line.unit])).map(unit=><option key={unit}>{unit}</option>)}</NativeSelect></td>
        <td className="border-b px-2 py-2"><NativeSelect disabled={!editableItems} aria-label={`Currency, item ${index + 1}`} className="h-8 w-20 rounded-sm border bg-background px-1.5" value={line.currency ?? agreement.currency} onChange={event=>updateLine(index,{currency:event.target.value})}>{CURRENCIES.map(currency=><option key={currency}>{currency}</option>)}</NativeSelect></td>
        <td className="border-b px-2 py-2"><PricingConditions disabled={!editableItems} line={line} onSave={conditions => updateLine(index,{pricingConditions:conditions})}/></td>
        <td className="border-b px-2 py-2"><Input disabled={!editableItems} aria-label={`Account assignment, item ${index + 1}`} className="h-8 w-32" value={line.accountAssignment ?? ''} placeholder="Category / account" onChange={event => updateLine(index,{accountAssignment:event.target.value})}/></td>
        <td className="border-b px-2 py-2"><span className={`inline-flex items-center gap-1 whitespace-nowrap ${plant && description && line.targetQty > 0 ? 'text-favorable' : 'text-primary'}`}>{plant && description && line.targetQty > 0 ? <Check className="size-3"/> : <Settings2 className="size-3"/>}{plant && description && line.targetQty > 0 ? 'Ready to validate' : line.validationStatus ?? 'Review plant'}</span></td>
        <td className="border-b px-2 py-2"><Button type="button" variant="ghost" size="icon" disabled={!editableItems} aria-label={`Remove item ${index + 1}`} className="size-8 text-muted-foreground" onClick={() => removeLine(index)}><Trash2 className="size-4"/></Button></td>
      </tr>; })}</tbody></table></div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/15 px-4 py-3"><p className="text-xs text-muted-foreground">{validLines.length} of {lines.length} items ready{draft ? ' · Agreement remains a draft until sent to SAP.' : ''}{!draft && editableItems ? ' · Item changes do not start a new DAG.' : ''}</p></div>
    </section>
      </TabsContent>
      <TabsContent value="orders" className="mt-3">
        <section className="overflow-hidden rounded-lg border bg-card"><div className="border-b px-4 py-3"><h2 className="text-sm font-semibold">Release orders</h2><p className="mt-0.5 text-xs text-muted-foreground">Consumption recorded against this agreement</p></div>{agreement.releases.length ? <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{['Reference','Date','Amount','By'].map(label=><th key={label} className="border-b px-3 py-2 text-left text-xs font-medium text-muted-foreground">{label}</th>)}</tr></thead><tbody>{agreement.releases.map(release=><tr key={release.id}><td className="border-b px-3 py-2">{release.reference}</td><td className="border-b px-3 py-2">{release.date}</td><td className="border-b px-3 py-2">{fmtMoney(release.amount)}</td><td className="border-b px-3 py-2">{release.by}</td></tr>)}</tbody></table></div> : <p className="p-4 text-sm text-muted-foreground">No releases recorded.</p>}<div className="flex justify-between border-t bg-muted/15 px-4 py-3 text-xs"><span>Released</span><strong>{fmtMoney(released(agreement))} · {consumedPct(agreement)}% consumed</strong></div></section>
        {!draft && <section className="mt-4 overflow-hidden rounded-lg border bg-card"><div className="border-b px-4 py-3"><h2 className="text-sm font-semibold">History</h2><p className="mt-0.5 text-xs text-muted-foreground">Recent agreement activity</p></div><ul className="divide-y">{[...agreement.history].reverse().slice(0,8).map((event,index)=><li key={`${event.at}-${index}`} className="px-4 py-3 text-sm"><span className="text-xs text-muted-foreground">{event.at} · {event.by}</span><p className="mt-0.5">{event.text}</p></li>)}</ul></section>}
      </TabsContent>
    </Tabs>
    <Dialog open={sendReviewOpen} onOpenChange={setSendReviewOpen}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>Review before sending to SAP</DialogTitle><DialogDescription>{draft && !agreement.contractId ? 'This agreement has no linked legal contract, so a DAG will start before SAP creation.' : 'Check the agreement details and items before you continue.'}</DialogDescription></DialogHeader>
        <dl className="grid gap-3 rounded-md border bg-muted/15 p-4 text-sm sm:grid-cols-2">
          {[['Agreement',agreement.description],['Type',`${agreement.type} contract`],['Supplier',agreement.supplier],['Target value',formatMoneyInput(agreement.type==='Quantity'?lineValue:agreement.targetValue,agreement.currency)],['Validity',`${agreement.start} → ${agreement.end}`],['Linked legal contract',agreement.contractId || 'None']].map(([label,value])=><div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-0.5 font-medium">{value}</dd></div>)}
        </dl>
        <section className="overflow-hidden rounded-md border"><div className="border-b px-3 py-2"><h3 className="text-sm font-semibold">Items · {lines.length}</h3></div><div className="max-h-64 overflow-auto"><table className="w-full text-sm"><thead className="sticky top-0 bg-muted text-xs text-muted-foreground"><tr><th className="px-3 py-2 text-left">Item</th><th className="px-3 py-2 text-left">Material / service</th><th className="px-3 py-2 text-left">Plant</th><th className="px-3 py-2 text-right">Quantity</th><th className="px-3 py-2 text-right">Net price</th></tr></thead><tbody>{lines.map((line,index)=><tr key={`${line.itemNumber}-${index}`} className="border-t"><td className="px-3 py-2">{line.itemNumber ?? String((index+1)*10)}</td><td className="px-3 py-2"><span className="block font-medium">{line.description || line.material || '—'}</span><span className="text-xs text-muted-foreground">{line.material || 'No material ID'}</span></td><td className="px-3 py-2">{PLANTS.find(plant=>plant.id===line.plant)?.name ?? line.plant ?? '—'}</td><td className="px-3 py-2 text-right tabular-nums">{line.targetQty.toLocaleString('en-US')} {line.unit}</td><td className="px-3 py-2 text-right tabular-nums">{formatMoneyInput(line.unitPrice,line.currency ?? agreement.currency)}</td></tr>)}</tbody></table></div></section>
        <DialogFooter><Button type="button" variant="outline" onClick={()=>setSendReviewOpen(false)}>Go back</Button><Button type="button" onClick={()=>{setSendReviewOpen(false);confirmSendToSap()}}>{draft && !agreement.contractId ? <><Check className="size-4"/>Start DAG</> : <><Send className="size-4"/>Confirm and send</>}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={detailsConfirmOpen} onOpenChange={setDetailsConfirmOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Save changes?</DialogTitle><DialogDescription>Sensitive changes need DAG approval unless a reviewed amendment covers them.</DialogDescription></DialogHeader>
        <div className="space-y-4">
          <div><p className="mb-2 text-xs font-medium text-muted-foreground">Changed details</p>{changedSensitiveFields.length ? <ul className="divide-y rounded-md border">{changedSensitiveFields.map(field=>{const before=baseline[field] ?? '—';const after=agreement[field] ?? '—';const beforeText=field==='targetValue'?formatMoneyInput(Number(before),baseline.currency):String(before || '—');const afterText=field==='targetValue'?formatMoneyInput(Number(after),agreement.currency):String(after || '—');return <li key={field} className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 text-sm"><span className="font-medium">{changedLabels[field]}:</span><span className="text-muted-foreground">{beforeText}</span><ArrowRight aria-hidden="true" className="size-3.5 text-muted-foreground"/><span>{afterText}</span></li>})}</ul> : <Pill>Description or other detail</Pill>}</div>
          <Field label="Related amendment (optional)"><NativeSelect className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={selectedAmendmentId} onChange={event=>{setSelectedAmendmentId(event.target.value);setAmendmentAttested(false)}}><option value="">No amendment</option>{amendments.map(({recordId,amendment})=><option key={amendment.id} value={amendment.id}>{amendment.id} · {amendment.title} · {recordId}</option>)}</NativeSelect></Field>
          {selectedAmendment && <div className={`rounded-md border p-3 text-sm ${amendmentMismatches.length ? 'border-amber-500/40 bg-amber-50 text-amber-950 dark:bg-amber-950/25 dark:text-amber-100' : 'bg-muted/20'}`}><p className="font-medium">{amendmentMismatches.length ? `Mismatch found · ${amendmentMismatches.length}` : 'No mismatch found'}</p>{amendmentMismatches.length > 0 && <p className="mt-1 text-xs">{amendmentMismatches[0]}</p>}</div>}
          {selectedAmendment && amendmentMismatches.length === 0 && <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={amendmentAttested} onChange={event=>setAmendmentAttested(event.target.checked)} className="mt-0.5"/><span>Amendment is approved, signed, and matches these changes.</span></label>}
        </div>
        <DialogFooter><Button type="button" variant="outline" onClick={()=>{saveOutlineAgreement(baseline);setDetailsEditing(false);setDetailsConfirmOpen(false);setSelectedAmendmentId('');setAmendmentAttested(false)}}>Cancel</Button><Button type="button" onClick={confirmDetailsSave}>{changedSensitiveFields.length && !(selectedAmendment && amendmentMismatches.length===0 && amendmentAttested) ? 'Continue to approvers' : 'Save changes'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={approverDialogOpen} onOpenChange={open=>{setApproverDialogOpen(open);if(!open)setPendingDag(null)}}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Choose DAG approvers</DialogTitle><DialogDescription>Required roles follow the selected category and DAG reference rule.</DialogDescription></DialogHeader>
        {missingDagRule&&<p role="alert" className="rounded-sm border border-unfavorable/30 bg-unfavorable-soft p-3 text-sm">No matching DAG rule was found. Complete the category, subcategory, zone, Collaboration Model and spend details before starting approval.</p>}
        <div className="space-y-3">{pendingDagRoles.map(role=>{
          const people = [...new Set([...CONTRACT_OWNERS, 'J. Patel', 'S. Kim'])].map(name=>({name,email:`${name.toLowerCase().replace(/[^a-z0-9]+/g,'.').replace(/^\.|\.$/g,'')}@connect.example`}));
          return <Field key={role} label={role}><ApproverMultiSelect role={role} people={people} selected={dagAssignments[role] ?? []} onChange={selected=>setDagAssignments(current=>({...current,[role]:selected}))}/></Field>;
        })}</div>
        {missingApproverRoles.length>0&&<p role="alert" className="text-xs text-unfavorable">Select at least one approver for {missingApproverRoles.join(', ')}.</p>}
        <DialogFooter><Button type="button" variant="outline" onClick={()=>{setApproverDialogOpen(false);setPendingDag(null)}}>Back</Button><Button type="button" disabled={missingDagRule||missingApproverRoles.length>0} onClick={startPendingDag}>Start DAG</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}

function ApproverMultiSelect({ role, people, selected, onChange }: { role: string; people: { name: string; email: string }[]; selected: string[]; onChange: (names: string[]) => void }) {
  const [open, setOpen] = useState(false);
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild><Button type="button" variant="outline" aria-expanded={open} className="h-10 w-full justify-between gap-2 font-normal"><span className="min-w-0 truncate text-left">{selected.length ? `${selected.length} selected · ${selected.join(', ')}` : 'Select approvers'}</span><ChevronDown className="size-4 shrink-0 opacity-60"/></Button></PopoverTrigger>
    <PopoverContent align="start" className="w-[min(24rem,calc(100vw-2rem))] p-0"><Command><CommandInput placeholder="Search by name or email"/><CommandList className="max-h-64"><CommandEmpty>No matching people.</CommandEmpty><CommandGroup>{people.map(person=><CommandItem key={person.email} value={`${person.name} ${person.email}`} onSelect={()=>onChange(selected.includes(person.name)?selected.filter(name=>name!==person.name):[...selected,person.name])} className="gap-3"><Checkbox checked={selected.includes(person.name)} aria-label={`${selected.includes(person.name)?'Remove':'Add'} ${person.name} as ${role} approver`}/><span className="grid min-w-0"><span className="truncate text-sm font-medium">{person.name}</span><span className="truncate text-xs text-muted-foreground">{person.email}</span></span></CommandItem>)}</CommandGroup></CommandList></Command></PopoverContent>
  </Popover>;
}

function Field({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={`grid content-start gap-1.5 text-xs font-medium ${className}`}><span>{label}</span>{children}</label>;
}

function SearchablePicker({ value, options, onChange, placeholder, searchPlaceholder, ariaLabel, disabled = false, invalid = false }: { value: string; options: { value: string; label: string; detail?: string; keywords?: string }[]; onChange: (value: string) => void; placeholder: string; searchPlaceholder: string; ariaLabel: string; disabled?: boolean; invalid?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = options.find(option => option.value === value);
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const expansions: Record<string,string[]> = { beer:['brewery','malt','hops'], grain:['malt','cereal','raw material'], ingredients:['malt','hops','raw material'], gas:['co2','carbon dioxide'], carbon:['co2','gas'], bottle:['glass','packaging'], cap:['closure','crown cork'], warehouse:['distribution','hub'], facility:['plant','brewery','site'], factory:['plant','brewery','site'] };
  const matches = options.filter(option => { const corpus = `${option.value} ${option.label} ${option.detail ?? ''} ${option.keywords ?? ''}`.toLowerCase(); return terms.every(term => corpus.includes(term) || (expansions[term] ?? []).some(expansion => corpus.includes(expansion))); });
  return <Popover open={open} onOpenChange={next=>{setOpen(next);if(!next)setQuery('')}}><PopoverTrigger asChild><Button type="button" variant="outline" disabled={disabled} aria-label={ariaLabel} aria-expanded={open} aria-invalid={invalid} className={`h-8 w-48 justify-between gap-2 px-2 text-xs ${invalid?'border-destructive text-destructive ring-1 ring-destructive/40':''}`}><span className="min-w-0 truncate text-left">{selected ? <>{selected.value} · {selected.label}</> : placeholder}</span><ChevronDown className="size-3.5 shrink-0 opacity-60"/></Button></PopoverTrigger><PopoverContent align="start" className="w-[min(25rem,calc(100vw-2rem))] p-0"><Command shouldFilter={false}><CommandInput value={query} onValueChange={setQuery} placeholder={searchPlaceholder}/><CommandList className="max-h-72"><CommandEmpty>No matches. Try another name or ID.</CommandEmpty><CommandGroup>{matches.map(option=><CommandItem key={option.value} value={option.value} onSelect={()=>{onChange(option.value);setOpen(false)}} className="items-start"><span className="grid min-w-0"><span className="truncate text-sm font-medium">{option.label}</span><span className="truncate text-xs text-muted-foreground">{option.value}{option.detail ? ` · ${option.detail}` : ''}</span></span>{value===option.value&&<Check className="ml-auto size-4 shrink-0 text-primary"/>}</CommandItem>)}</CommandGroup></CommandList></Command></PopoverContent></Popover>;
}

function PricingConditions({ line, onSave, disabled = false }: { line: OaLine; onSave: (conditions: NonNullable<OaLine['pricingConditions']>) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const conditions = line.pricingConditions ?? [];
  const [conditionType,setConditionType] = useState(conditions[0]?.conditionType ?? 'PB00');
  const [amount,setAmount] = useState(String(conditions[0]?.amount ?? ''));
  const [calculationType,setCalculationType] = useState(conditions[0]?.calculationType ?? 'Amount');
  const [pricingUnit,setPricingUnit] = useState(String(conditions[0]?.pricingUnit ?? 1));
  const [validFrom,setValidFrom] = useState(conditions[0]?.validFrom ?? '');
  const [validTo,setValidTo] = useState(conditions[0]?.validTo ?? '');
  const [scales,setScales] = useState(conditions[0]?.scales ?? '');
  const [referenceFormula,setReferenceFormula] = useState(conditions[0]?.referenceFormula ?? '');
  const [contractualSource,setContractualSource] = useState(conditions[0]?.contractualSource ?? '');
  return <Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><Button type="button" size="sm" variant="outline" className="h-8 whitespace-nowrap" disabled={disabled}>{conditions.length ? `${conditions.length} condition${conditions.length === 1 ? '' : 's'}` : 'Add conditions'}</Button></PopoverTrigger><PopoverContent align="start" className="w-[min(32rem,calc(100vw-2rem))] p-4"><div className="mb-3"><h3 className="text-sm font-semibold">Pricing conditions</h3><p className="mt-1 text-xs text-muted-foreground">Time-dependent price, surcharge or discount terms.</p></div><div className="grid grid-cols-2 gap-3 text-xs"><Field label="Condition type"><Input disabled={disabled} value={conditionType} onChange={event=>setConditionType(event.target.value)} placeholder="PB00"/></Field><Field label="Condition amount"><Input disabled={disabled} type="number" value={amount} onChange={event=>setAmount(event.target.value)} placeholder="0.00"/></Field><Field label="Calculation type"><NativeSelect disabled={disabled} className="h-9 rounded-md border bg-background px-2" value={calculationType} onChange={event=>setCalculationType(event.target.value)}><option>Amount</option><option>Percentage</option><option>Quantity</option></NativeSelect></Field><Field label="Pricing unit"><Input disabled={disabled} type="number" min="1" value={pricingUnit} onChange={event=>setPricingUnit(event.target.value)}/></Field><Field label="Valid from"><Input disabled={disabled} type="date" value={validFrom} onChange={event=>setValidFrom(event.target.value)}/></Field><Field label="Valid to"><Input disabled={disabled} type="date" value={validTo} onChange={event=>setValidTo(event.target.value)}/></Field><Field label="Pricing scales"><Input disabled={disabled} value={scales} onChange={event=>setScales(event.target.value)} placeholder="e.g. 10,000 units → 2%"/></Field><Field label="Reference / formula"><Input disabled={disabled} value={referenceFormula} onChange={event=>setReferenceFormula(event.target.value)} placeholder="Optional"/></Field><Field label="Contractual source" className="col-span-2"><Input disabled={disabled} value={contractualSource} onChange={event=>setContractualSource(event.target.value)} placeholder="Clause or section reference"/></Field></div><div className="mt-4 flex justify-end gap-2"><Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={()=>{onSave([]);setOpen(false)}}>Clear</Button><Button type="button" size="sm" disabled={disabled} onClick={()=>{onSave([{conditionType,amount:Number(amount)||0,calculationType,pricingUnit:Number(pricingUnit)||1,validFrom,validTo,scales,referenceFormula,contractualSource}]);setOpen(false)}}>Save conditions</Button></div></PopoverContent></Popover>;
}
