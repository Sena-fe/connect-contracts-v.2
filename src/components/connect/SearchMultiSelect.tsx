import { useMemo, useState } from 'react';
import { Check, ChevronsUpDown, Search, X } from 'lucide-react';
import { fieldControlClassName, type FieldControlSize } from '@/components/ui/field-control';
import { Input } from '@/components/ui/input';
import { Popover, PopoverTrigger } from '@/components/ui/popover';
import { DropListContent, DropListFooter, DropListOption } from '@/components/ui/drop-list';
import { Tag } from '@/components/ui/tag';

/** Compact searchable multi-select for people and other flat option lists. */
export function SearchMultiSelect({ value, options, onChange, ariaLabel, placeholder = 'Search…', emptyLabel = 'Select…', className = '', fieldSize = 'medium', isInvalid = false, disabled = false }: {
  value: string[];
  options: string[];
  onChange: (value: string[]) => void;
  ariaLabel: string;
  placeholder?: string;
  emptyLabel?: string;
  className?: string;
  fieldSize?: FieldControlSize;
  isInvalid?: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<string[]>(value);
  const selected = useMemo(() => options.filter(option => value.includes(option)), [options, value]);
  const draftSelected = useMemo(() => options.filter(option => draft.includes(option)), [options, draft]);
  const fieldMinHeight = fieldSize === 'large' ? 'min-h-12' : fieldSize === 'medium' ? 'min-h-10' : 'min-h-8';
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    return options.filter(option => !term || option.toLowerCase().includes(term)).slice(0, 50);
  }, [options, query]);
  const toggle = (option: string) => setDraft(current => current.includes(option) ? current.filter(item => item !== option) : [...current, option]);

  return <Popover open={open} onOpenChange={next => { setOpen(next); if (next) setDraft(value); else setQuery(''); }}>
    <div aria-invalid={isInvalid || undefined} className={fieldControlClassName({ size: fieldSize, invalid: isInvalid, disabled, className: `flex ${fieldMinHeight} min-w-0 flex-wrap items-center gap-1.5 pr-2 ${className}` })}>
      {selected.map(person => <Tag key={person} appearance="outline" tone="neutral" size="small" className="max-w-full gap-1 px-2 py-0.5 text-xs"><span className="truncate">{person}</span><button type="button" disabled={disabled} aria-label={`Remove ${person}`} onClick={() => { const next = value.filter(item => item !== person); onChange(next); if (open) setDraft(current => current.filter(item => item !== person)); }} className="rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"><X aria-hidden="true" className="size-3"/></button></Tag>)}
      <PopoverTrigger asChild>
        <button type="button" role="combobox" aria-expanded={open} aria-label={ariaLabel} aria-invalid={isInvalid || undefined} disabled={disabled} className="flex min-h-7 min-w-8 flex-1 items-center justify-between gap-2 bg-transparent px-1 text-left text-sm outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring">
          {selected.length === 0 && <span className="min-w-0 flex-1 truncate text-muted-foreground">{emptyLabel}</span>}
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
    </div>
    <DropListContent align="start" className="w-[var(--radix-popover-trigger-width)] min-w-[260px]">
      <div className="flex items-center gap-2 border-b px-3"><Search className="size-4 text-muted-foreground"/><Input unstyled autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder={placeholder} aria-label={`Search ${ariaLabel}`} className="h-10 w-full"/></div>
      <ul role="listbox" aria-label={ariaLabel} aria-multiselectable="true" className="max-h-64 overflow-y-auto p-1">
        {!matches.length && <li className="px-3 py-6 text-center text-sm text-muted-foreground">No matches</li>}
        {matches.map(option => <li key={option}><DropListOption selected={draft.includes(option)} onClick={() => toggle(option)}><span className={`grid size-4 shrink-0 place-items-center rounded-[4px] border ${draft.includes(option) ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/50'}`}>{draft.includes(option) && <Check className="size-3"/>}</span><span className="min-w-0 flex-1 truncate">{option}</span></DropListOption></li>)}
      </ul>
      <DropListFooter
        selectionText={draftSelected.length ? `${draftSelected.length} selected` : "No selection"}
        onClear={() => { setDraft([]); onChange([]); setOpen(false); }}
        onApply={() => { onChange(draft); setOpen(false); }}
      />
    </DropListContent>
  </Popover>;
}
