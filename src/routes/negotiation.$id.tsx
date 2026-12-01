import { createFileRoute, Link } from "@tanstack/react-router";
import { contractById } from "@/data/contracts";
import { CreationWorkspace } from "@/components/connect/workspaces/CreationWorkspace";

export const Route = createFileRoute("/negotiation/$id")({
  loader: ({ params }) => ({ contract: contractById(params.id) ?? null, id: params.id }),
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.contract?.title ?? "Supplier review"} · Connect Contracts` },
      { name: "description", content: "Review the supplier contract and proposed changes." },
      { property: "og:title", content: `${loaderData?.contract?.title ?? "Supplier review"} · Connect Contracts` },
      { property: "og:description", content: "Review the supplier contract and proposed changes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  notFoundComponent: () => <div className="p-8">Contract not found. <Link to="/negotiation" className="underline">Back</Link></div>,
  component: Redline,
});

function Redline() {
  const { id } = Route.useLoaderData();
  return <CreationWorkspace initialStep="supplier-review" contractId={id} />;
}
