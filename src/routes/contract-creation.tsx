import { createFileRoute } from '@tanstack/react-router';
import { CreationWorkspace } from '@/components/connect/workspaces/CreationWorkspace';
import { pageHead } from '@/lib/meta';
export const Route = createFileRoute('/contract-creation')({
  validateSearch: (search: Record<string, unknown>): { requestId?: string; contractId?: string; step?: 'authoring' | 'clauses' | 'supplier-review' | 'supporting' | 'review' | 'approvals'; returnTo?: 'authoring' | 'review'; mode?: 'approval-only' } => ({
    ...(typeof search['requestId'] === 'string' ? { requestId: search['requestId'] } : {}),
    ...(typeof search['contractId'] === 'string' ? { contractId: search['contractId'] } : {}),
    ...(search['returnTo'] === 'authoring' || search['returnTo'] === 'review' ? { returnTo: search['returnTo'] } : {}),
    ...(search['mode'] === 'approval-only' ? { mode: 'approval-only' } : {}),
    ...(search['step'] === 'authoring' || search['step'] === 'clauses' || search['step'] === 'supplier-review' || search['step'] === 'supporting' || search['step'] === 'review' || search['step'] === 'approvals' ? { step: search['step'] } : search['step'] === 'negotiation' ? { step: 'supplier-review' } : {}),
  }),
  head: pageHead('Create contract', 'Author contracts, consult approved clauses and negotiate tracked changes in one workspace.'),
  component: CreationPage,
});
function CreationPage() {
  const { requestId, contractId, step, returnTo, mode } = Route.useSearch();
  return <CreationWorkspace key={`${requestId ?? ''}-${contractId ?? ''}-${step ?? ''}-${mode ?? ''}`} requestId={requestId} contractId={contractId} initialStep={step ?? 'authoring'} returnToStep={returnTo ?? 'authoring'} approvalOnly={mode === 'approval-only'} />;
}
