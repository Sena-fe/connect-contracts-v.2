import { Link } from "@tanstack/react-router";
import { Plus, Save, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, Pill } from "@/components/connect/primitives";
import { useRequests } from "@/components/connect/RequestContext";
import { clauseContent, clauseErrors, newLibraryClause, TYPES, type ClauseContent, type LibraryClause } from "@/data/contracts";

const field = "w-full rounded-sm border bg-background px-2 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
const families = ["Commercial", "Risk allocation", "Term & exit", "Compliance", "Boilerplate", "Performance"];

export function ClauseWorkspace({ onAuthor: _onAuthor, initialClause: _initialClause }: { onAuthor?: (id: string) => void; initialClause?: string | undefined }) {
  const { library, saveClause } = useRequests();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [edits, setEdits] = useState<Record<string, LibraryClause>>({});
  const [newRows, setNewRows] = useState<LibraryClause[]>([]);
  const [versionNote, setVersionNote] = useState("");

  const sourceRows = useMemo(() => [...library.filter(clause => clause.status !== "Retired"), ...newRows], [library, newRows]);
  const rows = sourceRows.map(source => edits[source.id] ?? source).filter(clause => (typeFilter === "All" || clause.contractTypes.includes(typeFilter)) && `${clause.name} ${clause.family} ${clause.standard}`.toLowerCase().includes(query.toLowerCase()));
  const dirtyCount = sourceRows.filter(row => {
    const edited = edits[row.id] ?? row;
    const original = library.find(clause => clause.id === row.id);
    return !original || JSON.stringify(clauseContent(edited)) !== JSON.stringify(clauseContent(original));
  }).length;

  function update(row: LibraryClause, patch: Partial<ClauseContent>) {
    setEdits(current => ({ ...current, [row.id]: { ...(current[row.id] ?? row), ...patch } }));
  }

  function createClause() {
    const clause = { ...newLibraryClause(`CL-DEMO-${Date.now()}`), owner: "Legal" };
    setNewRows(current => [...current, clause]);
    setQuery("");
    setTypeFilter("All");
  }

  function publish(row: LibraryClause) {
    const issues = clauseErrors(row);
    if (issues.length) { toast.error(issues.join(" ")); return; }
    const content = clauseContent(row);
    const version = row.versions.length + 1;
    saveClause({
      ...row,
      ...content,
      status: "Approved",
      versions: [...row.versions, { version, note: versionNote.trim() || `Published v${version}`, content }],
      activity: [`Published v${version} · ${versionNote.trim() || "Clause updated"}`, ...row.activity],
      reviewNote: "",
    });
    setEdits(current => { const next = { ...current }; delete next[row.id]; return next; });
    setNewRows(current => current.filter(item => item.id !== row.id));
    toast.success(`${row.name} · v${version} published to the shared library`);
  }

  return <div className="mx-auto max-w-full">
    <PageHeader level={2} title="Clause library" description="Edit standard wording and alternatives directly in the table. Publish each clause when its new version is ready." right={<Button onClick={createClause}><Plus className="size-4" />New clause</Button>} />
    <nav aria-label="Legal workspace tabs" className="mb-5 flex gap-5 border-b"><Link to="/templates" className="border-b-2 border-transparent px-1 py-3 text-sm text-muted-foreground hover:text-foreground">Templates</Link><Link to="/clauses" className="border-b-2 border-primary px-1 py-3 text-sm font-semibold">Clause library</Link></nav>

    <div className="mb-4 flex flex-wrap items-end gap-3"><label className="relative min-w-64 flex-1"><span className="sr-only">Search clauses</span><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search clause name or wording" value={query} onChange={event => setQuery(event.target.value)} /></label><label className="grid gap-1 text-xs font-medium">Contract type<select className="h-9 min-w-40 rounded-sm border bg-background px-2 text-sm" value={typeFilter} onChange={event => setTypeFilter(event.target.value)}><option>All</option>{TYPES.map(type => <option key={type}>{type}</option>)}</select></label><label className="grid gap-1 text-xs font-medium">Version note<input className="h-9 min-w-56 rounded-sm border bg-background px-2 text-sm" placeholder="Optional note for the next publish" value={versionNote} onChange={event => setVersionNote(event.target.value)} /></label>{dirtyCount > 0 && <span role="status" className="text-xs font-medium text-primary">{dirtyCount} unpublished change{dirtyCount === 1 ? "" : "s"}</span>}</div>

    <div className="overflow-x-auto border bg-card"><table className="w-full min-w-[1500px] table-fixed border-collapse"><thead className="sticky top-0 z-10 bg-muted/70"><tr className="text-left text-xs font-semibold"><th className="w-56 border-b px-3 py-3">Clause</th><th className="w-40 border-b px-3 py-3">Family</th><th className="w-44 border-b px-3 py-3">Contract types</th><th className="w-[30rem] border-b px-3 py-3">Standard wording</th><th className="w-[26rem] border-b px-3 py-3">Option A</th><th className="w-[26rem] border-b px-3 py-3">Option B</th><th className="w-32 border-b px-3 py-3">Version</th><th className="w-36 border-b px-3 py-3 text-right">Action</th></tr></thead><tbody>{rows.map(row => {
      const original = library.find(clause => clause.id === row.id);
      const dirty = !original || JSON.stringify(clauseContent(row)) !== JSON.stringify(clauseContent(original));
      const options = [row.fallbacks[0] ?? "", row.fallbacks[1] ?? ""];
      return <tr key={row.id} className="align-top even:bg-muted/15"><td className="border-b p-2"><Input className={field} aria-label={`Clause name · ${row.id}`} value={row.name} placeholder="Clause name" onChange={event => update(row, { name: event.target.value })} /><p className="px-1 pt-1 text-[11px] text-muted-foreground">{row.id}</p></td><td className="border-b p-2"><select className={field} aria-label={`Clause family · ${row.name || row.id}`} value={row.family} onChange={event => update(row, { family: event.target.value })}>{families.map(family => <option key={family}>{family}</option>)}</select></td><td className="border-b p-2"><details className="group relative"><summary className="min-h-9 cursor-pointer list-none rounded-sm border px-2 py-2 text-xs leading-5 hover:bg-muted">{row.contractTypes.join(", ") || "Choose types"}</summary><div className="absolute left-0 top-full z-20 mt-1 grid min-w-40 gap-1 border bg-background p-2 shadow-md">{TYPES.map(type => <label key={type} className="flex items-center gap-2 px-2 py-1 text-xs"><input type="checkbox" checked={row.contractTypes.includes(type)} onChange={event => update(row, { contractTypes: event.target.checked ? [...row.contractTypes, type] : row.contractTypes.filter(item => item !== type) })} />{type}</label>)}</div></details></td><td className="border-b p-2"><textarea className={`${field} min-h-24 resize-y leading-5`} aria-label={`Standard wording · ${row.name || row.id}`} value={row.standard} placeholder="Standard wording" onChange={event => update(row, { standard: event.target.value })} /></td>{options.map((option, index) => <td key={index} className="border-b p-2"><textarea className={`${field} min-h-24 resize-y leading-5`} aria-label={`Option ${index === 0 ? "A" : "B"} · ${row.name || row.id}`} value={option} placeholder={`Alternative wording ${index === 0 ? "A" : "B"}`} onChange={event => update(row, { fallbacks: index === 0 ? [event.target.value, row.fallbacks[1] ?? "", ...row.fallbacks.slice(2)] : [row.fallbacks[0] ?? "", event.target.value, ...row.fallbacks.slice(2)] })} /></td>)}<td className="border-b p-3"><Pill tone={row.status === "Approved" ? "favorable" : "neutral"}>{row.versions.length ? `v${row.versions.length}` : "New"}</Pill><p className="mt-2 text-[11px] text-muted-foreground">{row.status}</p></td><td className="border-b p-2 text-right">{dirty ? <Button size="sm" onClick={() => publish(row)}><Save className="size-4" />Publish</Button> : <span className="px-2 text-xs text-muted-foreground">Up to date</span>}</td></tr>;
    })}{rows.length === 0 && <tr><td colSpan={8} className="p-10 text-center text-sm text-muted-foreground">No clauses match these filters.</td></tr>}</tbody></table></div>
    <p className="mt-3 text-xs text-muted-foreground">Edits stay as working changes until you publish the row. Published wording is shared with templates and new contract drafts.</p>
  </div>;
}
