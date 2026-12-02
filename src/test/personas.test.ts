import { describe, expect, it } from "vitest";
import { canSee, navForPersona, supplierSharedContracts } from "@/lib/personas";

describe("demo personas", () => {
  it("Buyer sees the full 9-item menu with Approve & sign", () => expect(navForPersona("Buyer").map(g => g.label)).toEqual(["My work","Requests","Drafts","Approve & sign","Contracts","Outline agreements","Obligations & consumption","Suppliers","Settings"]));
  it("Supplier cannot reach governance or approvals", () => {
    expect(canSee("Supplier", "/governance")).toBe(false);
    expect(canSee("Supplier", "/approvals-signature")).toBe(false);
    expect(canSee("Supplier", "/signature")).toBe(true);
  });
  it("Legal sees no Price Sheet", () => {
    expect(canSee("Legal", "/price-sheet")).toBe(false);
    expect(navForPersona("Legal").flatMap((g) => g.tabs ?? []).some((t) => t.to === "/price-sheet")).toBe(false);
  });
  it("every menu link is allowed for its persona", () => {
    for (const p of ["Buyer", "Legal", "Ops", "Supplier"] as const)
      for (const g of navForPersona(p)) expect(canSee(p, g.entries[0]?.to ?? ''), `${p} ${g.label}`).toBe(true);
  });
});

import { canAct, rowsForPersona, SUPPLIER_ORG } from "@/lib/personas";
describe("persona actions", () => {
  it('Legal can propose changes and return to Procurement, not send to supplier', () => {
    expect(canAct('Legal', 'draft.edit')).toBe(true);
    expect(canAct('Legal', 'draft.returnProcurement')).toBe(true);
    expect(canAct('Legal', 'draft.sendSupplier')).toBe(false);
  });
  it('Ops uploads price sheets while Supplier retains its current actions', () => {
    expect(canAct('Ops', 'priceSheet.upload')).toBe(true);
    expect(canAct('Supplier', 'priceSheet.upload')).toBe(false);
    expect(canAct('Supplier', 'draft.returnProcurement')).toBe(false);
  });
  it("only Legal validates and Buyer sends to Legal", () => {
    expect(canAct("Legal", "draft.validateLegal")).toBe(true);
    expect(canAct("Legal", "draft.sendLegal")).toBe(false);
    expect(canAct("Buyer", "draft.sendLegal")).toBe(true);
  });
  it("Supplier signs only its own side and sees only its rows", () => {
    expect(canAct("Supplier", "signature.signSupplier")).toBe(true);
    expect(canAct("Supplier", "signature.signCompany")).toBe(false);
    expect(canAct("Supplier", "approval.decide")).toBe(false);
    expect(rowsForPersona("Supplier", [{ supplier: SUPPLIER_ORG }, { supplier: "Other" }])).toHaveLength(1);
  });
  it("Ops raises requests but cannot decide them", () => {
    expect(canAct("Ops", "request.create")).toBe(true);
    expect(canAct("Ops", "request.decide")).toBe(false);
  });
});

