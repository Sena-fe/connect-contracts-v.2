import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { ArrowRight, CheckCheck, FilePlus2, PenLine, RefreshCw, Send, Sparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRequests } from '@/components/connect/RequestContext';
import { CreateContractMenu } from '@/components/connect/CreateContractMenu';
import { repositoryRows, consoleReport } from '@/data/contracts';

export type WorkItem = {
  id: string; title: string; supplier: string; detail: string; href: string; label: string; tone?: 'warning' | 'neutral'; supplierFirst?: boolean;
  progress?: { summary: string; status: string; statusTone: 'warning' | 'neutral' | 'danger'; steps: { id: string; label: string; state: 'done' | 'waiting' | 'attention' | 'danger' }[] };
};

const DRAFT_EMPTY_STATES = [
  { title: 'No drafts. No plot twists.', body: 'For once, nothing is waiting on a redline. Your next agreement can start right here.', action: 'Start a draft' },
  { title: 'The draft desk is spotless.', body: 'No half-finished contracts are hiding in here. When procurement calls, you know where to start.', action: 'Start a draft' },
  { title: 'All quiet on the contract front.', body: 'No drafts need rescuing today. Start one when the next agreement lands on your desk.', action: 'Start a draft' },
];

function WorkProgress({ summary, status, statusTone, steps }: NonNullable<WorkItem['progress']>) {
  const statusClasses = statusTone === 'warning' ? 'bg-primary-soft text-primary' : statusTone === 'danger' ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground';
  const stateClasses = { done: 'bg-favorable', waiting: 'bg-muted-foreground/40', attention: 'bg-primary', danger: 'bg-destructive' };
  const accessibleSteps = steps.map(step => `${step.label}: ${step.state === 'done' ? 'complete' : step.state === 'waiting' ? 'pending' : step.state === 'attention' ? 'in progress' : 'declined'}`).join('; ');

  return <span className="mt-1 inline-flex flex-wrap items-center gap-2 text-[11px]">
    <span className="inline-flex items-center gap-1" role="img" aria-label={`${summary}. ${accessibleSteps}`}>
      {steps.map(step => <span key={step.id} title={`${step.label} · ${step.state === 'done' ? 'Complete' : step.state === 'waiting' ? 'Pending' : step.state === 'attention' ? 'In progress' : 'Declined'}`} className={`size-2 rounded-full ${stateClasses[step.state]}`} />)}
    </span>
    <span className="tabular-nums text-muted-foreground">{summary}</span>
    <span className={`rounded-full px-1.5 py-0.5 font-medium ${statusClasses}`}>{status}</span>
  </span>;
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
    <span aria-hidden="true" className="relative grid size-16 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary sm:size-20">
      <FilePlus2 className="size-8 sm:size-9" strokeWidth={1.6} />
      <Sparkles className="absolute -right-1 -top-1 size-5 rounded-full bg-card p-0.5 text-primary" />
    </span>
    <div className="min-w-0">
      <p className="text-sm font-semibold">{message.title}</p>
      <p className="mt-1 max-w-sm text-sm leading-5 text-muted-foreground">{message.body}</p>
      <CreateContractMenu label={message.action} size="sm" variant="outline" className="mt-4" />
    </div>
  </div>;
}

function WorkEmptyState({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return <div className="flex min-h-36 items-center gap-4 px-5 py-6">
    <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
      <Icon className="size-7" strokeWidth={1.7} />
    </span>
    <div className="min-w-0">
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-sm leading-5 text-muted-foreground">{body}</p>
    </div>
  </div>;
}

export function WorkSection({ title, description, icon: Icon, items, empty, emptyState, href, linkLabel }: {
  title: string; description: string; icon: LucideIcon; items: WorkItem[]; empty: string; emptyState?: { icon: LucideIcon; title: string; body: string }; href?: string; linkLabel?: string;
}) {
  return <section className="min-w-0" aria-label={title}>
    <header className="flex min-h-10 items-center justify-between gap-3 pb-2">
      <div className="min-w-0"><div className="flex items-center gap-2"><h2 className="text-base font-semibold tracking-tight">{title}</h2><span className="text-xs tabular-nums text-muted-foreground">{items.length} items</span></div>{description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}</div>
      {href && linkLabel && <Button asChild variant="ghost" size="sm" className="-mr-2 shrink-0"><Link to={href as never}>{linkLabel}<ArrowRight /></Link></Button>}
    </header>
    {items.length ? <ul className="overflow-hidden rounded-xl border bg-card">{items.slice(0, href ? 4 : items.length).map(item => <li key={item.id} className="border-b last:border-b-0">
      <Link to={item.href as never} className="group flex min-w-0 items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${item.tone === 'warning' ? 'bg-primary-soft text-primary' : 'bg-muted text-muted-foreground'}`} aria-hidden="true"><Icon className="size-4" /></span>
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.title}</span><span className="mt-0.5 block truncate text-sm text-muted-foreground">{item.supplier}{item.detail ? ` · ${item.detail}` : ''}</span>{item.progress && <WorkProgress {...item.progress} />}</span>
        <span className={`shrink-0 text-xs font-medium ${item.tone === 'warning' ? 'text-primary' : 'text-muted-foreground'}`}>{item.label}</span>
        <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>)}</ul> : title === 'Continue drafting' ? <DraftsEmptyState /> : emptyState ? <WorkEmptyState {...emptyState} /> : <p className="px-4 py-5 text-sm text-muted-foreground">{empty}</p>}
    {href && linkLabel && items.length > 4 && <div className="border-t px-4 py-2 text-xs text-muted-foreground">Showing 4 of {items.length}. <Link to={href as never} className="font-medium text-foreground underline-offset-4 hover:underline">{linkLabel}</Link></div>}
  </section>;
}

