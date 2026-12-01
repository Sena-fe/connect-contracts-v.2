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
  const message = DRAFT_EMPTY_STATES[choice];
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
  return <section className="min-w-0 rounded-lg border bg-card" aria-label={title}>
    <header className="flex items-start gap-3 border-b px-4 py-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-muted text-foreground"><Icon className="size-4" /></span>
      <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><h2 className="font-semibold">{title}</h2><span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground">{items.length}</span></div><p className="mt-0.5 text-xs text-muted-foreground">{description}</p></div>
      {href && linkLabel && <Button asChild variant="ghost" size="sm" className="-mr-2 shrink-0"><Link to={href as never}>{linkLabel}<ArrowRight /></Link></Button>}
    </header>
    {items.length ? <ul className="divide-y">{items.slice(0, href ? 4 : items.length).map(item => <li key={item.id}>
      <Link to={item.href as never} className="flex min-w-0 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className={`size-2 shrink-0 rounded-full ${item.tone === 'warning' ? 'bg-primary' : 'bg-muted-foreground/40'}`} aria-hidden="true" />
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{item.supplierFirst ? <><span>{item.supplier}</span><span className="px-1.5 text-muted-foreground" aria-hidden="true">·</span><span>{item.title}</span></> : item.title}</span><span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.supplierFirst ? item.detail : `${item.supplier} · ${item.detail}`}</span>{item.progress && <WorkProgress {...item.progress} />}</span>
        <span className="shrink-0 text-xs font-medium text-muted-foreground">{item.label}</span>
        <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>)}</ul> : title === 'Continue drafting' ? <DraftsEmptyState /> : emptyState ? <WorkEmptyState {...emptyState} /> : <p className="px-4 py-5 text-sm text-muted-foreground">{empty}</p>}
    {href && linkLabel && items.length > 4 && <div className="border-t px-4 py-2 text-xs text-muted-foreground">Showing 4 of {items.length}. <Link to={href as never} className="font-medium text-foreground underline-offset-4 hover:underline">{linkLabel}</Link></div>}
  </section>;
}

