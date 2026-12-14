import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { ArrowRight, CheckCheck, FilePlus2, PenLine, Sparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tag } from '@/components/ui/tag';
import { Card, CardContent } from '@/components/ui/card';
import { PillFilterGroup } from '@/components/ui/pill-filter-group';
import { UpcomingMilestonesCard, type UpcomingMilestone } from '@/components/connect/UpcomingMilestonesCard';
import { Heading, HeadingActions, HeadingContent, HeadingDescription, HeadingTitle } from '@/components/ui/heading';
import { useRequests } from '@/components/connect/RequestContext';
import { CreateContractMenu } from '@/components/connect/CreateContractMenu';
import { repositoryRows, consoleReport } from '@/data/contracts';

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

export function BuyerHome() {
  const ctx = useRequests();
  const [waitingView, setWaitingView] = useState<'dag' | 'signature' | 'redlining'>('dag');
  const rows = repositoryRows(ctx.drafts, ctx.approvals, ctx.signaturePackets, ctx.negotiations, ctx.repositoryRecords);
  const report = consoleReport(ctx);
  const getRow = (id: string) => rows.find(row => row.id === id);
  const draftItems: WorkItem[] = rows.filter(row => row.stage === 'Authoring' && row.draft).map(row => ({
    id: row.id, title: row.title || 'Untitled contract', supplier: row.supplier || 'Supplier not selected',
    detail: row.draft?.legal?.status === 'Changes proposed' ? 'Legal requested changes' : row.draft?.legal?.status === 'In review' ? 'Legal pre-review in progress' : 'Draft in progress',
    href: `/contract-creation?contractId=${encodeURIComponent(row.id)}&step=authoring`, label: 'Continue',
    tone: row.draft?.legal?.status === 'Changes proposed' ? 'warning' : 'neutral',
  }));

  const supplierReviewItems: WorkItem[] = ctx.negotiations.flatMap(session => {
    const changes = session.supplierReview?.changes.filter(change => ['Needs buyer', 'Conflict'].includes(change.status)) ?? [];
    if (!changes.length) return [];
    const first = changes[0]!;
    return [{ id: `supplier-review-${session.id}`, title: session.title, supplier: session.supplier, detail: `${changes.length} supplier ${changes.length === 1 ? 'change' : 'changes'} to review · ${first.clauseName}`, href: `/contract-creation?contractId=${encodeURIComponent(session.id)}&step=negotiation`, label: 'Review supplier response', tone: 'warning' as const }];
  });
  const reviewItems: WorkItem[] = [
    ...supplierReviewItems,
    ...ctx.drafts.filter(d => !ctx.repositoryRecords.some(r => r.id === d.id && (r.archived || r.closeOut?.status === 'Closed')) && ['In review', 'Changes proposed'].includes(d.legal?.status ?? '')).map(d => ({
      id: `legal-${d.id}`, title: d.title || 'Untitled contract', supplier: d.supplier || 'Supplier not selected', supplierFirst: true, detail: d.legal?.status === 'Changes proposed' ? 'Legal returned comments · pre-review' : 'Legal pre-review in progress',
      href: `/contract-creation?contractId=${encodeURIComponent(d.id)}&step=authoring`, label: d.legal?.status === 'Changes proposed' ? 'Review changes' : 'Open review', tone: d.legal?.status === 'Changes proposed' ? 'warning' as const : 'neutral' as const,
    })),
    ...ctx.approvals.filter(a => ['In review', 'Changes requested'].includes(a.status)).map(a => {
      const waiting = a.reviewers.filter(r => r.status === 'Pending').map(r => r.role);
      const approved = a.reviewers.filter(reviewer => reviewer.status === 'Approved').length;
      return { id: `dag-${a.id}`, title: a.title, supplier: a.supplier, supplierFirst: true, detail: a.status === 'Changes requested' ? `DAG · ${a.events[0]?.note || 'Changes requested'}` : `Waiting on ${waiting.slice(0, 2).join(', ') || 'reviewers'}${waiting.length > 2 ? ` +${waiting.length - 2}` : ''}`, href: `/contract-creation?contractId=${encodeURIComponent(a.id)}&step=approvals`, label: a.status === 'Changes requested' ? 'Review changes' : 'Track DAG', tone: a.status === 'Changes requested' ? 'warning' as const : 'neutral' as const, progress: { summary: `${approved} of ${a.reviewers.length} approved`, status: a.status === 'Changes requested' ? 'Changes requested' : 'In DAG', statusTone: a.status === 'Changes requested' ? 'warning' as const : 'neutral' as const, steps: a.reviewers.map(reviewer => ({ id: reviewer.role, label: `${reviewer.role} · ${reviewer.who}`, state: reviewer.status === 'Approved' ? 'done' as const : 'waiting' as const })) } };
    }),
  ].sort((a, b) => (a.tone === 'warning' ? 0 : 1) - (b.tone === 'warning' ? 0 : 1));

  const signatureItems: WorkItem[] = ctx.signaturePackets.filter(p => ['Ready to send', 'Awaiting signatures'].includes(p.status)).map(p => {
    const pending = p.signers.filter(s => s.status !== 'Signed').map(s => s.name || s.side);
    const signed = p.signers.filter(s => s.status === 'Signed').length;
    return { id: p.id, title: p.title, supplier: p.supplier, supplierFirst: true, detail: p.status === 'Ready to send' ? 'Approved · packet ready to send' : `Awaiting ${pending.join(' and ') || 'signatures'}`, href: `/contract-creation?contractId=${encodeURIComponent(p.contractId)}&step=approvals`, label: p.status === 'Ready to send' ? 'Prepare' : 'Track signatures', tone: 'neutral', progress: { summary: `${signed} of ${p.signers.length} signed`, status: p.status, statusTone: p.status === 'Ready to send' ? 'warning' as const : 'neutral' as const, steps: p.signers.map(signer => ({ id: `${p.id}-${signer.side}`, label: `${signer.side} · ${signer.name || 'Signer'}`, state: signer.status === 'Signed' ? 'done' as const : signer.status === 'Viewed' ? 'attention' as const : signer.status === 'Declined' ? 'danger' as const : 'waiting' as const })) } };
  });
  const redliningItems = reviewItems.filter(item => item.id.startsWith('supplier-review-') || item.id.startsWith('legal-'));

  const renewalItems: WorkItem[] = report.deadlines.filter(d => d.kind === 'Renewal' && d.days <= 90).filter(d => {
    const renewal = ctx.renewals.find(r => r.contractId === d.contractId);
    return renewal?.status !== 'Closed' && renewal?.status !== 'Renewal initiated' && !(renewal?.assessment.decision === 'Exit' && renewal.notice);
  }).sort((a, b) => a.days - b.days).map(d => {
    const renewal = ctx.renewals.find(r => r.contractId === d.contractId);
    const due = d.days < 0 ? `${Math.abs(d.days)} days overdue` : d.days === 0 ? 'Due today' : `Due in ${d.days} days`;
    return { id: d.id, title: d.title, supplier: getRow(d.contractId)?.supplier ?? 'Supplier', supplierFirst: true, detail: `${d.days < 0 ? 'Notice deadline' : 'Renewal review'} · ${d.date}`, eventDate: d.date, eventTitle: d.days < 0 ? 'Notice deadline' : 'Renewal review', href: `/renewals?contractId=${encodeURIComponent(d.contractId)}`, label: renewal?.status === 'Not started' || !renewal ? due : renewal.status, tone: d.days <= 30 ? 'warning' : 'neutral' };
  });

  const attentionItems = [...reviewItems.filter(item => item.tone === 'warning'), ...renewalItems.slice(0, 3)];
  const dagItems = reviewItems.filter(item => item.id.startsWith('dag-'));
  const allWaiting = waitingView === 'dag' ? dagItems : waitingView === 'signature' ? signatureItems : redliningItems;

  return <div className="flex flex-col gap-section">
    <Heading appearance="ghost" className="items-end gap-4">
      <HeadingContent><HeadingTitle level={1}>My Work</HeadingTitle><HeadingDescription className="max-w-2xl">Manage your contracts and upcoming commitments.</HeadingDescription></HeadingContent>
      <HeadingActions className="gap-control sm:justify-end"><Button className="shadow-none" variant="tertiary" size="small" asChild><Link to="/repository">View all contracts<ArrowRight data-icon="inline-end" /></Link></Button><Button className="shadow-none" variant="tertiary" size="small" asChild><Link to="/outline-agreements">View all outline agreements<ArrowRight data-icon="inline-end" /></Link></Button><CreateContractMenu className="shadow-none" variant="primary" size="small" /></HeadingActions>
    </Heading>

    <div className="grid min-w-0 gap-x-layout gap-y-section xl:grid-cols-[minmax(0,1.65fr)_minmax(18rem,1fr)]">
      <WorkSection title="Needs your attention" icon={CheckCheck} items={attentionItems} empty="Nothing needs your attention right now." emptyState={{ icon: CheckCheck, title: 'All caught up for now.', body: 'Supplier responses, returned reviews, and upcoming renewal deadlines will appear here.' }} href="/approvals-signature" linkLabel="View all" />
      <WorkSection title="Upcoming" items={renewalItems} empty="No upcoming deadlines." href="/renewals" linkLabel="All renewals" presentation="milestones" />
      <section className="min-w-0" aria-label="Waiting for others">
        <header className="flex min-h-10 flex-wrap items-center justify-between gap-content pb-2">
          <h2 className="font-heading text-section-title tracking-tight">Waiting for others</h2>
          <PillFilterGroup
            size="small"
            options={[
              { value: 'dag', label: `In DAG (${dagItems.length})` },
              { value: 'signature', label: `In Signature (${signatureItems.length})` },
              { value: 'redlining', label: `Redlining (${redliningItems.length})` },
            ]}
            value={waitingView}
            onValueChange={value => {
              if (value === 'dag' || value === 'signature' || value === 'redlining') setWaitingView(value);
            }}
            ariaLabel="Filter waiting contracts"
          />
        </header>
        <Card orientation="vertical" hasBorder className="min-w-0 overflow-hidden border-border/60 bg-card">
          <CardContent className="p-0">
            {allWaiting.length ? <ul className="min-w-0">{allWaiting.map(item => <li key={item.id} className="border-b border-border/60 last:border-b-0"><Link to={item.href as never} className="group mx-1 my-1 flex min-w-0 items-start justify-between gap-content rounded-sm border border-transparent px-content py-row transition-colors hover:border-primary hover:bg-primary-soft focus-visible:border-primary focus-visible:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><div className="min-w-0"><span className="block truncate text-body font-semibold">{item.title}</span><span className="mt-0.5 block truncate text-body text-muted-foreground">{waitingView === 'redlining' ? `${item.supplier} · ${item.detail}` : `Waiting on ${item.detail.replace(/^Waiting on /, '').split(' · ')[0]}`}</span>{item.progress && <WorkProgress {...item.progress} />}</div><span className="flex shrink-0 items-center gap-1 pt-1 text-support font-medium text-muted-foreground">{item.label}<ArrowRight className="size-4" /></span></Link></li>)}</ul> : <p className="px-content py-section text-body text-muted-foreground">{waitingView === 'dag' ? 'No approvals are waiting on others.' : waitingView === 'signature' ? 'No contracts are waiting for signatures.' : 'No supplier or Legal reviews are waiting on you.'}</p>}
          </CardContent>
        </Card>
      </section>
      <WorkSection title="Your Drafts" icon={PenLine} items={draftItems} empty="No drafts in progress." emptyState={{ icon: PenLine, title: 'No drafts in progress.', body: 'New and unfinished contract drafts will appear here.' }} />
    </div>
  </div>;
}
