import {
  DEMO_AS_OF, SUPPLIER_PROFILES, emptyRequest, isCommercial, makeRequest, draftTemplateClauses, newAuthoringDraft, CONTRACTS, priceUpdateErrors, reviseMaterialPrice, type MaterialPriceRevision, TEMPLATES,
  type DemoRequest, type RepositoryRow, type MaterialPrice, type ObligationRecord, type AuthoringDraft, type SignaturePacket, type Clause, type LibraryClause,
} from "@/data/contracts";

const days = (to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${DEMO_AS_OF}T00:00:00Z`)) / 86_400_000);

/* ---------- Sourcing Plan: recurring buyer needs ---------- */
export interface SourcingNeed { id: string; contractId: string; supplier: string; category: string; type: string; end: string; daysLeft: number; value: number; requestId: string | null }
export const SOURCING_HORIZON_DAYS = 180;

/** Active commercial contracts ending within the horizon are recurring needs the buyer must re-source. */
export function sourcingNeeds(rows: RepositoryRow[], requests: DemoRequest[]): SourcingNeed[] {
  return rows.filter(r => ["Active", "Renewal"].includes(r.stage) && isCommercial(r.type) && r.end && days(r.end) >= 0 && days(r.end) <= SOURCING_HORIZON_DAYS)
    .map(r => ({ id: `SP-${r.id}`, contractId: r.id, supplier: r.supplier, type: r.type, end: r.end, daysLeft: days(r.end), value: r.value,
      category: r.contract?.category ?? SUPPLIER_PROFILES.find(s => s.name === r.supplier)?.category ?? "",
      requestId: requests.find(q => q.sourcingEvent === `Sourcing plan:SP-${r.id}` && !["Rejected", "Withdrawn"].includes(q.status))?.id ?? null }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

export function requestForNeed(need: SourcingNeed, requests: DemoRequest[], owner: string): DemoRequest {
  const existing = requests.find(r => r.id === need.requestId);
  if (existing) return existing;
  const id = `R-${Math.max(309, ...requests.map(r => Number(r.id.slice(2))).filter(Number.isFinite)) + 1}`;
  return makeRequest({ ...emptyRequest(), title: `Recurring supply · ${need.supplier} · ${need.category}`, kind: "Renewal", type: need.type, supplier: need.supplier, category: need.category,
    value: String(need.value), requester: owner, parentId: need.contractId, neededBy: need.end, sourcingEvent: `Sourcing plan:${need.id}`,
    purpose: `Recurring buyer need from the Sourcing Plan: ${need.contractId} ends ${need.end}. Keep supply continuous; confirm scope and budget.` }, id, true);
}

/* ---------- Import contract ---------- */
export interface ImportedTerms { title: string; supplier: string; type: string; value: string; start: string; end: string; law: string; paymentDays: string }

/** Demo extraction: pulls supplier, dates, value and terms from text with simple patterns. Unknown fields stay empty. */
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const iso = (y: string, m: number, d: string) => m >= 1 && m <= 12 && +d >= 1 && +d <= 31 ? `${y}-${String(m).padStart(2, "0")}-${d.padStart(2, "0")}` : "";
/** Finds dates in document order: 2026-01-01, 01/01/2026 (day first), 1 January 2026, January 1, 2026. */
export function findDates(text: string): string[] {
  const re = /\b(20\d{2})-(\d{2})-(\d{2})\b|\b(\d{1,2})[/.](\d{1,2})[/.](20\d{2})\b|\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:day of\s+)?([A-Za-z]{3,9}),?\s+(20\d{2})\b|\b([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})\b/g;
  const month = (w = "") => MONTHS.indexOf(w.slice(0, 3).toLowerCase()) + 1;
  return [...text.matchAll(re)].map(m => m[1] ? iso(m[1], +(m[2] ?? 0), m[3] ?? "") : m[6] ? iso(m[6], +(m[5] ?? 0), m[4] ?? "") : m[9] ? iso(m[9], month(m[8]), m[7] ?? "") : iso(m[12] ?? "", month(m[10]), m[11] ?? "")).filter(Boolean);
}

export function extractTerms(fileName: string, text: string): ImportedTerms {
  const all = `${fileName}\n${text}`;
  const dates = findDates(all);
  const value = all.match(/(?:USD|US\$|\$)\s?([\d,.]+)\s*(k|m|million)?\b/i);
  const mult = /^m/.test(value?.[2]?.toLowerCase() ?? "") ? 1_000_000 : value?.[2]?.toLowerCase() === "k" ? 1000 : 1;
  const type = ["MSA", "SaaS", "Supply", "Services", "NDA", "SOW"].find(t => new RegExp(`\\b${t}\\b`, "i").test(all)) ?? "";
  return {
    title: fileName.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim(),
    supplier: SUPPLIER_PROFILES.find(s => all.toLowerCase().includes(s.name.toLowerCase()))?.name ?? "",
    type, start: dates[0] ?? "", end: dates[1] ?? "",
    value: value ? String(Math.round(Number((value[1] ?? "").replace(/,/g, "")) * mult)) : "",
    law: all.match(/laws? of (?:the )?((?:State of )?[A-Z][A-Za-z &]+?)[.,\n]/)?.[1]?.trim() ?? "",
    paymentDays: all.match(/(\d{2,3})\s*days/i)?.[1] ?? "",
  };
}

export function importErrors(t: ImportedTerms): string[] {
  return [
    ...(!t.title.trim() ? ["Enter a title."] : []), ...(!t.supplier ? ["Choose the supplier."] : []), ...(!t.type ? ["Choose the contract type."] : []),
    ...(!t.start || !t.end ? ["Enter start and end dates."] : t.end <= t.start ? ["End date must be after the start date."] : []),
  ];
}

/* ---------- Clause reading from imported files ---------- */
export interface ImportedClause { name: string; text: string }
const titleCase = (t: string) => t === t.toUpperCase() ? t.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()) : t;
/** Splits contract text into numbered or ALL-CAPS headed clauses. Text before the first heading (title, parties) is skipped. Fewer than 2 clauses → []. */
export function splitClauses(text: string): ImportedClause[] {
  const out: ImportedClause[] = []; let cur: ImportedClause | null = null;
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  lines.forEach((line, i) => {
    const num = line.match(/^(?:(?:clause|article|section)\s+)?(\d{1,2})[.)]?\s+(.+)$/i);
    let head: ImportedClause | null = null;
    if (num && !/^\d{1,2}\.\d/.test(line)) {
      const rest = (num[2] ?? "").trim();
      const inline = rest.match(/^([A-Z][A-Za-z0-9 ,&/'()-]{2,60}?)[.:]\s+(.+)$/);
      if (inline && inline[1]!.split(" ").length <= 8) head = { name: inline[1]!.trim(), text: inline[2]!.trim() };
      else if (rest.length <= 70 && !/[.;]$/.test(rest) && /^[A-Z]/.test(rest)) head = { name: rest.replace(/[:.]$/, ""), text: "" };
    } else if (i > 0 && line.length <= 60 && /^[A-Z][A-Z0-9 ,&/'()-]+$/.test(line) && /[A-Z]{3}/.test(line)) head = { name: line, text: "" };
    if (head) { cur = { name: titleCase(head.name), text: head.text }; out.push(cur); }
    else if (cur) cur.text = cur.text ? `${cur.text} ${line}` : line;
  });
  const clauses = out.filter(c => c.text.length >= 20);
  return clauses.length >= 2 ? clauses : [];
}
/** A clause read from an imported file, stored in the library as Draft so Legal reviews it before anyone else reuses it. */
export function importedLibraryClause(contractId: string, index: number, c: ImportedClause, type: string, fileName: string, owner: string): LibraryClause {
  const content = { id: `CL-${contractId}-${String(index + 1).padStart(2, "0")}`, name: c.name, family: "Imported", risk: "medium" as const, owner, standard: c.text, fallbacks: [], neverAccept: "", usage: 1, deviationRate: 0,
    contractTypes: type ? [type] : [], jurisdiction: "", guidance: `Wording read from ${fileName} (${contractId}). Review before reusing in other contracts.` };
  return { ...content, status: "Draft", versions: [{ version: 1, note: `Imported from ${fileName}`, content: { ...content, fallbacks: [], contractTypes: [...content.contractTypes] } }], activity: [`Imported from ${fileName} · ${contractId}`], reviewNote: "" };
}

/** An imported contract becomes a draft plus an executed packet, so it flows through the normal repository and obligation logic. */
export function importedContract(id: string, t: ImportedTerms, fileName: string, owner: string, entity: string, library?: Clause[], own: ImportedClause[] = []): { draft: AuthoringDraft; packet: SignaturePacket } {
  const base = newAuthoringDraft(id, undefined, library);
  const clauses = own.length ? own.map((c, i) => ({ id: `CL-${id}-${String(i + 1).padStart(2, "0")}`, name: c.name, text: c.text, position: "Custom" as const, comments: [`Wording from ${fileName}`] })) : draftTemplateClauses(t.type, library);
  const templateId = TEMPLATES.find(x => x.type === t.type)?.id ?? base.templateId;
  const draft: AuthoringDraft = { ...base, templateId, title: t.title, supplier: t.supplier, entity, origin: "Supplier paper", sourceName: fileName, value: t.value || "0", start: t.start, end: t.end,
    law: t.law || base.law, paymentDays: t.paymentDays || base.paymentDays, clauses, owner, status: "Negotiation",
    versions: [{ version: 1, note: `Imported from ${fileName}`, content: { ...base, templateId, title: t.title, supplier: t.supplier, clauses } }], activity: [`Imported from ${fileName} · terms reviewed`] };
  const packet: SignaturePacket = { id: `ENV-${id}-1`, contractId: id, title: t.title, supplier: t.supplier, entity, owner, value: Number(t.value) || 0, version: 1, attempt: 1,
    status: "Executed", approvalSource: "Seeded approved packet", document: clauses.map(c => ({ id: c.id, name: c.name, text: c.text, risk: null })),
    signers: [{ side: "Buyer", name: owner, email: "", status: "Signed", signedAt: t.start }, { side: "Supplier", name: `${t.supplier} signatory`, email: "", status: "Signed", signedAt: t.start }],
    routing: "Parallel", message: "Imported executed contract", sentAt: t.start, executionDate: t.start,
    events: [{ sequence: 1, at: DEMO_AS_OF, who: owner, action: "Imported executed contract", note: fileName }] };
  return { draft, packet };
}

/* ---------- Price adjustment ---------- */
export interface PriceAdjustment { id: string; contractId: string; priceId: string; material: string; from: number; to: number; effectiveFrom: string; reason: string; requestedBy: string; status: "Pending" | "Approved" | "Rejected"; decidedBy?: string }

export function adjustmentErrors(a: Pick<PriceAdjustment, "to" | "effectiveFrom" | "reason" | "from">): string[] {
  return [...(!(a.to > 0) ? ["Enter a new price above zero."] : []), ...(a.to === a.from ? ["New price is the same as today."] : []),
    ...(!a.effectiveFrom ? ["Enter the effective date."] : []), ...(!a.reason.trim() ? ["Give a reason."] : [])];
}
export const changePct = (a: Pick<PriceAdjustment, "from" | "to">) => a.from ? Math.round((a.to - a.from) / a.from * 1000) / 10 : 0;

/** Approving adds a dated revision; earlier revisions are kept and end the day before. */
const adjustmentRevision = (price: MaterialPrice, a: PriceAdjustment, actor: string): MaterialPriceRevision =>
  ({ price: a.to, effectiveFrom: a.effectiveFrom, effectiveTo: CONTRACTS.find(c => c.id === price.agreementId)?.end ?? a.effectiveFrom, reason: `${a.id} · ${a.reason}`, actor });
/** Checks a request against the live price line: dates inside the contract term, not before the latest revision, and price unchanged since the request. */
export function adjustmentPriceErrors(price: MaterialPrice, a: PriceAdjustment): string[] {
  const latest = price.revisions.at(-1)?.price ?? 0;
  return [...priceUpdateErrors(price, adjustmentRevision(price, a, "")).filter(e => !e.startsWith("Enter a reason")),
    ...(a.from !== latest ? [`The price changed to ${latest.toFixed(2)} since this request. Ask for a new request.`] : [])];
}
/** Applies an approved request as a new dated revision; the previous revision ends the day before and stays in history. */
export function applyAdjustment(price: MaterialPrice, a: PriceAdjustment, actor: string): MaterialPrice {
  return adjustmentPriceErrors(price, a).length ? price : reviseMaterialPrice(price, adjustmentRevision(price, a, actor));
}

/* ---------- Close-out ---------- */
export interface CloseCheck { label: string; ok: boolean; detail: string }
export function closeOutChecks(row: RepositoryRow, _obligations: ObligationRecord[] = []): CloseCheck[] {
  const c = row.contract;
  const ended = ["Expired", "Terminated"].includes(row.stage) || !!row.end && row.end < DEMO_AS_OF;
  return [
    { label: "Contract has ended", ok: ended, detail: ended ? `Ended ${row.end}` : `Runs until ${row.end}` },
    { label: "Final invoice within value", ok: !c || c.invoiced <= c.value, detail: c ? `Invoiced ${c.invoiced.toLocaleString("en-US")} of ${c.value.toLocaleString("en-US")}` : "No invoice data" },
  ];
}
export const canClose = (checks: CloseCheck[]) => checks.every(c => c.ok);
