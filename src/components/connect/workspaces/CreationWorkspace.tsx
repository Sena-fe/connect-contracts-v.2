import { PageHeader } from '@/components/connect/primitives';
import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AuthoringWorkspace } from './AuthoringWorkspace';
import { useRequests } from '@/components/connect/RequestContext';
import { usePersona } from '@/components/connect/PersonaContext';
import { SupplierReviewPortal } from './SupplierReviewPortal';

export type CreationStep = 'authoring' | 'clauses' | 'supplier-review';
export function CreationWorkspace({ initialStep = 'authoring', requestId, contractId, clauseId }: { initialStep?: CreationStep; requestId?: string | undefined; contractId?: string | undefined; clauseId?: string | undefined }) {
  const [step, setStepState] = useState<CreationStep>(initialStep);
  const [selected, setSelectedState] = useState<string | undefined>(contractId);
  const navigate = useNavigate();
  const sync = (nextStep: CreationStep, id: string | undefined) => { if (typeof window !== 'undefined' && window.location.pathname === '/contract-creation') void navigate({ to: '/contract-creation', search: { ...(requestId ? { requestId } : {}), ...(id ? { contractId: id } : {}), step: nextStep }, replace: true, resetScroll: false }); };
  const setStep = (nextStep: CreationStep) => { setStepState(nextStep); sync(nextStep, selected); };
  const { drafts } = useRequests();
  const { persona } = usePersona();
  const authored = drafts.find(draft => draft.id === selected);
  const reviewId = selected ?? 'C-1001';
  if (persona === 'Supplier') return <SupplierReviewPortal key={`supplier-${reviewId}`} id={reviewId} mode="supplier" />;
  return <>
    <PageHeader className="mb-5" title="Create contract" />
    <div hidden={step !== 'authoring'}><AuthoringWorkspace requestId={requestId} draftId={authored?.id} onOpenSupplierReview={id => { setSelectedState(id); setStepState('supplier-review'); sync('supplier-review', id); }} /></div>
    {step === 'clauses' && <AuthoringWorkspace requestId={requestId} draftId={authored?.id} initialStep="clauses" initialClause={clauseId} />}
    {step === 'supplier-review' && <><Button className="mb-4" variant="ghost" onClick={() => setStep('authoring')}><ArrowLeft className="size-4"/>Back to contract creation</Button><SupplierReviewPortal key={`buyer-${reviewId}`} id={reviewId} mode="buyer" /></>}
  </>;
}
