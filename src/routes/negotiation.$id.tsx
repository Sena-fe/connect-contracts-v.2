import { createFileRoute } from "@tanstack/react-router";
import { CreationWorkspace } from "@/components/connect/workspaces/CreationWorkspace";

export const Route = createFileRoute("/negotiation/$id")({
  head: () => ({
    meta: [
      { title: "Supplier review · Connect Contracts" },
      { name: "description", content: "Review the supplier contract and proposed changes." },
      { property: "og:title", content: "Supplier review · Connect Contracts" },
      { property: "og:description", content: "Review the supplier contract and proposed changes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SupplierReviewPage,
});

function SupplierReviewPage() {
  const { id } = Route.useParams();
  return <CreationWorkspace initialStep="supplier-review" contractId={id} />;
}
