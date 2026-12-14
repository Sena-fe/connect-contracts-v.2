import { Fragment, useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronRight, Columns3, GripVertical, ListFilter, RotateCcw, Search } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { td, th } from '@/components/connect/primitives';

export type Column<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Value used to sort; omit to make the column unsortable. */
  sort?: (row: T) => string | number;
  filterValue?: (row: T) => string | number | null | undefined;
  filterKind?: 'text' | 'number' | 'date';
  hidden?: boolean;
  /** Column cannot be hidden (e.g. the record title). */
  locked?: boolean;
  /** Keep utility columns pinned at the right edge, in source order. */
  fixedRight?: boolean;
  /** Hide the header sort/filter popover for action and utility columns. */
  headerMenu?: boolean;
  /** Optional domain-specific filter entry point, used when a column needs a richer filter than a single value. */
  filterAction?: ReactNode;
  className?: string;
  section?: 'fields' | 'clauses' | 'compliance' | 'risk' | 'legal';
};
export type TableViewMode = { id: string; label: string; icon: ReactNode };
type Layout = { order: string[]; hidden: string[]; sort?: { id: string; desc: boolean } | undefined };
/** Session cache plus local preference persistence for the user's table layout. */
const layouts = new Map<string, Layout>();
const storageKey = (id: string) => `connect-contracts:table-layout:v1:${id}`;
const initial = <T,>(cols: Column<T>[]): Layout => ({ order: cols.map(c => c.id), hidden: cols.filter(c => c.hidden).map(c => c.id) });

export function applyLayout<T>(rows: T[], cols: Column<T>[], layout: Layout) {
  const byId = new Map(cols.map(c => [c.id, c]));
  const pinned = cols.filter(column => column.fixedRight);
  const ordered = [...layout.order.filter(id => byId.has(id)).map(id => byId.get(id)!).filter(column => !column.fixedRight), ...cols.filter(column => !column.fixedRight && !layout.order.includes(column.id)), ...pinned];
  const visible = ordered.filter(c => !layout.hidden.includes(c.id));
  const s = layout.sort && byId.get(layout.sort.id);
  const sorted = s?.sort ? [...rows].sort((a, b) => {
    const x = s.sort!(a), y = s.sort!(b);
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * (layout.sort!.desc ? -1 : 1);
  }) : rows;
  return { ordered, visible, sorted };
}

