import { PageHeader } from '@/components/connect/primitives';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { ApprovalWorkspace } from './ApprovalWorkspace';
import { SignatureWorkspace } from './SignatureWorkspace';
import { usePersona } from '@/components/connect/PersonaContext';
import { useRequests } from '@/components/connect/RequestContext';

export function ExecutionWorkspace({ initialStep = 'approvals', contractId }: { initialStep?: 'approvals' | 'signature'; contractId?: string | undefined }) {
  const { persona } = usePersona();
  const { drafts, approvals } = useRequests();
  const outlineApproval = approvals.find(record => record.id === contractId && record.requestSummary?.paperType === 'Outline Agreement');

  if (persona === 'Supplier') return <>
    <PageHeader className="mb-5" title="Signatures" />
    <SignatureWorkspace contractId={contractId} />
  </>;

  if (initialStep === 'signature' && !outlineApproval) return <>
    <PageHeader className="mb-5" title="Prepare signature" right={<Button type="button" size="sm" variant="outline" asChild><Link to="/approvals-signature" search={{ ...(contractId ? { contractId } : {}), step: 'approvals' }}><ArrowLeft className="size-4"/>Back to approvals</Link></Button>} />
    <SignatureWorkspace contractId={contractId} />
  </>;

  return <>
    {outlineApproval && <div className="mb-2"><Button type="button" size="sm" variant="ghost" asChild><Link to="/outline-agreements/$id" params={{id:outlineApproval.id}}><ArrowLeft className="size-4"/>Back to Outline Agreement</Link></Button></div>}
    <PageHeader className="mb-5" title={outlineApproval ? 'DAG' : 'DAG and Signature'} right={!outlineApproval && contractId&&drafts.some(draft=>draft.id===contractId)?<Button type="button" size="sm" variant="outline" asChild><Link to="/contract-creation" search={{contractId,step:'authoring'}}><ArrowLeft className="size-4"/>Back to contract</Link></Button>:undefined} />
    <ApprovalWorkspace key={contractId??'current'} contractId={contractId} />
  </>;
}
