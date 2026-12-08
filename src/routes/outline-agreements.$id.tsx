import { createFileRoute, Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/connect/primitives';
import { useRequests } from '@/components/connect/RequestContext';
import { usePersona } from '@/components/connect/PersonaContext';
import { rowsForPersona } from '@/lib/personas';
import { pageHead } from '@/lib/meta';
import { OutlineAgreementDraftEditor } from '@/components/connect/OutlineAgreementAuthoring';

export const Route = createFileRoute('/outline-agreements/$id')({
  head: pageHead('Outline agreement', 'Outline agreement details, items, releases and linked contract in Connect Contracts.'),
  component: OaPage,
});

function OaPage() {
  const { id } = Route.useParams();
  const { outlineAgreements } = useRequests();
  const { persona } = usePersona();
  const agreement = rowsForPersona(persona, outlineAgreements).find(item => item.id === id);
  if (!agreement) return <EmptyState title="Outline agreement not found" actions={<Button asChild variant="outline"><Link to="/outline-agreements">All outline agreements</Link></Button>} />;
  return <OutlineAgreementDraftEditor agreement={agreement} draft={agreement.lifecycleStatus === 'Draft'} />;
}