type ColumnFilter = { values?: string[]; op?: string; value?: string; second?: string };
const filterOperators = [
  ['equals', 'Equals'], ['notEquals', 'Does not equal'], ['begins', 'Begins with'], ['ends', 'Ends with'], ['notEnds', 'Does not end with'],
  ['contains', 'Contains'], ['notContains', 'Does not contain'], ['gt', 'Greater than'], ['gte', 'Greater than or equal to'],
  ['lt', 'Less than'], ['lte', 'Less than or equal to'], ['between', 'Between'], ['notBetween', 'Not between'],
] as const;
const compareValues = <T,>(a: string | number | null | undefined, _b: string, kind: Column<T>): any => {
  if (a == null || a === '') return null;
  if (kind.filterKind === 'number') return Number(a);
  if (kind.filterKind === 'date') return Date.parse(String(a));
  return String(a).toLocaleLowerCase();
};
function ColumnMenu<T>({ column, rows, active, onFilter, onSort }: { column: Column<T>; rows: T[]; active: ColumnFilter | undefined; onFilter: (f: ColumnFilter | undefined) => void; onSort: (desc: boolean) => void }) {
  const [search, setSearch] = useState(''); const [textOpen, setTextOpen] = useState(false);
  const valueOf = (row: T) => column.filterValue ? column.filterValue(row) : column.sort?.(row);
  const distinct = [...new Set(rows.map(row => { const v = valueOf(row); return v == null || v === '' ? '' : String(v); }))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const shown = distinct.filter(v => (v || '(Blanks)').toLowerCase().includes(search.toLowerCase()));
  const selected = active?.values ?? distinct;
  const labelUp = column.filterKind === 'number' ? 'Sort smallest to largest' : column.filterKind === 'date' ? 'Sort oldest to newest' : 'Sort A to Z';
  const labelDown = column.filterKind === 'number' ? 'Sort largest to smallest' : column.filterKind === 'date' ? 'Sort newest to oldest' : 'Sort Z to A';
  const setValues = (values: string[]) => onFilter({ ...active, values });
  const applyOperator = (op: string, value: string, second = '') => onFilter({ ...active, op, value, second });
 return <Popover><PopoverTrigger asChild><IconButton icon={<ListFilter className={`size-3 ${active ? 'text-primary' : 'text-muted-foreground'}`} />} label={`Filter ${column.header}`} title={`Filter ${column.header}`} className="ml-1 size-6 bg-transparent p-0" /></PopoverTrigger>
    <PopoverContent align="start" className="w-72 p-2" onOpenAutoFocus={e => e.preventDefault()}>
      <div className="space-y-1">
        <Button variant="ghost" className="h-8 w-full justify-start" onClick={() => onSort(false)}><ArrowUp className="size-4" />{labelUp}</Button>
        <Button variant="ghost" className="h-8 w-full justify-start" onClick={() => onSort(true)}><ArrowDown className="size-4" />{labelDown}</Button>
        <div className="my-1 border-t" />
        <Popover open={textOpen} onOpenChange={setTextOpen}><PopoverTrigger asChild><Button variant="ghost" className="h-8 w-full justify-between" onMouseEnter={() => setTextOpen(true)} onFocus={() => setTextOpen(true)}>{column.filterKind === 'text' || !column.filterKind ? 'Text filters' : 'Value filters'}<ChevronRight className="size-4" /></Button></PopoverTrigger>
          <PopoverContent align="start" side="right" className="w-64 p-1"><div className="max-h-72 overflow-y-auto">
            {filterOperators.map(([key, label], i) => <div key={key}>{[2, 5, 7, 11].includes(i) && <div className="my-1 border-t" />}<button type="button" onClick={() => applyOperator(key, active?.value ?? '', active?.second ?? '')} className={`w-full rounded-sm px-2 py-1.5 text-left text-sm hover:bg-muted ${active?.op === key ? 'bg-muted font-medium' : ''}`}>{label}</button></div>)}
          </div>
          {active?.op && <div className="mt-2 border-t p-1"><p className="mb-1 text-xs text-muted-foreground">{filterOperators.find(([key]) => key === active.op)?.[1]}</p><Input aria-label="Filter value" value={active.value ?? ''} onChange={e => applyOperator(active.op!, e.target.value, active.second ?? '')} placeholder={column.filterKind === 'date' ? 'YYYY-MM-DD' : 'Enter a value'} />
            {['between', 'notBetween'].includes(active.op) && <Input className="mt-2" aria-label="Second filter value" value={active.second ?? ''} onChange={e => applyOperator(active.op!, active.value ?? '', e.target.value)} placeholder="And..." />}
            <Button variant="ghost" size="sm" className="mt-1 w-full" onClick={() => onFilter(active.values ? { values: active.values } : undefined)}>Clear condition</Button></div>}
          </PopoverContent>
        </Popover>
        <div className="my-1 border-t" />
        <div className="relative"><Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" /><Input aria-label={`Search ${column.header} values`} className="h-9 pl-8" placeholder="Search values" value={search} onChange={e => setSearch(e.target.value)} /></div>
        <div className="max-h-48 overflow-y-auto pt-1">
          <label className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted"><input type="checkbox" checked={distinct.every(v => selected.includes(v))} onChange={e => setValues(e.target.checked ? distinct : [])} />Select all</label>
          {shown.map(value => <label key={value || '__blank'} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted"><input type="checkbox" checked={selected.includes(value)} onChange={e => setValues(e.target.checked ? [...selected, value] : selected.filter(v => v !== value))} />{value || '(Blanks)'}</label>)}
          {!shown.length && <p className="px-2 py-3 text-sm text-muted-foreground">No matching values.</p>}
        </div>
        {active && <Button variant="ghost" size="sm" className="mt-1 w-full" onClick={() => onFilter(undefined)}>Clear filter</Button>}
      </div>
    </PopoverContent>
  </Popover>;
}

export function DataTable<T>({ tableId, rows, columns, rowKey, empty = 'No records match your filters.', pageSize, rowClassName, toolbar, hideTableMeta = false, enableHeaderFilters = false, onRowClick, onRowOpen, sortResetKey, filterResetKey, viewModes, activeViewMode, onViewModeChange, viewSettings, customBody, onVisibleColumnIdsChange, excludedFilterChipIds = [], renderExpandedRows, showColumnTabs = true }: {
  tableId: string; rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string; empty?: ReactNode; pageSize?: number; rowClassName?: (row: T) => string; toolbar?: ReactNode | ((columnCustomizer: ReactNode, activeFilterChips: ReactNode) => ReactNode); hideTableMeta?: boolean;
  enableHeaderFilters?: boolean; onRowClick?: (row: T) => void; onRowOpen?: (row: T) => void; sortResetKey?: string; filterResetKey?: number;
  viewModes?: TableViewMode[]; activeViewMode?: string; onViewModeChange?: (mode: string) => void; viewSettings?: ReactNode; customBody?: ReactNode; onVisibleColumnIdsChange?: (ids:string[])=>void; excludedFilterChipIds?: string[];
  renderExpandedRows?: (row: T, visibleColumns: Column<T>[]) => ReactNode;
  showColumnTabs?: boolean;
}) {
  const columnKey = columns.map(c => c.id).join('|');
  const [layout, setLayoutState] = useState<Layout>(() => layouts.get(tableId) ?? initial(columns));
  const [columnTab,setColumnTab]=useState<'all'|'fields'|'clauses'|'compliance'|'risk'|'legal'>('all');
  useEffect(()=>{onVisibleColumnIdsChange?.(columns.filter(column=>!layout.hidden.includes(column.id)).map(column=>column.id));},[layout.hidden.join('|'),columnKey,onVisibleColumnIdsChange]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey(tableId));
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<Layout>;
      if (!Array.isArray(saved.order) || !Array.isArray(saved.hidden)) return;
      const valid = new Set(columnKey.split('|'));
      const newlyAddedHidden = columns.filter(column => column.hidden && !saved.order?.includes(column.id)).map(column => column.id);
      const next: Layout = {
        order: saved.order.filter((id): id is string => typeof id === 'string' && valid.has(id)),
        hidden: [...new Set([...saved.hidden.filter((id): id is string => typeof id === 'string' && valid.has(id)), ...newlyAddedHidden])],
        sort: saved.sort && typeof saved.sort.id === 'string' && valid.has(saved.sort.id) && typeof saved.sort.desc === 'boolean' ? saved.sort : undefined,
      };
      layouts.set(tableId, next);
      setLayoutState(next);
    } catch { /* Keep the default layout when stored preferences are unavailable. */ }
  }, [tableId, columnKey]);
  const setLayout = (l: Layout) => {
    layouts.set(tableId, l);
    setLayoutState(l);
    try { localStorage.setItem(storageKey(tableId), JSON.stringify(l)); } catch { /* Storage can be disabled or full. */ }
  };
  const [drag, setDrag] = useState<string | null>(null);
  const [filters, setFilters] = useState<Record<string, ColumnFilter>>({});
  const [columnSearch, setColumnSearch] = useState('');
  const [page, setPage] = useState(1);
  const [viewSettingsOpen, setViewSettingsOpen] = useState(false);
  useEffect(() => { if (layout.sort) setLayout({ ...layout, sort: undefined }); }, [sortResetKey]);
  useEffect(() => { setFilters({}); setPage(1); }, [filterResetKey]);
  const valuesMatchCell = (actual: string | number | null | undefined, f: ColumnFilter, column: Column<T>) => {
    if (!f.op) return true;
    const x = compareValues(actual, '', column), a = compareValues(f.value ?? '', '', column), b = compareValues(f.second ?? '', '', column);
    if (x == null || a == null) return false;
    switch (f.op) {
      case 'equals': return x === a; case 'notEquals': return x !== a; case 'begins': return String(x).startsWith(String(a)); case 'ends': return String(x).endsWith(String(a));
      case 'notEnds': return !String(x).endsWith(String(a)); case 'contains': return String(x).includes(String(a)); case 'notContains': return !String(x).includes(String(a));
      case 'gt': return x > a; case 'gte': return x >= a; case 'lt': return x < a; case 'lte': return x <= a;
      case 'between': return b != null && x >= a && x <= b; case 'notBetween': return b != null && (x < a || x > b); default: return true;
    }
  };
  const filteredRows = useMemo(() => rows.filter(row => columns.every(column => {
    const f = filters[column.id]; if (!f) return true;
    const value = column.filterValue ? column.filterValue(row) : column.sort?.(row);
    if (f.values && !f.values.includes(value == null || value === '' ? '' : String(value))) return false;
    return compareValues(value, '', column) == null ? !f.op : valuesMatchCell(value, f, column);
  })), [rows, columns, filters]);
  const { ordered, visible, sorted } = useMemo(() => applyLayout(filteredRows, columns, layout), [filteredRows, columns, layout]);
  const pages = pageSize ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
  const current = Math.min(page, pages);
  const shown = pageSize ? sorted.slice((current - 1) * pageSize, current * pageSize) : sorted;
  const move = (from: string, to: string) => {
    if (from === to || columns.find(column => column.id === from)?.fixedRight || columns.find(column => column.id === to)?.fixedRight) return;
    const order = ordered.map(c => c.id).filter(id => id !== from);
    order.splice(order.indexOf(to), 0, from);
    setLayout({ ...layout, order });
  };
  const toggleSort = (c: Column<T>) => {
    if (!c.sort) return;
    const s = layout.sort;
    setLayout({ ...layout, sort: s?.id !== c.id ? { id: c.id, desc: false } : s.desc ? undefined : { id: c.id, desc: true } });
  };
  const dragProps = (id: string) => ({
    draggable: !columns.find(column => column.id === id)?.fixedRight,
    onDragStart: (e: React.DragEvent) => { setDrag(id); e.dataTransfer.effectAllowed = 'move'; },
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); if (drag) move(drag, id); setDrag(null); },
    onDragEnd: () => setDrag(null),
  });

  const columnOptions = <>
      <div className="mb-1 flex items-center justify-between px-1"><span className="text-xs font-medium text-muted-foreground">Choose and reorder columns. Saved automatically.</span><IconButton icon={<RotateCcw className="size-3.5" />} label="Reset columns" title="Reset columns" onClick={() => setLayout(initial(columns))} /></div>
      {showColumnTabs && <div role="tablist" aria-label="Column types" className="mb-2 flex flex-nowrap overflow-x-auto border-b">{(['all','fields','clauses','compliance','risk','legal'] as const).map(tab=><button key={tab} type="button" role="tab" aria-selected={columnTab===tab} onClick={()=>setColumnTab(tab)} className={`min-h-9 shrink-0 whitespace-nowrap border-b-2 px-3 py-1.5 text-xs font-medium ${columnTab===tab?'border-primary text-foreground':'border-transparent text-muted-foreground hover:text-foreground'}`}>{tab==='all'?'All':tab==='fields'?'Fields':tab==='clauses'?'Clauses':tab==='compliance'?'Compliance':tab==='risk'?'Risk':'Legal'}</button>)}</div>}
      <div className="relative mb-2"><Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" /><Input aria-label="Search columns" placeholder={`Search ${columnTab === 'all' ? 'all columns' : columnTab === 'fields' ? 'fields' : columnTab === 'clauses' ? 'clauses' : columnTab === 'compliance' ? 'compliance questions' : columnTab === 'risk' ? 'legal risk assessment' : 'legal questions'}`} className="h-9 pl-8" value={columnSearch} onChange={event => setColumnSearch(event.target.value)} /></div>
      {(() => {
        const matchesTab = (column: Column<T>) => !showColumnTabs || columnTab === 'all' || (column.section ?? 'fields') === columnTab;
        const matchesSearch = (column: Column<T>) => column.header.toLocaleLowerCase().includes(columnSearch.trim().toLocaleLowerCase());
        const available = ordered.filter(column => matchesTab(column) && matchesSearch(column));
        const questionSections = [
          ['compliance', 'Compliance questions'],
          ['risk', 'Legal Risk Assessment'],
          ['legal', 'Legal questions'],
        ] as const;
        const renderColumn = (column: Column<T>) => <li key={column.id} {...dragProps(column.id)} className={`flex ${column.fixedRight ? '' : 'cursor-grab'} items-center gap-2 rounded px-1 py-1.5 text-sm hover:bg-muted ${drag === column.id ? 'opacity-40' : ''}`}>
          {column.fixedRight ? <span className="size-4" /> : <GripVertical className="size-4 text-muted-foreground" />}
          <label className="flex flex-1 items-center gap-2"><input type="checkbox" disabled={column.locked} checked={!layout.hidden.includes(column.id)} onChange={event => setLayout({ ...layout, hidden: event.target.checked ? layout.hidden.filter(hidden => hidden !== column.id) : [...layout.hidden, column.id] })} />{column.header || 'Actions'}</label>
        </li>;
        const ordinary = available.filter(column => !['compliance', 'risk', 'legal'].includes(column.section ?? ''));
        const groups = questionSections.map(([section, label]) => ({ section, label, columns: available.filter(column => column.section === section) })).filter(group => group.columns.length);
        return <div className="max-h-56 space-y-1 overflow-y-auto" role="list">
          {ordinary.length > 0 && <ul>{ordinary.map(renderColumn)}</ul>}
          {groups.map(group => columnTab === 'all' ? <details key={group.section} open={columnSearch.trim() ? true : undefined} className="rounded-sm border-t pt-1">
            <summary className="flex cursor-pointer list-none items-center justify-between rounded px-1 py-2 text-xs font-semibold text-foreground hover:bg-muted [&::-webkit-details-marker]:hidden"><span>{group.label}</span><span className="text-muted-foreground">{group.columns.length}</span></summary>
            <ul className="pb-1">{group.columns.map(renderColumn)}</ul>
          </details> : <section key={group.section} aria-label={group.label}><ul>{group.columns.map(renderColumn)}</ul></section>)}
          {!available.length && <p className="px-2 py-4 text-center text-sm text-muted-foreground">No matching columns.</p>}
        </div>;
      })()}
  </>;
  const layoutPicker = viewModes?.length ? <Popover>
    <PopoverTrigger asChild><Button variant="tertiary" size="xSmall" className="gap-1.5 px-2.5"><span className="text-muted-foreground">Layout</span><span className="font-medium text-foreground">{viewModes.find(mode => mode.id === activeViewMode)?.label ?? 'Table'}</span><ChevronDown className="size-4" /></Button></PopoverTrigger>
    <PopoverContent align="end" sideOffset={6} className="w-[min(23rem,calc(100vw-2rem))] p-3">
      <p className="mb-2 text-sm font-semibold">Layout</p>
      <div className="grid grid-cols-3 gap-1.5">
        {viewModes.map((mode) => <button key={mode.id} type="button" aria-pressed={activeViewMode === mode.id} onClick={() => { onViewModeChange?.(mode.id); if (mode.id !== 'table' && viewSettings) setViewSettingsOpen(true); }} className={`flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-sm border px-2 py-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeViewMode === mode.id ? 'border-primary bg-primary-soft text-foreground' : 'border-input bg-background text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
          <span aria-hidden className="[&>svg]:size-4">{mode.icon}</span><span>{mode.label}</span>
        </button>)}
      </div>
      {viewSettings && <Popover open={viewSettingsOpen} onOpenChange={setViewSettingsOpen}>
        <PopoverTrigger asChild><Button type="button" variant="ghost" size="xSmall" className="mt-2 h-8 w-full justify-between">{activeViewMode === 'board' ? 'Board settings' : activeViewMode === 'calendar' ? 'Calendar settings' : 'Timeline settings'}<ChevronRight className="size-4" /></Button></PopoverTrigger>
        <PopoverContent align="end" side="right" sideOffset={8} className="w-64 p-3">{viewSettings}</PopoverContent>
      </Popover>}
    </PopoverContent>
  </Popover> : null;
  const addColumnsPicker = <Popover><PopoverTrigger asChild><Button variant="tertiary" size="xSmall" className="gap-1.5 px-2.5"><Columns3 className="size-4" />Columns</Button></PopoverTrigger>
    <PopoverContent align="end" className="w-[min(44rem,calc(100vw-2rem))] p-3">{columnOptions}</PopoverContent>
  </Popover>;
  const columnCustomizer = <div className="flex flex-wrap items-center gap-1.5">{addColumnsPicker}{layoutPicker}</div>;
  const activeFilterEntries = columns.flatMap(column => {
    const filter = filters[column.id];
    if (!filter || excludedFilterChipIds.includes(column.id)) return [];
    const distinct = [...new Set(rows.map(row => {
      const value = column.filterValue ? column.filterValue(row) : column.sort?.(row);
      return value == null || value === '' ? '' : String(value);
    }))];
    if (filter.values && distinct.every(value => filter.values!.includes(value))) return [];
    const condition = filter.values
      ? `${column.header}: ${filter.values.length ? `${filter.values.map(value => value || '(Blanks)').slice(0, 2).join(', ')}${filter.values.length > 2 ? ` +${filter.values.length - 2}` : ''}` : '(none)'}`
      : `${column.header} ${filter.op ?? ''} ${filter.value ?? ''}${filter.second ? ` – ${filter.second}` : ''}`.trim();
    return [{ id: column.id, label: condition }];
  });
  const activeFilterChips = activeFilterEntries.length ? <div className="flex min-w-0 flex-wrap items-center gap-1.5" aria-label="Active column filters">
    {activeFilterEntries.map(entry => <span key={entry.id} className="inline-flex max-w-64 items-center gap-1 rounded-sm border bg-background px-2 py-1 text-xs text-foreground"><span className="truncate">{entry.label}</span><button type="button" aria-label={`Clear ${entry.label} filter`} className="rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => { setFilters(previous => { const next = { ...previous }; delete next[entry.id]; return next; }); setPage(1); }}><span aria-hidden>×</span></button></span>)}
    <button type="button" className="px-1.5 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline" onClick={() => { setFilters({}); setPage(1); }}>Clear all</button>
  </div> : null;
  const toolbarContent = typeof toolbar === 'function'
    ? toolbar(columnCustomizer, activeFilterChips)
    : <div className="flex items-center gap-1">{toolbar}{columnCustomizer}</div>;

  return <div className="min-w-0">
    <div className={typeof toolbar === 'function' ? 'mb-3 w-full' : 'mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground'}>
      {!hideTableMeta && <span>{sorted.length} records{layout.sort && ` · sorted by ${columns.find(c => c.id === layout.sort!.id)?.header} ${layout.sort.desc ? '↓' : '↑'}`} · drag headers to reorder</span>}
      {toolbarContent}
    </div>
    {customBody ?? <div className="overflow-x-auto rounded-sm border bg-card">
      <table className="w-full">
        <thead className="bg-muted/30"><tr>{visible.map(c => {
          const active = layout.sort?.id === c.id;
          return <th key={c.id} {...dragProps(c.id)} aria-sort={active ? (layout.sort!.desc ? 'descending' : 'ascending') : undefined} className={`${th} ${c.fixedRight ? '' : 'cursor-grab'} select-none whitespace-nowrap ${drag === c.id ? 'opacity-40' : ''}`}>
            <span className="inline-flex items-center uppercase">{c.sort ? <button type="button" onClick={() => toggleSort(c)} className={`inline-flex items-center gap-1 hover:text-foreground ${active ? 'text-foreground' : ''}`}>{c.header}{active ? (layout.sort!.desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />) : <ArrowUpDown className="size-3 opacity-40" />}</button> : c.header}
              {enableHeaderFilters && c.filterAction ? c.filterAction : enableHeaderFilters && c.headerMenu !== false && <ColumnMenu column={c} rows={rows} active={filters[c.id]} onFilter={filter => { setFilters(previous => { const next = { ...previous }; if (filter) next[c.id] = filter; else delete next[c.id]; return next; }); setPage(1); }} onSort={desc => { setLayout({ ...layout, sort: { id: c.id, desc } }); }} />}
            </span>
          </th>;
        })}</tr></thead>
        <tbody>{shown.map(r => <Fragment key={rowKey(r)}><tr tabIndex={onRowClick ? 0 : undefined} onClick={onRowClick ? e => { if ((e.target as HTMLElement).closest('button,a,input,select,textarea,[role="button"]')) return; onRowClick(r); } : undefined} onKeyDown={onRowClick ? (e: KeyboardEvent<HTMLTableRowElement>) => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRowOpen?.(r); } } : undefined} aria-label={onRowClick ? `Open ${rowKey(r)}` : undefined} className={`${rowClassName?.(r) ?? 'hover:bg-muted/40'} ${onRowClick ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary' : ''}`}>{visible.map(c => <td key={c.id} className={`${td} ${c.className ?? ''}`}>{c.cell(r)}</td>)}</tr>{renderExpandedRows?.(r, visible)}</Fragment>)}</tbody>
      </table>
      {!shown.length && <p className="p-10 text-center text-sm text-muted-foreground">{empty}</p>}
    </div>}
    {!customBody && pageSize && pages > 1 && <div className="mt-3 flex items-center justify-between text-sm"><span className="text-muted-foreground">Page {current} of {pages}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={current <= 1} onClick={() => setPage(current - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={current >= pages} onClick={() => setPage(current + 1)}>Next</Button></div></div>}
  </div>;
}