export function BuyerHome() {
  const ctx = useRequests();
  const [waitingView, setWaitingView] = useState<'dag' | 'signature' | 'review'>('dag');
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
  const inReviewItems = reviewItems.filter(item => item.id.startsWith('supplier-review-') || item.id.startsWith('legal-'));

  const renewalItems: WorkItem[] = report.deadlines.filter(d => d.kind === 'Renewal' && d.days <= 90).filter(d => {
    const renewal = ctx.renewals.find(r => r.contractId === d.contractId);
    return renewal?.status !== 'Closed' && renewal?.status !== 'Renewal initiated' && !(renewal?.assessment.decision === 'Exit' && renewal.notice);
  }).sort((a, b) => a.days - b.days).map(d => {
    const renewal = ctx.renewals.find(r => r.contractId === d.contractId);
    const due = d.days < 0 ? `${Math.abs(d.days)} days overdue` : d.days === 0 ? 'Due today' : `Due in ${d.days} days`;
    return { id: d.id, title: d.title, supplier: getRow(d.contractId)?.supplier ?? 'Supplier', supplierFirst: true, detail: `${d.days < 0 ? 'Notice deadline' : 'Renewal review'} · ${d.date}`, href: `/renewals?contractId=${encodeURIComponent(d.contractId)}`, label: renewal?.status === 'Not started' || !renewal ? due : renewal.status, tone: d.days <= 30 ? 'warning' : 'neutral' };
  });

  const attentionItems = [...reviewItems.filter(item => item.tone === 'warning'), ...renewalItems.slice(0, 3)];
  const dagItems = reviewItems.filter(item => item.id.startsWith('dag-'));
  const allWaiting = waitingView === 'dag' ? dagItems : waitingView === 'signature' ? signatureItems : inReviewItems;

  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-2xl font-semibold tracking-tight">My Work</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Manage your contracts and upcoming commitments.</p></div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" asChild><Link to="/repository">View all contracts<ArrowRight /></Link></Button><Button variant="outline" asChild><Link to="/outline-agreements">View all outline agreements<ArrowRight /></Link></Button><CreateContractMenu /></div>
    </header>

    <div className="grid min-w-0 gap-x-8 gap-y-7 xl:grid-cols-[minmax(0,1.65fr)_minmax(18rem,1fr)]">
      <WorkSection title="Needs your attention" description="Supplier responses, returned reviews, and contracts nearing renewal" icon={CheckCheck} items={attentionItems} empty="Nothing needs your attention right now." emptyState={{ icon: CheckCheck, title: 'All caught up for now.', body: 'Supplier responses, returned reviews, and upcoming renewal deadlines will appear here.' }} href="/approvals-signature" linkLabel="View all" />
      <WorkSection title="Upcoming" description="Renewal deadlines in the next 90 days" icon={RefreshCw} items={renewalItems} empty="No upcoming deadlines." emptyState={{ icon: RefreshCw, title: 'No deadlines coming up.', body: 'Contract renewal dates will appear here.' }} href="/renewals" linkLabel="All renewals" />
      <section className="min-w-0" aria-label="Waiting for others">
        <header className="flex flex-wrap items-center gap-2 pb-2" aria-label="Waiting for others">
          <h2 className="text-base font-semibold tracking-tight">Waiting for others</h2>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter waiting contracts">
            <button type="button" aria-pressed={waitingView === 'dag'} onClick={() => setWaitingView('dag')} className={`rounded-full border px-3 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${waitingView === 'dag' ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted'}`}>In DAG ({dagItems.length})</button>
            <button type="button" aria-pressed={waitingView === 'signature'} onClick={() => setWaitingView('signature')} className={`rounded-full border px-3 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${waitingView === 'signature' ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted'}`}>In Signature ({signatureItems.length})</button>
            <button type="button" aria-pressed={waitingView === 'review'} onClick={() => setWaitingView('review')} className={`rounded-full border px-3 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${waitingView === 'review' ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted'}`}>In Review ({inReviewItems.length})</button>
          </div>
        </header>
        {allWaiting.length ? <ul className="overflow-hidden rounded-xl border bg-card">{allWaiting.map(item => <li key={item.id} className="border-b last:border-b-0"><Link to={item.href as never} className="group block px-4 py-3.5 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"><div className="flex items-start justify-between gap-4"><div className="min-w-0"><span className="block truncate text-sm font-semibold">{item.title}</span><span className="mt-0.5 block truncate text-sm text-muted-foreground">{waitingView === 'review' ? `${item.supplier} · ${item.detail}` : `Waiting on ${item.detail.replace(/^Waiting on /, '').split(' · ')[0]}`}</span>{item.progress && <WorkProgress {...item.progress} />}</div><span className="flex shrink-0 items-center gap-1 pt-1 text-xs font-medium text-muted-foreground">{item.label}<ArrowRight className="size-3.5" /></span></div></Link></li>)}</ul> : <p className="rounded-xl border px-4 py-5 text-sm text-muted-foreground">{waitingView === 'dag' ? 'No approvals are waiting on others.' : waitingView === 'signature' ? 'No contracts are waiting for signatures.' : 'No supplier or Legal reviews are waiting on you.'}</p>}
      </section>
      <WorkSection title="Your Drafts" description="Continue a draft or review its current status" icon={PenLine} items={draftItems} empty="No drafts in progress." emptyState={{ icon: PenLine, title: 'No drafts in progress.', body: 'New and unfinished contract drafts will appear here.' }} />
    </div>
  </div>;
}
