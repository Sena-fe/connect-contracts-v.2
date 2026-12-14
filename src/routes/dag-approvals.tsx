import { createFileRoute } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { Check, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader, Pill } from '@/components/connect/primitives';
import { pageHead } from '@/lib/meta';
import { readDagCategoryConfig, saveDagCategoryConfig, type DagCategoryConfig } from '@/data/dag-category-config';

export const Route = createFileRoute('/dag-approvals')({
  head: pageHead('DAG Approvals', 'Configure which DAG approval flow each contract category uses.'),
  component: DagApprovals,
});

function DagApprovals() {
  const [config, setConfig] = useState<DagCategoryConfig>(() => readDagCategoryConfig());
  const [activeDag, setActiveDag] = useState('All');
  const [query, setQuery] = useState('');
  const [newDagName, setNewDagName] = useState('');
  const [newDagQuery, setNewDagQuery] = useState('');
  const [selectedForNew, setSelectedForNew] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [saved, setSaved] = useState(false);
  const dagTypes = config.dagTypes;
  const duplicateDagName = dagTypes.some(type => type.toLocaleLowerCase() === newDagName.trim().toLocaleLowerCase());
  const counts = useMemo(() => Object.fromEntries(dagTypes.map(type => [type, config.assignments.filter(item => item.dagType === type).length])), [config.assignments, dagTypes]);
  const visible = config.assignments.filter(item => (activeDag === 'All' || item.dagType === activeDag)
    && `${item.category} ${item.subcategory}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const updateAssignment = (category: string, subcategory: string, dagType: string) => {
    setConfig(current => ({ ...current, assignments: current.assignments.map(item => item.category === category && item.subcategory === subcategory ? { ...item, dagType } : item) }));
    setSaved(false);
  };
  const handleSave = () => {
    saveDagCategoryConfig(config);
    setSaved(true);
  };
  const toggleNewCategory = (key: string) => setSelectedForNew(current => current.includes(key) ? current.filter(value => value !== key) : [...current, key]);
  const createDag = () => {
    const name = newDagName.trim();
    if (!name || duplicateDagName || selectedForNew.length === 0) return;
    setConfig(current => ({
      dagTypes: [...current.dagTypes, name],
      assignments: current.assignments.map(item => selectedForNew.includes(`${item.category}|${item.subcategory}`) ? { ...item, dagType: name } : item),
    }));
    setActiveDag(name);
    setNewDagName('');
    setNewDagQuery('');
    setSelectedForNew([]);
    setCreating(false);
    setSaved(false);
  };

  return <>
    <PageHeader eyebrow="Settings" title="DAG Approvals" description="Choose which approval flow is triggered by each contract category and subcategory. Approval rules for each flow are configured separately." right={<Button onClick={handleSave}><Check className="size-4" />Save changes</Button>} />
    {saved && <p role="status" className="mb-4 text-sm text-favorable">Category mapping saved. New contracts use this DAG assignment.</p>}
    <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="group" aria-label="DAG approval types">
      {dagTypes.map(type => <button key={type} type="button" onClick={() => setActiveDag(activeDag === type ? 'All' : type)} aria-pressed={activeDag === type} className={`min-h-28 rounded-sm border bg-card p-4 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeDag === type ? 'border-primary ring-1 ring-primary' : ''}`}><span className="flex items-start justify-between gap-3"><span className="font-semibold">{type}</span><span className="text-2xl font-semibold tabular-nums">{counts[type] ?? 0}</span></span><span className="mt-2 block text-xs text-muted-foreground">categories assigned</span></button>)}
    </section>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><Button type="button" variant="secondary" onClick={() => { setCreating(value => !value); setActiveDag('All'); }}><Plus className="size-4" />Create new DAG</Button><div className="flex items-center gap-2 text-sm text-muted-foreground"><span>Showing:</span><button type="button" onClick={() => setActiveDag('All')} aria-pressed={activeDag === 'All'} className="underline underline-offset-2 hover:text-foreground">{activeDag === 'All' ? `All ${config.assignments.length} mappings` : `${activeDag} · ${counts[activeDag] ?? 0}`}</button></div></div>

    {creating && <section className="mb-6 rounded-sm border bg-card p-4" aria-labelledby="create-dag-title">
      <h2 id="create-dag-title" className="font-semibold">Create a DAG and move categories into it</h2>
      <p className="mt-1 text-sm text-muted-foreground">Choose the categories that should trigger this new DAG. Their current assignments will be replaced.</p>
      <div className="mt-3 flex max-w-xl flex-wrap gap-2"><Input aria-label="New DAG name" value={newDagName} onChange={event => setNewDagName(event.target.value)} placeholder="For example, Legal" /><Button type="button" onClick={createDag} disabled={!newDagName.trim() || duplicateDagName || selectedForNew.length === 0}>Create DAG</Button></div>
      {duplicateDagName && <p role="alert" className="mt-2 text-sm text-unfavorable">A DAG with this name already exists.</p>}
      <div className="mt-4"><Input aria-label="Search categories to move" value={newDagQuery} onChange={event => setNewDagQuery(event.target.value)} placeholder="Search categories to move" /></div>
      <div className="mt-2 max-h-64 overflow-y-auto rounded-sm border divide-y">{config.assignments.filter(item => `${item.category} ${item.subcategory}`.toLocaleLowerCase().includes(newDagQuery.trim().toLocaleLowerCase())).map(item => { const key = `${item.category}|${item.subcategory}`; return <label key={key} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-muted"><input type="checkbox" checked={selectedForNew.includes(key)} onChange={() => toggleNewCategory(key)} /><span className="min-w-0 flex-1">{item.category} <span className="text-muted-foreground">· {item.subcategory}</span></span><Pill>{item.dagType}</Pill></label>; })}</div>
    </section>}

    <section className="rounded-sm border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h2 className="font-semibold">Category mapping</h2><p className="mt-1 text-xs text-muted-foreground">Each category/subcategory pair is assigned to one DAG. Change an assignment, then save to apply it to contract creation.</p></div><label className="relative block w-full sm:w-72"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Search categories" className="pl-9" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search category or subcategory" /></label></div>
      <div className="max-h-[min(62vh,720px)] overflow-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="sticky top-0 bg-muted/80 backdrop-blur"><tr><th scope="col" className="px-4 py-3 font-medium">Category</th><th scope="col" className="px-4 py-3 font-medium">Subcategory</th><th scope="col" className="px-4 py-3 font-medium">DAG type</th></tr></thead><tbody className="divide-y">{visible.map(item => <tr key={`${item.category}|${item.subcategory}`}><td className="px-4 py-2.5">{item.category}</td><td className="px-4 py-2.5">{item.subcategory}</td><td className="px-4 py-2.5"><select aria-label={`DAG type for ${item.category}, ${item.subcategory}`} className="h-9 rounded-sm border bg-background px-2 text-sm" value={item.dagType} onChange={event => updateAssignment(item.category, item.subcategory, event.target.value)}>{dagTypes.map(type => <option key={type} value={type}>{type}</option>)}</select></td></tr>)}{visible.length === 0 && <tr><td colSpan={3} className="px-4 py-10 text-center text-sm text-muted-foreground">No matching categories.</td></tr>}</tbody></table></div>
    </section>
  </>;
}
