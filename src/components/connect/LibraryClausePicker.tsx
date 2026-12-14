import { Input } from "@/components/ui/input";
import { useState } from 'react';
import { BookOpen, Check, ChevronDown, Search, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IdentityAvatar } from '@/components/ui/avatar';
import type { DraftClause, LibraryClause } from '@/data/contracts';

type Position = 'Standard' | 'Fallback';

/** Searchable approved clause library: pull standard or fallback wording into a draft instead of typing it. */
export function LibraryClausePicker({ library: shared, clauses, onUse, title = 'Pull from clause library', mine = [], onPropose, onCreateNew }: {
  library: LibraryClause[];
  clauses: DraftClause[];
  onUse: (clause: LibraryClause, text: string, position: Position) => void;
  title?: string;
  mine?: LibraryClause[];
  onPropose?: (clause: LibraryClause) => void;
  onCreateNew?: () => void;
}) {
  const [tab, setTab] = useState<'library' | 'mine'>('library');
  const library = tab === 'mine' ? mine : shared;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState('');
  const [family, setFamily] = useState('All categories');
  const q = query.toLowerCase();
  const families = [...new Set(library.map(c => c.family))].sort();
  const list = library.filter(c => (family === 'All categories' || c.family === family) && `${c.name} ${c.family} ${c.standard} ${c.owner}`.toLowerCase().includes(q)).slice(0, 50);
  return <section aria-label={title} className="bg-background">
    <header className="flex flex-wrap items-center gap-2 border-b px-3 py-2 text-sm font-medium"><BookOpen className="size-4" />{title}<span className="ml-auto flex flex-wrap items-center gap-1 text-xs font-normal">{(['library', 'mine'] as const).map(t => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={`rounded-full border px-2 py-0.5 ${tab === t ? 'border-foreground bg-foreground text-background' : 'hover:bg-muted'}`}>{t === 'library' ? `Library ${shared.length}` : `My clauses ${mine.length}`}</button>)}{onCreateNew && <Button type="button" size="sm" variant="outline" onClick={onCreateNew}><Plus className="size-3.5" />Create a New Clause</Button>}</span></header>
    <div className="sticky top-0 z-10 space-y-3 bg-background py-3">
      <div className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Search clause library" placeholder="Search clauses by name, topic or wording" className="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-sm" value={query} onChange={e => setQuery(e.target.value)} /></div>
      <div className="flex flex-wrap gap-2" aria-label="Clause categories"><button type="button" aria-pressed={family === 'All categories'} onClick={() => setFamily('All categories')} className={`rounded-full border px-3 py-1.5 text-xs ${family === 'All categories' ? 'border-foreground bg-foreground text-background' : 'hover:bg-muted'}`}>All categories</button>{families.map(item => <button key={item} type="button" aria-pressed={family === item} onClick={() => setFamily(item)} className={`rounded-full border px-3 py-1.5 text-xs ${family === item ? 'border-foreground bg-foreground text-background' : 'hover:bg-muted'}`}>{item}</button>)}</div>
    </div>
    <ul className="divide-y overflow-auto">
      {list.length === 0 && <li className="rounded-md border border-dashed p-8 text-center"><p className="font-medium">No clauses found</p><p className="mt-1 text-sm text-muted-foreground">Try another search or category.</p></li>}
      {list.map(c => {
        const inDraft = clauses.find(d => d.id === c.id);
        const isOpen = open === c.id;
        const options: { label: string; text: string; position: Position }[] = [{ label: 'Standard', text: c.standard, position: 'Standard' }, ...c.fallbacks.map((f, i) => ({ label: `Fallback ${i + 1}`, text: f, position: 'Fallback' as const }))];
        return <li key={c.id}>
          <button type="button" aria-expanded={isOpen} className="flex w-full items-center gap-3 py-4 text-left text-sm" onClick={() => setOpen(isOpen ? '' : c.id)}>
<IdentityAvatar name={c.owner} size="medium" showName={false} />
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{c.name}</span><span className="mt-1 block text-xs text-muted-foreground">{c.family} · {tab === 'mine' ? c.status === 'Personal' ? 'Only you' : c.status === 'Proposed' ? 'With Legal' : c.status === 'Rejected' ? `Rejected · ${c.reviewNote}` : 'Approved' : `Created by ${c.owner}`}{inDraft ? ' · in this contract' : ''}</span></span>
            <ChevronDown className={`size-4 shrink-0 transition ${isOpen ? 'rotate-180' : ''}`} />
          </button>
          {isOpen && <div className="space-y-2 bg-muted/30 px-3 pb-3 pt-1">
            {options.map(o => {
              const current = inDraft?.text === o.text;
              return <div key={o.label} className="rounded-sm border bg-background p-2">
                <div className="mb-1 flex items-center justify-between gap-2"><span className="text-xs font-semibold">{o.label}</span>
                  <Button size="sm" variant={current ? 'secondary' : 'outline'} disabled={current} onClick={() => onUse(c, o.text, o.position)}>{current ? <><Check className="size-3" />In use</> : inDraft ? 'Replace with this' : 'Add to contract'}</Button></div>
                <p className="text-xs leading-relaxed text-muted-foreground">{o.text}</p>
              </div>;
            })}
            {tab === 'mine' && onPropose && (c.status === 'Personal' || c.status === 'Rejected') && <Button size="sm" variant="outline" onClick={() => onPropose(c)}>Propose for library</Button>}
          </div>}
        </li>;
      })}
    </ul>
  </section>;
}
