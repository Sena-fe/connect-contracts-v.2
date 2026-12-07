import { Link } from '@tanstack/react-router';
import { ArrowUpRight, Check, Circle, Clock3, MessageSquare, Paperclip } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pill } from '@/components/connect/primitives';
import { SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useRequests } from '@/components/connect/RequestContext';
import { clausePlainText, isCommercial, TEMPLATES, type ApprovalRecord, type AuthoringDraft, type RepositoryRow, type SignaturePacket } from '@/data/contracts';

type WorkflowStatus = 'On Draft' | 'On DAG' | 'On Signature';
type DraftStep = { title: string; complete: boolean; missing: string[]; detail?: string };

function draftSteps(draft: AuthoringDraft): DraftStep[] {
  const type = TEMPLATES.find(template => template.id === draft.templateId)?.type ?? 'MSA';
  const missingSetup = [
    !draft.title.trim() && 'Contract name',
    !draft.supplier && 'Supplier',
    !draft.entity && 'Legal entity',
    !draft.category && 'Category',
    !draft.subcategory && 'Subcategory',
    !draft.zone && 'Zone',
    !draft.start && 'Start date',
    !draft.end && 'End date',
    draft.start && draft.end && draft.end <= draft.start && 'End date after start date',
    ['SOW', 'Amendment'].includes(type) && !draft.parentId && 'Parent agreement',
  ].filter((item): item is string => typeof item === 'string');
  const missingTerms = [
    !draft.start && 'Start date',
    !draft.end && 'End date',
    draft.start && draft.end && draft.end <= draft.start && 'Valid contract term',
    isCommercial(type) && (!draft.value.trim() || !Number.isFinite(Number(draft.value)) || Number(draft.value) < 0) && 'Committed value',
    !draft.law.trim() && 'Governing law',
    isCommercial(type) && (!draft.paymentDays.trim() || !Number.isInteger(Number(draft.paymentDays)) || Number(draft.paymentDays) < 1) && 'Payment terms',
  ].filter((item): item is string => typeof item === 'string');
  const missingClauses = [
    !clausePlainText(draft.scope).trim() && 'Scope',
    ...(!draft.clauses.length ? ['At least one clause'] : draft.clauses.flatMap(clause => clausePlainText(clause.text).trim() ? [] : [`${clause.name || 'Unnamed clause'} wording`])),
  ].filter((item): item is string => typeof item === 'string');
  const legalDone = draft.legal?.status === 'Validated' && draft.legal.version === draft.versions.length || draft.legalPreReviewSkipped || draft.status === 'Negotiation';
  const supplierDone = draft.supplierPreReviewApproved || draft.supplierReviewSkipped || draft.status === 'Negotiation';
  const missingDocs = (['Negotiation deck', 'Supplier emails'] as const).filter(category => !draft.supportingDocuments?.some(document => document.category === category));
  const legalDetail = draft.legal?.status === 'Validated' && draft.legal.version === draft.versions.length
    ? `Legal validated v${draft.legal.version}`
    : draft.legal?.status === 'Changes proposed' ? `Changes requested${draft.legal.note ? ` · ${draft.legal.note}` : ''}`
      : draft.legal?.status === 'In review' ? 'Legal review in progress'
        : draft.legalPreReviewSkipped ? 'Skipped'
          : draft.status === 'Negotiation' ? 'No completed Legal review recorded' : 'Not reviewed';
  const supplierDetail = draft.supplierPreReviewApproved ? 'Supplier approved the draft'
    : draft.supplierReviewSkipped ? 'Skipped with acknowledgement'
      : draft.status === 'Negotiation' ? 'Shared with supplier · approval pending' : 'Not shared for review';
  return [
    { title: 'Contract setup', complete: missingSetup.length === 0, missing: missingSetup },
    { title: 'Commercial terms', complete: missingTerms.length === 0, missing: missingTerms },
    { title: 'Scope & clauses', complete: missingClauses.length === 0, missing: missingClauses },
    { title: 'Legal validation', complete: legalDone, missing: legalDone ? [] : ['Complete or explicitly skip Legal review'], detail: legalDetail },
    { title: 'Supplier pre-review', complete: supplierDone, missing: supplierDone ? [] : ['Share the draft with the supplier or record an acknowledged skip'], detail: supplierDetail },
    { title: 'Supporting documents', complete: missingDocs.length === 0, missing: missingDocs, detail: `${draft.supportingDocuments?.length ?? 0} attached · Negotiation deck and Supplier emails are required` },
  ];
}

