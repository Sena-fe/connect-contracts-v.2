import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AuthoringWorkspace } from './AuthoringWorkspace';
import { useRequests } from '@/components/connect/RequestContext';
import { usePersona } from '@/components/connect/PersonaContext';
import { SupplierReviewPortal } from './SupplierReviewPortal';

export type CreationStep = 'authoring' | 'clauses' | 'supplier-review' | 'supporting' | 'review' | 'approvals';
export function CreationWorkspace({ initialStep = 'authoring', requestId, contractId, clauseId, returnToStep = 'authoring', approvalOnly = false }: { initialStep?: CreationStep; requestId?: string | undefined; contractId?: string | undefined; clauseId?: string | undefined; returnToStep?: 'authoring' | 'review'; approvalOnly?: boolean }) {
  const [step, setStepState] = useState<CreationStep>(initialStep);
  const [selected, setSelectedState] = useState<string | undefined>(contractId);
  const navigate = useNavigate();
  const sync = (nextStep: CreationStep, id: string | undefined, returnTo?: 'authoring' | 'review') => { if (typeof window !== 'undefined' && window.location.pathname === '/contract-creation') void navigate({ to: '/contract-creation', search: { ...(requestId ? { requestId } : {}), ...(id ? { contractId: id } : {}), step: nextStep, ...(nextStep === 'supplier-review' && returnTo ? { returnTo } : {}) }, replace: true, resetScroll: false }); };
  const setStep = (nextStep: CreationStep) => { setStepState(nextStep); sync(nextStep, selected); };
  const openSharedDocument = (id: string, from: 'authoring' | 'review' = 'authoring') => { setSelectedState(id); setStepState('supplier-review'); sync('supplier-review', id, from); };
  const { drafts } = useRequests();
  const { persona } = usePersona();
  const authored = drafts.find(draft => draft.id === selected);
  const reviewId = selected ?? 'C-1001';
  if (persona === 'Supplier') return <SupplierReviewPortal key={`supplier-${reviewId}`} id={reviewId} mode="supplier" />;
  return <>

    <div hidden={step !== 'authoring'}><AuthoringWorkspace requestId={requestId} draftId={authored?.id} approvalOnly={approvalOnly} onOpenSharedDocument={(id, from) => openSharedDocument(id, from)} /></div>
    {(['clauses','supporting','review','approvals'] as const).includes(step as 'clauses'|'supporting'|'review'|'approvals') && <AuthoringWorkspace requestId={requestId} draftId={authored?.id} initialStep={step as 'clauses'|'supporting'|'review'|'approvals'} initialClause={step==='clauses'?clauseId:undefined} onOpenSharedDocument={(id,from) => openSharedDocument(id,from)} />}
    {step === 'supplier-review' && <><Button type="button" className="mb-4" variant="ghost" onClick={() => setStep(returnToStep)}><ArrowLeft className="size-4"/>Back to {returnToStep === 'review' ? 'Contract Redlining' : 'contract creation'}</Button><SupplierReviewPortal key={`buyer-${reviewId}`} id={reviewId} mode="buyer" /></>}
  </>;
}
