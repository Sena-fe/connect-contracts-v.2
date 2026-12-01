import { createFileRoute } from '@tanstack/react-router';
import { SupplierReviewPortal } from '@/components/connect/workspaces/SupplierReviewPortal';

export const Route = createFileRoute('/supplier-review/$id')({
  component: SupplierReviewRoute,
});

function SupplierReviewRoute() {
  const { id } = Route.useParams();
  return <SupplierReviewPortal id={id} />;
}
