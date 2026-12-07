import { useMemo, useState } from 'react';
import { Check, ChevronsUpDown, Search, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

/** Compact searchable multi-select for people and other flat option lists. */
export function SearchMultiSelect({ value, options, onChange, ariaLabel, placeholder = 'Search…', emptyLabel = 'Select…', className = '' }: {
  value: string[];
  options: string[];
  onChange: (value: string[]) => void;
  ariaLabel: string;
  placeholder?: string;
  emptyLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = useMemo(() => options.filter(option => value.includes(option)), [options, value]);
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    return options.filter(option => !term || option.toLowerCase().includes(term)).slice(0, 50);
  }, [options, query]);
  const toggle = (option: string) => onChange(value.includes(option) ? value.filter(item => item !== option) : [...value, option]);

  return <Popover open={open} onOpenChange={next => { setOpen(next); if (!next) setQuery(''); }}>
    <PopoverTrigger asChild>
      <button type="button" role="combobox" aria-expanded={open} aria-label={ariaLabel} className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-md border bg-background px-3 py-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${className}`}>
        <span className="flex min-w-0 flex-1 flex-wrap gap-1.5">{selected.length ? selected.map(person => <span key={person} className="inline-flex max-w-full items-center gap-1 rounded-sm bg-muted px-2 py-1 text-xs"><span className="truncate">{person}</span><span className="sr-only">selected</span></span>) : <span className="truncate text-muted-foreground">{emptyLabel}</span>}</span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
      </button>
    </PopoverTrigger>
    <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] min-w-[260px] p-0">
      <div className="flex items-center gap-2 border-b px-3"><Search className="size-4 text-muted-foreground"/><input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder={placeholder} aria-label={`Search ${ariaLabel}`} className="h-10 w-full bg-transparent text-sm outline-none"/></div>
      <ul role="listbox" aria-label={ariaLabel} aria-multiselectable="true" className="max-h-64 overflow-y-auto p-1">
        {!matches.length && <li className="px-3 py-6 text-center text-sm text-muted-foreground">No matches</li>}
        {matches.map(option => <li key={option} role="option" aria-selected={value.includes(option)}><button type="button" onClick={() => toggle(option)} className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className={`grid size-4 shrink-0 place-items-center rounded-[4px] border ${value.includes(option) ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/50'}`}>{value.includes(option) && <Check className="size-3"/>}</span><span className="min-w-0 flex-1 truncate">{option}</span></button></li>)}
      </ul>
      {selected.length > 0 && <div className="flex items-center justify-between border-t px-3 py-2"><span className="text-xs text-muted-foreground">{selected.length} selected</span><button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground" onClick={() => onChange([])}><X className="size-3.5"/>Clear</button></div>}
    </PopoverContent>
  </Popover>;
}
