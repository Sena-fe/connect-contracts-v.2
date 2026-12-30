import { NativeSelect } from "@/components/ui/select";
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { CalendarRange, ChevronDown, ListFilter, Plus, ScrollText } from 'lucide-react';
import { toast } from 'sonner';
import { Button, IconButton } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DataTable, type Column } from '@/components/connect/DataTable';
import { Tag } from '@/components/ui/tag';
import { IdentityAvatar } from '@/components/ui/avatar';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useRequests } from '@/components/connect/RequestContext';
import { usePersona } from '@/components/connect/PersonaContext';
import { canAct } from '@/lib/personas';
import { CONTRACTS, DEMO_AS_OF, SUPPLIERS, SUPPLIER_PROFILES, MATERIAL_PRICES, currentMaterialPrice, fmtMoney, type AuthoringDraft } from '@/data/contracts';
import { compareOaPaymentTerms, consumedPct, linkOa, linesTotal, nextOaId, oaErrors, oaStatus, oaWarnings, released, type OaLine, type OaType, type OutlineAgreement } from '@/lib/outline-agreements';
import { CreateOaWorkflow } from '@/components/connect/OutlineAgreementAuthoring';

const contractById = (id: string | null) => (id ? CONTRACTS.find(c => c.id === id) ?? null : null);
const agreementDisplayStatus = (row: OutlineAgreement) => row.amendmentSync === 'Required' || row.amendmentUpdates?.some(update => update.status === 'Pending') ? 'Amendment update needed' : consumedPct(row) >= 90 && consumedPct(row) < 100 ? 'High consumption' : oaStatus(row);
export const oaContract = contractById;
export function oaContext(oa: OutlineAgreement, drafts: AuthoringDraft[] = []) {
  const contract = contractById(oa.contractId);
  const draft = drafts.find(item => item.id === oa.contractId);
  const legalEntity = contract?.legalEntity ?? '';
  const inferred = /brasil|brazil/i.test(legalEntity) ? { zone: 'SAZ', country: 'Brazil' } : /europe|germany/i.test(legalEntity) ? { zone: 'EUR', country: 'Germany' } : /\(us\)|united states/i.test(legalEntity) ? { zone: 'NAZ', country: 'United States' } : { zone: '', country: '' };
  return {
    contract,
    category: draft?.category ?? contract?.category ?? oa.category ?? '',
    subcategory: draft?.subcategory ?? contract?.subcategory ?? oa.subcategory ?? '',
    zone: draft?.zone ?? oa.zone ?? inferred.zone,
    country: draft?.country ?? oa.country ?? inferred.country,
  };
}

export type OaDurationFilter = { startFrom: string; startTo: string; endFrom: string; endTo: string; minMonths: string; maxMonths: string; endingWithin: string };
export const EMPTY_OA_DURATION_FILTER: OaDurationFilter = { startFrom: '', startTo: '', endFrom: '', endTo: '', minMonths: '', maxMonths: '', endingWithin: '' };
export function OaDurationFilterFields({ value, onChange }: { value: OaDurationFilter; onChange: (value: OaDurationFilter) => void }) {
  return <div className="space-y-3">
    <div><p className="mb-1.5 text-xs font-medium">Start date</p><div className="grid grid-cols-2 gap-2"><label className="space-y-1 text-[11px]"><span>From</span><Input aria-label="Start date from" type="date" value={value.startFrom} onChange={event => onChange({ ...value, startFrom: event.target.value })}/></label><label className="space-y-1 text-[11px]"><span>To</span><Input aria-label="Start date to" type="date" value={value.startTo} onChange={event => onChange({ ...value, startTo: event.target.value })}/></label></div></div>
    <div><p className="mb-1.5 text-xs font-medium">End date</p><div className="grid grid-cols-2 gap-2"><label className="space-y-1 text-[11px]"><span>From</span><Input aria-label="End date from" type="date" value={value.endFrom} onChange={event => onChange({ ...value, endFrom: event.target.value })}/></label><label className="space-y-1 text-[11px]"><span>To</span><Input aria-label="End date to" type="date" value={value.endTo} onChange={event => onChange({ ...value, endTo: event.target.value })}/></label></div></div>
    <div><p className="mb-1.5 text-xs font-medium">Duration</p><div className="grid grid-cols-2 gap-2"><label className="space-y-1 text-[11px]"><span>Minimum · months</span><Input aria-label="Minimum duration in months" type="number" min="0" step="1" placeholder="Any" value={value.minMonths} onChange={event => onChange({ ...value, minMonths: event.target.value })}/></label><label className="space-y-1 text-[11px]"><span>Maximum · months</span><Input aria-label="Maximum duration in months" type="number" min="0" step="1" placeholder="Any" value={value.maxMonths} onChange={event => onChange({ ...value, maxMonths: event.target.value })}/></label></div></div>
    <label className="block space-y-1 text-[11px]"><span>Ending within</span><NativeSelect aria-label="Ending within" className="h-9 w-full rounded-sm border bg-background px-2 text-sm" value={value.endingWithin} onChange={event => onChange({ ...value, endingWithin: event.target.value })}><option value="">Any time</option><option value="30">Next 30 days</option><option value="90">Next 90 days</option><option value="180">Next 6 months</option><option value="365">Next 12 months</option></NativeSelect></label>
  </div>;
}

