import { isClosedContract } from '@/lib/close-out';
import { Link } from '@tanstack/react-router';
import { ArrowRight, FileText, Signature } from 'lucide-react';
import { useRequests } from '@/components/connect/RequestContext';
import { PageHeader, SummaryStrip } from '@/components/connect/primitives';
import { Button } from '@/components/ui/button';
import { SUPPLIER_ORG, rowsForPersona, supplierSharedContracts } from '@/lib/personas';
import { repositoryRows } from '@/data/contracts';

export function SupplierHome() {
  const context = useRequests();
  const contracts = supplierSharedContracts(repositoryRows(context.drafts, context.approvals, context.signaturePackets, context.negotiations, context.repositoryRecords));
  const signatures = rowsForPersona('Supplier', context.signaturePackets).filter(p => !isClosedContract(p.contractId, context.repositoryRecords) && p.status === 'Awaiting signatures' && p.signers.some(s => s.side === 'Supplier' && s.status !== 'Signed') && !context.signaturePackets.some(next => next.contractId === p.contractId && next.attempt > p.attempt));
  const reviews = rowsForPersona('Supplier', context.negotiations).filter(n => !isClosedContract(n.id, context.repositoryRecords) && n.status === 'Awaiting supplier');
  return <>
    <PageHeader eyebrow={`Home · ${SUPPLIER_ORG}`} title="Your workspace" description="Contracts to review and sign." right={<Button asChild variant="outline"><Link to="/my-contracts"><FileText />My Contracts</Link></Button>} />
    <SummaryStrip label="Your work summary" items={[{ label: 'To sign', value: signatures.length, tone: 'primary' }, { label: 'To review', value: reviews.length, tone: 'primary' }, { label: 'Your contracts', value: contracts.length }]} />
    <div className="grid min-w-0 gap-7 lg:grid-cols-2">
      <section aria-label="Your signatures"><header className="mb-3 flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-semibold"><Signature className="size-4" />Signatures</h2><Button asChild variant="ghost" size="icon"><Link to="/signature" aria-label="View all signatures"><ArrowRight /></Link></Button></header><div className="divide-y border-y">{signatures.slice(0, 4).map(p => <div key={p.id} className="py-4"><p className="break-words text-sm font-semibold">{p.title}</p><p className="mt-1 text-xs text-muted-foreground">{p.contractId} · v{p.version}</p><Button asChild variant="link" className="mt-2 h-auto p-0"><Link to="/signature">Review & sign<ArrowRight /></Link></Button></div>)}{!signatures.length && <p className="py-5 text-sm text-muted-foreground">No signatures waiting on you.</p>}</div></section>
      <section aria-label="Supplier reviews"><header className="mb-3 flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-semibold"><FileText className="size-4" />Supplier reviews</h2><Button asChild variant="ghost" size="icon"><Link to="/supplier-review/$id" params={{ id: reviews[0]?.id ?? 'C-1001' }} aria-label="Open supplier review"><ArrowRight /></Link></Button></header><div className="divide-y border-y">{reviews.slice(0, 4).map(review => <div key={review.id} className="py-4"><p className="break-words text-sm font-semibold">{review.title}</p><p className="mt-1 text-xs text-muted-foreground">{review.id} · Supplier response requested</p><Button asChild variant="link" className="mt-2 h-auto p-0"><Link to="/supplier-review/$id" params={{ id: review.id }}>Review contract<ArrowRight /></Link></Button></div>)}{!reviews.length && <p className="py-5 text-sm text-muted-foreground">No contracts are waiting for your review.</p>}</div></section>
    </div>
  </>;
}
