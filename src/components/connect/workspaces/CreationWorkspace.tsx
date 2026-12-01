import { PageHeader } from '@/components/connect/primitives';
import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AuthoringWorkspace } from './AuthoringWorkspace';
import { NegotiationWorkspace } from './NegotiationWorkspace';
import { RedlineWorkspace } from './RedlineWorkspace';
import { contractById } from '@/data/contracts';
import { useRequests } from '@/components/connect/RequestContext';
import { DraftNegotiationWorkspace } from './DraftNegotiationWorkspace';
import { usePersona } from '@/components/connect/PersonaContext';
import { SupplierReviewPortal } from './SupplierReviewPortal';

export type CreationStep = 'authoring' | 'clauses' | 'negotiation';
export function CreationWorkspace({ initialStep = 'authoring', requestId, contractId, clauseId }: { initialStep?: CreationStep; requestId?: string | undefined; contractId?: string | undefined; clauseId?: string | undefined }) {
  const [step, setStepState] = useState<CreationStep>(initialStep);
  const [selected, setSelectedState] = useState<string | undefined>(contractId);
  const [negotiationView, setNegotiationView] = useState<string | undefined>();
  const navigate = useNavigate();
  const sync = (st: CreationStep, id: string | undefined) => { if (typeof window !== 'undefined' && window.location.pathname === '/contract-creation') void navigate({ to: '/contract-creation', search: { ...(requestId ? { requestId } : {}), ...(id ? { contractId: id } : {}), step: st }, replace: true, resetScroll: false }); };
  const setStep = (st: CreationStep) => { setStepState(st); sync(st, selected); };
  const setSelected = (id: string | undefined) => { setSelectedState(id); sync(step, id); };
  const { drafts } = useRequests();
  const { persona } = usePersona();
  const authored = drafts.find(d => d.id === selected);
  const contract = selected ? contractById(selected) : undefined;
  if (persona === 'Supplier') return <>
    {authored ? <DraftNegotiationWorkspace key={authored.id} draft={authored} onAuthor={() => {}} /> : contract ? <RedlineWorkspace key={contract.id} contract={contract} /> : <NegotiationWorkspace onOpen={setSelected} />}
    {selected && <Button className="mt-4" variant="ghost" onClick={() => setSelected(undefined)}><ArrowLeft />All negotiations</Button>}
  </>;
  return <>
    <PageHeader className="mb-5" title="Create contract" />
    <div hidden={step !== 'authoring'}><AuthoringWorkspace requestId={requestId} draftId={authored?.id} onNegotiate={(id,view) => { setSelectedState(id); setNegotiationView(view); setStepState('negotiation'); sync('negotiation', id); }} /></div>
    {step === 'clauses' && <AuthoringWorkspace requestId={requestId} draftId={authored?.id} initialStep="clauses" initialClause={clauseId} />}
    <div hidden={step !== 'negotiation'}>{authored ? negotiationView === 'Supplier review' ? <><Button className="mb-4" variant="ghost" onClick={() => setStep('authoring')}><ArrowLeft className="h-4 w-4" />Back to contract creation</Button><SupplierReviewPortal key={`buyer-${authored.id}`} id={authored.id} mode="buyer" /></> : <><Button className="mb-4" variant="ghost" onClick={() => setSelected(undefined)}><ArrowLeft className="h-4 w-4" />All negotiations</Button><DraftNegotiationWorkspace key={authored.id} draft={authored} initialView={negotiationView} onAuthor={() => setStep('authoring')} /></> : contract ? <><Button className="mb-4" variant="ghost" onClick={() => setSelected(undefined)}><ArrowLeft className="h-4 w-4" />All negotiations</Button><RedlineWorkspace key={contract.id} contract={contract} /></> : <NegotiationWorkspace onOpen={setSelected} />}</div>
  </>;
}
