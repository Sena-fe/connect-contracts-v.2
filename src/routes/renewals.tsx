import { createFileRoute } from '@tanstack/react-router';
import { BuyerHome } from '@/components/connect/BuyerHome';
import { pageHead } from '@/lib/meta';

export const Route = createFileRoute('/renewals')({
  validateSearch: (search: Record<string, unknown>): { contractId?: string } =>
    typeof search['contractId'] === 'string' ? { contractId: search['contractId'] } : {},
  head: pageHead('Renewals tracking', 'Track contract notice dates, expirations and linked outline agreement consumption.'),
  component: () => <BuyerHome initialView="obligations" />,
});
