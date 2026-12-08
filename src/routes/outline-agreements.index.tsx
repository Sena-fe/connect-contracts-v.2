import { createFileRoute } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronDown, Download, Filter, RotateCcw, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { PageHeader } from '@/components/connect/primitives';
import { TreeMultiSelect, type TreeSelectGroup } from '@/components/connect/TreeMultiSelect';
import { useRequests } from '@/components/connect/RequestContext';
import { usePersona } from '@/components/connect/PersonaContext';
import { EMPTY_OA_DURATION_FILTER, OaDurationFilterFields, OaGroupedList, OaTable, matchesOaDuration, oaContext, type OaDurationFilter } from '@/components/connect/OutlineAgreements';
import { CreateOaWorkflow } from '@/components/connect/OutlineAgreementAuthoring';
import { rowsForPersona } from '@/lib/personas';
import { CATEGORIES, SUBCATEGORIES, fmtMoney, type AuthoringDraft } from '@/data/contracts';
import { consumedPct, oaStatus, released, type OutlineAgreement } from '@/lib/outline-agreements';
import { pageHead } from '@/lib/meta';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';

export const Route = createFileRoute('/outline-agreements/')({
  head: pageHead('Outline agreements', 'Track supplier commitments and released value, with or without a linked contract.'),
  component: OutlineAgreementsPage,
});

type OaView = 'All' | 'With contract' | 'Without contract' | 'High consumption' | 'Consumed';
const viewOptions: OaView[] = ['All', 'With contract', 'Without contract', 'High consumption', 'Consumed'];

function isInView(oa: OutlineAgreement, view: OaView) {
  if (view === 'With contract') return Boolean(oa.contractId);
  if (view === 'Without contract') return !oa.contractId;
  if (view === 'High consumption') return consumedPct(oa) >= 90 && consumedPct(oa) < 100;
  if (view === 'Consumed') return consumedPct(oa) >= 100;
  return true;
}

function escapeXml(value: unknown) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function downloadExcel(rows: OutlineAgreement[], drafts: AuthoringDraft[]) {
  const data = [
    ['Outline agreement', 'Supplier', 'Description', 'Contract', 'Type', 'Category', 'Subcategory', 'Zone', 'Country', 'Valid from', 'Valid to', 'Target', 'Released', 'Consumed %', 'Status'],
    ...rows.map(oa => {
      const context = oaContext(oa, drafts);
      return [oa.id, oa.supplier, oa.description, oa.contractId ?? 'Without contract', oa.type, context.category, context.subcategory, context.zone, context.country, oa.start, oa.end, oa.targetValue, released(oa), consumedPct(oa), oaStatus(oa)];
    }),
  ];
  const ref = (column: number, row: number) => {
    let letters = '';
    for (let value = column + 1; value; value = Math.floor((value - 1) / 26)) letters = String.fromCharCode(65 + (value - 1) % 26) + letters;
    return `${letters}${row + 1}`;
  };
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${data.map((row, ri) => `<row r="${ri + 1}">${row.map((value, ci) => typeof value === 'number' ? `<c r="${ref(ci, ri)}"><v>${value}</v></c>` : `<c r="${ref(ci, ri)}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const files = [
    { name: '[Content_Types].xml', content: `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>` },
    { name: '_rels/.rels', content: `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', content: `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Outline Agreements" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', content: `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>` },
    { name: 'xl/worksheets/sheet1.xml', content: sheet },
  ];
  const encoder = new TextEncoder();
  const crc32 = (bytes: Uint8Array) => { let crc = -1; for (const byte of bytes) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); } return (crc ^ -1) >>> 0; };
  const chunks: Uint8Array[] = []; const central: Uint8Array[] = []; let offset = 0;
  const u16 = (n: number) => [n & 255, (n >>> 8) & 255]; const u32 = (n: number) => [...u16(n), ...u16(n >>> 16)];
  for (const file of files) {
    const name = encoder.encode(file.name); const bytes = encoder.encode(file.content); const crc = crc32(bytes);
    const local = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(crc), ...u32(bytes.length), ...u32(bytes.length), ...u16(name.length), ...u16(0), ...name, ...bytes]);
    const directory = new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(crc), ...u32(bytes.length), ...u32(bytes.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...name]);
    chunks.push(local); central.push(directory); offset += local.length;
  }
  const directorySize = central.reduce((sum, entry) => sum + entry.length, 0);
  const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(directorySize), ...u32(offset), ...u16(0)]);
  const blob = new Blob([...chunks, ...central, end].map(chunk => chunk.slice().buffer as ArrayBuffer), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'outline-agreements.xlsx'; link.click(); URL.revokeObjectURL(url);
}