import { canAct as can2, homeForPersona, notificationsForPersona as nfp, SUPPLIER_ORG as ORG } from "@/lib/personas";
describe("persona corrections", () => {
  it('Supplier has one My Contracts destination, not a Repository tab', () => {
    const nav = navForPersona('Supplier');
    expect(nav.map(g => g.label)).toEqual(['My work', 'Supplier reviews', 'Signatures', 'My contracts', 'Outline agreements']);
    expect(nav.some(g => g.entries[0]?.to === '/repository')).toBe(false);
  });
  it('Supplier cannot open draft or approval screens but can negotiate and sign', () => {
    for (const path of ['/contract-creation', '/authoring', '/my-drafts', '/clauses', '/approvals', '/approvals-signature']) expect(canSee('Supplier', path)).toBe(false);
    expect(canSee('Supplier', '/negotiation')).toBe(true);
    expect(canSee('Supplier', '/signature')).toBe(true);
  });
  it('Supplier shared contracts exclude other suppliers and internal draft/approval work', () => {
    const rows = [{ id: 'own', supplier: ORG, stage: 'Active' }, { id: 'draft', supplier: ORG, stage: 'Authoring' }, { id: 'approval', supplier: ORG, stage: 'Approval' }, { id: 'other', supplier: 'Other', stage: 'Active' }];
    expect(supplierSharedContracts(rows).map(r => r.id)).toEqual(['own']);
  });
  it("Supplier can submit obligation evidence but not complete obligations", () => {
    expect(can2("Supplier", "obligation.submitEvidence")).toBe(true);
    expect(can2("Supplier", "obligation.complete")).toBe(false);
  });
  it("Legal approves clauses; Ops edits price lines; Supplier does not", () => {
    expect(can2("Legal", "clause.approve")).toBe(true);
    expect(can2("Ops", "priceSheet.edit")).toBe(false);
    expect(can2("Ops", "priceSheet.submit")).toBe(true);
    expect(can2("Ops", "priceSheet.approve")).toBe(false);
    expect(can2("Buyer", "priceSheet.approve")).toBe(true);
    expect(can2("Supplier", "priceSheet.edit")).toBe(false);
  });
  it("Supplier Home only shows its own organisation", () => {
    const alerts = [{ kind: "Signature", supplier: ORG, contractId: "A" }, { kind: "Signature", supplier: "Other", contractId: "B" }];
    const deadlines = [{ kind: "Obligation", contractId: "A" }, { kind: "Obligation", contractId: "B" }];
    const r = homeForPersona("Supplier", alerts, deadlines, (id) => (id === "A" ? ORG : "Other"));
    expect(r.alerts.map((a) => a.contractId)).toEqual(["A"]);
    expect(r.deadlines.map((d) => d.contractId)).toEqual(["A"]);
  });
  it("notifications never open a screen the persona cannot see", () => {
    const list = [{ kind: "Obligation" as const, target: "obligations" }, { kind: "Price sheet" as const, target: "suppliers" }];
    expect(nfp("Supplier", list).map((n) => n.target)).toEqual(["obligations"]);
  });
});

import { waitingOn, isMyTurn } from "@/lib/waiting-on";
describe("job-named menus and waiting on", () => {
  it("Legal and Ops get four job-named destinations", () => {
    expect(navForPersona("Legal").map(g => g.label)).toEqual(["My work", "Reviews", "Approve & sign", "Contracts", "Clause library"]);
    expect(navForPersona("Ops").map(g => g.label)).toEqual(["My work", "Obligations & consumption", "Price sheets", "Outline agreements", "Requests"]);
  });
  it("draft sent to Legal waits on Legal and is Legal's turn", () => {
    const w = waitingOn({ stage: "Authoring", legal: "In review" });
    expect(w.party).toBe("Legal");
    expect(isMyTurn(w, "Legal")).toBe(true);
    expect(isMyTurn(w, "Buyer")).toBe(false);
  });
  it("unsigned supplier side waits on Supplier", () => {
    expect(waitingOn({ stage: "Signature", signature: { status: "Awaiting signatures", supplierSigned: false, buyerSigned: true } }).party).toBe("Supplier");
  });
  it("supplier round awaiting response waits on Supplier", () => {
    expect(waitingOn({ stage: "Negotiation", negotiation: { status: "Awaiting supplier" } }).party).toBe("Supplier");
  });
  it("active contract with overdue obligations waits on owner", () => {
    expect(waitingOn({ stage: "Active", overdueObligations: 2 }).reason).toBe("2 overdue obligations");
    expect(waitingOn({ stage: "Active" }).party).toBe("Nobody");
  });
});

import { waitingOn as waitingOnSig } from "@/lib/waiting-on";
describe("signature closes the contract", () => {
  it("waits on supplier until the supplier signs", () => {
    expect(waitingOnSig({ stage: "Signature", approval: "Approved", signature: { status: "Awaiting signatures", supplierSigned: false, buyerSigned: false } }).party).toBe("Supplier");
  });
  it("waits on nobody once fully executed, even with an approved review", () => {
    expect(waitingOnSig({ stage: "Active", approval: "Approved", signature: { status: "Executed", supplierSigned: true, buyerSigned: true } }).party).toBe("Nobody");
  });
});