export function matchesOaDuration(row: OutlineAgreement, filter: OaDurationFilter) {
  if (filter.startFrom && row.start < filter.startFrom) return false;
  if (filter.startTo && row.start > filter.startTo) return false;
  if (filter.endFrom && row.end < filter.endFrom) return false;
  if (filter.endTo && row.end > filter.endTo) return false;
  const months = Math.max(0, (new Date(`${row.end}T00:00:00`).getTime() - new Date(`${row.start}T00:00:00`).getTime()) / 86400000 / 30.4375);
  if (filter.minMonths && months < Number(filter.minMonths)) return false;
  if (filter.maxMonths && months > Number(filter.maxMonths)) return false;
  if (filter.endingWithin) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const days = Math.ceil((new Date(`${row.end}T00:00:00`).getTime() - today.getTime()) / 86400000);
    if (days < 0 || days > Number(filter.endingWithin)) return false;
  }
  return true;
}

function OaDurationCell({ row }: { row: OutlineAgreement }) {
  const start = new Date(`${row.start}T00:00:00`); const end = new Date(`${row.end}T00:00:00`);
  const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const elapsed = Math.max(0, Math.min(100, (today.getTime() - start.getTime()) / (end.getTime() - start.getTime()) * 100));
  const months = Math.round(totalDays / 30.4375); const years = Math.floor(months / 12); const remainder = months % 12;
  const label = years ? `${years}y ${remainder}m` : `${months} mo`;
  const dateLabel = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  return <div className="w-40 min-w-36" aria-label={`${label} validity, ${Math.round(elapsed)} percent elapsed`}><div className="mb-1 flex items-baseline justify-between gap-2 text-[11px]"><span className="font-medium tabular-nums">{label}</span><span className="text-muted-foreground tabular-nums">{Math.round(elapsed)}%</span></div><div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-700/75 dark:bg-emerald-300/75" style={{ width: `${elapsed}%` }}/></div><div className="mt-1 flex justify-between gap-2 text-[10px] text-muted-foreground tabular-nums"><span>{dateLabel(start)}</span><span>{dateLabel(end)}</span></div></div>;
}

function SupplierProfileCell({ supplier, rows }: { supplier: string; rows: OutlineAgreement[] }) {
  const [open, setOpen] = useState(false);
  const supplierRows = rows.filter(row => row.supplier === supplier);
  const profile = SUPPLIER_PROFILES.find(item => item.name === supplier);
  return <>
    <IdentityAvatar name={supplier} size="small" ariaLabel={`Open ${supplier} supplier profile`} onClick={() => setOpen(true)} className="max-w-56" />
    <Sheet open={open} onOpenChange={setOpen}><SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
      <div className="space-y-5 pt-4">
        <SheetHeader className="p-0 pr-8"><div className="flex items-center gap-3"><IdentityAvatar name={supplier} size="large" showName={false} /><div className="min-w-0"><SheetTitle className="truncate text-left">{supplier}</SheetTitle><SheetDescription className="mt-1 text-left">Supplier profile</SheetDescription></div></div></SheetHeader>
        <div className="grid grid-cols-2 gap-3"><div className="rounded-sm border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Outline agreements</p><p className="mt-1 text-xl font-semibold tabular-nums">{supplierRows.length}</p></div><div className="rounded-sm border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Active target value</p><p className="mt-1 text-xl font-semibold tabular-nums">{fmtMoney(supplierRows.filter(row => oaStatus(row) === 'Active').reduce((sum, row) => sum + row.targetValue, 0))}</p></div></div>
        {profile && <p className="text-xs text-muted-foreground">Supplier ID {profile.id}</p>}
        <section><div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold">Outline agreements</h3><span className="text-xs text-muted-foreground">{supplierRows.length}</span></div><div className="divide-y rounded-sm border">{supplierRows.map(row => <Link key={row.id} to="/outline-agreements/$id" params={{ id: row.id }} onClick={() => setOpen(false)} className="flex items-center justify-between gap-3 p-3 hover:bg-muted/40"><span className="min-w-0"><span className="block truncate text-sm font-medium">{row.description}</span><span className="mt-1 block text-xs text-muted-foreground">{row.id} · {row.contractId ? `Contract ${row.contractId}` : 'Without contract'}</span></span><span className="shrink-0 text-right"><span className="block text-xs font-medium">{fmtMoney(row.targetValue)}</span><span className="mt-1 block text-[11px] text-muted-foreground">{oaStatus(row)}</span></span></Link>)}</div></section>
      </div>
    </SheetContent></Sheet>
  </>;
}

export function OaPaymentTermsMatch({ agreementTerms, contractDays, contractBasis, showContractDetail = false }: {
  agreementTerms?: string | undefined;
  contractDays?: number | string | undefined;
  contractBasis?: string | undefined;
  showContractDetail?: boolean;
}) {
  const comparison = compareOaPaymentTerms(agreementTerms, contractDays, contractBasis);
  const label = comparison.status === 'match' ? 'Matches contract' : comparison.status === 'mismatch' ? 'Different' : 'Not comparable';
  const tone = comparison.status === 'match' ? 'positive' : comparison.status === 'mismatch' ? 'warning' : 'neutral';
  return <span className="inline-flex min-w-0 flex-col items-start gap-1">
    <Tag appearance="outline" tone={tone}>{label}</Tag>
    {showContractDetail && comparison.status === 'mismatch' && comparison.contractDays != null && <span className="text-[10px] text-muted-foreground">Contract: {comparison.contractDays} days{comparison.contractBasis ? ` · ${comparison.contractBasis}` : ''}</span>}
  </span>;
}