function OutlineAgreementsPage() {
  const { outlineAgreements, drafts } = useRequests();
  const { persona } = usePersona();
  const [q, setQ] = useState('');
  const [view, setView] = useState<OaView>('All');
  const [categorySelection, setCategorySelection] = useState<string[]>([]);
  const [zoneSelection, setZoneSelection] = useState<string[]>([]);
  const [durationFilter, setDurationFilter] = useState<OaDurationFilter>(EMPTY_OA_DURATION_FILTER);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [orderBy, setOrderBy] = useState<'end' | 'supplier' | 'consumption' | 'target'>('end');
  const [orderDescending, setOrderDescending] = useState(false);
  const [filterResetKey, setFilterResetKey] = useState(0);
  const [showLegalContracts, setShowLegalContracts] = useState(false);
  const mine = rowsForPersona(persona, outlineAgreements);
  const contextFor = (oa: OutlineAgreement) => oaContext(oa, drafts);
  const categoryGroups: TreeSelectGroup[] = CATEGORIES.map(category => ({ id: category, label: category, items: (SUBCATEGORIES[category] ?? []).map(subcategory => ({ id: subcategory, label: subcategory })) }));
  const zoneGroups: TreeSelectGroup[] = useMemo(() => {
    const zones = [...new Set(mine.map(oa => contextFor(oa).zone).filter(Boolean))].sort();
    return zones.map(zone => ({ id: zone, label: zone, items: [...new Set(mine.filter(oa => contextFor(oa).zone === zone).map(oa => contextFor(oa).country).filter(Boolean))].sort().map(country => ({ id: country, label: country })) }));
  }, [mine, drafts]);
  const filtered = mine.filter(oa => {
    const context = contextFor(oa);
    const categoryMatch = !categorySelection.length || categorySelection.includes(`group:${context.category}`) || categorySelection.includes(`item:${context.category}:${context.subcategory}`);
    const zoneMatch = !zoneSelection.length || zoneSelection.includes(`group:${context.zone}`) || zoneSelection.includes(`item:${context.zone}:${context.country}`);
    return isInView(oa, view) && categoryMatch && zoneMatch && matchesOaDuration(oa, durationFilter) && `${oa.id} ${oa.supplier} ${oa.description} ${oa.contractId ?? ''} ${context.category} ${context.subcategory} ${context.zone}`.toLowerCase().includes(q.trim().toLowerCase());
  });
  const ordered = [...filtered].sort((a, b) => {
    const result = orderBy === 'supplier' ? a.supplier.localeCompare(b.supplier, undefined, { numeric: true }) : orderBy === 'consumption' ? consumedPct(a) - consumedPct(b) : orderBy === 'target' ? a.targetValue - b.targetValue : a.end.localeCompare(b.end);
    return result * (orderDescending ? -1 : 1);
  });
  const counts = {
    'All': mine.length,
    'With contract': mine.filter(oa => Boolean(oa.contractId)).length,
    'Without contract': mine.filter(oa => !oa.contractId).length,
    'High consumption': mine.filter(oa => consumedPct(oa) >= 90 && consumedPct(oa) < 100).length,
    'Consumed': mine.filter(oa => consumedPct(oa) >= 100).length,
  };
  const durationFilterCount = Object.values(durationFilter).filter(Boolean).length;
  const hasFilters = Boolean(q.trim() || categorySelection.length || zoneSelection.length || view !== 'All' || durationFilterCount);
  const filterCount = categorySelection.length + zoneSelection.length + Number(durationFilterCount > 0);
  const resetFilters = () => { setQ(''); setCategorySelection([]); setZoneSelection([]); setDurationFilter(EMPTY_OA_DURATION_FILTER); setView('All'); setFilterResetKey(key => key + 1); };
  const viewPills = <div className="flex min-w-0 flex-wrap items-center gap-1.5" role="group" aria-label="Filter outline agreements">
    {viewOptions.map(option => {
      const tone = option === 'Without contract' ? 'text-primary' : option === 'High consumption' || option === 'Consumed' ? 'text-destructive' : 'text-foreground';
      return <button key={option} type="button" title={option === 'High consumption' ? 'At least 90% released; fully consumed agreements are listed separately.' : undefined} aria-pressed={view === option} onClick={() => setView(option)} className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${view === option ? 'border-foreground font-semibold' : 'border-border hover:border-foreground/50'} ${tone}`}><span>{option}</span><span className={`tabular-nums ${option === 'Without contract' ? 'font-bold' : option === 'High consumption' ? 'font-semibold' : ''}`}>{counts[option]}</span></button>;
    })}
  </div>;
  return <>
    <PageHeader title="Outline agreements" description="Track supplier commitments and released value, with or without a linked contract." right={<div className="flex flex-wrap gap-2"><CreateOaWorkflow/><Button variant="outline" onClick={() => downloadExcel(filtered, drafts)}><Download className="size-4"/>Export Excel</Button></div>} />
    {showLegalContracts && <section className="space-y-3 rounded-lg border bg-card p-3">
      {viewPills}
      <div className="flex min-w-0 flex-wrap items-center gap-2"><div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground"/><Input aria-label="Search outline agreements" placeholder="Search agreements, suppliers or contracts" value={q} onChange={event => setQ(event.target.value)} className="h-9 pl-9"/></div><label className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-sm border px-3 text-xs"><Switch aria-label="Show Legal Contracts" checked={showLegalContracts} onCheckedChange={setShowLegalContracts}/><span>Show Legal Contracts</span></label><Button type="button" variant="outline" size="sm" className="h-9" onClick={() => setFiltersOpen(true)}><Filter className="size-3.5"/>Filters{filterCount > 0 && <span className="ml-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">{filterCount}</span>}</Button><Popover><PopoverTrigger asChild><Button type="button" variant="outline" size="sm" className="h-9"><ArrowUpDown className="size-3.5"/>Sort<ChevronDown className="size-3.5"/></Button></PopoverTrigger><PopoverContent align="end" className="w-56 p-1"><p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Sort agreements by</p>{([['end', 'End date'], ['supplier', 'Supplier'], ['consumption', 'Consumption'], ['target', 'Target value']] as const).map(([key, label])=><button key={key} type="button" aria-pressed={orderBy===key} onClick={() => setOrderBy(key)} className={`block w-full rounded-sm px-2 py-1.5 text-left text-sm hover:bg-muted ${orderBy===key?'bg-muted font-medium':''}`}>{label}</button>)}<div className="my-1 border-t"/><button type="button" aria-pressed={orderDescending} onClick={() => setOrderDescending(value => !value)} className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-muted">{orderDescending?'Descending':'Ascending'} order</button></PopoverContent></Popover>{hasFilters && <Button type="button" variant="ghost" size="sm" className="h-9 px-2" onClick={resetFilters}><RotateCcw className="size-3.5"/>Clear</Button>}</div>
    </section>}
    {showLegalContracts ? <OaGroupedList rows={ordered}/> : <OaTable rows={ordered} tableId="oa-list-v3" filterResetKey={filterResetKey} sortResetKey={`${orderBy}:${orderDescending}`} durationFilter={durationFilter} onDurationFilterChange={setDurationFilter} toolbar={(columnCustomizer, activeFilterChips) => <div className="w-full space-y-2">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">{viewPills}<div className="flex shrink-0 items-center gap-2"><span className="text-xs text-muted-foreground">View settings</span>{columnCustomizer}</div></div>
      {(activeFilterChips || categorySelection.length > 0 || zoneSelection.length > 0 || durationFilterCount > 0) && <div className="flex min-w-0 flex-wrap items-center gap-1.5">{activeFilterChips}{categorySelection.length > 0 && <span className="inline-flex items-center gap-1 rounded-sm border bg-background px-2 py-1 text-xs">Category · {categorySelection.length}<button type="button" aria-label="Clear category filter" onClick={() => setCategorySelection([])} className="text-muted-foreground hover:text-foreground">×</button></span>}{zoneSelection.length > 0 && <span className="inline-flex items-center gap-1 rounded-sm border bg-background px-2 py-1 text-xs">Zone · {zoneSelection.length}<button type="button" aria-label="Clear zone filter" onClick={() => setZoneSelection([])} className="text-muted-foreground hover:text-foreground">×</button></span>}{durationFilterCount > 0 && <span className="inline-flex items-center gap-1 rounded-sm border bg-background px-2 py-1 text-xs">Dates & duration · {durationFilterCount}<button type="button" aria-label="Clear date and duration filters" onClick={() => setDurationFilter(EMPTY_OA_DURATION_FILTER)} className="text-muted-foreground hover:text-foreground">×</button></span>}</div>}
      <div className="flex min-w-0 flex-wrap items-center gap-2"><div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground"/><Input aria-label="Search outline agreements" placeholder="Search agreements, suppliers or contracts" value={q} onChange={event => setQ(event.target.value)} className="h-9 pl-9"/></div><label className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-sm border px-3 text-xs"><Switch aria-label="Show Legal Contracts" checked={showLegalContracts} onCheckedChange={setShowLegalContracts}/><span>Show Legal Contracts</span></label><Button type="button" variant="outline" size="sm" className="h-9" onClick={() => setFiltersOpen(true)}><Filter className="size-3.5"/>Filters{filterCount > 0 && <span className="ml-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">{filterCount}</span>}</Button><Popover><PopoverTrigger asChild><Button type="button" variant="outline" size="sm" className="h-9"><ArrowUpDown className="size-3.5"/>Sort<ChevronDown className="size-3.5"/></Button></PopoverTrigger><PopoverContent align="end" className="w-56 p-1"><p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Sort agreements by</p>{([['end', 'End date'], ['supplier', 'Supplier'], ['consumption', 'Consumption'], ['target', 'Target value']] as const).map(([key, label])=><button key={key} type="button" aria-pressed={orderBy===key} onClick={() => setOrderBy(key)} className={`block w-full rounded-sm px-2 py-1.5 text-left text-sm hover:bg-muted ${orderBy===key?'bg-muted font-medium':''}`}>{label}</button>)}<div className="my-1 border-t"/><button type="button" aria-pressed={orderDescending} onClick={() => setOrderDescending(value => !value)} className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-muted">{orderDescending?'Descending':'Ascending'} order</button></PopoverContent></Popover>{hasFilters && <Button type="button" variant="ghost" size="sm" className="h-9 px-2" onClick={resetFilters}><RotateCcw className="size-3.5"/>Clear</Button>}</div>
    </div>} />}
    <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}><SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md"><SheetHeader className="pr-8"><SheetTitle>Filters</SheetTitle><SheetDescription>Filter by status, classification, or agreement term.</SheetDescription></SheetHeader><div className="mt-6 space-y-5"><fieldset><legend className="mb-2 text-sm font-medium">Agreement status</legend><div className="flex flex-wrap gap-1.5">{viewOptions.map(option => <button key={option} type="button" aria-pressed={view===option} onClick={() => setView(option)} className={`rounded-full border px-3 py-1.5 text-xs ${view===option?'border-foreground font-medium':'hover:bg-muted'}`}>{option} <span className="font-semibold tabular-nums">{counts[option]}</span></button>)}</div></fieldset><TreeMultiSelect label="Category & subcategory" emptyLabel="All categories" groups={categoryGroups} value={categorySelection} onApply={setCategorySelection}/><TreeMultiSelect label="Zone & country" emptyLabel="All zones" groups={zoneGroups} value={zoneSelection} onApply={setZoneSelection}/><fieldset className="space-y-3 border-t pt-4"><legend className="mb-1 text-sm font-medium">Agreement dates and duration</legend><p className="text-xs text-muted-foreground">Filter by start date, end date, contract term, or upcoming expiry.</p><OaDurationFilterFields value={durationFilter} onChange={setDurationFilter}/></fieldset><div className="flex justify-end border-t pt-4"><Button type="button" variant="ghost" onClick={resetFilters}>Reset filters</Button></div></div></SheetContent></Sheet>
  </>;
}
