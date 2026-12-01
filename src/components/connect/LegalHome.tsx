import { Link } from '@tanstack/react-router';
import { ArrowRight, CheckCheck, Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRequests } from '@/components/connect/RequestContext';
import { WorkSection, type WorkItem } from '@/components/connect/BuyerHome';
import { isClosedContract } from '@/lib/close-out';
import { reviewTurn } from '@/lib/negotiation-collaboration';

export function LegalHome() {
  const { drafts, negotiations, approvals, repositoryRecords } = useRequests();
  const reviews: WorkItem[] = [
    ...drafts
      .filter(d => !isClosedContract(d.id, repositoryRecords) && ['In review', 'Changes proposed'].includes(d.legal?.status ?? ''))
      .map(d => ({
        id: `draft-${d.id}`,
        title: d.title || 'Untitled contract',
        supplier: d.supplier || 'Supplier not selected',
        supplierFirst: true,
        detail: d.legal?.status === 'Changes proposed' ? 'Changes requested by Legal' : 'Contract review requested',
        href: `/contract-creation?contractId=${encodeURIComponent(d.id)}&step=authoring`,
        label: d.legal?.status === 'Changes proposed' ? 'Review changes' : 'Review',
        tone: d.legal?.status === 'Changes proposed' ? 'warning' as const : 'neutral' as const,
      })),
    ...negotiations
      .filter(n => !isClosedContract(n.id, repositoryRecords) && reviewTurn(n, 'Legal'))
      .map(n => ({
        id: `negotiation-${n.id}`,
        title: n.title,
        supplier: n.supplier,
        supplierFirst: true,
        detail: `Negotiation · Round ${n.round}`,
        href: `/contract-creation?contractId=${encodeURIComponent(n.id)}&step=negotiation`,
        label: 'Review terms',
        tone: 'neutral' as const,
      })),
  ];

  const dagItems: WorkItem[] = approvals
    .filter(a => !isClosedContract(a.id, repositoryRecords)
      && ['In review', 'Changes requested'].includes(a.status)
      && a.reviewers.some(r => r.role.startsWith('Legal') && r.status === 'Pending'))
    .map(a => {
      const legalReviewers = a.reviewers.filter(r => r.role.startsWith('Legal'));
      const waiting = legalReviewers.filter(r => r.status === 'Pending').map(r => r.role);
      const approved = a.reviewers.filter(r => r.status === 'Approved').length;
      return {
        id: `dag-${a.id}`,
        title: a.title,
        supplier: a.supplier,
        supplierFirst: true,
        detail: a.status === 'Changes requested' ? `DAG · ${a.events[0]?.note || 'Changes requested'}` : `Your Legal decision · ${waiting.join(', ')}`,
        href: `/approvals-signature?contractId=${encodeURIComponent(a.id)}&step=approvals`,
        label: a.status === 'Changes requested' ? 'Review changes' : 'Review DAG',
        tone: a.status === 'Changes requested' ? 'warning' as const : 'neutral' as const,
        progress: {
          summary: `${approved} of ${a.reviewers.length} approvals complete`,
          status: a.status === 'Changes requested' ? 'Changes requested' : 'In DAG',
          statusTone: a.status === 'Changes requested' ? 'warning' as const : 'neutral' as const,
          steps: a.reviewers.map(r => ({ id: r.role, label: `${r.role} · ${r.who}`, state: r.status === 'Approved' ? 'done' as const : 'waiting' as const })),
        },
      };
    });

  return <div className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-2xl font-semibold tracking-tight">My Work</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Review contracts sent to Legal and make your DAG approval decisions.</p></div>
      <Button variant="outline" asChild><Link to="/repository">View all contracts<ArrowRight /></Link></Button>
    </header>

    <div className="grid min-w-0 gap-4 xl:grid-cols-2">
      <WorkSection title="Reviews" description="Contract and negotiation reviews requested from Legal" icon={Scale} items={reviews} empty="No reviews are waiting on Legal." emptyState={{ icon: Scale, title: 'Your review queue is clear.', body: 'Contract and negotiation reviews requested from Legal will appear here.' }} href="/approvals-signature" linkLabel="Open review queue" />
      <WorkSection title="DAG approvals" description="Approval decisions assigned to Legal" icon={CheckCheck} items={dagItems} empty="No DAG decisions are waiting on Legal." emptyState={{ icon: CheckCheck, title: 'No Legal decisions are due.', body: 'Contracts that need your approval in the DAG will appear here.' }} href="/approvals" linkLabel="Open approvals" />
    </div>
  </div>;
}