function StatusLine({ label, value }: { label: string; value: string }) {
  return <div className="flex items-start justify-between gap-4 border-b py-2.5 text-sm last:border-b-0"><dt className="text-muted-foreground">{label}</dt><dd className="max-w-[62%] text-right font-medium">{value}</dd></div>;
}

function TaskProgressRing({ done, total }: { done: number; total: number }) {
  const radius = 10; const circumference = 2 * Math.PI * radius; const progress = total ? done / total : 0;
  return <span className="relative grid size-7 shrink-0 place-items-center" role="img" aria-label={`${done} of ${total} tasks complete`}><svg viewBox="0 0 28 28" className="absolute inset-0 size-7 -rotate-90"><circle cx="14" cy="14" r={radius} fill="none" stroke="currentColor" strokeOpacity=".18" strokeWidth="3"/><circle cx="14" cy="14" r={radius} fill="none" stroke="var(--favorable)" strokeWidth="3" strokeDasharray={circumference} strokeDashoffset={circumference*(1-progress)} strokeLinecap="round" className="transition-[stroke-dashoffset] duration-500"/></svg><span className="text-[8px] font-semibold tabular-nums">{done}/{total}</span></span>;
}

function DraftPreview({ row, draft }: { row: RepositoryRow; draft: AuthoringDraft }) {
  const steps = draftSteps(draft);
  const editorStep=draft.demoTask==='supporting'?'supporting':draft.demoTask==='clauses'?'clauses':draft.demoTask==='review'?'review':draft.demoTask==='approvals'?'approvals':draft.status==='Negotiation'?'supplier-review':'authoring';
  const done = steps.filter(step => step.complete).length;
  return <>
    <SheetHeader className="border-b p-5 pr-14 text-left">
      <SheetDescription>{row.id} · {draft.status === 'Negotiation' ? 'Redlining' : 'Drafting'}</SheetDescription>
      <SheetTitle className="break-words text-base">{row.title || 'Untitled contract'}</SheetTitle>
      <p className="text-sm text-muted-foreground">{row.supplier || 'Supplier not selected'} · {draft.owner}</p>
      <Button asChild size="lg" className="mt-2 w-full bg-[#f4c542] text-[#20242b] hover:bg-[#e7b934]"><Link to="/contract-creation" search={{ contractId: row.id, step: editorStep }}>{draft.status === 'Negotiation' ? 'Open contract redlining' : 'Continue editing'}<ArrowUpRight className="size-4" /></Link></Button>
    </SheetHeader>
    <div className="space-y-5 p-5">
      <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold">Task progress</h3><div className="flex items-center gap-2"><TaskProgressRing done={done} total={steps.length}/><span className="text-xs tabular-nums text-muted-foreground">{done} of {steps.length} complete</span></div></div>
      <ol className="divide-y border-y">
        {steps.map((step, index) => <li key={step.title} className="py-3">
          <div className="flex items-start gap-3">
            <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${step.complete ? 'bg-favorable text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{step.complete ? <Check className="size-3.5" /> : <Circle className="size-2.5" />}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-3"><p className="text-sm font-medium">{index + 1}. {step.title}</p><span className={`shrink-0 text-xs ${step.complete ? 'text-favorable' : 'text-muted-foreground'}`}>{step.complete ? 'Done' : 'Incomplete'}</span></div>
              {step.detail && <p className="mt-1 text-xs text-muted-foreground">{step.detail}</p>}
              {step.missing.length > 0 && <p className="mt-1 text-xs text-muted-foreground">{index === 5 ? 'Missing required documents' : 'Still needed'}: {step.missing.join(', ')}</p>}
            </div>
          </div>
        </li>)}
      </ol>
      <section aria-label="Review progress" className="divide-y border-y">
        <StatusLine label="Legal review" value={steps[3]?.detail ?? 'Not reviewed'} />
        <StatusLine label="Supplier review" value={steps[4]?.detail ?? 'Not shared for review'} />
        <StatusLine label="Supporting documents" value={`${draft.supportingDocuments?.length ?? 0} attached · ${steps[5]?.missing.length ?? 0} required missing`} />
      </section>
    </div>
  </>;
}

function DagPreview({ row, approval }: { row: RepositoryRow; approval: ApprovalRecord | undefined }) {
  const reviewers = approval?.reviewers ?? [];
  const comments = [
    ...(approval?.events.filter(event => /changes requested|comment|returned/i.test(event.action) && event.note.trim()).map(event => ({ id: `event-${event.sequence}`, text: event.note, author: event.who, source: event.action })) ?? []),
    ...reviewers.filter(reviewer => reviewer.note.trim() && reviewer.note !== 'Prior intake approval · demo').map((reviewer, index) => ({ id: `reviewer-${index}`, text: reviewer.note, author: reviewer.who, source: reviewer.role })),
  ].slice(0, 3);
  return <>
    <SheetHeader className="border-b p-5 pr-14 text-left">
      <SheetDescription>{row.id} · {approval?.status === 'Changes requested' ? 'Changes requested' : 'In DAG'}</SheetDescription>
      <SheetTitle className="break-words text-base">{row.title}</SheetTitle>
      <div className="flex flex-wrap items-center gap-2"><Pill tone={approval?.status === 'Changes requested' ? 'unfavorable' : 'primary'}>{approval?.status ?? 'In DAG'}</Pill><span className="text-xs text-muted-foreground">{reviewers.filter(reviewer => reviewer.status === 'Approved').length} of {reviewers.length} approved</span></div>
      <Button asChild size="lg" className="mt-2 w-full bg-[#f4c542] text-[#20242b] hover:bg-[#e7b934]"><Link to="/contract-creation" search={{ contractId: row.id, step: 'approvals' }}>{approval?.status === 'Changes requested' ? 'Review requested changes' : 'Open DAG approval'}<ArrowUpRight className="size-4" /></Link></Button>
    </SheetHeader>
    <div className="space-y-5 p-5">
      <section><h3 className="mb-2 text-sm font-semibold">Reviewers</h3>{reviewers.length ? <ul className="divide-y border-y">{reviewers.map((reviewer, index) => <li key={`${reviewer.role}-${reviewer.who}-${index}`} className="flex items-start justify-between gap-3 py-3"><div><p className="text-sm font-medium">{reviewer.role}</p><p className="mt-0.5 text-xs text-muted-foreground">{reviewer.who}</p>{reviewer.note && <p className="mt-1 text-xs text-muted-foreground">{reviewer.note}</p>}</div><span className={`inline-flex items-center gap-1.5 text-xs ${reviewer.status === 'Approved' ? 'text-favorable' : 'text-muted-foreground'}`}>{reviewer.status === 'Approved' ? <Check className="size-3.5" /> : <Clock3 className="size-3.5" />}{reviewer.status}</span></li>)}</ul> : <p className="border-y py-3 text-sm text-muted-foreground">Reviewer details are not available.</p>}</section>
      <section><h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><MessageSquare className="size-4" />Comments</h3>{comments.length ? <ul className="divide-y border-y">{comments.map(comment => <li key={comment.id} className="py-3"><p className="text-sm">{comment.text}</p><p className="mt-1 text-xs text-muted-foreground">{comment.author} · {comment.source}</p></li>)}</ul> : <p className="border-y py-3 text-sm text-muted-foreground">No comments recorded.</p>}</section>
      {approval?.supportingDocuments && <p className="flex items-center gap-2 text-xs text-muted-foreground"><Paperclip className="size-3.5" />{approval.supportingDocuments.length} supporting document{approval.supportingDocuments.length === 1 ? '' : 's'} in the DAG packet</p>}
    </div>
  </>;
}

function SignaturePreview({ row, packet, approval }: { row: RepositoryRow; packet: SignaturePacket | undefined; approval: ApprovalRecord | undefined }) {
  const signers = packet?.signers ?? approval?.signers.map(signer => ({ ...signer, email: '', status: 'Pending' as const, signedAt: null })) ?? [];
  const signed = signers.filter(signer => signer.status === 'Signed').length;
  return <>
    <SheetHeader className="border-b p-5 pr-14 text-left">
      <SheetDescription>{row.id} · Signature</SheetDescription>
      <SheetTitle className="break-words text-base">{row.title}</SheetTitle>
      <div className="flex flex-wrap items-center gap-2"><Pill tone={packet?.status === 'Declined' ? 'unfavorable' : 'primary'}>{packet?.status ?? 'Ready to send'}</Pill><span className="text-xs text-muted-foreground">{signed} of {signers.length} signed</span></div>
      <Button asChild size="lg" className="mt-2 w-full bg-[#f4c542] text-[#20242b] hover:bg-[#e7b934]"><Link to="/contract-creation" search={{ contractId: row.id, step: 'approvals' }}>Open signature task<ArrowUpRight className="size-4" /></Link></Button>
    </SheetHeader>
    <div className="space-y-5 p-5">
      <section><h3 className="mb-2 text-sm font-semibold">Signers</h3>{signers.length ? <ul className="divide-y border-y">{signers.map((signer, index) => <li key={`${signer.side}-${signer.name}-${index}`} className="flex items-start justify-between gap-3 py-3"><div><p className="text-sm font-medium">{signer.name || `${signer.side} signer`}</p><p className="mt-0.5 text-xs text-muted-foreground">{signer.side}{signer.signedAt ? ` · ${signer.signedAt}` : ''}</p></div><span className={`inline-flex items-center gap-1.5 text-xs ${signer.status === 'Signed' ? 'text-favorable' : 'text-muted-foreground'}`}>{signer.status === 'Signed' ? <Check className="size-3.5" /> : <Clock3 className="size-3.5" />}{signer.status}</span></li>)}</ul> : <p className="border-y py-3 text-sm text-muted-foreground">Signer details are not available.</p>}</section>
      {packet?.events[0] && <section><h3 className="mb-2 text-sm font-semibold">Latest activity</h3><div className="border-y py-3"><p className="text-sm">{packet.events[0].action}</p><p className="mt-1 text-xs text-muted-foreground">{packet.events[0].who}{packet.events[0].note ? ` · ${packet.events[0].note}` : ''}</p></div></section>}
    </div>
  </>;
}

export function RepositoryWorkflowPreview({ row, status }: { row: RepositoryRow; status: WorkflowStatus }) {
  const context = useRequests();
  const draft = context.drafts.find(item => item.id === row.id);
  const approval = context.approvals.find(item => item.id === row.id);
  const packet = context.signaturePackets.filter(item => item.contractId === row.id && item.status !== 'Voided').at(-1);
  if (status === 'On Draft' && draft) return <DraftPreview row={row} draft={draft} />;
  if (status === 'On DAG') return <DagPreview row={row} approval={approval} />;
  if (status === 'On Signature') return <SignaturePreview row={row} packet={packet} approval={approval} />;
  return null;
}
