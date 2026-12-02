import { PageHeader } from '@/components/connect/primitives';
import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { ApprovalWorkspace } from './ApprovalWorkspace';
import { SignatureWorkspace } from './SignatureWorkspace';
import { usePersona } from '@/components/connect/PersonaContext';
import { Stepper } from './ExecutionKit';
import { useRequests } from '@/components/connect/RequestContext';

export function ExecutionWorkspace({ initialStep = 'approvals', contractId }: { initialStep?: 'approvals' | 'signature'; contractId?: string | undefined }) {
  const [step, setStep] = useState(initialStep);
  const [signId, setSignId] = useState(contractId);
  useEffect(() => setStep(initialStep), [initialStep]);
  useEffect(() => setSignId(contractId), [contractId]);
  const { persona } = usePersona();
  const { approvals, drafts } = useRequests();
  const currentApproval = approvals.find((approval) => approval.id === (contractId ?? approvals[0]?.id));
  const canOpenSignature = currentApproval?.status === 'Ready for signature' || initialStep === 'signature';

  if (persona === 'Supplier') return <>
    <PageHeader className="mb-5" title="Signatures" />
    <SignatureWorkspace contractId={contractId} />
  </>;

  return <>
    <PageHeader className="mb-5" title="Approve & sign" right={contractId&&drafts.some(draft=>draft.id===contractId)?<Button type="button" size="sm" variant="outline" asChild><Link to="/contract-creation" search={{contractId,step:'authoring'}}><ArrowLeft className="size-4"/>Back to contract</Link></Button>:undefined} />
    <Stepper label="Contract execution steps" steps={[
      { label: 'Approvals', state: step === 'approvals' ? 'current' : 'done', active: step === 'approvals', onClick: () => setStep('approvals') },
      { label: 'Signature', state: step === 'signature' ? 'current' : 'todo', active: step === 'signature', onClick: canOpenSignature ? () => setStep('signature') : undefined },
    ]} />
    {step === 'approvals' ? <ApprovalWorkspace key={contractId??'current'} contractId={contractId} onSignature={(id) => { setSignId(id); setStep('signature'); }} /> : <SignatureWorkspace contractId={signId} />}
  </>;
}
