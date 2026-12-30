import { Link } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, ChartNoAxesCombined, Check, FilePlus2, LayoutGrid, ListFilter, MoreHorizontal, PenLine, Pencil, Sparkles, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Tag } from '@/components/ui/tag';
import { Card, CardContent } from '@/components/ui/card';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { NativeSelect } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { PillFilterGroup } from '@/components/ui/pill-filter-group';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { MilestoneDateTile, UpcomingMilestonesCard, type UpcomingMilestone } from '@/components/connect/UpcomingMilestonesCard';
import { Heading, HeadingActions, HeadingContent, HeadingDescription, HeadingTitle } from '@/components/ui/heading';
import { useRequests } from '@/components/connect/RequestContext';
import { CreateContractMenu } from '@/components/connect/CreateContractMenu';
import { TreeMultiSelect } from '@/components/connect/TreeMultiSelect';
import { CONTRACT_CATEGORY_GROUPS, CONTRACT_ZONE_GROUPS, matchesContractCategorySelection, matchesContractZoneSelection } from '@/data/contract-setup-options';
import { CONTRACTS, CONTRACT_TYPES, DEMO_AS_OF, completeObligation, nextObligation, newObligation, repositoryRows, consoleReport, renewalNotice, type ApprovalRecord, type ContractType, type ObligationRecord, type SignaturePacket } from '@/data/contracts';
import { consumedPct, released as releasedOlaValue } from '@/lib/outline-agreements';
import { CONTRACT_LIFECYCLE_STAGES, lifecyclePortfolioSummary, type ContractLifecycleTracking } from '@/lib/contract-lifecycle';
import { PortfolioAnalytics } from '@/components/connect/PortfolioAnalytics';
import { CreateObligationDialog } from '@/components/connect/workspaces/CreateObligationDialog';
import { toast } from 'sonner';

export type WorkItem = {
  id: string; title: string; supplier: string; detail: string; href: string; label: string; contractId?: string; tone?: 'warning' | 'neutral'; supplierFirst?: boolean; eventDate?: string; eventTitle?: string;
  progress?: { summary: string; status: string; statusTone: 'warning' | 'neutral' | 'danger'; steps: { id: string; label: string; state: 'done' | 'waiting' | 'attention' | 'danger' }[] };
};

const DRAFT_EMPTY_STATES = [
  { title: 'No drafts. No plot twists.', body: 'For once, nothing is waiting on a redline. Your next agreement can start right here.', action: 'Start a draft' },
  { title: 'The draft desk is spotless.', body: 'No half-finished contracts are hiding in here. When procurement calls, you know where to start.', action: 'Start a draft' },
  { title: 'All quiet on the contract front.', body: 'No drafts need rescuing today. Start one when the next agreement lands on your desk.', action: 'Start a draft' },
];

function WorkProgress({ summary, status, statusTone, steps }: NonNullable<WorkItem['progress']>) {
  const tagTone = statusTone === 'warning' ? 'warning' : statusTone === 'danger' ? 'danger' : 'neutral';
  const stateClasses = { done: 'bg-favorable', waiting: 'bg-muted-foreground/40', attention: 'bg-primary', danger: 'bg-destructive' };
  const accessibleSteps = steps.map(step => `${step.label}: ${step.state === 'done' ? 'complete' : step.state === 'waiting' ? 'pending' : step.state === 'attention' ? 'in progress' : 'declined'}`).join('; ');

  return <div className="mt-1 flex flex-wrap items-center gap-inline text-support">
    <span className="inline-flex items-center gap-1" role="img" aria-label={`${summary}. ${accessibleSteps}`}>
      {steps.map(step => <span key={step.id} title={`${step.label} · ${step.state === 'done' ? 'Complete' : step.state === 'waiting' ? 'Pending' : step.state === 'attention' ? 'In progress' : 'Declined'}`} className={`size-2 rounded-full ${stateClasses[step.state]}`} />)}
    </span>
    <span className="tabular-nums text-muted-foreground">{summary}</span>
    <Tag appearance="outline" size="small" tone={tagTone}>{status}</Tag>
  </div>;
}

function DraftsEmptyState() {
  const [choice, setChoice] = useState(0);
  useEffect(() => {
    try {
      const key = 'connect-contracts:drafts-empty-state:v1';
      const saved = sessionStorage.getItem(key);
      if (saved !== null && Number.isInteger(Number(saved)) && Number(saved) >= 0 && Number(saved) < DRAFT_EMPTY_STATES.length) {
        setChoice(Number(saved));
      } else {
        const next = Math.floor(Math.random() * DRAFT_EMPTY_STATES.length);
        sessionStorage.setItem(key, String(next));
        setChoice(next);
      }
    } catch { setChoice(Math.floor(Math.random() * DRAFT_EMPTY_STATES.length)); }
  }, []);
  const message = DRAFT_EMPTY_STATES[choice] ?? DRAFT_EMPTY_STATES[0]!;
  return <div className="flex min-h-40 items-center gap-5 px-5 py-7 sm:gap-6">
    <span aria-hidden="true" className="relative grid size-16 shrink-0 place-items-center rounded-2xl bg-primary-soft text-foreground sm:size-20">
      <FilePlus2 className="size-8 sm:size-9" strokeWidth={1.6} />
      <Sparkles className="absolute -right-1 -top-1 size-5 rounded-full bg-card p-0.5 text-foreground" />
    </span>
    <div className="min-w-0">
      <p className="text-sm font-semibold">{message.title}</p>
      <p className="mt-1 max-w-sm text-sm leading-5 text-muted-foreground">{message.body}</p>
      <CreateContractMenu label={message.action} size="xSmall" variant="secondary" className="mt-4 shadow-none" />
    </div>
  </div>;
}

