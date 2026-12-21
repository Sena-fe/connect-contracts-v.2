import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowRight, CalendarDays, FileText, Search, Check, Pencil, Trash2, MoreHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/connect/primitives';
import { useRequests } from '@/components/connect/RequestContext';
import { usePersona } from '@/components/connect/PersonaContext';
import { rowsForPersona } from '@/lib/personas';
import { DEMO_AS_OF, repositoryRows, renewalNotice, completeObligation, nextObligation } from '@/data/contracts';
import { consumedPct } from '@/lib/outline-agreements';
import { pageHead } from '@/lib/meta';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { toast } from 'sonner';

type TrackingView = 'obligations' | 'olas' | 'contracts';
export const Route = createFileRoute('/obligations')({
  validateSearch: (search: Record<string, unknown>): { view?: TrackingView } => ({ view: search['view'] === 'olas' || search['view'] === 'contracts' ? search['view'] : 'obligations' }),
  head: pageHead('Obligations & dates', 'Track commitments, outline agreements and contract dates.'),
  component: ObligationsPage,
});

function ObligationsPage() {
  const ctx = useRequests();
  const { persona } = usePersona();
  const navigate = Route.useNavigate();
  const { view = 'obligations' } = Route.useSearch();
  const [query, setQuery] = useState('');
  const [justCompletedId, setJustCompletedId] = useState<string | null>(null);
  const contracts = rowsForPersona(persona, repositoryRows(ctx.drafts, ctx.approvals, ctx.signaturePackets, ctx.negotiations, ctx.repositoryRecords));
  const windowEnd = new Date(`${DEMO_AS_OF}T00:00:00Z`);
  windowEnd.setUTCMonth(windowEnd.getUTCMonth() + 6);
  const contractDates = contracts.flatMap(row => {
    if (!row.contract || !['Active', 'Renewal'].includes(row.stage)) return [];
    const notice = renewalNotice(row.contract);
    const date = notice.date !== 'No expiry' && notice.date >= DEMO_AS_OF && notice.date <= windowEnd.toISOString().slice(0, 10) ? notice.date : row.end >= DEMO_AS_OF && row.end <= windowEnd.toISOString().slice(0, 10) ? row.end : '';
    return date ? [{ row, date, event: notice.date === date && row.contract.autoRenew ? 'Notice deadline' : date === row.end ? 'Contract end date' : 'Renewal review' }] : [];
  });
  const visibleObligations = useMemo(() => ctx.obligations, [ctx.obligations]);
  const visibleOlas = ctx.outlineAgreements.filter(item => consumedPct(item) >= 90);
  const q = query.trim().toLocaleLowerCase();
  const search = (value: string) => !q || value.toLocaleLowerCase().includes(q);
  const tabs: { id: TrackingView; label: string; count: number }[] = [
    { id: 'obligations', label: 'Obligations', count: visibleObligations.length },
    { id: 'olas', label: 'OLAs', count: visibleOlas.length },
    { id: 'contracts', label: 'Contracts & dates', count: contractDates.length },
  ];
  return <div className="space-y-5">
    <PageHeader eyebrow="Operational tracking" title="Obligations & dates" description="Follow contract commitments, OLA consumption and upcoming contract dates in one place." />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Tracking category">
        {tabs.map(tab => <Button key={tab.id} type="button" role="tab" aria-selected={view === tab.id} variant={view === tab.id ? 'primary' : 'tertiary'} size="small" onClick={() => void navigate({ search: { view: tab.id } })}>{tab.label}<span className="ml-1 tabular-nums opacity-70">{tab.count}</span></Button>)}
      </div>
      <label className="relative w-full sm:w-64"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input aria-label="Search tracking items" placeholder="Search" value={query} onChange={event => setQuery(event.currentTarget.value)} className="pl-9" /></label>
    </div>

    {view === 'obligations' && <Card orientation="vertical" hasBorder className="overflow-hidden"><CardContent className="p-0"><div className="grid grid-cols-[minmax(10rem,1fr)_minmax(8rem,1fr)_minmax(7rem,auto)_minmax(7rem,auto)_auto] gap-3 border-b bg-muted/40 px-4 py-2 text-xs font-semibold text-muted-foreground"><span>Commitment</span><span>Contract · supplier</span><span>Occurrence date</span><span>Status</span><span>Actions</span></div>{visibleObligations.filter(item => search(`${item.type} ${item.detail} ${item.contract.title} ${item.contract.supplier} ${item.owner}`)).length ? visibleObligations.filter(item => search(`${item.type} ${item.detail} ${item.contract.title} ${item.contract.supplier} ${item.owner}`)).sort((a,b)=>a.due.localeCompare(b.due)).map(item => {
      const next = visibleObligations.find(record => record.parentId === item.id);
      const complete = () => {
        const updated = completeObligation(item);
        const nextOccurrence = nextObligation(updated, visibleObligations.filter(record => record.id !== item.id));
        ctx.saveTrackedObligation(updated);
        setJustCompletedId(item.id);
        window.setTimeout(() => setJustCompletedId(current => current === item.id ? null : current), 900);
        toast.success(nextOccurrence ? `Occurrence marked done · Next due ${nextOccurrence.due}` : 'Occurrence marked done');
      };
      return <div key={item.id} className="grid grid-cols-[minmax(10rem,1fr)_minmax(8rem,1fr)_minmax(7rem,auto)_minmax(7rem,auto)_auto] items-center gap-3 border-b px-4 py-3 text-sm last:border-b-0">
        <Link to="/repository/$id" params={{ id: item.contract.id }} search={{ tab: 'obligations', obligationId: item.id }} className="min-w-0 rounded-sm text-inherit hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="block truncate font-medium">{item.type}</span>
          <span className="mt-0.5 block line-clamp-2 text-xs leading-4 text-foreground/80">{item.detail || 'Contract commitment'}</span>
          <span className="mt-1 block truncate text-[11px] font-medium text-muted-foreground">{item.clauseRef ? `Clause: ${item.clauseRef}` : 'Standalone commitment'} · {item.frequency}</span>
          {item.completed && <span className="mt-2 flex flex-wrap items-center gap-2"><span className={`inline-flex items-center gap-1 rounded-full bg-favorable/10 px-2 py-0.5 text-[11px] font-semibold text-favorable ${justCompletedId === item.id ? 'obligation-done-check' : ''}`}><Check className="size-3"/>Occurrence done</span>{next && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">Next · {next.due}</span>}</span>}
        </Link>
        <Link to="/repository/$id" params={{ id: item.contract.id }} search={{ tab: 'obligations', obligationId: item.id }} className="min-w-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="block truncate">{item.contract.title}</span><span className="block truncate text-xs text-muted-foreground">{item.contract.supplier}</span></Link>
        <span className="text-xs tabular-nums"><span className="block text-[10px] text-muted-foreground">{item.completed ? 'Completed' : 'Due'}</span><time>{item.completed || item.due}</time></span>
        <span className={`text-xs font-medium ${item.status === 'Overdue' ? 'text-destructive' : 'text-muted-foreground'}`}>{item.status}</span>
        <div className="flex items-center gap-1">
          <HoverCard openDelay={160}><HoverCardTrigger asChild><button type="button" aria-label={`Actions for ${item.type}`} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><MoreHorizontal className="size-4"/></button></HoverCardTrigger><HoverCardContent align="end" side="left" className="w-60 space-y-1 p-2"><p className="px-2 py-1 text-xs font-semibold text-muted-foreground">This occurrence · due {item.due}</p>{!item.completed && !item.cancelledAt && !item.pausedAt && <Button type="button" variant="ghost" size="small" className="w-full justify-start" onClick={complete}><Check className="size-4"/>Mark this occurrence done</Button>}{!item.completed && !item.cancelledAt && <Button type="button" variant="ghost" size="small" className="w-full justify-start" asChild><Link to="/repository/$id" params={{ id: item.contract.id }} search={{ tab: 'obligations', obligationId: item.id, editObligation: item.id }}><Pencil className="size-4"/>Edit in contract</Link></Button>}</HoverCardContent></HoverCard>
          <Button type="button" size="sm" variant="tertiary" aria-label={`Delete ${item.type}`} onClick={() => { if (window.confirm('Delete this obligation and all future occurrences in its series?')) ctx.deleteTrackedObligation(item.id); }}><Trash2 className="size-4"/></Button>
        </div>
      </div>;
    }) : <p className="px-4 py-10 text-center text-sm text-muted-foreground">No obligations match this search.</p>}</CardContent></Card>}

    {view === 'olas' && <Card orientation="vertical" hasBorder className="overflow-hidden"><CardContent className="p-0">{visibleOlas.filter(item => search(`${item.id} ${item.supplier} ${item.description} ${item.category}`)).map(item => <Link key={item.id} to="/outline-agreements/$id" params={{ id: item.id }} className="flex items-center gap-3 border-b px-4 py-3 last:border-b-0 hover:bg-muted/30"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><FileText className="size-4"/></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{item.supplier} · OLA {item.id}</span><span className="block truncate text-xs text-muted-foreground">{item.description || item.category} · ends {item.end}</span></span><span className="shrink-0 text-sm font-semibold tabular-nums">{consumedPct(item)}% consumed</span><ArrowRight className="size-4 text-muted-foreground"/></Link>)}{!visibleOlas.length && <p className="px-4 py-10 text-center text-sm text-muted-foreground">No outline agreements found.</p>}</CardContent></Card>}

    {view === 'contracts' && <Card orientation="vertical" hasBorder className="overflow-hidden"><CardContent className="p-0">{contractDates.filter(({row,event}) => search(`${row.title} ${row.supplier} ${row.owner} ${event} ${row.end}`)).sort((a,b)=>a.date.localeCompare(b.date)).map(({row,date,event}) => <Link key={row.id} to="/repository/$id" params={{ id: row.id }} className="flex items-center gap-3 border-b px-4 py-3 last:border-b-0 hover:bg-muted/30"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><CalendarDays className="size-4"/></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{row.title}</span><span className="block truncate text-xs text-muted-foreground">{row.supplier} · {row.type}</span></span><span className="shrink-0 text-right"><span className="block text-xs text-muted-foreground">{event}</span><time className="text-sm tabular-nums">{date}</time></span><ArrowRight className="size-4 text-muted-foreground"/></Link>)}{!contractDates.some(({row,event}) => search(`${row.title} ${row.supplier} ${row.owner} ${event} ${row.end}`)) && <p className="px-4 py-10 text-center text-sm text-muted-foreground">No contract dates in the next six months match this search.</p>}</CardContent></Card>}
  </div>;
}