export function OaTable({ rows, tableId, hideContract, toolbar, durationFilter, onDurationFilterChange, filterResetKey, sortResetKey }: { rows: OutlineAgreement[]; tableId: string; hideContract?: boolean; toolbar?: (columnCustomizer: ReactNode, activeFilterChips: ReactNode) => ReactNode; durationFilter?: OaDurationFilter; onDurationFilterChange?: (value: OaDurationFilter) => void; filterResetKey?: number; sortResetKey?: string }) {
  const { drafts } = useRequests();
  const navigate = useNavigate();
  const [localDurationFilter, setLocalDurationFilter] = useState(EMPTY_OA_DURATION_FILTER);
  const activeDurationFilter = durationFilter ?? localDurationFilter;
  const setActiveDurationFilter = onDurationFilterChange ?? setLocalDurationFilter;
  const filteredRows = rows.filter(row => matchesOaDuration(row, activeDurationFilter));
  const contextFor = (row: OutlineAgreement) => oaContext(row, drafts);
  const categoryFor = (row: OutlineAgreement) => contextFor(row).category;
  const subcategoryFor = (row: OutlineAgreement) => contextFor(row).subcategory;
  const zoneFor = (row: OutlineAgreement) => contextFor(row).zone;
  const countryFor = (row: OutlineAgreement) => contextFor(row).country;
  const cols: Column<OutlineAgreement>[] = [
    { id: 'id', header: 'Outline agreement', locked: true, className: 'min-w-44 font-medium', sort: r => r.id, filterKind: 'text', filterValue: r => `${r.id} ${r.description}`, cell: r => <span><span className="block whitespace-nowrap tabular-nums text-primary">{r.id}</span><span className="mt-0.5 block max-w-56 truncate text-xs font-normal text-muted-foreground">{r.description}</span></span> },
    { id: 'supplier', header: 'Supplier', locked: true, sort: r => r.supplier, filterKind: 'text', filterValue: r => r.supplier, cell: r => <SupplierProfileCell supplier={r.supplier} rows={rows} /> },
    { id: 'consumption', header: 'Consumption', sort: r => consumedPct(r), filterKind: 'number', filterValue: r => consumedPct(r), cell: r => { const pct = consumedPct(r); const tone = pct >= 100 ? 'bg-unfavorable' : pct >= 90 ? 'bg-primary' : 'bg-favorable'; const textTone = pct >= 100 ? 'text-unfavorable' : pct >= 90 ? 'text-primary' : 'text-favorable'; return <div className="min-w-36 max-w-48" role="group" aria-label={`${fmtMoney(released(r))} of ${fmtMoney(r.targetValue)} released, ${pct}% consumed`}><div className="flex items-center justify-between gap-2 text-xs tabular-nums"><span className="font-medium">{fmtMoney(released(r))} <span className="text-muted-foreground">/ {fmtMoney(r.targetValue)}</span></span><span className={`font-semibold ${textTone}`}>{pct}%</span></div><div role="progressbar" aria-label="Agreement consumption" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, pct)} className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.min(100, pct)}%` }} /></div></div>; } },
 { id: 'duration', header: 'Duration', sort: r => Math.round((new Date(`${r.end}T00:00:00`).getTime() - new Date(`${r.start}T00:00:00`).getTime()) / 86400000), filterKind: 'number', filterValue: r => Math.round((new Date(`${r.end}T00:00:00`).getTime() - new Date(`${r.start}T00:00:00`).getTime()) / 86400000 / 30.4375), headerMenu: false, filterAction: <Popover><PopoverTrigger asChild><IconButton icon={<ListFilter className="size-3 text-muted-foreground"/>} label="Filter dates and duration" title="Filter dates and duration" className="ml-1 size-6 bg-transparent p-0" /></PopoverTrigger><PopoverContent align="start" className="max-h-[80vh] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto p-3"><div className="mb-3 flex items-center gap-2"><CalendarRange className="size-4 text-muted-foreground"/><p className="text-sm font-semibold">Filter dates and duration</p></div><OaDurationFilterFields value={activeDurationFilter} onChange={setActiveDurationFilter}/></PopoverContent></Popover>, cell: r => <OaDurationCell row={r}/> },
    { id: 'payment-terms', header: 'Payment terms', sort: r => r.paymentTerms ?? '', filterKind: 'text', filterValue: r => r.paymentTerms ?? 'Not set', cell: r => { const contract = contractById(r.contractId); const draft = drafts.find(item => item.id === r.contractId); return <div className="min-w-40 space-y-1"><span className="block max-w-48 truncate text-xs font-medium" title={r.paymentTerms ?? 'Not set'}>{r.paymentTerms ?? 'Not set'}</span>{r.contractId ? <OaPaymentTermsMatch agreementTerms={r.paymentTerms} contractDays={draft?.paymentDays ?? contract?.paymentTerms} contractBasis={draft?.paymentTermMethod ?? contract?.paymentTermMethod} showContractDetail /> : <Tag appearance="outline" tone="neutral">No linked contract</Tag>}</div>; } },
    { id: 'desc', header: 'Description', hidden: true, sort: r => r.description, filterKind: 'text', filterValue: r => r.description, cell: r => r.description },
    { id: 'contract', header: 'Contract', hidden: !!hideContract, sort: r => r.contractId ?? '', filterKind: 'text', filterValue: r => r.contractId ?? '', cell: r => r.contractId ? <Link to="/repository/$id" params={{ id: r.contractId }} className="hover:underline">{r.contractId}</Link> : <Tag appearance="outline" tone="primary">Without contract</Tag> },
    { id: 'category', header: 'Category', hidden: true, sort: r => categoryFor(r), filterKind: 'text', filterValue: r => categoryFor(r), cell: r => <span>{categoryFor(r) || 'Not set'}{subcategoryFor(r) ? <span className="block text-xs text-muted-foreground">{subcategoryFor(r)}</span> : null}</span> },
    { id: 'zone', header: 'Zone', hidden: true, sort: r => zoneFor(r), filterKind: 'text', filterValue: r => zoneFor(r), cell: r => <span>{zoneFor(r) || 'Not set'}{countryFor(r) ? <span className="block text-xs text-muted-foreground">{countryFor(r)}</span> : null}</span> },
    { id: 'type', header: 'Type', sort: r => r.type, filterKind: 'text', filterValue: r => r.type, cell: r => `${r.type} contract` },
    { id: 'start', header: 'Start Date', hidden: true, sort: r => r.start, filterKind: 'date', filterValue: r => r.start, cell: r => r.start },
    { id: 'end', header: 'End Date', hidden: true, sort: r => r.end, filterKind: 'date', filterValue: r => r.end, cell: r => r.end },
    { id: 'target', header: 'Target', hidden: true, sort: r => r.targetValue, filterKind: 'number', filterValue: r => r.targetValue, cell: r => <span className="tabular-nums">{fmtMoney(r.targetValue)}</span> },
    { id: 'released', header: 'Released', hidden: true, sort: r => released(r), filterKind: 'number', filterValue: r => released(r), cell: r => <span className="tabular-nums">{fmtMoney(released(r))}</span> },
    { id: 'consumed-pct', header: 'Consumed %', hidden: true, sort: r => consumedPct(r), filterKind: 'number', filterValue: r => consumedPct(r), cell: r => <span className="tabular-nums">{consumedPct(r)}%</span> },
    { id: 'status', header: 'Status', sort: agreementDisplayStatus, filterKind: 'text', filterValue: agreementDisplayStatus, cell: r => { const s = agreementDisplayStatus(r); return <Tag appearance="outline" tone={s === 'Active' ? 'positive' : s === 'Consumed' || s === 'Expired' || s === 'Amendment update needed' ? 'danger' : s === 'High consumption' ? 'warning' : 'neutral'}>{s}</Tag>; } },
  ];
  return <DataTable tableId={tableId} rows={filteredRows} columns={cols} rowKey={r => r.id} enableHeaderFilters hideTableMeta showColumnTabs={false} {...(filterResetKey !== undefined ? { filterResetKey } : {})} {...(sortResetKey !== undefined ? { sortResetKey } : {})} empty="No outline agreements match these filters." toolbar={toolbar} onRowClick={row => navigate({ to: '/outline-agreements/$id', params: { id: row.id } })} onRowOpen={row => navigate({ to: '/outline-agreements/$id', params: { id: row.id } })} />;
}

/** Agreement-first hierarchy: legal contracts group their linked outline agreements. */
export function OaGroupedList({ rows }: { rows: OutlineAgreement[] }) {
  const groups = new Map<string, OutlineAgreement[]>();
  rows.forEach(row => { const key = row.contractId ?? '__unlinked'; groups.set(key, [...(groups.get(key) ?? []), row]); });
  const renderAgreement = (row: OutlineAgreement) => {
    const pct = consumedPct(row); const state = agreementDisplayStatus(row);
    return <Link key={row.id} to="/outline-agreements/$id" params={{ id: row.id }} className="grid gap-3 border-t px-4 py-3 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:grid-cols-[minmax(14rem,1.3fr)_minmax(13rem,1fr)_minmax(10rem,.7fr)_8rem] md:items-center">
      <span className="min-w-0"><span className="block truncate text-sm font-medium">{row.description}</span><span className="mt-0.5 block text-xs text-muted-foreground">{row.id} · {row.supplier}</span></span>
      <span className="min-w-0"><span className="flex justify-between gap-2 text-xs tabular-nums"><span>{fmtMoney(released(row))} of {fmtMoney(row.targetValue)}</span><span className="font-semibold">{pct}%</span></span><span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted"><span className={`block h-full ${pct >= 100 ? 'bg-unfavorable' : pct >= 90 ? 'bg-primary' : 'bg-favorable'}`} style={{width:`${Math.min(100,pct)}%`}}/></span></span>
      <span className="text-xs text-muted-foreground">{row.start} → {row.end}</span>
      <span className="flex items-center justify-between gap-2"><Tag appearance="outline" tone={state === 'Active' ? 'positive' : state === 'Consumed' || state === 'Expired' ? 'danger' : state === 'High consumption' ? 'warning' : 'neutral'}>{state}</Tag><span className="text-xs text-muted-foreground">{row.type}</span></span>
    </Link>;
  };
  return <div className="space-y-3">
    {[...groups.entries()].map(([key, agreements]) => {
      const contract = key !== '__unlinked' ? contractById(key) : null;
      const title = contract?.title ?? key;
      const total = agreements.reduce((sum, row) => sum + row.targetValue, 0);
      const releasedTotal = agreements.reduce((sum, row) => sum + released(row), 0);
      const pct = total ? Math.round(releasedTotal / total * 100) : 0;
      return <details key={key} open className="overflow-hidden rounded-md border bg-card">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform [details:not([open])_&]:-rotate-90"/>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{contract ? title : 'Without a legal contract'}</span><span className="mt-0.5 block truncate text-xs text-muted-foreground">{contract ? `${contract.id} · ${contract.supplier}` : 'Standalone agreements'}</span></span>
          <span className="hidden text-right sm:block"><span className="block text-xs font-medium tabular-nums">{fmtMoney(releasedTotal)} released · {pct}%</span><span className="text-[11px] text-muted-foreground">{agreements.length} outline agreement{agreements.length === 1 ? '' : 's'}</span></span>
          {contract && <Link onClick={event => event.stopPropagation()} to="/repository/$id" params={{id:contract.id}} className="hidden text-xs text-primary hover:underline md:block">Open legal contract</Link>}
        </summary>
        {agreements.map(renderAgreement)}
      </details>;
    })}
    {!groups.size && <p className="rounded-md border p-10 text-center text-sm text-muted-foreground">No outline agreements match these filters.</p>}
  </div>;
}

/** Create an OA, optionally pre-linked to a contract. */
export function CreateOaDialog({ contractId, supplier: fixedSupplier, trigger }: { contractId?: string; supplier?: string; trigger?: React.ReactNode }) {
  const { outlineAgreements, saveOutlineAgreement, drafts, saveDraft, repositoryRecords, saveRepositoryRecord } = useRequests();
  const { persona } = usePersona();
  const preset = contractById(contractId ?? null);
  const linkedDraft = drafts.find(item => item.id === contractId);
  const presetSupplier = linkedDraft?.supplier || preset?.supplier || fixedSupplier || '';
  const directBuying = linkedDraft ? linkedDraft.sapOutlineAgreement !== false : preset ? !Boolean(preset.parentSupplier) : true;
  const [open, setOpen] = useState(false);
  const [supplier, setSupplier] = useState(presetSupplier);
  const [linked, setLinked] = useState<string>(contractId ?? '');
  const [confirmSupplierUpdate, setConfirmSupplierUpdate] = useState(false);
  const [type, setType] = useState<OaType>('Value');
  const [description, setDescription] = useState('');
  const [start, setStart] = useState(preset?.start || DEMO_AS_OF);
  const [end, setEnd] = useState(preset?.end || '2027-10-19');
  const [target, setTarget] = useState('');
  const [lines, setLines] = useState<OaLine[]>([]);
  const contracts = useMemo(() => CONTRACTS.filter(c => c.supplier === supplier && !['Expired', 'Terminated'].includes(c.stage)), [supplier]);
  const contract = contractById(linked || null);
  const linkedSupplier = repositoryRecords.find(record => record.id === linked)?.supplierOverride || linkedDraft?.supplier || contract?.supplier || '';
  const suppliersDiffer = Boolean(directBuying && linked && linkedSupplier && supplier && supplier !== linkedSupplier);
  const draft: OutlineAgreement = { id: nextOaId(outlineAgreements), supplier, contractId: linked || null, type, description: description.trim() || `${type} contract`, start, end,
    targetValue: type === 'Quantity' && lines.length ? linesTotal(lines) : Number(target), currency: 'USD', lines: type === 'Quantity' ? lines : [], releases: [], history: [{ at: DEMO_AS_OF, by: persona, text: linked ? `Created and linked to ${linked}` : 'Created without a contract' }] };
  const errors = oaErrors(draft, contract);
  const warnings = oaWarnings(draft, contract, outlineAgreements);
  const copyPrices = () => {
    const items = MATERIAL_PRICES.filter(m => m.agreementId === linked);
    if (!items.length) { toast('This contract has no price sheet lines to copy.'); return; }
    setLines(items.map(m => ({ material: `${m.material} · ${m.description}`, unit: m.uom, targetQty: m.moq ?? 1, unitPrice: (currentMaterialPrice(m)?.price ?? 0) / m.priceUnit })));
  };
  const save = () => {
    if (errors.length || suppliersDiffer && !confirmSupplierUpdate) return;
    if (suppliersDiffer && linkedDraft) {
      saveDraft({ ...linkedDraft, supplier, activity: [`Supplier updated to ${supplier} after confirming an OLA supplier mismatch · ${DEMO_AS_OF}`, ...linkedDraft.activity] });
    } else if (suppliersDiffer && contract) {
      const previous = repositoryRecords.find(record => record.id === contract.id);
      const record = previous ?? { id: contract.id, owner: contract.owner, businessUnit: contract.businessUnit, costCenter: contract.costCenter, confidentiality: 'Internal' as const, tags: contract.type, notes: '', archived: false, archiveReason: '', files: [], amendments: [], activity: [] };
      saveRepositoryRecord({ ...record, supplierOverride: supplier, supplierOverrideHistory: [...(record.supplierOverrideHistory ?? []), { previous: linkedSupplier, next: supplier, at: new Date().toISOString(), by: persona, source: `Outline Agreement ${draft.id}` }], activity: [`MSA supplier updated after confirmed OLA supplier mismatch · ${linkedSupplier} → ${supplier}`, ...record.activity] });
    }
    saveOutlineAgreement(draft);
    toast(`Outline agreement ${draft.id} created`);
    setOpen(false);
  };
  if (!canAct(persona, 'oa.manage')) return null;
  return (
    <Dialog open={open} onOpenChange={nextOpen => { setOpen(nextOpen); if (nextOpen) { setSupplier(presetSupplier); setLinked(contractId ?? ''); setConfirmSupplierUpdate(false); } }}>
      <DialogTrigger asChild>{trigger ?? <Button><Plus className="size-4" />New outline agreement</Button>}</DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogTitle>New outline agreement</DialogTitle>
        <DialogDescription>Link it to a contract now, or leave it standalone. Session-only demo.</DialogDescription>
        <div className="grid gap-3 text-sm">
          <label className="grid gap-1">Supplier
            <NativeSelect aria-label="Supplier" className="h-9 rounded-md border bg-background px-2" value={supplier} disabled={Boolean(fixedSupplier && !preset) || Boolean((preset || linkedDraft) && !directBuying)} onChange={e => { setSupplier(e.target.value); setConfirmSupplierUpdate(false); if (!contractId) setLinked(''); }}>
              <option value="">Choose…</option>{SUPPLIERS.map(s => <option key={s}>{s}</option>)}
            </NativeSelect></label>
          <label className="grid gap-1">Contract (optional)
            <NativeSelect aria-label="Contract" className="h-9 rounded-md border bg-background px-2" value={linked} disabled={Boolean((preset || linkedDraft) && contractId) || !supplier} onChange={e => { setLinked(e.target.value); setConfirmSupplierUpdate(false); }}>
              <option value="">No contract · standalone</option>{contracts.map(c => <option key={c.id} value={c.id}>{c.id} · {c.title}</option>)}
            </NativeSelect></label>
          {suppliersDiffer && <div className="rounded-md border border-amber-500/50 bg-amber-500/5 p-3"><p className="text-sm font-semibold">Suppliers differ</p><p className="mt-1 text-xs text-muted-foreground">This agreement is linked to {linked}. The MSA currently uses <span className="font-medium text-foreground">{linkedSupplier}</span>, while this OLA is set to <span className="font-medium text-foreground">{supplier}</span>.</p><label className="mt-3 flex items-start gap-2 text-sm"><Checkbox checked={confirmSupplierUpdate} onCheckedChange={checked => setConfirmSupplierUpdate(checked === true)} /><span><span className="font-medium">Update the MSA supplier to {supplier}</span><span className="mt-0.5 block text-xs text-muted-foreground">Confirm only if this OLA supplier should become the supplier of record on the linked MSA.</span></span></label></div>}
          <div className="flex gap-2">{(['Value', 'Quantity'] as OaType[]).map(t => <Button key={t} type="button" size="sm" variant={type === t ? 'default' : 'outline'} onClick={() => setType(t)}>{t} contract</Button>)}</div>
          <label className="grid gap-1">Description<Input value={description} onChange={e => setDescription(e.target.value)} placeholder="e.g. Cartons call-offs 2027" /></label>
          <div className="grid grid-cols-2 gap-2"><label className="grid gap-1">Valid from<Input type="date" value={start} onChange={e => setStart(e.target.value)} /></label><label className="grid gap-1">Valid to<Input type="date" value={end} onChange={e => setEnd(e.target.value)} /></label></div>
          {type === 'Value' ? <label className="grid gap-1">Target value · USD<Input inputMode="decimal" value={target} onChange={e => setTarget(e.target.value.replace(/[^\d.]/g, ''))} /></label> : (
            <div className="grid gap-2">
              <div className="flex items-center justify-between"><span>Lines · total {fmtMoney(linesTotal(lines))}</span><div className="flex gap-2">{linked && <Button type="button" size="sm" variant="outline" onClick={copyPrices}>Copy from price sheet</Button>}<Button type="button" size="sm" variant="outline" onClick={() => setLines([...lines, { material: '', unit: 'EA', targetQty: 1, unitPrice: 0 }])}>Add line</Button></div></div>
              {lines.map((l, i) => <div key={i} className="grid grid-cols-[1fr_4rem_5rem_5rem_auto] gap-1">
                <Input aria-label="Material" value={l.material} onChange={e => setLines(lines.map((x, j) => j === i ? { ...x, material: e.target.value } : x))} />
                <Input aria-label="Unit" value={l.unit} onChange={e => setLines(lines.map((x, j) => j === i ? { ...x, unit: e.target.value } : x))} />
                <Input aria-label="Quantity" inputMode="numeric" value={l.targetQty} onChange={e => setLines(lines.map((x, j) => j === i ? { ...x, targetQty: Number(e.target.value) || 0 } : x))} />
                <Input aria-label="Unit price" inputMode="decimal" value={l.unitPrice} onChange={e => setLines(lines.map((x, j) => j === i ? { ...x, unitPrice: Number(e.target.value) || 0 } : x))} />
                <Button type="button" size="sm" variant="ghost" onClick={() => setLines(lines.filter((_, j) => j !== i))}>Remove</Button></div>)}
            </div>)}
          {warnings.map(w => <p key={w} className="text-xs text-primary">{w}</p>)}
          {supplier && errors.map(e => <p key={e} className="text-xs text-unfavorable">{e}</p>)}
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={errors.length > 0 || suppliersDiffer && !confirmSupplierUpdate} onClick={save}>Create</Button></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Link a standalone OA of the same supplier to this contract. */
export function LinkOaDialog({ contractId, trigger }: { contractId: string; trigger?: ReactNode }) {
  const { outlineAgreements, saveOutlineAgreement } = useRequests();
  const { persona } = usePersona();
  const [open, setOpen] = useState(false);
  const contract = contractById(contractId);
  if (!contract || !canAct(persona, 'oa.manage')) return null;
  const candidates = outlineAgreements.filter(a => !a.contractId && a.supplier === contract.supplier);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <Button variant="outline">Link existing</Button>}</DialogTrigger>
      <DialogContent>
        <DialogTitle>Link an outline agreement</DialogTitle>
        <DialogDescription>Standalone agreements with {contract.supplier}.</DialogDescription>
        {candidates.length ? <ul className="divide-y">{candidates.map(a => <li key={a.id} className="flex items-center justify-between gap-3 py-3 text-sm">
          <div><p className="font-medium">{a.id} · {a.description}</p><p className="text-xs text-muted-foreground">{fmtMoney(a.targetValue)} · {a.start} → {a.end}</p>{oaWarnings(a, contract, outlineAgreements).map(w => <p key={w} className="text-xs text-primary">{w}</p>)}</div>
          <Button size="sm" onClick={() => { const r = linkOa(a, contract, persona); if (typeof r === 'string') { toast.error(r); return; } saveOutlineAgreement(r); toast(`${a.id} linked to ${contract.id}`); setOpen(false); }}>Link</Button></li>)}</ul>
          : <p className="py-6 text-sm text-muted-foreground">No standalone outline agreements for this supplier.</p>}
      </DialogContent>
    </Dialog>
  );
}

/** Contract-page section: all OAs under this contract with roll-up. */
export function ContractOutlineAgreements({ contractId, value }: { contractId: string; value: number }) {
  const { outlineAgreements, applyOlaAmendmentTerms, applyOlaAmendmentUpdate } = useRequests();
  const [amendmentAllocations, setAmendmentAllocations] = useState<Record<string, string>>({});
  const rows = outlineAgreements.filter(a => a.contractId === contractId);
  const total = rows.reduce((s, a) => s + a.targetValue, 0);
  const pendingTermsUpdate = rows.flatMap(row => row.amendmentUpdates ?? []).find(update => update.status === 'Pending' && !update.termsApplied);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-medium">{rows.length} outline agreement{rows.length === 1 ? '' : 's'}</p><p className="mt-0.5 text-xs text-muted-foreground">{fmtMoney(rows.reduce((s, a) => s + released(a), 0))} released of {fmtMoney(total)} target · {fmtMoney(value)} contract spend</p></div><div className="flex gap-2"><LinkOaDialog contractId={contractId} /><CreateOaWorkflow contractId={contractId} directFromContract trigger={<Button size="sm"><Plus className="size-3.5" />Add outline agreement</Button>} /></div></div>
      {value > 0 && total > value && <p className="text-xs text-primary">Linked targets exceed the contract committed value.</p>}
      {pendingTermsUpdate && <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/30 bg-primary-soft/30 p-3"><p className="text-xs">Amendment <span className="font-semibold">{pendingTermsUpdate.amendmentId}</span> changes dates or payment terms. Apply those changes to every OLA linked to this contract.</p><Button size="sm" onClick={() => { if (!applyOlaAmendmentTerms(pendingTermsUpdate.amendmentId)) { toast.error('This OLA update is no longer pending.'); return; } toast.success('Dates and payment terms updated on all linked OLAs.'); }}>Apply to all linked OLAs</Button></div>}
      {rows.length ? <div className="space-y-2">{rows.map(row => {
        const pct = consumedPct(row); const status = agreementDisplayStatus(row);
        return <div key={row.id} className="space-y-2">
          <Link to="/outline-agreements/$id" params={{id:row.id}} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 rounded-md border bg-card p-3 transition-colors hover:bg-muted/30 sm:p-4">
            <span className="min-w-0"><span className="block truncate text-sm font-medium">{row.description}</span><span className="mt-0.5 block text-xs text-muted-foreground">{row.id} · {row.type} contract</span></span>
            <span className="justify-self-end"><Tag appearance="outline" tone={status==='Active'?'positive':status==='Consumed'||status==='Expired'?'danger':status==='High consumption'?'warning':'neutral'}>{status}</Tag></span>
            <span className="col-span-2 grid min-w-0 gap-3 sm:grid-cols-2 sm:gap-4"><span className="min-w-0"><span className="flex justify-between gap-2 text-xs tabular-nums"><span className="truncate">{fmtMoney(released(row))} / {fmtMoney(row.targetValue)}</span><span className="shrink-0 font-semibold">{pct}%</span></span><span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted"><span className={`block h-full ${pct>=100?'bg-unfavorable':pct>=90?'bg-primary':'bg-favorable'}`} style={{width:`${Math.min(100,pct)}%`}}/></span></span><span className="min-w-0 text-xs text-muted-foreground"><span className="block text-[10px] font-medium uppercase tracking-wide">Validity</span><span className="block truncate">{row.start} → {row.end}</span></span></span>
          </Link>
          {(row.amendmentUpdates ?? []).map(update => {
            const linkedCount = rows.length;
            const defaultAllocation = linkedCount === 1 ? update.spendDelta : 0;
            const allocation = Number(amendmentAllocations[`${row.id}:${update.amendmentId}`] ?? defaultAllocation);
            const appliedAllocation = outlineAgreements.flatMap(item => item.amendmentUpdates ?? []).filter(item => item.amendmentId === update.amendmentId && item.status === 'Applied').reduce((sum, item) => sum + (item.spendAllocation ?? 0), 0);
            const unallocated = update.spendDelta - appliedAllocation;
            return <div key={update.amendmentId} className={`rounded-md border p-3 ${update.status === 'Pending' ? 'border-primary/30 bg-primary-soft/30' : 'bg-muted/20'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{update.status === 'Pending' ? 'Amendment update to review' : 'Amendment update applied'}</p><Tag appearance="outline" size="small" tone={update.status === 'Pending' ? 'warning' : 'positive'}>{update.status}</Tag></div>
              <p className="mt-1 text-xs text-muted-foreground">{update.amendmentId} · {update.termsApplied ? 'Dates and payment terms are applied across the linked OLAs.' : 'Dates and payment terms will apply across all linked OLAs.'} Allocate any spend change to this OLA.</p>
              <div className="mt-2 grid gap-1 text-xs sm:grid-cols-2"><p><span className="font-medium">Validity:</span> {update.beforeStart} → {update.beforeEnd} <span className="text-muted-foreground">to</span> {update.start} → {update.end || 'Perpetual'}</p><p><span className="font-medium">Payment terms:</span> {update.beforePaymentTerms || 'Not recorded'}{update.beforePaymentRunFrequency ? ` · ${update.beforePaymentRunFrequency}` : ''} <span className="text-muted-foreground">to</span> {update.paymentTerms || 'Not recorded'}{update.paymentRunFrequency ? ` · ${update.paymentRunFrequency}` : ''}</p></div>
              {update.status === 'Pending' && <div className="mt-3 flex flex-wrap items-end gap-2 border-t pt-3">
                <label className="grid min-w-40 flex-1 gap-1 text-xs font-medium">Spend change allocated to this OLA · {update.currency}<Input aria-label={`Spend change allocation for ${row.id}`} type="number" step="0.01" disabled={!update.termsApplied} value={amendmentAllocations[`${row.id}:${update.amendmentId}`] ?? String(defaultAllocation)} onChange={event => setAmendmentAllocations(current => ({ ...current, [`${row.id}:${update.amendmentId}`]: event.target.value }))}/></label>
                <span className="pb-2 text-xs text-muted-foreground">Remaining to allocate: {fmtMoney(unallocated)} {update.currency}</span>
                <Button size="sm" disabled={!update.termsApplied} onClick={() => { if (!applyOlaAmendmentUpdate(row.id, update.amendmentId, allocation)) { toast.error('That allocation exceeds the amendment amount still available.'); return; } toast.success(`${row.id} updated from amendment ${update.amendmentId}.`); }}>Apply spend allocation</Button>
              </div>}
              {update.status === 'Applied' && <p className="mt-2 text-xs text-muted-foreground">Updated dates and payment terms · {update.spendAllocation ? `${fmtMoney(update.spendAllocation, update.currency)} spend change applied` : 'no spend allocated'} · pending SAP sync.</p>}
            </div>;
          })}
        </div>;
      })}</div> : <div className="rounded-md border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">No outline agreements are linked yet. Create one or link a standalone agreement.</div>}
    </section>
  );
}