function WorkEmptyState({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return <div className="flex min-h-36 items-center gap-content px-content py-section">
    <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary-soft text-foreground">
      <Icon className="size-7" strokeWidth={1.7} />
    </span>
    <div className="min-w-0">
      <p className="text-body font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-body leading-5 text-muted-foreground">{body}</p>
    </div>
  </div>;
}

export function WorkSection({ title, description, icon: Icon, items, empty, emptyState, href, linkLabel, presentation }: {
  title: string; description?: string; icon?: LucideIcon; items: WorkItem[]; empty: string; emptyState?: { icon: LucideIcon; title: string; body: string }; href?: string; linkLabel?: string; presentation?: 'list' | 'milestones';
}) {
  const visibleItems = items.slice(0, href ? 4 : items.length);
  if (presentation === 'milestones') {
    const milestones: UpcomingMilestone[] = visibleItems.flatMap(item => item.eventDate ? [{
      id: item.id,
      date: item.eventDate,
      title: item.eventTitle ?? item.title,
      description: `${item.title} · ${item.supplier}`,
      status: item.label,
      ...(item.href ? { href: item.href } : {}),
    }] : []);
    return <section className="min-w-0" aria-label={title}>
      <SectionHeading title={title} count={items.length} {...(href ? { href } : {})} {...(linkLabel ? { linkLabel } : {})} />
      {description && <p className="mb-2 text-xs text-muted-foreground">{description}</p>}
      <UpcomingMilestonesCard items={milestones} showTitle={false} emptyMessage={empty} />
    </section>;
  }

  return <section className="min-w-0" aria-label={title}>
    <SectionHeading title={title} count={items.length} {...(href ? { href } : {})} {...(linkLabel ? { linkLabel } : {})} />
    {description && <p className="mb-2 text-xs text-muted-foreground">{description}</p>}
    <Card orientation="vertical" hasBorder className="min-w-0 overflow-hidden border-border/60 bg-card">
      <CardContent className="p-0">
        {items.length ? <ul className="min-w-0">{visibleItems.map(item => <li key={item.id} className="border-b border-border/60 last:border-b-0">
        <Link to={item.href as never} className="group mx-1 my-1 flex min-w-0 items-center gap-control rounded-sm border border-transparent px-content py-row transition-colors hover:border-primary hover:bg-primary-soft focus-visible:border-primary focus-visible:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {Icon && <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${item.tone === 'warning' ? 'bg-primary-soft text-foreground' : 'bg-muted text-muted-foreground'}`} aria-hidden="true"><Icon className="size-4" /></span>}
          <span className="min-w-0 flex-1"><span className="block truncate text-body font-semibold">{item.title}</span><span className="mt-0.5 block truncate text-body text-muted-foreground">{item.supplier}{item.detail ? ` · ${item.detail}` : ''}</span>{item.progress && <WorkProgress {...item.progress} />}</span>
          <span className={`shrink-0 text-support font-medium ${item.tone === 'warning' ? 'text-foreground' : 'text-muted-foreground'}`}>{item.label}</span>
          <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>
      </li>)}</ul> : title === 'Your Drafts' ? <DraftsEmptyState /> : emptyState ? <WorkEmptyState {...emptyState} /> : <p className="px-content py-section text-body text-muted-foreground">{empty}</p>}
      </CardContent>
    </Card>
  </section>;
}

function SectionHeading({ title, count, href, linkLabel }: { title: string; count: number; href?: string | undefined; linkLabel?: string | undefined }) {
  return <header className="flex min-h-10 items-center justify-between gap-3 pb-2">
    <div className="flex min-w-0 items-center gap-inline"><h2 className="font-heading text-section-title tracking-tight">{title}</h2><span className="shrink-0 text-support tabular-nums text-muted-foreground">{count} items</span></div>
    {href && linkLabel && <Button asChild variant="ghost" size="xSmall" className="shrink-0 shadow-none"><Link to={href as never}>{linkLabel}<ArrowRight data-icon="inline-end" /></Link></Button>}
  </header>;
}

type HomeEventKind = 'obligation' | 'renewal' | 'notice' | 'signature';
type HomeEvent = { id: string; title: string; supplier: string; date: string; label: string; href: string; kind: HomeEventKind; detail?: string; obligationId?: string };
type TimelineEventFilter = 'obligations' | 'renewals' | 'notice' | 'signatures';
const DEFAULT_TIMELINE_FILTERS: TimelineEventFilter[] = ['obligations', 'renewals', 'notice', 'signatures'];
function matchesTimelineFilter(kind: string, filter: TimelineEventFilter) {
  if (filter === 'obligations') return kind === 'obligation';
  if (filter === 'renewals') return kind === 'renewal' || kind === 'contract-end' || kind === 'ola-end';
  if (filter === 'notice') return kind === 'notice';
  return kind === 'signature';
}
function TimelineEventFilters({ events, value, onChange }: { events: { kind: string }[]; value: TimelineEventFilter[]; onChange: (next: TimelineEventFilter[]) => void }) {
  const counts: Record<TimelineEventFilter, number> = {
    obligations: events.filter(event => matchesTimelineFilter(event.kind, 'obligations')).length,
    renewals: events.filter(event => matchesTimelineFilter(event.kind, 'renewals')).length,
    notice: events.filter(event => matchesTimelineFilter(event.kind, 'notice')).length,
    signatures: events.filter(event => matchesTimelineFilter(event.kind, 'signatures')).length,
  };
  return <div className="flex flex-wrap items-center gap-2"><span className="shrink-0 text-xs font-medium text-muted-foreground">Showing</span><PillFilterGroup<TimelineEventFilter> selectionMode="multiple" values={value} onValuesChange={onChange} ariaLabel="Filter timeline events" size="small" options={[
    { value: 'obligations', label: `Obligations (${counts.obligations})` },
    { value: 'renewals', label: `Renewals (${counts.renewals})` },
    { value: 'notice', label: `Notice deadlines (${counts.notice})` },
    { value: 'signatures', label: `Signature dates (${counts.signatures})` },
  ]} /></div>;
}
const formatOlaValue = (amount: number, currency: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(amount);
const HOME_CONTRACT_TYPE_GROUPS = [{ id: 'contract-types', label: 'Contract type', items: CONTRACT_TYPES.map(type => ({ id: type, label: type })) }];
const HOME_STAGE_ORDER = ['Drafting', 'Redlining', 'On DAG', 'On Signature', 'Active', 'Expired', 'Archived'] as const;
type HomeView = 'overview' | 'analytics' | 'obligations';

function ObligationQuickActions({ obligation, onEdit, onCompleted }: { obligation: ObligationRecord; onEdit?: boolean; onCompleted?: (nextDue?: string) => void }) {
  const ctx = useRequests();
  const complete = () => {
    const updated = completeObligation(obligation);
    const next = nextObligation(updated, ctx.obligations.filter(item => item.id !== obligation.id));
    ctx.saveTrackedObligation(updated);
    onCompleted?.(next?.due);
    toast.success(next ? `Occurrence marked done · Next due ${next.due}` : 'Occurrence marked done');
  };
  return <HoverCard openDelay={180} closeDelay={120}>
    <HoverCardTrigger asChild><button type="button" aria-label={`Actions for ${obligation.type}`} className="grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><MoreHorizontal className="size-4"/></button></HoverCardTrigger>
    <HoverCardContent align="end" side="left" className="w-60 p-2">
      <p className="px-2 py-1 text-xs font-semibold text-muted-foreground">This occurrence · due {obligation.due}</p>
      {!obligation.completed && !obligation.cancelledAt && !obligation.pausedAt && <Button type="button" variant="ghost" size="small" className="w-full justify-start" onClick={complete}><Check className="size-4"/>Mark this occurrence done</Button>}
      <Button type="button" variant="ghost" size="small" className="w-full justify-start" asChild><Link to="/repository/$id" params={{id:obligation.contract.id}} search={{tab:'obligations',obligationId:obligation.id,...(onEdit?{editObligation:obligation.id}:{})}}><Pencil className="size-4"/>{onEdit?'Edit obligation':'Open obligation'}</Link></Button>
    </HoverCardContent>
  </HoverCard>;
}

function UpcomingEventQuickActions({ event }: { event: HomeEvent }) {
  const label = event.kind === 'renewal' || event.kind === 'notice' ? 'Open contract dates' : event.kind === 'obligation' ? 'Open obligation' : 'Open signature details';
  return <HoverCard openDelay={180} closeDelay={120}>
    <HoverCardTrigger asChild><button type="button" aria-label={`Actions for ${event.title}`} className="grid size-8 place-items-center rounded-md bg-background/90 text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><MoreHorizontal className="size-4"/></button></HoverCardTrigger>
    <HoverCardContent align="end" side="left" className="w-56 p-2"><Button type="button" variant="ghost" size="small" className="w-full justify-start" asChild><Link to={event.href as never}><ArrowRight className="size-4"/>{label}</Link></Button></HoverCardContent>
  </HoverCard>;
}

function HomeViewNavigation({ value, onChange }: { value: HomeView; onChange: (view: HomeView) => void }) {
  const items: { id: HomeView; label: string; icon: LucideIcon }[] = [
    { id: 'overview', label: 'Process Overview', icon: LayoutGrid },
    { id: 'obligations', label: 'Obligations', icon: CalendarDays },
    { id: 'analytics', label: 'Analytics', icon: ChartNoAxesCombined },
  ];
  return <nav aria-label="My Work views" className="-mx-1 overflow-x-auto border-b px-1">
    <ol className="flex h-11 min-w-max items-stretch gap-5 sm:gap-6">
      {items.map(item => {
        const active = item.id === value;
        return <li key={item.id} className="flex shrink-0">
          <button id={`my-work-tab-${item.id}`} type="button" aria-current={active ? 'page' : undefined} onClick={() => onChange(item.id)} className={`relative flex items-center gap-2 border-b-[3px] px-1 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${active ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
            <item.icon className="size-4 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap text-[13px] font-medium">{item.label}</span>
          </button>
        </li>;
      })}
    </ol>
  </nav>;
}

type RenewalTimelineEvent = { id: string; title: string; supplier: string; date: string; kind: 'notice' | 'renewal' | 'contract-end' | 'ola-end' | 'obligation' | 'signature'; href: string };

function SixMonthRenewalTimeline({ events, filters, onFiltersChange }: { events: RenewalTimelineEvent[]; filters: TimelineEventFilter[]; onFiltersChange: (next: TimelineEventFilter[]) => void }) {
  const start = new Date(`${DEMO_AS_OF}T00:00:00Z`);
  const [monthCount, setMonthCount] = useState(6);
  const scrollRef = useRef<HTMLDivElement>(null);
  const loaderRef = useRef<HTMLDivElement>(null);
  const months = Array.from({ length: monthCount }, (_, index) => new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + index, 1)));
  const monthKey = (date: Date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  const labels = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const visibleEvents = events.filter(event => filters.some(filter => matchesTimelineFilter(event.kind, filter)));
  useEffect(() => {
    const root = scrollRef.current;
    const target = loaderRef.current;
    if (!root || !target) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setMonthCount(count => count + 6);
    }, { root, rootMargin: '0px 240px 0px 0px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [monthCount]);
  return <section aria-labelledby="renewal-timeline-title" className="space-y-3">
    <header className="flex flex-wrap items-end justify-between gap-2"><div><h2 id="renewal-timeline-title" className="font-heading text-section-title font-semibold">Timeline</h2><p className="mt-1 text-sm text-muted-foreground">Scroll right to load more months.</p></div><TimelineEventFilters events={events} value={filters} onChange={onFiltersChange}/></header>
    <div ref={scrollRef} className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3" aria-label="Upcoming obligations and renewal timeline">
      {months.map(month => {
        const items = visibleEvents.filter(event => event.date.slice(0, 7) === monthKey(month)).sort((a, b) => a.date.localeCompare(b.date));
        return <Card key={monthKey(month)} orientation="vertical" hasBorder className="w-[min(82vw,20rem)] min-w-[min(82vw,20rem)] snap-start">
          <div className="border-b px-4 py-3"><h3 className="text-sm font-semibold">{labels.format(month)}</h3><p className="mt-0.5 text-xs text-muted-foreground">{items.length} {items.length === 1 ? 'event' : 'events'}</p></div>
          <CardContent className="p-0">
            {items.length ? <ul className="divide-y">{items.map(event => <li key={event.id}><Link to={event.href as never} className="flex min-w-0 items-start gap-3 px-4 py-3 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><MilestoneDateTile date={event.date} compact/><span className="min-w-0 flex-1 pt-0.5"><span className="block truncate text-sm font-medium">{event.title}</span><span className="mt-0.5 block truncate text-xs text-muted-foreground">{event.supplier}</span></span></Link></li>)}</ul> : <p className="px-4 py-5 text-sm text-muted-foreground">No tracked dates this month.</p>}
          </CardContent>
        </Card>;
      })}
      <div ref={loaderRef} aria-label="Load more months" className="grid w-12 min-w-12 place-items-center text-xs text-muted-foreground"><span className="animate-pulse">Loading</span></div>
    </div>
  </section>;
}

function homeStatus(row: ReturnType<typeof repositoryRows>[number], archived: boolean) {
  if (archived) return 'Archived';
  if (row.stage === 'Authoring') return 'Drafting';
  if (row.stage === 'Negotiation') return 'Redlining';
  if (row.stage === 'Approval') return 'On DAG';
  if (row.stage === 'Signature') return 'On Signature';
  if (row.stage === 'Active' || row.stage === 'Renewal') return 'Active';
  if (row.stage === 'Expired' || row.stage === 'Terminated') return 'Expired';
  return 'Archived';
}

function HomeFilters({ category, zone, contractType, supplier, owner, status, startDate, endDate, owners, onCategory, onZone, onType, onSupplier, onOwner, onStatus, onStartDate, onEndDate, onClear, trailing }: {
  category: string[]; zone: string[]; contractType: ContractType | 'All'; supplier: string; owner: string; status: string; startDate: string; endDate: string;
  owners: string[];
  onCategory: (value: string[]) => void; onZone: (value: string[]) => void; onType: (value: ContractType | 'All') => void;
  onSupplier: (value: string) => void; onOwner: (value: string) => void; onStatus: (value: string) => void; onStartDate: (value: string) => void; onEndDate: (value: string) => void; onClear: () => void; trailing?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const hasFilters = Boolean(category.length || zone.length || contractType !== 'All' || supplier || owner !== 'All' || status !== 'All' || startDate || endDate);
  const clear = () => { onClear(); };
  return <div className="flex flex-wrap items-center gap-2" aria-label="Filter the overview">
    <div className="w-52 max-w-full"><TreeMultiSelect label="Category & subcategory" emptyLabel="All categories" fieldSize="small" triggerClassName="h-9" showLabelInTrigger={false} groups={CONTRACT_CATEGORY_GROUPS} value={category} onApply={onCategory} /></div>
    <div className="w-40 max-w-full"><TreeMultiSelect label="Zone & country" emptyLabel="All zones" fieldSize="small" triggerClassName="h-9" showLabelInTrigger={false} groups={CONTRACT_ZONE_GROUPS} value={zone} onApply={onZone} /></div>
    <div className="w-40 max-w-full"><TreeMultiSelect label="Contract type" emptyLabel="All contract types" fieldSize="small" triggerClassName="h-9" showLabelInTrigger={false} groups={HOME_CONTRACT_TYPE_GROUPS} value={contractType === 'All' ? [] : [`item:contract-types:${contractType}`]} onApply={selection => onType((selection[0]?.replace('item:contract-types:', '') as ContractType | undefined) ?? 'All')} singleItemSelection allowGroupSelection={false} showGroupLabels={false} /></div>
    <Button type="button" variant={hasFilters ? 'secondary' : 'tertiary'} size="small" className="h-9 shadow-none" onClick={() => setOpen(true)}><ListFilter className="size-4" />All Filters{hasFilters && <span className="ml-1 tabular-nums">({[category.length > 0, zone.length > 0, contractType !== 'All', Boolean(supplier), owner !== 'All', status !== 'All', Boolean(startDate || endDate)].filter(Boolean).length})</span>}</Button>
    {hasFilters && <Button type="button" variant="ghost" size="xSmall" className="h-9 px-2 text-muted-foreground" onClick={clear}>Clear filters</Button>}
    {trailing}
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b pb-4 pr-8 text-left"><SheetTitle>All filters</SheetTitle><SheetDescription>Choose which contracts and commitments to include.</SheetDescription></SheetHeader>
        <div className="space-y-5 py-5">
          <div className="grid gap-3 sm:grid-cols-2"><TreeMultiSelect label="Category & subcategory" emptyLabel="All categories" groups={CONTRACT_CATEGORY_GROUPS} value={category} onApply={onCategory} /><TreeMultiSelect label="Zone & country" emptyLabel="All zones" groups={CONTRACT_ZONE_GROUPS} value={zone} onApply={onZone} /><div className="sm:col-span-2"><TreeMultiSelect label="Contract type" emptyLabel="All contract types" groups={HOME_CONTRACT_TYPE_GROUPS} value={contractType === 'All' ? [] : [`item:contract-types:${contractType}`]} onApply={selection => onType((selection[0]?.replace('item:contract-types:', '') as ContractType | undefined) ?? 'All')} singleItemSelection allowGroupSelection={false} showGroupLabels={false} /></div></div>
          <label className="grid gap-1.5 text-sm font-medium">Supplier<Input type="search" value={supplier} onChange={event => onSupplier(event.target.value)} placeholder="Search supplier name" /></label>
          <label className="grid gap-1.5 text-sm font-medium">Owner<NativeSelect value={owner} onChange={event => onOwner(event.currentTarget.value)}><option value="All">All owners</option>{owners.map(name => <option key={name} value={name}>{name}</option>)}</NativeSelect></label>
          <label className="grid gap-1.5 text-sm font-medium">Contract stage<NativeSelect value={status} onChange={event => onStatus(event.currentTarget.value)}><option value="All">All stages</option>{HOME_STAGE_ORDER.map(stage => <option key={stage} value={stage}>{stage}</option>)}</NativeSelect></label>
          <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-2 text-sm font-medium">Contract dates</legend><label className="grid gap-1.5 text-xs font-medium text-muted-foreground">Start date from<Input type="date" value={startDate} onChange={event => onStartDate(event.target.value)} /></label><label className="grid gap-1.5 text-xs font-medium text-muted-foreground">End date through<Input type="date" value={endDate} onChange={event => onEndDate(event.target.value)} /></label></fieldset>
        </div>
        <div className="sticky bottom-0 flex justify-between gap-2 border-t bg-background py-3"><Button type="button" variant="tertiary" onClick={clear}>Clear all</Button><Button type="button" onClick={() => setOpen(false)}>Apply filters</Button></div>
      </SheetContent>
    </Sheet>
  </div>;
}

function UpcomingTimelinePreview({ events, filters, onFiltersChange, onOpenTimeline }: { events: HomeEvent[]; filters: TimelineEventFilter[]; onFiltersChange: (next: TimelineEventFilter[]) => void; onOpenTimeline: () => void }) {
  const ctx = useRequests();
  const start = new Date(`${DEMO_AS_OF}T00:00:00Z`);
  const months = Array.from({ length: 3 }, (_, index) => new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + index, 1)));
  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
  const visibleEvents = events.filter(event => filters.some(filter => matchesTimelineFilter(event.kind, filter)));
  return <Card orientation="vertical" hasBorder className="h-full min-w-0 overflow-hidden border-border bg-card">
    <header className="flex items-center justify-between gap-2 border-b px-3 py-2.5 sm:px-4"><div className="flex min-w-0 items-center gap-2"><CalendarDays className="size-4 shrink-0 text-muted-foreground"/><h2 className="truncate font-heading text-section-title font-semibold">Upcoming Timeline</h2></div><Button type="button" variant="tertiary" size="xSmall" className="shrink-0 shadow-none" onClick={onOpenTimeline}>Full timeline<ArrowRight data-icon="inline-end" /></Button></header>
    <div className="border-b px-3 py-2 sm:px-4"><TimelineEventFilters events={events} value={filters} onChange={onFiltersChange}/></div>
    <div className="relative flex-1 p-2.5 sm:p-3">
      <div className="grid grid-cols-3 gap-2">
        {months.map(month => {
          const key = `${month.getUTCFullYear()}-${String(month.getUTCMonth() + 1).padStart(2, '0')}`;
          const monthEvents = visibleEvents.filter(event => event.date.slice(0, 7) === key).sort((a, b) => a.date.localeCompare(b.date));
          const visibleMonthEvents = monthEvents.slice(0, 2);
          return <section key={key} aria-label={new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(month)} className="min-w-0 rounded-md bg-muted/30 p-2">
            <h3 className="mb-1.5 truncate text-xs font-semibold">{monthLabel.format(month)} <span className="font-normal text-muted-foreground">{month.getUTCFullYear()}</span></h3>
            {visibleMonthEvents.length ? <ul className="space-y-1">{visibleMonthEvents.map(event => { const obligation = event.kind === 'obligation' && event.obligationId ? ctx.obligations.find(item => item.id === event.obligationId) : undefined; return <li key={event.id} className="group relative min-w-0 rounded-sm px-1.5 py-1 pr-7 hover:bg-background/80">
              <Link to={event.href as never} className="flex min-w-0 items-start gap-1.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="hidden sm:block"><MilestoneDateTile date={event.date} compact/></span><span className="min-w-0 flex-1 py-0.5"><span className="block truncate text-[11px] font-medium leading-4" title={event.title}>{event.title}</span><span className="mt-0.5 block truncate text-[10px] leading-3 text-muted-foreground sm:hidden">{event.date.slice(8, 10)} · {event.supplier}</span><span className="mt-0.5 hidden truncate text-[10px] leading-3 text-muted-foreground sm:block" title={event.supplier}>{event.supplier}</span></span></Link>
              <span className="absolute right-0.5 top-1/2 -translate-y-1/2">{obligation ? <ObligationQuickActions obligation={obligation} /> : <UpcomingEventQuickActions event={event} />}</span>
            </li>; })}</ul> : <p className="py-2 text-[10px] text-muted-foreground">No dates</p>}
            {monthEvents.length > 2 && <button type="button" onClick={onOpenTimeline} className="mt-1 inline-flex items-center gap-1 rounded-sm px-1.5 py-1 text-[10px] font-medium text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">+{monthEvents.length - 2} more<ArrowRight className="size-3" aria-hidden="true"/><span className="sr-only">Open the full timeline for {monthLabel.format(month)}</span></button>}
          </section>;
        })}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-card/70 to-transparent" aria-hidden="true" />
    </div>
  </Card>;
}

function OlaConsumptionPreview({ agreements, onViewAll }: { agreements: ReturnType<typeof useRequests>['outlineAgreements']; onViewAll: () => void }) {
  const nestedOla = agreements.find(agreement => Boolean(CONTRACTS.find(contract => contract.id === agreement.contractId)?.parentId));
  const ranked = [...agreements].sort((a, b) => consumedPct(b) - consumedPct(a));
  const rows = nestedOla ? [nestedOla, ...ranked.filter(agreement => agreement.id !== nestedOla.id)].slice(0, 3) : ranked.slice(0, 3);
  return <Card orientation="vertical" hasBorder className="h-full min-w-0 overflow-hidden border-border bg-card">
    <header className="flex items-center justify-between gap-2 border-b px-3 py-2.5 sm:px-4"><div className="min-w-0"><h2 className="truncate font-heading text-section-title font-semibold">Outline Agreement Consumption</h2><p className="mt-0.5 text-[11px] text-muted-foreground">Closest to the agreed limit</p></div><Button type="button" variant="tertiary" size="xSmall" className="shrink-0 shadow-none" onClick={onViewAll}>All OLAs<ArrowRight data-icon="inline-end" /></Button></header>
    <ul className="divide-y px-3">{rows.length ? rows.map((agreement, index) => { const pct = consumedPct(agreement); const released = releasedOlaValue(agreement); const subAgreement = CONTRACTS.find(contract => contract.id === agreement.contractId); const parent = subAgreement?.parentId ? CONTRACTS.find(contract => contract.id === subAgreement.parentId) : undefined; return <li key={agreement.id} className={`py-2 ${index > 1 ? 'hidden sm:list-item' : ''}`}><Link to="/outline-agreements/$id" params={{ id: agreement.id }} className="block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="flex min-w-0 items-center justify-between gap-2"><span className="truncate text-xs font-medium">{agreement.supplier}</span><span className="shrink-0 text-[11px] font-semibold tabular-nums">{pct}%</span></span><span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{formatOlaValue(released, agreement.currency)} of {formatOlaValue(agreement.targetValue, agreement.currency)}</span>{subAgreement?.parentId && <span className="mt-0.5 block truncate text-[10px] text-primary">Linked to sub-agreement {subAgreement.id}{parent ? ` · parent ${parent.id}` : ''}</span>}<span role="progressbar" aria-label={`${agreement.supplier}: ${pct}% of OLA value consumed`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, pct)} className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted"><span className={`block h-full rounded-full ${pct >= 100 ? 'bg-unfavorable' : pct >= 90 ? 'bg-primary' : 'bg-favorable'}`} style={{ width: `${Math.min(100, pct)}%` }}/></span></Link></li>; }) : <li className="py-4 text-xs text-muted-foreground">No outline agreements to show.</li>}</ul>
  </Card>;
}

function CycleTimeSummary({ tracking }: { tracking: Record<string, ContractLifecycleTracking> }) {
  const summary = lifecyclePortfolioSummary(tracking);
  const colors = ['bg-muted-foreground/30 text-foreground', 'bg-muted-foreground/55 text-background', 'bg-primary/35 text-foreground', 'bg-primary/20 text-foreground', 'bg-primary/75 text-primary-foreground'] as const;
  const stages = CONTRACT_LIFECYCLE_STAGES.map((label, index) => ({ label, days: summary.stageMedians[label], color: colors[index] }));
  const stageLabel = (value: number | null) => value === null ? '—' : `${value}d`;
  return <div className="mb-3 grid min-w-0 gap-3 rounded-xl border border-border bg-card p-3 sm:p-4 lg:grid-cols-[minmax(15rem,0.85fr)_minmax(0,1.6fr)] lg:items-center">
    <div className="grid grid-cols-2 divide-x divide-border">
      <div className="min-w-0 px-2 first:pl-0"><p className="text-[11px] font-medium leading-4 text-muted-foreground">Draft to signed</p><p className="mt-1 text-xl font-semibold leading-5 tabular-nums">{summary.averageTimeToSignature === null ? '—' : `${summary.averageTimeToSignature} days`}</p><p className="mt-1 text-[10px] text-muted-foreground">Average</p></div>
      <div className="min-w-0 px-2 last:pr-0"><p className="text-[11px] font-medium leading-4 text-muted-foreground">Signed to OLA / SAP ready</p><p className="mt-1 text-xl font-semibold leading-5 tabular-nums">{summary.averageSignedToReadiness === null ? '—' : `${summary.averageSignedToReadiness} days`}</p><p className="mt-1 text-[10px] text-muted-foreground">Average</p></div>
    </div>
    <div className="min-w-0" aria-label={`Lifecycle stage medians: ${stages.map(stage => `${stage.label} ${stage.days === null ? 'not tracked' : `${stage.days} days`}`).join(', ')}.`}>
      <div className="flex h-7 gap-1" aria-hidden="true">{stages.map(stage => <div key={stage.label} className={`flex min-w-[2.25rem] items-center justify-center rounded-sm text-[10px] font-semibold tabular-nums ${stage.color}`} style={{ flex: Math.max(1, stage.days ?? 1) }} title={`${stage.label}: ${stage.days === null ? 'No completed history' : `${stage.days} days median`}`}>{stageLabel(stage.days)}</div>)}</div>
      <div className="mt-1 flex gap-1">{stages.map(stage => <div key={stage.label} className="min-w-0 truncate text-[10px] leading-3 text-muted-foreground" style={{ flex: Math.max(1, stage.days ?? 1) }}>{stage.label}</div>)}</div>
    </div>
  </div>;
}

function StageApprovalDots({ status, approval, packet }: { status: 'On DAG' | 'On Signature'; approval?: ApprovalRecord | undefined; packet?: SignaturePacket | undefined }) {
  const steps: { name: string; detail: string; state: 'done' | 'current' | 'future' | 'returned' }[] = [];
  const reviewers = [...(approval?.reviewers ?? [])].sort((a, b) => (a.step ?? 1) - (b.step ?? 1) || Number(a.role.toLowerCase().includes('legal')) - Number(b.role.toLowerCase().includes('legal')));
  for (const reviewer of reviewers) {
    const noteEvent = approval?.events.find(event => event.who === reviewer.who && /change|comment/i.test(event.action));
    const returned = reviewer.status === 'Changes requested' || Boolean(noteEvent);
    steps.push({ name: `${reviewer.role} · ${reviewer.who}`, detail: noteEvent?.note || reviewer.note || (reviewer.status === 'Approved' ? 'Approved' : returned ? 'Comment or changes requested' : reviewer.status === 'Waiting' ? 'Waiting for the previous step' : 'Awaiting decision'), state: reviewer.status === 'Approved' ? 'done' : returned ? 'returned' : 'future' });
  }
  if (status === 'On Signature') {
    const signers = packet?.signers ?? (approval?.signers.map(signer => ({ ...signer, status: 'Pending' as const, signedAt: null })) ?? []);
    for (const signer of signers) steps.push({ name: `${signer.side} signer · ${signer.name}`, detail: signer.status === 'Signed' ? `Signed${signer.signedAt ? ` · ${signer.signedAt}` : ''}` : signer.status === 'Declined' ? 'Signature declined' : signer.status === 'Viewed' ? 'Document viewed · signature pending' : 'Signature pending', state: signer.status === 'Signed' ? 'done' : signer.status === 'Declined' ? 'returned' : 'future' });
  }
  const firstOpen = steps.findIndex(step => step.state === 'future');
  if (firstOpen >= 0) steps[firstOpen]!.state = 'current';
  if (!steps.length) return null;
  const dotTone = { done: 'bg-favorable', current: 'bg-primary', future: 'bg-muted-foreground/35', returned: 'bg-destructive' };
  return <TooltipProvider delayDuration={150}><div className="mt-2 flex items-center" aria-label={`${steps.filter(step => step.state === 'done').length} of ${steps.length} approvals and signatures complete`}>
    {steps.map((step, index) => <Tooltip key={`${step.name}-${index}`}><TooltipTrigger asChild><button type="button" aria-label={`${step.name}: ${step.detail}`} title={`${step.name}: ${step.detail}`} className="grid size-5 shrink-0 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span aria-hidden="true" className={`size-2.5 rounded-full ${dotTone[step.state]}`} /></button></TooltipTrigger><TooltipContent side="bottom" align="start" className="w-72 border bg-popover p-3 text-popover-foreground shadow-md"><p className="mb-2 text-xs font-semibold">{status === 'On Signature' ? 'Approval & signature sequence' : 'Approval sequence'}</p><ol className="space-y-2">{steps.map((item, stepIndex) => <li key={`${item.name}-${stepIndex}`} className="flex items-start gap-2 text-xs"><span className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full ${item.state === 'done' ? 'text-emerald-700' : item.state === 'returned' ? 'text-destructive' : item.state === 'current' ? 'text-amber-700' : 'text-muted-foreground'}`}>{item.state === 'done' ? <Check className="size-3.5"/> : item.state === 'returned' ? <X className="size-3.5"/> : <span className="size-1.5 rounded-full bg-current"/>}</span><span className="min-w-0"><span className="block font-medium">{item.name}</span><span className="block text-muted-foreground">{item.detail}</span></span></li>)}</ol></TooltipContent></Tooltip>)}
  </div></TooltipProvider>;
}

function ContractStageBoard({ rows, archivedIds, tracking, approvals, signaturePackets }: { rows: ReturnType<typeof repositoryRows>; archivedIds: Set<string>; tracking: Record<string, ContractLifecycleTracking>; approvals: ApprovalRecord[]; signaturePackets: SignaturePacket[] }) {
  const stageRows = HOME_STAGE_ORDER.map(status => ({ status, items: rows.filter(row => homeStatus(row, archivedIds.has(row.id)) === status) }));
  const toneClass: Record<(typeof HOME_STAGE_ORDER)[number], string> = { Drafting: 'border-t-border', Redlining: 'border-t-primary/60', 'On DAG': 'border-t-primary', 'On Signature': 'border-t-muted-foreground/50', Active: 'border-t-favorable', Expired: 'border-t-destructive', Archived: 'border-t-border' };
  return <section className="min-w-0" aria-label="Contracts by stage">
    <header className="mb-3 flex flex-wrap items-end justify-between gap-3"><h2 className="font-heading text-section-title font-semibold">Contracts by stage</h2><Button type="button" variant="ghost" size="xSmall" asChild><Link to="/repository">View all contracts<ArrowRight data-icon="inline-end" /></Link></Button></header>
    <CycleTimeSummary tracking={tracking} />
    <div className="flex min-w-0 gap-3 overflow-x-auto pb-2">
      {stageRows.map(({status,items}) => <section key={status} aria-label={`${status}, ${items.length} contracts`} className={`w-[16.5rem] min-w-[16.5rem] rounded-xl border border-t-[3px] bg-muted/20 p-2.5 ${toneClass[status]}`}>
        <header className="mb-2 flex items-center justify-between gap-2 px-0.5"><h3 className="text-sm font-semibold">{status}</h3><span className="rounded-full bg-background px-2 py-0.5 text-xs tabular-nums text-muted-foreground">{items.length}</span></header>
        <ul className="space-y-2">{items.slice(0,4).map(row => { const approval = approvals.find(item => item.id === row.id); const packet = signaturePackets.filter(item => item.contractId === row.id && item.status !== 'Voided').at(-1); return <li key={row.id}><article className="group rounded-lg border border-border/80 bg-card transition-colors hover:border-primary hover:bg-primary-soft/20">
          <Link to="/repository/$id" params={{id:row.id}} className="block rounded-t-lg px-3 pt-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="block truncate text-sm font-semibold">{row.title || 'Untitled contract'}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{row.supplier || 'Supplier not selected'}</span></Link>
          {(status === 'On DAG' || status === 'On Signature') && <div className="px-3"><StageApprovalDots status={status} approval={approval} packet={packet} /></div>}
          <div className="flex items-center justify-between gap-2 px-3 pb-3 pt-2"><Tag appearance="outline" size="small" tone={status === 'Active' ? 'positive' : status === 'Expired' ? 'danger' : status === 'Redlining' ? 'info' : 'neutral'}>{row.type}</Tag><span className="truncate text-xs font-medium text-muted-foreground">{row.value > 0 ? `USD ${Math.round(row.value).toLocaleString('en-US')}` : row.owner}</span></div>
        </article></li>; })}</ul>
        {items.length > 4 && <Button type="button" variant="ghost" size="xSmall" asChild className="mt-1 w-full justify-start"><Link to="/repository">View {items.length - 4} more<ArrowRight data-icon="inline-end" /></Link></Button>}
        {!items.length && <p className="rounded-lg border border-dashed border-border bg-background/70 px-3 py-4 text-xs text-muted-foreground">No contracts in this stage.</p>}
      </section>)}
    </div>
  </section>;
}

export function BuyerHome({ initialView = 'overview' }: { initialView?: HomeView } = {}) {
  const ctx = useRequests();
  const [homeView, setHomeView] = useState<HomeView>(initialView);
  const [obligationsTab, setObligationsTab] = useState<'timeline' | 'tracking'>('timeline');
  const [newObligationDraft, setNewObligationDraft] = useState<ObligationRecord | null>(null);
  const [timelineFilters, setTimelineFilters] = useState<TimelineEventFilter[]>(DEFAULT_TIMELINE_FILTERS);
  const [categorySelection, setCategorySelection] = useState<string[]>([]);
  const [zoneSelection, setZoneSelection] = useState<string[]>([]);
  const [contractType, setContractType] = useState<ContractType | 'All'>('All');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('All');
  const [stageFilter, setStageFilter] = useState('All');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  const [analyticsPeriod, setAnalyticsPeriod] = useState('12');
  const allRows = repositoryRows(ctx.drafts, ctx.approvals, ctx.signaturePackets, ctx.negotiations, ctx.repositoryRecords);
  const archivedIds = useMemo(() => new Set(ctx.repositoryRecords.filter(record => record.archived || record.closeOut?.status === 'Closed').map(record => record.id)), [ctx.repositoryRecords]);
  const ownerOptions = useMemo(() => [...new Set(allRows.map(row => row.owner).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [allRows]);
  const rows = useMemo(() => allRows.filter(row => {
    const category = row.draft?.category ?? row.contract?.category ?? '';
    const subcategory = row.draft?.subcategory ?? row.contract?.subcategory ?? '';
    const zone = row.draft?.zone ?? row.contract?.zone ?? '';
    const country = row.draft?.country ?? row.contract?.country ?? '';
    const search = supplierFilter.trim().toLocaleLowerCase();
    return (!categorySelection.length || matchesContractCategorySelection(categorySelection, category, subcategory))
      && (!zoneSelection.length || matchesContractZoneSelection(zoneSelection, zone, country))
      && (contractType === 'All' || row.type === contractType)
      && (!search || row.supplier.toLocaleLowerCase().includes(search))
      && (ownerFilter === 'All' || row.owner === ownerFilter)
      && (stageFilter === 'All' || homeStatus(row, archivedIds.has(row.id)) === stageFilter)
      && (!startDateFilter || row.start >= startDateFilter)
      && (!endDateFilter || row.end <= endDateFilter);
  }), [allRows, archivedIds, categorySelection, zoneSelection, contractType, supplierFilter, ownerFilter, stageFilter, startDateFilter, endDateFilter]);
  const clearHomeFilters = () => { setCategorySelection([]); setZoneSelection([]); setContractType('All'); setSupplierFilter(''); setOwnerFilter('All'); setStageFilter('All'); setStartDateFilter(''); setEndDateFilter(''); };
  const rowIds = useMemo(() => new Set(rows.map(row => row.id)), [rows]);
  const report = consoleReport(ctx);
  const getRow = (id: string) => rows.find(row => row.id === id);
  const olaRows = ctx.outlineAgreements.filter(agreement => (!categorySelection.length || matchesContractCategorySelection(categorySelection, agreement.category ?? '', agreement.subcategory ?? '')) && (!zoneSelection.length || matchesContractZoneSelection(zoneSelection, agreement.zone ?? '', agreement.country ?? '')));
  const nearConsumptionOlas = olaRows.filter(agreement => consumedPct(agreement) >= 90);
  const renewalItems: WorkItem[] = report.deadlines.filter(d => rowIds.has(d.contractId) && d.kind === 'Renewal' && d.days >= 0 && d.days <= 90).filter(d => {
    const renewal = ctx.renewals.find(r => r.contractId === d.contractId);
    return renewal?.status !== 'Closed' && renewal?.status !== 'Renewal initiated' && !(renewal?.assessment.decision === 'Exit' && renewal.notice);
  }).sort((a, b) => a.days - b.days).map(d => {
    const renewal = ctx.renewals.find(r => r.contractId === d.contractId);
    const due = d.days < 0 ? `${Math.abs(d.days)} days overdue` : d.days === 0 ? 'Due today' : `Due in ${d.days} days`;
    const isNotice = Boolean(getRow(d.contractId)?.contract?.autoRenew);
    return { id: d.id, title: d.title, supplier: getRow(d.contractId)?.supplier ?? 'Supplier', supplierFirst: true, detail: `${isNotice ? 'Notice deadline' : 'Renewal review'} · ${d.date}`, eventDate: d.date, eventTitle: isNotice ? 'Notice deadline' : 'Renewal review', href: `/repository/${encodeURIComponent(d.contractId)}`, label: renewal?.status === 'Not started' || !renewal ? due : renewal.status, tone: d.days <= 30 ? 'warning' : 'neutral' };
  });

  const today = Date.parse(`${DEMO_AS_OF}T00:00:00Z`);
  const signatureSoon = rows.filter(row => {
    const requiredDate = row.draft?.requiredSignatureDate ?? row.contract?.requiredSignatureDate;
    if (!requiredDate) return false;
    const days = Math.floor((Date.parse(`${requiredDate}T00:00:00Z`) - today) / 86400000);
    return days >= 0 && days <= 30;
  });
  const openObligations = ctx.obligations.filter(item => rowIds.has(item.contract.id) && !item.completed && !item.pausedAt && !item.cancelledAt && item.contract.stage !== 'Closed');
  const daysUntilDate = (date: string) => Math.floor((Date.parse(`${date}T00:00:00Z`) - today) / 86400000);
  const activeContracts = rows.filter(row => ['Active', 'Renewal'].includes(row.stage) && row.contract);
  const obligationContracts = allRows.filter(row => ['Active', 'Renewal'].includes(row.stage) && row.contract).map(row => row as ObligationRecord['contract']);
  const contractNoticeEvents: RenewalTimelineEvent[] = activeContracts.flatMap(row => {
    const contract = row.contract!;
    const notice = renewalNotice(contract);
    if (notice.date === 'No expiry' || notice.date < DEMO_AS_OF) return [];
    const isNoticeDeadline = Boolean(contract.autoRenew);
    const event: RenewalTimelineEvent = { id: `${isNoticeDeadline ? 'notice' : 'renewal'}-${row.id}`, title: isNoticeDeadline ? 'Notice deadline' : 'Renewal review', supplier: row.supplier || contract.supplier, date: notice.date, kind: isNoticeDeadline ? 'notice' : 'renewal', href: `/repository/${encodeURIComponent(row.id)}` };
    const endEvent = contract.end >= DEMO_AS_OF ? [{ id: `contract-end-${row.id}`, title: 'Contract end date', supplier: row.supplier || contract.supplier, date: contract.end, kind: 'contract-end' as const, href: `/repository/${encodeURIComponent(row.id)}` }] : [];
    return [event, ...endEvent];
  });
  const olaEndEvents: RenewalTimelineEvent[] = olaRows.filter(agreement => agreement.end >= DEMO_AS_OF).map(agreement => ({ id: `ola-end-${agreement.id}`, title: `OLA ${agreement.id} expires`, supplier: agreement.supplier, date: agreement.end, kind: 'ola-end', href: `/outline-agreements/${encodeURIComponent(agreement.id)}` }));
  const obligationTimelineEvents: RenewalTimelineEvent[] = openObligations.flatMap(item => {
    const days = daysUntilDate(item.due);
    return days >= 0 ? [{ id: `obligation-timeline-${item.id}`, title: `${item.type} due`, supplier: item.contract.supplier || 'Supplier', date: item.due, kind: 'obligation' as const, href: `/repository/${encodeURIComponent(item.contract.id)}?tab=obligations&obligationId=${encodeURIComponent(item.id)}` }] : [];
  });
  const signatureTimelineEvents: RenewalTimelineEvent[] = rows.flatMap(row => {
    const date = row.draft?.requiredSignatureDate ?? row.contract?.requiredSignatureDate;
    return date && date >= DEMO_AS_OF ? [{ id: `signature-date-${row.id}`, title: 'Required signature date', supplier: row.supplier || 'Supplier not selected', date, kind: 'signature' as const, href: `/approvals-signature?contractId=${encodeURIComponent(row.id)}` }] : [];
  });
  const renewalTimelineEvents = [...contractNoticeEvents, ...olaEndEvents, ...obligationTimelineEvents, ...signatureTimelineEvents];
  const trackingWindowEnd = new Date(`${DEMO_AS_OF}T00:00:00Z`);
  trackingWindowEnd.setUTCMonth(trackingWindowEnd.getUTCMonth() + 6);
  const contractDatesNextSixMonths = contractNoticeEvents.filter(event => event.date <= trackingWindowEnd.toISOString().slice(0, 10));
  const upcomingWindowEnd = new Date(today + 90 * 86400000).toISOString().slice(0, 10);
  const renewalHomeEvents: HomeEvent[] = renewalItems.map(item => ({ id: item.id, title: item.eventTitle ?? 'Renewal review', supplier: item.supplier, date: item.eventDate!, label: item.label, href: item.href, kind: item.eventTitle === 'Notice deadline' ? 'notice' : 'renewal' }));
  const fallbackRenewalEvents: HomeEvent[] = contractNoticeEvents.filter(event => event.kind === 'renewal' && event.date <= upcomingWindowEnd && !renewalHomeEvents.some(item => item.kind === 'renewal' && item.href === event.href && item.date === event.date)).map(event => ({ ...event, kind: 'renewal', label: 'Renewal review' }));
  const noticeHomeEvents: HomeEvent[] = contractNoticeEvents.filter(event => event.kind === 'notice' && event.date <= upcomingWindowEnd && !renewalHomeEvents.some(item => item.kind === 'notice' && item.href === event.href && item.date === event.date)).map(event => ({ ...event, kind: 'notice', label: 'Notice deadline' }));
  const upcomingEvents: HomeEvent[] = [
    ...renewalHomeEvents,
    ...fallbackRenewalEvents,
    ...noticeHomeEvents,
    ...signatureSoon.flatMap(row => { const date = row.draft?.requiredSignatureDate ?? row.contract?.requiredSignatureDate; return date ? [{ id: `signature-date-${row.id}`, title: 'Required signature date', supplier: row.supplier || 'Supplier not selected', date, label: 'Signature', href: `/approvals-signature?contractId=${encodeURIComponent(row.id)}`, kind: 'signature' as const }] : []; }),
    ...openObligations.filter(item => { const days = daysUntilDate(item.due); return days >= 0 && days <= 90; }).map(item => ({ id: `upcoming-obligation-${item.id}`, title: item.type, supplier: item.contract.supplier || 'Supplier', date: item.due, label: item.priority, href: `/repository/${encodeURIComponent(item.contract.id)}?tab=obligations&obligationId=${encodeURIComponent(item.id)}`, kind: 'obligation' as const, detail:item.detail, obligationId:item.id })),
  ];

  return <div className="flex flex-col gap-4">
    <Heading appearance="ghost" className="items-end gap-4">
      <HeadingContent><HeadingTitle level={1}>My Work</HeadingTitle><HeadingDescription className="max-w-2xl">Manage your contracts and upcoming commitments.</HeadingDescription></HeadingContent>
      <HeadingActions className="gap-control sm:justify-end"><Button className="shadow-none" variant="tertiary" size="small" asChild><Link to="/repository">View all contracts<ArrowRight data-icon="inline-end" /></Link></Button><Button className="shadow-none" variant="tertiary" size="small" asChild><Link to="/outline-agreements">View all outline agreements<ArrowRight data-icon="inline-end" /></Link></Button><CreateContractMenu className="shadow-none" variant="primary" size="small" /></HeadingActions>
    </Heading>

    <HomeViewNavigation value={homeView} onChange={setHomeView} />

    <HomeFilters category={categorySelection} zone={zoneSelection} contractType={contractType} supplier={supplierFilter} owner={ownerFilter} status={stageFilter} startDate={startDateFilter} endDate={endDateFilter} owners={ownerOptions} onCategory={setCategorySelection} onZone={setZoneSelection} onType={setContractType} onSupplier={setSupplierFilter} onOwner={setOwnerFilter} onStatus={setStageFilter} onStartDate={setStartDateFilter} onEndDate={setEndDateFilter} onClear={clearHomeFilters} trailing={homeView === 'analytics' ? <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">Period<NativeSelect aria-label="Analytics period" fieldSize="small" value={analyticsPeriod} onChange={event => setAnalyticsPeriod(event.currentTarget.value)} className="h-9 w-40"><option value="12">Last 12 months</option><option value="24">Last 24 months</option><option value="all">All recorded dates</option></NativeSelect></label> : undefined} />

    <section id="my-work-panel-overview" aria-label="Process Overview" hidden={homeView !== 'overview'} style={{ display: homeView === 'overview' ? 'flex' : 'none' }} className="flex flex-col gap-4">
      <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1.65fr)_minmax(18rem,1fr)]">
        <UpcomingTimelinePreview events={upcomingEvents} filters={timelineFilters} onFiltersChange={setTimelineFilters} onOpenTimeline={() => { setObligationsTab('timeline'); setHomeView('obligations'); }} />
        <OlaConsumptionPreview agreements={nearConsumptionOlas} onViewAll={() => { setObligationsTab('tracking'); setHomeView('obligations'); }} />
      </div>
      <ContractStageBoard rows={rows} archivedIds={archivedIds} tracking={ctx.lifecycleTracking} approvals={ctx.approvals} signaturePackets={ctx.signaturePackets} />
    </section>

    <section id="my-work-panel-analytics" aria-label="Analytics" hidden={homeView !== 'analytics'} style={{ display: homeView === 'analytics' ? 'flex' : 'none' }} className="flex flex-col gap-4">
      <PortfolioAnalytics rows={rows} lifecycleTracking={ctx.lifecycleTracking} negotiations={ctx.negotiations} period={analyticsPeriod} />
    </section>

    <section id="my-work-panel-obligations" aria-label="Obligations" hidden={homeView !== 'obligations'} style={{ display: homeView === 'obligations' ? 'flex' : 'none' }} className="flex flex-col gap-4">
      <Tabs value={obligationsTab} onValueChange={value => setObligationsTab(value as 'timeline' | 'tracking')} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><TabsList aria-label="Obligations views"><TabsTrigger value="timeline">Timeline</TabsTrigger><TabsTrigger value="tracking">Tracking</TabsTrigger></TabsList><Button type="button" variant="primary" size="small" onClick={() => { const contract = obligationContracts[0]; if (!contract) { toast.error('An active contract is required to create an obligation.'); return; } setNewObligationDraft(newObligation(`OBL-${Date.now()}`, contract)); }}><FilePlus2 className="size-4"/>Create obligation</Button></div>
        <TabsContent value="timeline"><SixMonthRenewalTimeline events={renewalTimelineEvents} filters={timelineFilters} onFiltersChange={setTimelineFilters} /></TabsContent>
        <TabsContent value="tracking" className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <Card orientation="vertical" hasBorder><CardContent className="flex items-center gap-2 p-2.5"><div className="min-w-0 flex-1"><p className="text-xs font-medium text-muted-foreground">Open obligations</p><p className="mt-0.5 text-lg font-semibold tabular-nums">{openObligations.length}</p></div><Button asChild type="button" variant="tertiary" size="xSmall" className="shrink-0 shadow-none"><Link to="/obligations" search={{ view: 'obligations' }}>See all<ArrowRight data-icon="inline-end" /></Link></Button></CardContent></Card>
            <Card orientation="vertical" hasBorder><CardContent className="flex items-center gap-2 p-2.5"><div className="min-w-0 flex-1"><p className="text-xs font-medium text-muted-foreground">OLAs at 90%+ consumption</p><p className="mt-0.5 text-lg font-semibold tabular-nums">{nearConsumptionOlas.length}</p></div><Button asChild type="button" variant="tertiary" size="xSmall" className="shrink-0 shadow-none"><Link to="/obligations" search={{ view: 'olas' }}>See all<ArrowRight data-icon="inline-end" /></Link></Button></CardContent></Card>
            <Card orientation="vertical" hasBorder><CardContent className="flex items-center gap-2 p-2.5"><div className="min-w-0 flex-1"><p className="text-xs font-medium text-muted-foreground">Contract dates in next 6 months</p><p className="mt-0.5 text-lg font-semibold tabular-nums">{contractDatesNextSixMonths.length}</p></div><Button asChild type="button" variant="tertiary" size="xSmall" className="shrink-0 shadow-none"><Link to="/obligations" search={{ view: 'contracts' }}>See all<ArrowRight data-icon="inline-end" /></Link></Button></CardContent></Card>
          </div>
          <div className="grid gap-3 xl:grid-cols-3">
            <Card orientation="vertical" hasBorder className="min-w-0 overflow-hidden"><div className="border-b px-3 py-2.5"><h3 className="text-sm font-semibold">Contract obligations</h3></div><CardContent className="p-0"><ul className="divide-y">{openObligations.length ? [...openObligations].sort((a,b)=>a.due.localeCompare(b.due)).slice(0,8).map(item => <li key={item.id} className="flex items-start gap-2 px-3 py-2.5 transition-colors hover:bg-muted/40"><Link to="/repository/$id" params={{id:item.contract.id}} search={{tab:'obligations',obligationId:item.id}} className="flex min-w-0 flex-1 items-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><MilestoneDateTile date={item.due}/><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{item.type}</span><span className="mt-0.5 block line-clamp-2 text-xs text-foreground/80">{item.detail}</span><span className="mt-1 block truncate text-[11px] font-medium text-muted-foreground">{item.clauseRef ? `Clause: ${item.clauseRef}` : 'Standalone commitment'} · {item.contract.supplier}</span></span><span className={`shrink-0 pt-0.5 text-xs font-medium ${daysUntilDate(item.due) < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>{daysUntilDate(item.due) < 0 ? 'Overdue' : ''}</span></Link><ObligationQuickActions obligation={item} onEdit/></li>) : <li className="px-3 py-5 text-sm text-muted-foreground">No open obligations in this selection.</li>}</ul></CardContent></Card>
            <Card orientation="vertical" hasBorder className="min-w-0 overflow-hidden"><div className="border-b px-3 py-2.5"><h3 className="text-sm font-semibold">Outline agreements</h3></div><CardContent className="p-0"><ul className="divide-y">{nearConsumptionOlas.length ? nearConsumptionOlas.slice(0,8).map(agreement => { const pct=consumedPct(agreement); return <li key={agreement.id}><Link to="/outline-agreements/$id" params={{ id: agreement.id }} className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/40"><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{agreement.supplier}</span><span className="mt-0.5 block text-xs text-muted-foreground">OLA {agreement.id}</span><span role="progressbar" aria-label={`OLA consumption ${pct}%`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,pct)} className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted"><span className={`block h-full rounded-full ${pct>=100?'bg-unfavorable':pct>=90?'bg-primary':'bg-favorable'}`} style={{width:`${Math.min(100,pct)}%`}}/></span></span><span className="text-sm font-semibold tabular-nums">{pct}%</span></Link></li>;}) : <li className="px-3 py-5 text-sm text-muted-foreground">No OLAs are near their limit.</li>}</ul><div className="border-t px-3 py-1.5"><Button type="button" variant="ghost" size="xSmall" asChild><Link to="/outline-agreements">View all OLAs<ArrowRight data-icon="inline-end" /></Link></Button></div></CardContent></Card>
            <Card orientation="vertical" hasBorder className="min-w-0 overflow-hidden"><div className="border-b px-3 py-2.5"><h3 className="text-sm font-semibold">Contract renewals and dates</h3></div><CardContent className="p-0"><ul className="divide-y">{contractNoticeEvents.length ? contractNoticeEvents.slice(0,8).map(event => <li key={event.id}><Link to={event.href as never} className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/40"><MilestoneDateTile date={event.date}/><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{event.title}</span><span className="mt-0.5 block text-xs text-muted-foreground">{event.supplier}</span></span></Link></li>) : <li className="px-3 py-5 text-sm text-muted-foreground">No contract dates in the next 6 months.</li>}</ul></CardContent></Card>
          </div>
        </TabsContent>
      </Tabs>
    </section>
    <CreateObligationDialog value={newObligationDraft} contracts={obligationContracts} users={ownerOptions} onClose={() => setNewObligationDraft(null)} onCreated={() => { setHomeView('obligations'); setObligationsTab('tracking'); toast.success('Obligation created'); }} />
  </div>;
}
