import { PageHeader } from '@/components/connect/primitives';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { ApprovalWorkspace } from './ApprovalWorkspace';
import { SignatureWorkspace } from './SignatureWorkspace';
import { usePersona } from '@/components/connect/PersonaContext';
import { useRequests } from '@/components/connect/RequestContext';

export function ExecutionWorkspace({ contractId }: { initialStep?: 'approvals' | 'signature'; contractId?: string | undefined }) {
  const { persona } = usePersona();
  const { drafts } = useRequests();

  if (persona === 'Supplier') return <>
    <PageHeader className="mb-5" title="Signatures" />
    <SignatureWorkspace contractId={contractId} />
  </>;

  return <>
    <PageHeader className="mb-5" title="DAG and Signature" right={contractId&&drafts.some(draft=>draft.id===contractId)?<Button type="button" size="sm" variant="outline" asChild><Link to="/contract-creation" search={{contractId,step:'authoring'}}><ArrowLeft className="size-4"/>Back to contract</Link></Button>:undefined} />
    <ApprovalWorkspace key={contractId??'current'} contractId={contractId} />
  </>;
}
