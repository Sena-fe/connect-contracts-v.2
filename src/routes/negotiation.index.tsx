import { createFileRoute } from '@tanstack/react-router';
import { CreationWorkspace } from '@/components/connect/workspaces/CreationWorkspace';
import { pageHead } from '@/lib/meta';
export const Route = createFileRoute('/negotiation/')({
  head: pageHead('Supplier review', 'Review the supplier contract and proposed changes.'),
  component: Page,
});
function Page() { return <CreationWorkspace initialStep="supplier-review" />; }