export function ContractOaSummary({ contractId, value }: { contractId: string; value: number }) {
  const { outlineAgreements } = useRequests();
  const rows = outlineAgreements.filter(row => row.contractId === contractId);
  const target = rows.reduce((sum, row) => sum + row.targetValue, 0);
  const releasedValue = rows.reduce((sum, row) => sum + released(row), 0);
  const pct = target ? Math.round(releasedValue / target * 100) : 0;
  const issue = rows.some(row => row.amendmentSync === 'Required' || row.amendmentUpdates?.some(update => update.status === 'Pending'));
  const consumed = rows.some(row => oaStatus(row) === 'Consumed');
  const label = issue ? 'Amendment update needed' : consumed ? 'Consumed' : rows.length ? 'On track' : 'No agreements linked';
  return <div className="border-t px-4 py-3 sm:col-span-2 xl:col-span-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-md bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-200"><ScrollText className="size-5" aria-hidden="true"/></span><div className="min-w-0"><p className="text-xs text-muted-foreground">Outline agreements</p><p className="mt-0.5 truncate text-sm font-semibold">{label}<span className="ml-2 font-normal text-muted-foreground">{rows.length} linked · {fmtMoney(releasedValue)} released of {fmtMoney(target)} target</span></p></div></div>
      <div className="flex min-w-40 flex-1 items-center gap-3 sm:max-w-md"><div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className={`h-full ${issue || consumed ? 'bg-unfavorable' : 'bg-favorable'}`} style={{width:`${Math.min(100,pct)}%`}}/></div><span className="text-xs font-semibold tabular-nums">{pct}%</span></div>
      {target > value && <span className="text-xs text-primary">Agreement target exceeds contract spend.</span>}
      {rows.length > 0 && <Link to="/outline-agreements" className="text-xs font-medium text-primary hover:underline">View agreements</Link>}
      {rows.length === 0 && <div className="flex flex-wrap gap-2"><LinkOaDialog contractId={contractId} trigger={<Button variant="outline" size="sm">Link existing OLA</Button>} /><CreateOaWorkflow contractId={contractId} trigger={<Button size="sm"><Plus className="size-3.5"/>Create OLA from contract</Button>} /></div>}
    </div>
  </div>;
}
