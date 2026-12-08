import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type TreeSelectGroup = {
  id: string;
  label: string;
  items: { id: string; label: string }[];
};

const groupKey = (groupId: string) => `group:${groupId}`;
const itemKey = (groupId: string, itemId: string) => `item:${groupId}:${itemId}`;

export function TreeMultiSelect({
  label,
  emptyLabel,
  groups,
  value,
  onApply,
  emptyGroupText,
  showLabelInTrigger = true,
  triggerClassName = "",
  singleItemSelection = false,
  allowGroupSelection = true,
  disabled = false,
}: {
  label: string;
  emptyLabel: string;
  groups: TreeSelectGroup[];
  value: string[];
  onApply: (value: string[]) => void;
  emptyGroupText?: string;
  showLabelInTrigger?: boolean;
  triggerClassName?: string;
  singleItemSelection?: boolean;
  allowGroupSelection?: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string[]>([]);
  const selected = useMemo(() => new Set(draft), [draft]);
  const applied = useMemo(() => new Set(value), [value]);

  const selectionLabels = (selection: Set<string>) => groups.flatMap((group) => {
    const parent = groupKey(group.id);
    if (selection.has(parent)) return [group.label];
    const children = group.items.filter((item) => selection.has(itemKey(group.id, item.id)));
    if (singleItemSelection) return children.map((item) => `${group.label} · ${item.label}`);
    return children.length === group.items.length && children.length > 0
      ? [group.label]
      : children.map((item) => `${group.label} · ${item.label}`);
  });

  const appliedLabels = selectionLabels(applied);
  const filteredGroups = groups.map((group) => {
    const groupMatches = group.label.toLocaleLowerCase().includes(search.toLocaleLowerCase());
    const items = groupMatches || !search
      ? group.items
      : group.items.filter((item) => item.label.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
    return { ...group, items: search ? items : group.items, groupMatches };
  }).filter((group) => group.groupMatches || group.items.length > 0);

  const openPopover = (next: boolean) => {
    if (disabled && next) return;
    setOpen(next);
    if (next) {
      setDraft(value);
      setSearch("");
      setExpanded([]);
    }
  };

  const toggleExpanded = (id: string) => setExpanded((previous) => previous.includes(id)
    ? previous.filter((item) => item !== id)
    : [...previous, id]);

  const toggleGroup = (group: TreeSelectGroup) => {
    if (!allowGroupSelection) return;
    setDraft((previous) => {
      const next = new Set(previous);
      const parent = groupKey(group.id);
      if (next.has(parent)) next.delete(parent);
      else {
        next.add(parent);
        group.items.forEach((item) => next.delete(itemKey(group.id, item.id)));
      }
      return [...next];
    });
  };

  const toggleItem = (group: TreeSelectGroup, itemId: string) => {
    setDraft((previous) => {
      if (singleItemSelection) {
        const key = itemKey(group.id, itemId);
        return previous.includes(key) ? [] : [key];
      }
      const next = new Set(previous);
      const parent = groupKey(group.id);
      if (next.has(parent)) {
        next.delete(parent);
        group.items.filter((item) => item.id !== itemId).forEach((item) => next.add(itemKey(group.id, item.id)));
      } else {
        const key = itemKey(group.id, itemId);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        if (group.items.length > 0 && group.items.every((item) => next.has(itemKey(group.id, item.id)))) {
          group.items.forEach((item) => next.delete(itemKey(group.id, item.id)));
          next.add(parent);
        }
      }
      return [...next];
    });
  };

  const removeDraftSelection = (label: string) => {
    setDraft((previous) => {
      const next = new Set(previous);
      for (const group of groups) {
        if (group.label === label && next.has(groupKey(group.id))) next.delete(groupKey(group.id));
        for (const item of group.items) {
          if (`${group.label} · ${item.label}` === label) next.delete(itemKey(group.id, item.id));
        }
      }
      return [...next];
    });
  };

  const displayValue = appliedLabels.length === 0
    ? emptyLabel
    : appliedLabels.length === 1
      ? appliedLabels[0]
      : `${appliedLabels[0]} +${appliedLabels.length - 1}`;
  const selectionCount = [...applied].length;

  return <Popover open={open} onOpenChange={openPopover}>
    <PopoverTrigger asChild>
      <Button type="button" variant="outline" disabled={disabled} className={`h-11 w-full min-w-0 justify-between px-3 text-left ${triggerClassName}`}>
        {showLabelInTrigger
          ? <span className="flex min-w-0 flex-col items-start gap-0.5 leading-tight">
              <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
              <span className="max-w-full truncate text-sm font-normal text-foreground" title={appliedLabels.join(", ") || emptyLabel}>{displayValue}</span>
            </span>
          : <span className="max-w-full truncate text-sm font-normal text-foreground" title={appliedLabels.join(", ") || emptyLabel}>{displayValue}</span>}
        <ChevronDown className="ml-2 size-4 shrink-0 text-muted-foreground" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" sideOffset={6} className="flex max-h-[min(76vh,36rem)] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden p-0">
      <div className="border-b p-3">
        <p className="mb-2 text-sm font-medium">{label}</p>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input aria-label={`Search ${label}`} className="h-9 pl-8" placeholder={`Search ${label.toLowerCase()}`} value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        {selectionLabels(selected).length > 0 && <div className="mt-2 flex max-h-16 flex-wrap gap-1.5 overflow-y-auto" aria-label="Selected values">
          {selectionLabels(selected).map((item) => <span key={item} className="inline-flex max-w-full items-center gap-1 rounded-sm bg-secondary px-2 py-1 text-xs text-secondary-foreground">
            <span className="truncate">{item}</span>
            <button type="button" className="rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" aria-label={`Remove ${item}`} onClick={() => removeDraftSelection(item)}><X className="size-3" /></button>
          </span>)}
        </div>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {filteredGroups.map((group) => {
          const sourceGroup = groups.find((item) => item.id === group.id)!;
          const parent = groupKey(group.id);
          const allSelected = selected.has(parent) || (sourceGroup.items.length > 0 && sourceGroup.items.every((item) => selected.has(itemKey(group.id, item.id))));
          const someSelected = !allSelected && sourceGroup.items.some((item) => selected.has(itemKey(group.id, item.id)));
          const isExpanded = !!search || expanded.includes(group.id);
          return <section key={group.id} className="rounded-sm">
            <div className="flex items-center gap-1 rounded-sm px-1 py-1 hover:bg-muted/60">
              <button type="button" aria-label={`${isExpanded ? "Collapse" : "Expand"} ${group.label}`} aria-expanded={isExpanded} className="grid size-7 shrink-0 place-items-center rounded-sm text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" onClick={() => toggleExpanded(group.id)}>
                {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
              </button>
              {allowGroupSelection && <Checkbox aria-label={`Select ${group.label}`} checked={allSelected ? true : someSelected ? "indeterminate" : false} onCheckedChange={() => toggleGroup(sourceGroup)} />}
              <button type="button" className="flex min-w-0 flex-1 items-center justify-between gap-2 py-1 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" onClick={() => toggleExpanded(group.id)}>
                <span className="truncate">{group.label}</span>
                <span className="shrink-0 text-xs font-normal text-muted-foreground">{sourceGroup.items.length}</span>
              </button>
            </div>
            {isExpanded && <div className="mb-1 ml-9 border-l pl-3">
              {group.items.length === 0
                ? <p className="px-2 py-2 text-xs text-muted-foreground">{emptyGroupText ?? "No options available."}</p>
                : group.items.map((item) => <label key={item.id} className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-muted/70">
                  <Checkbox checked={selected.has(parent) || selected.has(itemKey(group.id, item.id))} onCheckedChange={() => toggleItem(sourceGroup, item.id)} />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                </label>)}
            </div>}
          </section>;
        })}
        {filteredGroups.length === 0 && <p className="px-2 py-6 text-center text-sm text-muted-foreground">No matching options.</p>}
      </div>
      <div className="flex items-center justify-between gap-2 border-t p-2.5">
        <span className="text-xs text-muted-foreground">{selectionCount ? `${selectionCount} selected` : "No filters applied"}</span>
        <div className="flex gap-2"><Button type="button" variant="ghost" size="sm" onClick={() => setDraft([])}>Clear</Button><Button type="button" size="sm" onClick={() => { onApply(draft); setOpen(false); }}>Apply</Button></div>
      </div>
    </PopoverContent>
  </Popover>;
}
