import { createFileRoute } from '@tanstack/react-router';
import { CreationWorkspace } from '@/components/connect/workspaces/CreationWorkspace';
import { pageHead } from '@/lib/meta';
export const Route = createFileRoute('/contract-creation')({
  validateSearch: (search: Record<string, unknown>): { requestId?: string; contractId?: string; step?: 'authoring' | 'clauses' | 'supplier-review' } => ({
    ...(typeof search['requestId'] === 'string' ? { requestId: search['requestId'] } : {}),
    ...(typeof search['contractId'] === 'string' ? { contractId: search['contractId'] } : {}),
    ...(search['step'] === 'authoring' || search['step'] === 'clauses' || search['step'] === 'supplier-review' ? { step: search['step'] } : search['step'] === 'negotiation' ? { step: 'supplier-review' } : {}),
  }),
  head: pageHead('Create contract', 'Author contracts, consult approved clauses and negotiate tracked changes in one workspace.'),
  component: CreationPage,
});
function CreationPage() {
  const { requestId, contractId, step } = Route.useSearch();
  return <CreationWorkspace key={`${requestId ?? ''}-${contractId ?? ''}-${step ?? ''}`} requestId={requestId} contractId={contractId} initialStep={step ?? 'authoring'} />;
}
