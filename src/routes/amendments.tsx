import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { pageHead } from "@/lib/meta";
import { newRelatedContractDraft } from "@/lib/contract-creation-start";
import { useRequests } from "@/components/connect/RequestContext";

export const Route = createFileRoute("/amendments")({
  head: pageHead('Amendments & termination', 'Changes and termination requests on active agreements.'),
  validateSearch: (s: Record<string, unknown>): { contractId?: string } => typeof s['contractId'] === 'string' ? { contractId: s['contractId'] } : {},
  component: Page,
});
function Page() {
  const { contractId } = Route.useSearch();
  const navigate = useNavigate();
  const context = useRequests();
  useEffect(() => {
    if (contractId) {
      const draft = newRelatedContractDraft(contractId, "Amendment", context.library);
      if (draft) {
        context.saveDraft(draft);
        navigate({ to: "/contract-creation", search: { contractId: draft.id, step: "authoring" } });
      } else navigate({ to: "/my-contracts" });
    } else navigate({ to: "/my-contracts" });
  }, [contractId, context.library, context.saveDraft, navigate]);
  return null;
}
