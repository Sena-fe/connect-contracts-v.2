import type { Persona } from "@/lib/personas";

export type Party = "Buyer" | "Legal" | "Supplier" | "Approvers" | "Signers" | "Owner" | "Nobody";
export type WaitingInput = {
  stage: string;
  legal?: "In review" | "Validated" | "Changes proposed" | undefined;
  negotiation?: undefined | { status: string; collaboration?: { state: string } };
  approval?: string | undefined;
  signature?: undefined | { status: string; supplierSigned: boolean; buyerSigned: boolean };
  /** Legacy session field; no longer supplied by product surfaces. */
  overdueObligations?: number;
};
export type Waiting = { party: Party; reason: string; next: string };

/** Who the item waits on and the single next step — derived only from existing session state. */
export function waitingOn(i: WaitingInput): Waiting {
  if (i.stage === 'Closed') return { party: 'Nobody', reason: 'Contract closed · payments settled', next: '' };
  if (i.signature?.status === "Executed") {
    if (i.overdueObligations) return { party: "Owner", reason: `Executed · ${i.overdueObligations} overdue obligation${i.overdueObligations > 1 ? "s" : ""}`, next: "Review obligations" };
    return { party: "Nobody", reason: "Signed by all parties · contract is active", next: "" };
  }
  if (i.signature && i.signature.status === "Awaiting signatures") {
    if (!i.signature.supplierSigned) return { party: "Supplier", reason: "Supplier signature pending", next: "Sign" };
    if (!i.signature.buyerSigned) return { party: "Signers", reason: "Company signature pending", next: "Sign" };
  }
  if (i.signature?.status === "Ready to send") return { party: "Buyer", reason: "Signature packet ready", next: "Send for signature" };
  if (i.approval === "In review") return { party: "Approvers", reason: "Approval decisions pending", next: "Decide" };
  if (i.approval === "Changes requested") return { party: "Buyer", reason: "Approvers requested changes", next: "Resubmit" };
  if (i.approval === "Approved") return { party: "Buyer", reason: "Approved, signature not set up", next: "Prepare signature" };
  const n = i.negotiation;
  if (n?.status === "In approval") return { party: "Approvers", reason: "Agreed copy submitted for approval", next: "Decide" };
  if (n && !["In approval", "Approved"].includes(n.status)) {
    if (n.status === "Awaiting supplier") return { party: "Supplier", reason: "Supplier reviewing the round", next: "Respond" };
    if (n.collaboration?.state === "With Legal") return { party: "Legal", reason: "Round with Legal", next: "Validate wording" };
    if (n.status === "Agreed") return { party: "Buyer", reason: "Terms agreed", next: "Submit for approval" };
    return { party: "Buyer", reason: "Supplier changes to review", next: "Review round" };
  }
  if (i.legal === "In review") return { party: "Legal", reason: "Draft sent to Legal", next: "Validate wording" };
  if (i.legal === "Changes proposed") return { party: "Buyer", reason: "Legal proposed changes", next: "Review Legal changes" };
  if (i.legal === "Validated" && i.stage === "Authoring") return { party: "Buyer", reason: "Legal validated", next: "Send to supplier" };
  if (i.stage === "Authoring") return { party: "Buyer", reason: "Draft in progress", next: "Continue draft" };
  if (i.overdueObligations) return { party: "Owner", reason: `${i.overdueObligations} overdue obligation${i.overdueObligations > 1 ? "s" : ""}`, next: "Review obligations" };
  return { party: "Nobody", reason: "Nothing pending", next: "" };
}

/** True when the waiting party is the active persona, so the strip shows the action instead of "Remind". */
export function isMyTurn(w: Waiting, persona: Persona) {
  if (w.party === "Nobody") return false;
  if (persona === "Buyer") return ["Buyer", "Owner"].includes(w.party);
  if (persona === "Legal") return w.party === "Legal" || w.party === "Approvers" || w.party === "Signers";
  if (persona === "Supplier") return w.party === "Supplier";
  return w.party === "Owner";
}
