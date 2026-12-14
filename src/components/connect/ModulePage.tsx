import { NativeSelect } from "@/components/ui/select";
import { HandshakeLoader } from '@/components/connect/HandshakeLoader';
import { Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { Search, Sparkles, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AgentStrip, PageHeader, Pill, SummaryStrip } from "@/components/connect/primitives";
import { DataTable, type Column } from "@/components/connect/DataTable";
import { MODULES, type ModuleRow } from "@/lib/modules";
import { simulateAI } from "@/data/contracts";

const BAD = ["Over-consumed", "Breached", "At risk", "Missing", "Rejected", "Watch", "Disabled", "Inactive", "Dismiss", "Exit"];
const GOOD = ["Met", "On track", "Valid", "Good", "Approved", "Active", "Enabled", "Connected", "Done", "Confirm", "Renew"];

export function ModulePage({ id }: { id: keyof typeof MODULES }) {
  const def = MODULES[id];
  const [rows, setRows] = useState<ModuleRow[]>(() => def?.rows() ?? []);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("All");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const statuses = useMemo(() => ["All", ...new Set(rows.map((r) => r.status))], [rows]);
  if (!def) return null;
  const shown = rows.filter((r) => (status === "All" || r.status === status) && (!q || Object.values(r.cells).join(" ").toLowerCase().includes(q.toLowerCase())));
  const act = (rid: string, a: string) => {
    const t = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const sync = a === "Sync now";
    setRows((l) => l.map((r) => (r.id === rid ? { ...r, status: sync ? "Connected" : a, cells: { ...r.cells, ...(sync ? { "Last sync": `Today ${t}` } : {}) }, log: [`${a} · ${t}`, ...(r.log ?? [])] } : r)));
    toast.success(sync ? `Sync completed · ${rid}` : `${a} recorded · ${rid}`);
  };
  async function ask() {
    setBusy(true);
    const n = shown.length;
    setAnswer(await simulateAI(`Found ${n} contract${n === 1 ? "" : "s"} matching "${q}". ${n ? `Top match: ${shown[0]?.cells["Contract"]} (${shown[0]?.cells["Liability cap"]}, ${shown[0]?.cells["Governing law"]}).` : "Try a clause term such as Uncapped, Delaware or 60 days."}`));
    setBusy(false);
  }
  async function importFile(f: File) {
    const nid = `IMP-${rows.length + 1}`;
    setRows((l) => [{ id: nid, status: "Extracting", cells: { File: f.name, Supplier: "Matching…", "Extracted terms": "…" } }, ...l]);
    await simulateAI("");
    setRows((l) => l.map((r) => (r.id === nid ? { ...r, status: "Extracted", cells: { File: f.name, Supplier: "Not matched", "Extracted terms": "Term 12m · Net 60 · Review required" } } : r)));
  }
  return (
    <>
      <PageHeader eyebrow={def.group} title={def.title} description={def.description} right={def.mode === "import" ? (
        <><input ref={file} type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ""; }} /><Button onClick={() => file.current?.click()}><Upload className="size-4" />Upload contract</Button></>
      ) : undefined} />
      <SummaryStrip label={`${def.title} summary`} items={[{ label: "Records", value: rows.length, tone: "primary" }, ...statuses.slice(1).map((s) => ({ label: s, value: rows.filter((r) => r.status === s).length, tone: (BAD.includes(s) ? "unfavorable" : GOOD.includes(s) ? "favorable" : "neutral") as "unfavorable" | "favorable" | "neutral" }))]} />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && def.mode === "search") void ask(); }} placeholder={def.mode === "search" ? "Ask about clauses or terms, e.g. Uncapped" : "Search"} className="pl-8" />
        </div>
        <NativeSelect aria-label="Status filter" value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-sm border bg-background px-3 text-sm">{statuses.map((s) => <option key={s}>{s}</option>)}</NativeSelect>
        {def.mode === "search" && <Button disabled={busy || !q} onClick={ask}>{busy?<HandshakeLoader size="sm" />:<Sparkles className="size-4"/>}{busy ? "Searching…" : "Ask Connect"}</Button>}
      </div>
      {answer && <AgentStrip title="Connect search · simulated">{answer}</AgentStrip>}
      <DataTable key={id} tableId={`module-${id}`} rows={shown} rowKey={(r) => r.id} empty="No records match." columns={[
        ...def.columns.map((c, i): Column<ModuleRow> => ({ id: c.key, header: c.label, locked: i === 0, sort: (r) => { const v = r.cells[c.key] ?? ""; const n = Number(String(v).replace(/[^0-9.-]/g, "")); return /\d/.test(String(v)) && !Number.isNaN(n) && /^[^a-zA-Z]*$/.test(String(v).replace(/(USD|EUR|days?|%)/g, "")) ? n : String(v); }, cell: (r) => i === 0 && r.contractId ? <Link className="font-medium hover:underline" to="/repository/$id" params={{ id: r.contractId }}>{r.cells[c.key]}</Link> : r.cells[c.key] })),
        { id: "status", header: "Status", sort: (r) => r.status, cell: (r) => <Pill tone={BAD.includes(r.status) ? "unfavorable" : GOOD.includes(r.status) ? "favorable" : "neutral"}>{r.status}</Pill> },
        ...(def.actions.length ? [{ id: "actions", header: "Actions", cell: (r: ModuleRow) => <div className="flex flex-wrap gap-1">{def.actions.map((a) => <Button key={a} size="sm" variant="outline" disabled={r.status === a} onClick={() => act(r.id, a)}>{a}</Button>)}{r.log?.[0] && <div className="w-full text-xs text-muted-foreground">Last: {r.log[0]}</div>}</div> }] : []),
      ]} />
      <p className="mt-3 text-xs text-muted-foreground">Demo data · changes last for this session only.</p>
    </>
  );
}
