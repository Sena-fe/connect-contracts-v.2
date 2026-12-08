import { createFileRoute } from '@tanstack/react-router';
import { MyContractsWorkspace } from '@/components/connect/workspaces/MyContractsWorkspace';
import { pageHead } from '@/lib/meta';
export const Route = createFileRoute('/manage')({
  head: pageHead('Contracts', 'Manage your contracts, files, renewals and agreement prices in Connect Contracts.'),
  component: MyContractsWorkspace,
});
