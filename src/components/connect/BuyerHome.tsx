import { Link } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, Clock3, FilePlus2, PenLine, Sparkles, TriangleAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tag } from '@/components/ui/tag';
import { Card, CardContent } from '@/components/ui/card';
import { PillFilterGroup } from '@/components/ui/pill-filter-group';
import { UpcomingMilestonesCard, type UpcomingMilestone } from '@/components/connect/UpcomingMilestonesCard';
import { Heading, HeadingActions, HeadingContent, HeadingDescription, HeadingTitle } from '@/components/ui/heading';
import { useRequests } from '@/components/connect/RequestContext';
import { CreateContractMenu } from '@/components/connect/CreateContractMenu';
import { TreeMultiSelect } from '@/components/connect/TreeMultiSelect';
import { CONTRACT_CATEGORY_GROUPS, CONTRACT_ZONE_GROUPS, matchesContractCategorySelection, matchesContractZoneSelection } from '@/data/contract-setup-options';
import { CONTRACT_TYPES, DEMO_AS_OF, repositoryRows, consoleReport, type ContractType } from '@/data/contracts';
import { consumedPct } from '@/lib/outline-agreements';
import { CONTRACT_LIFECYCLE_STAGES, lifecyclePortfolioSummary, type ContractLifecycleTracking } from '@/lib/contract-lifecycle';

