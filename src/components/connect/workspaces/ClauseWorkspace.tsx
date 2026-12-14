import { NativeSelect } from "@/components/ui/select";
import { Link } from "@tanstack/react-router";
import { Download, FileSpreadsheet, Plus, Save, Search, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import ExcelJS from "exceljs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, Pill } from "@/components/connect/primitives";
import { useRequests } from "@/components/connect/RequestContext";
import { clauseContent, clauseErrors, newLibraryClause, CONTRACT_TYPES, type ClauseContent, type LibraryClause } from "@/data/contracts";

const field = "w-full rounded-sm border bg-background px-2 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
const families = ["Commercial", "Risk allocation", "Term & exit", "Compliance", "Technology", "Privacy", "Boilerplate", "Performance"];

export function ClauseWorkspace({ onAuthor: _onAuthor, initialClause: _initialClause }: { onAuthor?: (id: string) => void; initialClause?: string | undefined }) {
  const { library, saveClause } = useRequests();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [edits, setEdits] = useState<Record<string, LibraryClause>>({});
  const [newRows, setNewRows] = useState<LibraryClause[]>([]);
  const [versionNote, setVersionNote] = useState("");
  const [libraryVersion, setLibraryVersion] = useState(() => typeof window === "undefined" ? 1 : Number(window.sessionStorage.getItem("connect-clause-library-version") ?? "1"));
  const [importing, setImporting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const sourceRows = useMemo(() => [...library.filter(clause => clause.status !== "Retired").map(clause => clause.workingCopy ? { ...clause, ...clause.workingCopy, status: "Draft" as const } : clause), ...newRows], [library, newRows]);
  const rows = sourceRows.map(source => edits[source.id] ?? source).filter(clause => (typeFilter === "All" || clause.contractTypes.includes(typeFilter)) && `${clause.name} ${clause.family} ${clause.standard}`.toLowerCase().includes(query.toLowerCase()));
  const dirtyCount = sourceRows.filter(row => {
    const edited = edits[row.id] ?? row;
    const original = library.find(clause => clause.id === row.id);
    return !original || JSON.stringify(clauseContent(edited)) !== JSON.stringify(clauseContent(original)) || (edited.status === "Draft" && clauseErrors(edited).length === 0);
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

  function advanceLibraryVersion() {
    setLibraryVersion(current => {
      const next = current + 1;
      if (typeof window !== "undefined") window.sessionStorage.setItem("connect-clause-library-version", String(next));
      return next;
    });
  }

  function toPublishedClause(row: LibraryClause, note: string) {
    const content = clauseContent(row);
    const version = row.versions.length + 1;
    const { workingCopy: _workingCopy, ...publishedRow } = row;
    return {
      ...publishedRow,
      ...content,
      status: "Approved" as const,
      versions: [...row.versions, { version, note: note.trim() || `Published v${version}`, content }],
      activity: [`Published v${version} · ${note.trim() || "Clause updated"}`, ...row.activity],
      reviewNote: "",
    };
  }

  function publish(row: LibraryClause) {
    const issues = clauseErrors(row);
    if (issues.length) { toast.error(issues.join(" ")); return; }
    const version = row.versions.length + 1;
    saveClause(toPublishedClause(row, versionNote));
    setEdits(current => { const next = { ...current }; delete next[row.id]; return next; });
    setNewRows(current => current.filter(item => item.id !== row.id));
    advanceLibraryVersion();
    toast.success(`${row.name} · v${version} published to the shared library`);
  }

  function publishLibrary() {
    const pending = sourceRows.map(row => edits[row.id] ?? row).filter(row => {
      const original = library.find(clause => clause.id === row.id);
      return !original || JSON.stringify(clauseContent(row)) !== JSON.stringify(clauseContent(original)) || (row.status === "Draft" && clauseErrors(row).length === 0);
    });
    if (!pending.length) return;
    const errors = pending.flatMap(row => clauseErrors(row).map(error => `${row.name || row.id}: ${error}`));
    if (errors.length) { toast.error(errors.slice(0, 3).join(" ")); return; }
    pending.forEach(row => saveClause(toPublishedClause(row, versionNote)));
    setEdits({});
    setNewRows([]);
    advanceLibraryVersion();
    toast.success(`Clause library v${libraryVersion + 1} published · ${pending.length} clause${pending.length === 1 ? "" : "s"} updated`);
  }

  async function downloadExcel() {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Connect Contracts · Legal";
    workbook.subject = "Editable clause library";
    const sheet = workbook.addWorksheet("Clause Library", { views: [{ state: "frozen", ySplit: 1 }] });
    sheet.columns = [
      { header: "Clause ID", key: "id", width: 20 },
      { header: "Clause Name", key: "name", width: 32 },
      { header: "Family", key: "family", width: 22 },
      { header: "Contract Types", key: "contractTypes", width: 24 },
      { header: "Standard Wording", key: "standard", width: 72 },
      { header: "Option A", key: "optionA", width: 72 },
      { header: "Option B", key: "optionB", width: 72 },
      { header: "Version", key: "version", width: 12 },
      { header: "Status", key: "status", width: 16 },
    ];
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF183A43" } };
    sheet.getRow(1).alignment = { vertical: "middle", wrapText: true };
    for (const source of sourceRows) {
      const row = edits[source.id] ?? source;
      sheet.addRow({ id: row.id, name: row.name, family: row.family, contractTypes: row.contractTypes.join(", "), standard: row.standard, optionA: row.fallbacks[0] ?? "", optionB: row.fallbacks[1] ?? "", version: row.versions.length || 0, status: row.status });
    }
    sheet.autoFilter = { from: "A1", to: "I1" };
    sheet.eachRow((row, rowNumber) => { if (rowNumber > 1) row.alignment = { vertical: "top", wrapText: true }; });
    const bytes = await workbook.xlsx.writeBuffer();
    const blob = new Blob([bytes as unknown as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `connect-clause-library-v${libraryVersion}.xlsx`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Excel file downloaded. Edit the wording columns, then import the file to review changes.");
  }

  async function importExcel(file: File) {
    setImporting(true);
    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const sheet = workbook.getWorksheet("Clause Library") ?? workbook.worksheets[0];
      if (!sheet || sheet.rowCount < 1) throw new Error("The workbook has no Clause Library sheet or header row.");
      const headerMap = new Map<string, number>();
      sheet.getRow(1).eachCell((cell, column) => headerMap.set(String(cell.text ?? cell.value ?? "").trim().toLowerCase().replace(/\s+/g, " "), column));
      const aliases: Record<string, string[]> = {
        id: ["clause id", "id"], name: ["clause name", "name"], family: ["family", "clause family"],
        types: ["contract types", "contract type"], standard: ["standard wording", "standard"],
        optionA: ["option a", "fallback 1"], optionB: ["option b", "fallback 2"],
      };
      const columns = Object.fromEntries(Object.entries(aliases).map(([key, names]) => [key, names.map(name => headerMap.get(name)).find(value => value !== undefined)]));
      const missing = Object.entries(columns).filter(([key, column]) => column === undefined && key !== "family").map(([key]) => aliases[key]![0]);
      if (missing.length) throw new Error(`Missing columns: ${missing.join(", ")}. Download a fresh Clause Library Excel file for the correct format.`);
      const text = (row: ExcelJS.Row, key: string) => {
        const column = columns[key];
        if (!column) return "";
        const value = row.getCell(column).value;
        if (value === null || value === undefined) return "";
        if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value).trim();
        if ("text" in value && typeof value.text === "string") return value.text.trim();
        if ("result" in value && value.result !== null && value.result !== undefined) return String(value.result).trim();
        return "";
      };
      const seen = new Set<string>();
      const imported: LibraryClause[] = [];
      const errors: string[] = [];
      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const id = text(row, "id");
        let hasValues = false;
        row.eachCell({ includeEmpty: false }, cell => { if (String(cell.text ?? cell.value ?? "").trim()) hasValues = true; });
        if (!id && !hasValues) return;
        if (!id) { errors.push(`Row ${rowNumber}: Clause ID is required.`); return; }
        if (seen.has(id)) { errors.push(`Row ${rowNumber}: duplicate Clause ID ${id}.`); return; }
        seen.add(id);
        const existing = edits[id] ?? newRows.find(item => item.id === id) ?? library.find(item => item.id === id);
        const base = existing ?? { ...newLibraryClause(id), owner: "Legal" };
        const contractTypes = text(row, "types").split(",").map(value => value.trim()).filter(Boolean);
        const rowValue: LibraryClause = {
          ...base,
          id,
          name: text(row, "name"),
          family: text(row, "family") || base.family,
          contractTypes,
          standard: text(row, "standard"),
          fallbacks: [text(row, "optionA"), text(row, "optionB")].filter((value, index, values) => value || index === 0 && values[1]).concat(base.fallbacks.slice(2)),
        };
        const validation = clauseErrors(rowValue);
        if (validation.length) errors.push(`Row ${rowNumber} (${id}): ${validation.join(" ")}`);
        imported.push(rowValue);
      });
      if (imported.length === 0) throw new Error("No clause rows found. Add at least one clause row, then import again.");
      if (errors.length) throw new Error(errors.slice(0, 5).join(" "));
      const existingIds = new Set(library.map(row => row.id));
      setEdits(current => ({ ...current, ...Object.fromEntries(imported.filter(row => existingIds.has(row.id)).map(row => [row.id, row])) }));
      setNewRows(current => [...current.filter(row => !seen.has(row.id)), ...imported.filter(row => !existingIds.has(row.id))]);
      setQuery("");
      setTypeFilter("All");
      toast.success(`${imported.length} clause row${imported.length === 1 ? "" : "s"} imported as working changes. Review and publish the library when ready.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not read this Excel file.");
    } finally {
      setImporting(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return <div className="mx-auto max-w-full">
    <PageHeader level={2} title="Clause library" description="Edit standard wording and fallback positions. Use the Legal workbook to import and connect clauses to templates." right={<div className="flex flex-wrap items-center justify-end gap-2"><Pill>Library v{libraryVersion}</Pill><Button asChild variant="outline"><Link to="/templates" search={{ workbook: true }}><FileSpreadsheet className="size-4" />Create template or update Clause Library</Link></Button><Button variant="outline" disabled={dirtyCount === 0} onClick={publishLibrary}><Save className="size-4" />Publish library v{libraryVersion + 1}</Button><Button onClick={createClause}><Plus className="size-4" />New clause</Button></div>} />
    <nav aria-label="Legal workspace tabs" className="mb-5 flex gap-5 border-b"><Link to="/templates" className="border-b-2 border-transparent px-1 py-3 text-sm text-muted-foreground hover:text-foreground">Templates</Link><Link to="/clauses" className="border-b-2 border-primary px-1 py-3 text-sm font-semibold">Clause library</Link></nav>

    <div className="mb-4 flex flex-wrap items-end gap-3"><label className="relative min-w-64 flex-1"><span className="sr-only">Search clauses</span><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search clause name or wording" value={query} onChange={event => setQuery(event.target.value)} /></label><label className="grid gap-1 text-xs font-medium">Contract type<NativeSelect className="h-9 min-w-40 rounded-sm border bg-background px-2 text-sm" value={typeFilter} onChange={event => setTypeFilter(event.target.value)}><option>All</option>{CONTRACT_TYPES.map(type => <option key={type}>{type}</option>)}</NativeSelect></label><label className="grid gap-1 text-xs font-medium">Version note<Input className="h-9 min-w-56 rounded-sm border bg-background px-2 text-sm" placeholder="Optional note for the next publish" value={versionNote} onChange={event => setVersionNote(event.target.value)} /></label>{dirtyCount > 0 && <span role="status" className="text-xs font-medium text-primary">{dirtyCount} unpublished change{dirtyCount === 1 ? "" : "s"}</span>}</div>

    <div className="overflow-x-auto border bg-card"><table className="w-full min-w-[1500px] table-fixed border-collapse"><thead className="sticky top-0 z-10 bg-muted/70"><tr className="text-left text-xs font-semibold"><th className="w-56 border-b px-3 py-3">Clause</th><th className="w-40 border-b px-3 py-3">Family</th><th className="w-44 border-b px-3 py-3">Contract types</th><th className="w-[30rem] border-b px-3 py-3">Standard wording</th><th className="w-[26rem] border-b px-3 py-3">Option A</th><th className="w-[26rem] border-b px-3 py-3">Option B</th><th className="w-32 border-b px-3 py-3">Version</th><th className="w-36 border-b px-3 py-3 text-right">Action</th></tr></thead><tbody>{rows.map(row => {
      const original = library.find(clause => clause.id === row.id);
      const dirty = !original || JSON.stringify(clauseContent(row)) !== JSON.stringify(clauseContent(original)) || (row.status === "Draft" && clauseErrors(row).length === 0);
      const options = [row.fallbacks[0] ?? "", row.fallbacks[1] ?? ""];
      return <tr key={row.id} className="align-top even:bg-muted/15"><td className="border-b p-2"><Input className={field} aria-label={`Clause name · ${row.id}`} value={row.name} placeholder="Clause name" onChange={event => update(row, { name: event.target.value })} /><p className="px-1 pt-1 text-[11px] text-muted-foreground">{row.id}</p></td><td className="border-b p-2"><NativeSelect className={field} aria-label={`Clause family · ${row.name || row.id}`} value={row.family} onChange={event => update(row, { family: event.target.value })}>{families.map(family => <option key={family}>{family}</option>)}</NativeSelect></td><td className="border-b p-2"><details className="group relative"><summary className="min-h-9 cursor-pointer list-none rounded-sm border px-2 py-2 text-xs leading-5 hover:bg-muted">{row.contractTypes.join(", ") || "Choose types"}</summary><div className="absolute left-0 top-full z-20 mt-1 grid min-w-40 gap-1 border bg-background p-2 shadow-md">{CONTRACT_TYPES.map(type => <label key={type} className="flex items-center gap-2 px-2 py-1 text-xs"><input type="checkbox" checked={row.contractTypes.includes(type)} onChange={event => update(row, { contractTypes: event.target.checked ? [...row.contractTypes, type] : row.contractTypes.filter(item => item !== type) })} />{type}</label>)}</div></details></td><td className="border-b p-2"><textarea className={`${field} min-h-24 resize-y leading-5`} aria-label={`Standard wording · ${row.name || row.id}`} value={row.standard} placeholder="Standard wording" onChange={event => update(row, { standard: event.target.value })} /></td>{options.map((option, index) => <td key={index} className="border-b p-2"><textarea className={`${field} min-h-24 resize-y leading-5`} aria-label={`Option ${index === 0 ? "A" : "B"} · ${row.name || row.id}`} value={option} placeholder={`Alternative wording ${index === 0 ? "A" : "B"}`} onChange={event => update(row, { fallbacks: index === 0 ? [event.target.value, row.fallbacks[1] ?? "", ...row.fallbacks.slice(2)] : [row.fallbacks[0] ?? "", event.target.value, ...row.fallbacks.slice(2)] })} /></td>)}<td className="border-b p-3"><Pill tone={row.status === "Approved" ? "favorable" : "neutral"}>{row.versions.length ? `v${row.versions.length}` : "New"}</Pill><p className="mt-2 text-[11px] text-muted-foreground">{row.status}</p></td><td className="border-b p-2 text-right">{dirty ? <Button size="sm" onClick={() => publish(row)}><Save className="size-4" />Publish</Button> : <span className="px-2 text-xs text-muted-foreground">Up to date</span>}</td></tr>;
    })}{rows.length === 0 && <tr><td colSpan={8} className="p-10 text-center text-sm text-muted-foreground">No clauses match these filters.</td></tr>}</tbody></table></div>
    <p className="mt-3 text-xs text-muted-foreground">Edit the wording in the table or in Excel. Clause ID, version and status are reference fields. Import loads edits as unpublished working changes; review them, then publish rows or the whole library to share the wording with templates and new contract drafts.</p>
  </div>;
}