export function BuyerHome() {
  const ctx = useRequests();
  const rows = repositoryRows(ctx.drafts, ctx.approvals, ctx.signaturePackets, ctx.negotiations, ctx.repositoryRecords);
  const report = consoleReport(ctx);
  const getRow = (id: string) => rows.find(row => row.id === id);
  const draftItems: WorkItem[] = rows.filter(row => row.stage === 'Authoring' && row.draft).map(row => ({
    id: row.id, title: row.title || 'Untitled contract', supplier: row.supplier || 'Supplier not selected',
    detail: row.draft?.legal?.status === 'Changes proposed' ? 'Legal requested changes' : row.draft?.legal?.status === 'In review' ? 'Legal pre-review in progress' : 'Draft in progress',
    href: `/contract-creation?contractId=${encodeURIComponent(row.id)}&step=authoring`, label: 'Continue',
    tone: row.draft?.legal?.status === 'Changes proposed' ? 'warning' : 'neutral',
  }));

  const reviewItems: WorkItem[] = [
    ...ctx.drafts.filter(d => !ctx.repositoryRecords.some(r => r.id === d.id && (r.archived || r.closeOut?.status === 'Closed')) && ['In review', 'Changes proposed'].includes(d.legal?.status ?? '')).map(d => ({
      id: `legal-${d.id}`, title: d.title || 'Untitled contract', supplier: d.supplier || 'Supplier not selected', supplierFirst: true, detail: d.legal?.status === 'Changes proposed' ? 'Legal returned comments · pre-review' : 'Legal pre-review in progress',
      href: `/contract-creation?contractId=${encodeURIComponent(d.id)}&step=authoring`, label: d.legal?.status === 'Changes proposed' ? 'Review changes' : 'Open review', tone: d.legal?.status === 'Changes proposed' ? 'warning' as const : 'neutral' as const,
    })),
    ...ctx.approvals.filter(a => ['In review', 'Changes requested'].includes(a.status)).map(a => {
      const waiting = a.reviewers.filter(r => r.status === 'Pending').map(r => r.role);
      const approved = a.reviewers.filter(reviewer => reviewer.status === 'Approved').length;
      return { id: `dag-${a.id}`, title: a.title, supplier: a.supplier, supplierFirst: true, detail: a.status === 'Changes requested' ? `DAG · ${a.events[0]?.note || 'Changes requested'}` : `Waiting on ${waiting.slice(0, 2).join(', ') || 'reviewers'}${waiting.length > 2 ? ` +${waiting.length - 2}` : ''}`, href: `/approvals-signature?contractId=${encodeURIComponent(a.id)}&step=approvals`, label: a.status === 'Changes requested' ? 'Review changes' : 'Track DAG', tone: a.status === 'Changes requested' ? 'warning' as const : 'neutral' as const, progress: { summary: `${approved} of ${a.reviewers.length} approved`, status: a.status === 'Changes requested' ? 'Changes requested' : 'In DAG', statusTone: a.status === 'Changes requested' ? 'warning' as const : 'neutral' as const, steps: a.reviewers.map(reviewer => ({ id: reviewer.role, label: `${reviewer.role} · ${reviewer.who}`, state: reviewer.status === 'Approved' ? 'done' as const : 'waiting' as const })) } };
    }),
  ].sort((a, b) => (a.tone === 'warning' ? 0 : 1) - (b.tone === 'warning' ? 0 : 1));

  const signatureItems: WorkItem[] = ctx.signaturePackets.filter(p => ['Ready to send', 'Awaiting signatures'].includes(p.status)).map(p => {
    const pending = p.signers.filter(s => s.status !== 'Signed').map(s => s.name || s.side);
    const signed = p.signers.filter(s => s.status === 'Signed').length;
    return { id: p.id, title: p.title, supplier: p.supplier, supplierFirst: true, detail: p.status === 'Ready to send' ? 'Approved · packet ready to send' : `Awaiting ${pending.join(' and ') || 'signatures'}`, href: `/approvals-signature?contractId=${encodeURIComponent(p.contractId)}&step=signature`, label: p.status === 'Ready to send' ? 'Prepare' : 'Track signatures', tone: 'neutral', progress: { summary: `${signed} of ${p.signers.length} signed`, status: p.status, statusTone: p.status === 'Ready to send' ? 'warning' as const : 'neutral' as const, steps: p.signers.map(signer => ({ id: `${p.id}-${signer.side}`, label: `${signer.side} · ${signer.name || 'Signer'}`, state: signer.status === 'Signed' ? 'done' as const : signer.status === 'Viewed' ? 'attention' as const : signer.status === 'Declined' ? 'danger' as const : 'waiting' as const })) } };
  });

  const renewalItems: WorkItem[] = report.deadlines.filter(d => d.kind === 'Renewal' && d.days <= 90).filter(d => {
    const renewal = ctx.renewals.find(r => r.contractId === d.contractId);
    return renewal?.status !== 'Closed' && renewal?.status !== 'Renewal initiated' && !(renewal?.assessment.decision === 'Exit' && renewal.notice);
  }).sort((a, b) => a.days - b.days).map(d => {
    const renewal = ctx.renewals.find(r => r.contractId === d.contractId);
    const due = d.days < 0 ? `${Math.abs(d.days)} days overdue` : d.days === 0 ? 'Due today' : `Due in ${d.days} days`;
    return { id: d.id, title: d.title, supplier: getRow(d.contractId)?.supplier ?? 'Supplier', supplierFirst: true, detail: `${d.days < 0 ? 'Notice deadline' : 'Renewal review'} · ${d.date}`, href: `/renewals?contractId=${encodeURIComponent(d.contractId)}`, label: renewal?.status === 'Not started' || !renewal ? due : renewal.status, tone: d.days <= 30 ? 'warning' : 'neutral' };
  });

  return <div className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Procurement workspace</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">My Work</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Pick up contract work where it needs you: drafts, reviews, signatures and renewals.</p></div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" asChild><Link to="/repository">View all contracts<ArrowRight /></Link></Button><CreateContractMenu /></div>
    </header>

    <div className="grid min-w-0 gap-4 xl:grid-cols-2">
      <WorkSection title="Continue drafting" description="Your unfinished contract drafts" icon={PenLine} items={draftItems} empty="No unfinished drafts. Start a contract when you're ready." />
      <WorkSection title="Reviews & approvals" description="Legal pre-review and DAG decisions" icon={CheckCheck} items={reviewItems} empty="Nothing is waiting in Legal pre-review or DAG. New decisions will appear here." emptyState={{ icon: CheckCheck, title: 'The approval queue is having a quiet day.', body: 'Legal pre-reviews and DAG decisions that need your attention will show up here as soon as they arrive.' }} href="/approvals-signature" linkLabel="Open approvals" />
      <WorkSection title="Signatures" description="Approved contracts still moving toward execution" icon={Send} items={signatureItems} empty="No signature packets need attention. We’ll show them here once a contract is ready to sign." emptyState={{ icon: PenLine, title: 'No pens waiting on you. For now.', body: 'Approved agreements ready for signature and packets in progress will appear here.' }} href="/signature" linkLabel="Open signatures" />
      <WorkSection title="Renewals to plan" description="Notice deadlines and reviews due in the next 90 days" icon={RefreshCw} items={renewalItems} empty="No renewal deadlines in the next 90 days. Upcoming notice dates will appear here." emptyState={{ icon: RefreshCw, title: 'No renewals knocking. (Yet.)', body: 'Notice deadlines and reviews due in the next 90 days will appear here. Enjoy the clear runway.' }} href="/renewals" linkLabel="All renewals" />
    </div>
  </div>;
}