export type WorkItem = {
  id: string; title: string; supplier: string; detail: string; href: string; label: string; tone?: 'warning' | 'neutral'; supplierFirst?: boolean; eventDate?: string; eventTitle?: string;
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

type HomeEventKind = 'renewal' | 'notice' | 'signature';
type HomeEvent = { id: string; title: string; supplier: string; date: string; label: string; href: string; kind: HomeEventKind };
const HOME_CONTRACT_TYPE_GROUPS = [{ id: 'contract-types', label: 'Contract type', items: CONTRACT_TYPES.map(type => ({ id: type, label: type })) }];
const HOME_STAGE_ORDER = ['Drafting', 'Redlining', 'On DAG', 'On Signature', 'Active', 'Expired', 'Archived'] as const;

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

function formatHomeDate(value: string) {
  if (!value) return 'Date not set';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
}

function HomeFilters({ category, zone, contractType, onCategory, onZone, onType, onClear }: {
  category: string[]; zone: string[]; contractType: ContractType | 'All';
  onCategory: (value: string[]) => void; onZone: (value: string[]) => void; onType: (value: ContractType | 'All') => void; onClear: () => void;
}) {
  const hasFilters = Boolean(category.length || zone.length || contractType !== 'All');
  return <div className="flex flex-wrap items-center gap-2" aria-label="Filter the overview">
    <div className="w-52 max-w-full"><TreeMultiSelect label="Category & subcategory" emptyLabel="All categories" fieldSize="small" triggerClassName="h-9" showLabelInTrigger={false} groups={CONTRACT_CATEGORY_GROUPS} value={category} onApply={onCategory} /></div>
    <div className="w-40 max-w-full"><TreeMultiSelect label="Zone & country" emptyLabel="All zones" fieldSize="small" triggerClassName="h-9" showLabelInTrigger={false} groups={CONTRACT_ZONE_GROUPS} value={zone} onApply={onZone} /></div>
    <div className="w-40 max-w-full"><TreeMultiSelect label="Contract type" emptyLabel="All contract types" fieldSize="small" triggerClassName="h-9" showLabelInTrigger={false} groups={HOME_CONTRACT_TYPE_GROUPS} value={contractType === 'All' ? [] : [`item:contract-types:${contractType}`]} onApply={selection => onType((selection[0]?.replace('item:contract-types:', '') as ContractType | undefined) ?? 'All')} singleItemSelection allowGroupSelection={false} showGroupLabels={false} /></div>
    {hasFilters && <Button type="button" variant="ghost" size="xSmall" className="h-9 px-2 text-muted-foreground" onClick={onClear}>Clear filters</Button>}
  </div>;
}

function NeedsAttentionCard({ counts }: { counts: { dag: number; review: number; signature: number; ola: number } }) {
  const total = counts.dag + counts.review + counts.signature + counts.ola;
  if (!total) return null;
  const items = [
    { label: 'DAG approvals', count: counts.dag, href: '/approvals-signature' },
    { label: 'Contract reviews', count: counts.review, href: '/contract-creation' },
    { label: 'Signatures', count: counts.signature, href: '/approvals-signature' },
    { label: 'OLA consumption at 90%+', count: counts.ola, href: '/outline-agreements' },
  ].filter(item => item.count > 0);
  return <Card orientation="vertical" hasBorder className="h-full min-w-0 border-border bg-card">
    <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-4 sm:px-5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-foreground"><TriangleAlert className="size-4" aria-hidden="true" /></span>
        <div className="min-w-0"><h2 className="font-heading text-section-title font-semibold">Needs your attention</h2><p className="mt-1 text-sm text-muted-foreground">{total} {total === 1 ? 'item needs' : 'items need'} action</p></div>
      </div>
      <Tag appearance="outline" tone="warning" size="small">{total}</Tag>
    </div>
    <CardContent className="p-0 pt-0">
      <ul className="divide-y divide-border/70 border-t border-border/70">{items.map(item => <li key={item.label}>
        <Link to={item.href as never} className="group flex min-h-11 items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-primary-soft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-5">
          <span className="text-sm font-medium">{item.label}</span><span className="flex items-center gap-2"><span className="text-sm font-semibold tabular-nums">{item.count}</span><ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" /></span>
        </Link>
      </li>)}</ul>
    </CardContent>
  </Card>;
}

function UpcomingHomeCard({ events }: { events: HomeEvent[] }) {
  const [kind, setKind] = useState<HomeEventKind>('renewal');
  const visible = events.filter(event => event.kind === kind).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  const counts: Record<HomeEventKind, number> = { renewal: events.filter(event => event.kind === 'renewal').length, notice: events.filter(event => event.kind === 'notice').length, signature: events.filter(event => event.kind === 'signature').length };
  return <Card orientation="vertical" hasBorder className="h-full min-w-0 border-border bg-card">
    <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-5"><div className="flex items-center gap-2"><CalendarDays className="size-4 text-muted-foreground"/><h2 className="font-heading text-section-title font-semibold">Upcoming</h2></div><Button type="button" variant="ghost" size="xSmall" className="h-7" asChild><Link to="/renewals">View renewals<ArrowRight data-icon="inline-end" /></Link></Button></div>
    <div className="px-4 pb-3 sm:px-5"><PillFilterGroup ariaLabel="Upcoming event type" size="small" value={kind} onValueChange={setKind} options={[{value:'renewal',label:`Renewals (${counts.renewal})`},{value:'notice',label:`Notice deadlines (${counts.notice})`},{value:'signature',label:`Signature dates (${counts.signature})`}]} /></div>
    <CardContent className="p-0 pt-0">
      {visible.length ? <ul className="divide-y divide-border/70 border-t border-border/70">{visible.map(event => <li key={event.id}>
        <Link to={event.href as never} className="group flex min-h-[3.65rem] items-center gap-3 px-4 py-2 transition-colors hover:bg-primary-soft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-5">
          <time dateTime={event.date} className="w-[4.5rem] shrink-0 text-xs font-medium tabular-nums text-muted-foreground">{formatHomeDate(event.date)}</time>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{event.title}</span><span className="block truncate text-xs text-muted-foreground">{event.supplier}</span></span>
          <span className="shrink-0 text-xs font-medium text-muted-foreground">{event.label}</span><ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Link>
      </li>)}</ul> : <p className="border-t border-border/70 px-4 py-5 text-sm text-muted-foreground sm:px-5">No {kind === 'renewal' ? 'renewals' : kind === 'notice' ? 'notice deadlines' : 'signature dates'} in the next 90 days.</p>}
    </CardContent>
  </Card>;
}

function CycleTimePanel({ tracking }: { tracking: Record<string, ContractLifecycleTracking> }) {
  const summary = lifecyclePortfolioSummary(tracking);
  const colors = ['bg-muted-foreground/30 text-foreground', 'bg-muted-foreground/55 text-background', 'bg-primary/35 text-foreground', 'bg-primary/20 text-foreground', 'bg-primary/75 text-primary-foreground'] as const;
  const stages = CONTRACT_LIFECYCLE_STAGES.map((label, index) => ({ label, days: summary.stageMedians[label], color: colors[index] }));
  const stageLabel = (value: number | null) => value === null ? '—' : `${value}d`;
  return <Card orientation="vertical" hasBorder className="min-w-0 border-border bg-card">
    <div className="flex flex-wrap items-start justify-between gap-3 px-4 pb-3 pt-4 sm:px-5">
      <div>
        <div className="flex items-center gap-2"><Clock3 className="size-4 text-muted-foreground"/><h2 className="font-heading text-section-title font-semibold">End-to-end contracting lifecycle</h2></div>
        <p className="mt-1 text-sm text-muted-foreground">Median duration across {summary.sampleSize} sample contract histories</p>
      </div>
    </div>
    <CardContent className="space-y-4 border-t border-border/70 px-4 py-4 sm:px-5">
      <div className="space-y-1.5" aria-label={`Lifecycle stage medians: ${stages.map(stage => `${stage.label} ${stage.days === null ? 'not tracked' : `${stage.days} days`}`).join(', ')}.`}>
        <div className="flex gap-1.5">{stages.map(stage => <p key={stage.label} className="min-w-0 flex-1 truncate text-xs font-medium text-muted-foreground">{stage.label}</p>)}</div>
        <div className="flex gap-1.5">{stages.map(stage => <div key={stage.label} className={`flex h-8 min-w-0 flex-1 items-center justify-center rounded-md text-xs font-semibold tabular-nums ${stage.color}`} title={`${stage.label}: ${stage.days === null ? 'No completed history' : `${stage.days} days median`}`}>{stageLabel(stage.days)}</div>)}</div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg border border-border/80 bg-background/50 p-3">
          <p className="text-xs font-medium text-muted-foreground">Time to signature</p>
          <p className="mt-1 text-xl font-semibold leading-6 tabular-nums">{summary.medianTimeToSignature === null ? '—' : `${summary.medianTimeToSignature} days`}</p>
          <p className="mt-1 text-xs text-muted-foreground">Traditional CLM cycle time</p>
        </div>
        <div className="rounded-lg border border-border/80 bg-background/50 p-3">
          <p className="text-xs font-medium text-muted-foreground">Time to execution readiness</p>
          <p className="mt-1 text-xl font-semibold leading-6 tabular-nums">{summary.medianExecutionReadiness === null ? '—' : `${summary.medianExecutionReadiness} days`}</p>
          <p className="mt-1 text-xs text-muted-foreground">Contract ready for purchasing</p>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Sample histories are seeded per contract and can be replaced by connected workflow events.</p>
    </CardContent>
  </Card>;
}

function ContractStageBoard({ rows, archivedIds }: { rows: ReturnType<typeof repositoryRows>; archivedIds: Set<string> }) {
  const stageRows = HOME_STAGE_ORDER.map(status => ({ status, items: rows.filter(row => homeStatus(row, archivedIds.has(row.id)) === status) }));
  const toneClass: Record<(typeof HOME_STAGE_ORDER)[number], string> = { Drafting: 'border-t-border', Redlining: 'border-t-primary/60', 'On DAG': 'border-t-primary', 'On Signature': 'border-t-muted-foreground/50', Active: 'border-t-favorable', Expired: 'border-t-destructive', Archived: 'border-t-border' };
  return <section className="min-w-0" aria-label="Contracts by stage">
    <header className="mb-3 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-heading text-section-title font-semibold">Contracts by stage</h2><p className="mt-1 text-sm text-muted-foreground">Open a contract to continue or check its progress.</p></div><Button type="button" variant="ghost" size="xSmall" asChild><Link to="/repository">View all contracts<ArrowRight data-icon="inline-end" /></Link></Button></header>
    <div className="flex min-w-0 gap-3 overflow-x-auto pb-2">
      {stageRows.map(({status,items}) => <section key={status} aria-label={`${status}, ${items.length} contracts`} className={`w-[16.5rem] min-w-[16.5rem] rounded-xl border border-t-[3px] bg-muted/20 p-2.5 ${toneClass[status]}`}>
        <header className="mb-2 flex items-center justify-between gap-2 px-0.5"><h3 className="text-sm font-semibold">{status}</h3><span className="rounded-full bg-background px-2 py-0.5 text-xs tabular-nums text-muted-foreground">{items.length}</span></header>
        <ul className="space-y-2">{items.slice(0,4).map(row => <li key={row.id}><Link to="/repository/$id" params={{id:row.id}} className="group block rounded-lg border border-border/80 bg-card p-3 transition-colors hover:border-primary hover:bg-primary-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="block truncate text-sm font-semibold">{row.title || 'Untitled contract'}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{row.supplier || 'Supplier not selected'}</span>
          <span className="mt-2 flex items-center justify-between gap-2"><Tag appearance="outline" size="small" tone={status === 'Active' ? 'positive' : status === 'Expired' ? 'danger' : status === 'Redlining' ? 'info' : 'neutral'}>{row.type}</Tag><span className="truncate text-xs font-medium text-muted-foreground">{row.value > 0 ? `USD ${Math.round(row.value).toLocaleString('en-US')}` : row.owner}</span></span>
        </Link></li>)}</ul>
        {items.length > 4 && <Button type="button" variant="ghost" size="xSmall" asChild className="mt-1 w-full justify-start"><Link to="/repository">View {items.length - 4} more<ArrowRight data-icon="inline-end" /></Link></Button>}
        {!items.length && <p className="rounded-lg border border-dashed border-border bg-background/70 px-3 py-4 text-xs text-muted-foreground">No contracts in this stage.</p>}
      </section>)}
    </div>
  </section>;
}

export function BuyerHome() {
  const ctx = useRequests();
  const [categorySelection, setCategorySelection] = useState<string[]>([]);
  const [zoneSelection, setZoneSelection] = useState<string[]>([]);
  const [contractType, setContractType] = useState<ContractType | 'All'>('All');
  const allRows = repositoryRows(ctx.drafts, ctx.approvals, ctx.signaturePackets, ctx.negotiations, ctx.repositoryRecords);
  const rows = useMemo(() => allRows.filter(row => {
    const category = row.draft?.category ?? row.contract?.category ?? '';
    const subcategory = row.draft?.subcategory ?? row.contract?.subcategory ?? '';
    const zone = row.draft?.zone ?? row.contract?.zone ?? '';
    const country = row.draft?.country ?? row.contract?.country ?? '';
    return (!categorySelection.length || matchesContractCategorySelection(categorySelection, category, subcategory))
      && (!zoneSelection.length || matchesContractZoneSelection(zoneSelection, zone, country))
      && (contractType === 'All' || row.type === contractType);
  }), [allRows, categorySelection, zoneSelection, contractType]);
  const rowIds = useMemo(() => new Set(rows.map(row => row.id)), [rows]);
  const report = consoleReport(ctx);
  const getRow = (id: string) => rows.find(row => row.id === id);
  const draftItems: WorkItem[] = rows.filter(row => row.stage === 'Authoring' && row.draft).map(row => ({
    id: row.id, title: row.title || 'Untitled contract', supplier: row.supplier || 'Supplier not selected',
    detail: row.draft?.legal?.status === 'Changes proposed' ? 'Legal requested changes' : row.draft?.legal?.status === 'In review' ? 'Legal pre-review in progress' : 'Draft in progress',
    href: `/contract-creation?contractId=${encodeURIComponent(row.id)}&step=authoring`, label: 'Continue',
    tone: row.draft?.legal?.status === 'Changes proposed' ? 'warning' : 'neutral',
  }));

  const renewalItems: WorkItem[] = report.deadlines.filter(d => rowIds.has(d.contractId) && d.kind === 'Renewal' && d.days >= 0 && d.days <= 90).filter(d => {
    const renewal = ctx.renewals.find(r => r.contractId === d.contractId);
    return renewal?.status !== 'Closed' && renewal?.status !== 'Renewal initiated' && !(renewal?.assessment.decision === 'Exit' && renewal.notice);
  }).sort((a, b) => a.days - b.days).map(d => {
    const renewal = ctx.renewals.find(r => r.contractId === d.contractId);
    const due = d.days < 0 ? `${Math.abs(d.days)} days overdue` : d.days === 0 ? 'Due today' : `Due in ${d.days} days`;
    const isNotice = Boolean(getRow(d.contractId)?.contract?.autoRenew);
    return { id: d.id, title: d.title, supplier: getRow(d.contractId)?.supplier ?? 'Supplier', supplierFirst: true, detail: `${isNotice ? 'Notice deadline' : 'Renewal review'} · ${d.date}`, eventDate: d.date, eventTitle: isNotice ? 'Notice deadline' : 'Renewal review', href: `/renewals?contractId=${encodeURIComponent(d.contractId)}`, label: renewal?.status === 'Not started' || !renewal ? due : renewal.status, tone: d.days <= 30 ? 'warning' : 'neutral' };
  });

  const today = Date.parse(`${DEMO_AS_OF}T00:00:00Z`);
  const signatureSoon = rows.filter(row => {
    const approval = ctx.approvals.find(item => item.id === row.id);
    const packet = ctx.signaturePackets.find(item => item.contractId === row.id && item.status !== 'Voided');
    const requiredDate = row.draft?.requiredSignatureDate;
    if (!requiredDate || (!approval || approval.status !== 'Ready for signature') && (!packet || !['Ready to send', 'Awaiting signatures'].includes(packet.status))) return false;
    const days = Math.floor((Date.parse(`${requiredDate}T00:00:00Z`) - today) / 86400000);
    return days >= 0 && days <= 30;
  });
  const needsCounts = {
    dag: ctx.approvals.filter(item => rowIds.has(item.id) && ['In review', 'Changes requested'].includes(item.status) && (item.status === 'Changes requested' || item.reviewers.some(reviewer => reviewer.status === 'Pending'))).length,
    review: [...new Set([
      ...ctx.negotiations.filter(item => rowIds.has(item.id) && item.supplierReview?.changes.some(change => ['Needs buyer', 'Conflict'].includes(change.status))).map(item => item.id),
      ...ctx.drafts.filter(item => rowIds.has(item.id) && item.legal?.status === 'Changes proposed').map(item => item.id),
      ...ctx.approvals.filter(item => rowIds.has(item.id) && item.supplierRedliningComplete && item.reviewers.some(reviewer => reviewer.role.toLowerCase().includes('legal') && reviewer.status === 'Pending')).map(item => item.id),
    ])].length,
    signature: signatureSoon.length,
    ola: ctx.outlineAgreements.filter(agreement => agreement.contractId && rowIds.has(agreement.contractId) && consumedPct(agreement) >= 90).length,
  };
  const upcomingEvents: HomeEvent[] = [
    ...renewalItems.map(item => ({ id: item.id, title: item.eventTitle ?? 'Renewal review', supplier: item.supplier, date: item.eventDate!, label: item.label, href: item.href, kind: item.eventTitle === 'Notice deadline' ? 'notice' as const : 'renewal' as const })),
    ...signatureSoon.flatMap(row => row.draft?.requiredSignatureDate ? [{ id: `signature-date-${row.id}`, title: 'Required signature date', supplier: row.supplier || 'Supplier not selected', date: row.draft.requiredSignatureDate, label: 'Signature', href: `/contract-creation?contractId=${encodeURIComponent(row.id)}&step=approvals`, kind: 'signature' as const }] : []),
  ];
  const archivedIds = new Set(ctx.repositoryRecords.filter(record => record.archived || record.closeOut?.status === 'Closed').map(record => record.id));

  return <div className="flex flex-col gap-section">
    <Heading appearance="ghost" className="items-end gap-4">
      <HeadingContent><HeadingTitle level={1}>My Work</HeadingTitle><HeadingDescription className="max-w-2xl">Manage your contracts and upcoming commitments.</HeadingDescription></HeadingContent>
      <HeadingActions className="gap-control sm:justify-end"><Button className="shadow-none" variant="tertiary" size="small" asChild><Link to="/repository">View all contracts<ArrowRight data-icon="inline-end" /></Link></Button><Button className="shadow-none" variant="tertiary" size="small" asChild><Link to="/outline-agreements">View all outline agreements<ArrowRight data-icon="inline-end" /></Link></Button><CreateContractMenu className="shadow-none" variant="primary" size="small" /></HeadingActions>
    </Heading>

    <HomeFilters category={categorySelection} zone={zoneSelection} contractType={contractType} onCategory={setCategorySelection} onZone={setZoneSelection} onType={setContractType} onClear={() => { setCategorySelection([]); setZoneSelection([]); setContractType('All'); }} />

    <div className="grid min-w-0 gap-x-layout gap-y-section lg:grid-cols-2">
      <NeedsAttentionCard counts={needsCounts} />
      <div className={needsCounts.dag + needsCounts.review + needsCounts.signature + needsCounts.ola ? '' : 'lg:col-span-2'}><UpcomingHomeCard events={upcomingEvents} /></div>
    </div>
    <CycleTimePanel tracking={ctx.lifecycleTracking} />
    <ContractStageBoard rows={rows} archivedIds={archivedIds} />
      <WorkSection title="Your Drafts" icon={PenLine} items={draftItems} empty="No drafts in progress." emptyState={{ icon: PenLine, title: 'No drafts in progress.', body: 'New and unfinished contract drafts will appear here.' }} />
  </div>;
}
