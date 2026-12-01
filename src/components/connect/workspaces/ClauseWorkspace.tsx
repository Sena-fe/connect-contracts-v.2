import { Link } from "@tanstack/react-router";
import { Plus, Pencil, Save, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PageHeader, Pill } from "@/components/connect/primitives";
import { useRequests } from "@/components/connect/RequestContext";
import { clauseContent, clauseErrors, newLibraryClause, type ClauseContent, type LibraryClause } from "@/data/contracts";

const field = "w-full rounded-sm border bg-background px-3 py-2 text-sm";
const families = ["Commercial", "Risk allocation", "Term & exit", "Compliance", "Boilerplate", "Performance"];
const contractTypes = ["MSA", "SOW", "NDA", "DPA", "Amendment", "SaaS", "Supply"];

export function ClauseWorkspace({ onAuthor: _onAuthor, initialClause: _initialClause }: { onAuthor?: (id: string) => void; initialClause?: string | undefined }) {
  const { library, saveClause } = useRequests();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [editor, setEditor] = useState<LibraryClause | null>(null);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const clauses = library.filter(clause => clause.status !== "Retired" && (typeFilter === "All" || clause.contractTypes.includes(typeFilter)) && `${clause.name} ${clause.family} ${clause.standard}`.toLowerCase().includes(query.toLowerCase()));

  function createClause() {
    setEditor({ ...newLibraryClause(`CL-DEMO-${Date.now()}`), owner: "Legal" });
    setNote("");
    setErrors([]);
  }

  function editClause(clause: LibraryClause) {
    setEditor({ ...clause, ...clauseContent(clause), fallbacks: [...clause.fallbacks] });
    setNote("");
    setErrors([]);
  }

  function update(patch: Partial<ClauseContent>) {
    setEditor(current => current ? { ...current, ...patch } : current);
    setErrors([]);
  }

  function publish() {
    if (!editor) return;
    const issues = clauseErrors(editor);
    if (issues.length) { setErrors(issues); return; }
    const content = clauseContent(editor);
    const version = editor.versions.length + 1;
    saveClause({
      ...editor,
      ...content,
      status: "Approved",
      versions: [...editor.versions, { version, note: note.trim() || `Published v${version}`, content }],
      activity: [`Published v${version} · ${note.trim() || "Clause updated"}`, ...editor.activity],
      reviewNote: "",
    });
    setEditor(null);
    toast.success(`${editor.name} · v${version} published to the shared clause library`);
  }

  return <div className="mx-auto max-w-6xl">
    <PageHeader level={2} eyebrow="Legal" title="Legal workspace" description="Manage approved clause wording used by contract templates and Contract creation." right={<Button onClick={createClause}><Plus className="size-4" />Create new clause</Button>} />
    <nav aria-label="Legal workspace tabs" className="mb-6 flex gap-5 border-b"><Link to="/templates" className="border-b-2 border-transparent px-1 py-3 text-sm text-muted-foreground hover:text-foreground">Templates</Link><Link to="/clauses" className="border-b-2 border-primary px-1 py-3 text-sm font-semibold">Clause library</Link></nav>

    <section className="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]" aria-label="Clause filters"><label className="relative"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><input className={`${field} pl-9`} aria-label="Search clauses" placeholder="Search clauses or wording" value={query} onChange={event => setQuery(event.target.value)} /></label><select className={field} aria-label="Filter by contract type" value={typeFilter} onChange={event => setTypeFilter(event.target.value)}><option>All</option>{contractTypes.map(type => <option key={type}>{type}</option>)}</select></section>

    <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">Shared clauses</h2><span className="text-xs text-muted-foreground">{clauses.length} clause{clauses.length === 1 ? "" : "s"}</span></div>
    {clauses.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{clauses.map(clause => <article key={clause.id} className="flex min-h-56 flex-col border bg-card p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="text-sm font-semibold">{clause.name}</h3><p className="mt-1 text-xs text-muted-foreground">{clause.family} · {clause.id}</p></div><Pill tone={clause.status === "Approved" ? "favorable" : "neutral"}>{clause.status}</Pill></div><p className="mt-4 line-clamp-4 flex-1 whitespace-pre-wrap text-xs leading-5 text-muted-foreground">{clause.standard}</p><div className="mt-4 flex flex-wrap gap-1.5">{clause.contractTypes.map(type => <Pill key={type}>{type}</Pill>)}<Pill>v{clause.versions.length || 0}</Pill></div><Button className="mt-4 w-full" variant="outline" onClick={() => editClause(clause)}><Pencil className="size-4" />Edit clause</Button></article>)}</div> : <div className="border border-dashed p-10 text-center"><p className="text-sm font-medium">No clauses match your search.</p><Button className="mt-3" variant="outline" onClick={createClause}><Plus className="size-4" />Create a clause</Button></div>}

    <Dialog open={Boolean(editor)} onOpenChange={open => { if (!open) setEditor(null); }}><DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto"><DialogTitle>{editor?.versions.length ? `Edit clause · v${editor.versions.length}` : "Create clause"}</DialogTitle><DialogDescription>Edit approved standard wording and up to two alternatives. Publishing updates the shared library used in templates and new contracts.</DialogDescription>{editor && <div className="mt-4 grid gap-4"><div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm">Clause name<input className={field} value={editor.name} onChange={event => update({ name: event.target.value })} /></label><label className="grid gap-1 text-sm">Clause family<select className={field} value={editor.family} onChange={event => update({ family: event.target.value })}>{families.map(family => <option key={family}>{family}</option>)}</select></label><label className="grid gap-1 text-sm">Jurisdiction<input className={field} value={editor.jurisdiction} onChange={event => update({ jurisdiction: event.target.value })} /></label><label className="grid gap-1 text-sm">Risk level<select className={field} value={editor.risk} onChange={event => update({ risk: event.target.value as LibraryClause["risk"] })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label></div><fieldset><legend className="mb-2 text-sm font-medium">Contract types</legend><div className="flex flex-wrap gap-x-4 gap-y-2">{contractTypes.map(type => <label key={type} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editor.contractTypes.includes(type)} onChange={event => update({ contractTypes: event.target.checked ? [...editor.contractTypes, type] : editor.contractTypes.filter(item => item !== type) })} />{type}</label>)}</div></fieldset><label className="grid gap-1 text-sm">Standard wording<textarea rows={5} className={field} value={editor.standard} onChange={event => update({ standard: event.target.value })} /></label>{editor.fallbacks.slice(0, 2).map((wording, index) => <label key={index} className="grid gap-1 text-sm">Option {index === 0 ? "A" : "B"}<textarea rows={4} className={field} value={wording} onChange={event => update({ fallbacks: editor.fallbacks.map((item, itemIndex) => itemIndex === index ? event.target.value : item) })} /></label>)}{editor.fallbacks.length < 2 && <Button type="button" variant="outline" className="w-fit" onClick={() => update({ fallbacks: [...editor.fallbacks, ""] })}><Plus className="size-4" />Add wording option</Button>}<label className="grid gap-1 text-sm">Escalation wording<textarea rows={3} className={field} value={editor.neverAccept} onChange={event => update({ neverAccept: event.target.value })} /></label><label className="grid gap-1 text-sm">Usage guidance<textarea rows={3} className={field} value={editor.guidance} onChange={event => update({ guidance: event.target.value })} /></label><label className="grid gap-1 text-sm">Version note<input className={field} placeholder="What changed in this version?" value={note} onChange={event => setNote(event.target.value)} /></label>{errors.length > 0 && <ul role="alert" className="list-inside list-disc text-sm text-unfavorable">{errors.map(error => <li key={error}>{error}</li>)}</ul>}<div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="outline" onClick={() => setEditor(null)}>Cancel</Button><Button onClick={publish}><Save className="size-4" />Publish version {editor.versions.length + 1}</Button></div></div>}</DialogContent></Dialog>
  </div>;
}
