import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { InputSearch } from "@/components/ui/input-search";
import { Tag } from "@/components/ui/tag";
import type { FieldControlSize } from "@/components/ui/field-control";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { DropListContent, DropListFooter, dropListOptionSurfaceClassName } from "@/components/ui/drop-list";

export type TreeSelectItem = {
  id: string;
  label: string;
  children?: TreeSelectItem[];
};

export type TreeSelectGroup = {
  id: string;
  label: string;
  items: TreeSelectItem[];
};

const groupKey = (groupId: string) => `group:${groupId}`;
const itemKey = (groupId: string, itemId: string) => `item:${groupId}:${itemId}`;
const leafItems = (items: TreeSelectItem[], path: string[] = []): { id: string; label: string; path: string[] }[] => items.flatMap((item) => {
  const nextPath = [...path, item.label];
  return item.children?.length ? leafItems(item.children, nextPath) : [{ id: item.id, label: item.label, path: nextPath }];
});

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
  showGroupLabels = true,
  disabled = false,
  fieldSize = "large",
  isInvalid = false,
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
  showGroupLabels?: boolean;
  disabled?: boolean;
  fieldSize?: FieldControlSize;
  isInvalid?: boolean;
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
    const children = leafItems(group.items).filter((item) => selection.has(itemKey(group.id, item.id)));
    if (singleItemSelection) return children.map((item) => showGroupLabels ? `${group.label} · ${item.path.join(" · ")}` : item.path.join(" · "));
    if (!showGroupLabels) return children.map(item => item.path.join(" · "));
    return children.length === leafItems(group.items).length && children.length > 0
      ? [showGroupLabels ? group.label : children.map(item => item.path.join(" · ")).join(", ")]
      : children.map((item) => showGroupLabels ? `${group.label} · ${item.path.join(" · ")}` : item.path.join(" · "));
  });

  const appliedLabels = selectionLabels(applied);
  const filterItems = (items: TreeSelectItem[], query: string, ancestorMatches = false): TreeSelectItem[] => items.flatMap((item) => {
    const matches = ancestorMatches || item.label.toLocaleLowerCase().includes(query);
    if (!item.children?.length) return !query || matches ? [item] : [];
    const children = !query || matches ? item.children : filterItems(item.children, query);
    return !query || matches || children.length ? [{ ...item, children }] : [];
  });
  const filteredGroups = groups.map((group) => {
    const groupMatches = showGroupLabels && group.label.toLocaleLowerCase().includes(search.toLocaleLowerCase());
    const items = filterItems(group.items, search.toLocaleLowerCase(), groupMatches);
    return { ...group, items, groupMatches };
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
        leafItems(group.items).forEach((item) => next.delete(itemKey(group.id, item.id)));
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
      const key = itemKey(group.id, itemId);
      if (next.has(parent)) {
        next.delete(parent);
        leafItems(group.items).filter((item) => item.id !== itemId).forEach((item) => next.add(itemKey(group.id, item.id)));
        return [...next];
      }
      if (next.has(key)) next.delete(key);
      else next.add(key);
      const leaves = leafItems(group.items);
      // Keep leaf keys when this field only accepts subcategories. Compressing
      // the final leaf into a group key makes consumers that require an item
      // selection interpret the result as empty (notably Category/Subcategory).
      if (allowGroupSelection && !singleItemSelection && leaves.length > 0 && leaves.every((item) => next.has(itemKey(group.id, item.id)))) {
        leaves.forEach((item) => next.delete(itemKey(group.id, item.id)));
        next.add(parent);
      }
      return [...next];
    });
  };

  const removeDraftSelection = (label: string) => {
    setDraft((previous) => {
      const next = new Set(previous);
      for (const group of groups) {
        if (group.label === label && next.has(groupKey(group.id))) next.delete(groupKey(group.id));
        for (const item of leafItems(group.items)) {
          if ((showGroupLabels ? `${group.label} · ${item.path.join(" · ")}` : item.path.join(" · ")) === label) next.delete(itemKey(group.id, item.id));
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
  const selectionCount = [...selected].length;
  const triggerSizeClass = fieldSize === "large" ? "h-12" : fieldSize === "medium" ? "h-10" : "h-8";

  return <Popover open={open} onOpenChange={openPopover}>
    <PopoverTrigger asChild>
      <Button type="button" variant="tertiary" disabled={disabled} aria-label={showLabelInTrigger ? undefined : `${label}: ${displayValue}`} aria-invalid={isInvalid || undefined} className={`${triggerSizeClass} w-full min-w-0 justify-between px-3 text-left ${triggerClassName}`}>
        {showLabelInTrigger
          ? <span className="flex min-w-0 flex-col items-start gap-0.5 leading-tight">
              <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
              <span className={`max-w-full truncate text-sm font-normal ${appliedLabels.length ? "text-foreground" : "text-muted-foreground"}`} title={appliedLabels.join(", ") || emptyLabel}>{displayValue}</span>
            </span>
          : <span className={`max-w-full truncate text-sm font-normal ${appliedLabels.length ? "text-foreground" : "text-muted-foreground"}`} title={appliedLabels.join(", ") || emptyLabel}>{displayValue}</span>}
        <ChevronDown className="ml-2 size-4 shrink-0 text-muted-foreground" />
      </Button>
    </PopoverTrigger>
    <DropListContent align="start" sideOffset={6} className="flex max-h-[min(76vh,36rem)] w-[min(22rem,calc(100vw-2rem))] flex-col">
      <div className="border-b p-3">
        <p className="mb-2 text-sm font-medium">{label}</p>
        <InputSearch aria-label={`Search ${label}`} size="small" placeholder={`Search ${label.toLowerCase()}`} value={search} onChange={(event) => setSearch(event.target.value)} onClear={() => setSearch("")} />
        {selectionLabels(selected).length > 0 && <div className="mt-2 flex max-h-16 flex-wrap gap-1.5 overflow-y-auto" aria-label="Selected values">
          {selectionLabels(selected).map((item) => <Tag key={item} appearance="outline" tone="neutral" size="small" className="max-w-full gap-1 px-2 py-0.5 text-xs">
            <span className="truncate">{item}</span>
            <button type="button" className="rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" aria-label={`Remove ${item}`} onClick={() => removeDraftSelection(item)}><X className="size-3" /></button>
          </Tag>)}
        </div>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {filteredGroups.map((group) => {
          const sourceGroup = groups.find((item) => item.id === group.id)!;
          const parent = groupKey(group.id);
          const selectableItems = leafItems(sourceGroup.items);
          const allSelected = selected.has(parent) || (selectableItems.length > 0 && selectableItems.every((item) => selected.has(itemKey(group.id, item.id))));
          const someSelected = !allSelected && selectableItems.some((item) => selected.has(itemKey(group.id, item.id)));
          const isExpanded = !showGroupLabels || !!search || expanded.includes(group.id);
          return <section key={group.id} className="rounded-sm">
            {showGroupLabels && <div className="flex items-center gap-1 rounded-sm px-1 py-1 hover:bg-primary-soft">
              <button type="button" aria-label={`${isExpanded ? "Collapse" : "Expand"} ${group.label}`} aria-expanded={isExpanded} className="grid size-7 shrink-0 place-items-center rounded-sm text-muted-foreground hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" onClick={() => toggleExpanded(group.id)}>
                {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
              </button>
              {allowGroupSelection && <Checkbox aria-label={`Select ${group.label}`} checked={allSelected ? true : someSelected ? "indeterminate" : false} onCheckedChange={() => toggleGroup(sourceGroup)} />}
              <button type="button" className="flex min-w-0 flex-1 items-center justify-between gap-2 py-1 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" onClick={() => toggleExpanded(group.id)}>
                <span className="truncate">{group.label}</span>
                <span className="shrink-0 text-xs font-normal text-muted-foreground">{selectableItems.length}</span>
              </button>
            </div>}
            {isExpanded && <div className={showGroupLabels ? "mb-1 ml-9 border-l pl-3" : "mb-1"}>
              {group.items.length === 0
                ? <p className="px-2 py-2 text-xs text-muted-foreground">{emptyGroupText ?? "No options available."}</p>
                : group.items.map((item) => item.children?.length ? <div key={item.id}>
                    <button type="button" aria-label={`${search || expanded.includes(`${group.id}::${item.id}`) ? "Collapse" : "Expand"} ${item.label}`} aria-expanded={!!search || expanded.includes(`${group.id}::${item.id}`)} className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm font-medium hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" onClick={() => toggleExpanded(`${group.id}::${item.id}`)}>
                    {!!search || expanded.includes(`${group.id}::${item.id}`) ? <ChevronDown className="size-3.5 shrink-0 text-muted-foreground"/> : <ChevronRight className="size-3.5 shrink-0 text-muted-foreground"/>}
                    <span className="min-w-0 flex-1 truncate">{item.label}</span><span className="text-xs font-normal text-muted-foreground">{leafItems(item.children).length}</span>
                  </button>
                  {(!!search || expanded.includes(`${group.id}::${item.id}`))&&<div className="ml-4 border-l pl-2">{leafItems(item.children).map(leaf=><label key={leaf.id} className={`flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm ${dropListOptionSurfaceClassName}`}><Checkbox checked={selected.has(parent)||selected.has(itemKey(group.id,leaf.id))} onCheckedChange={()=>toggleItem(sourceGroup,leaf.id)}/><span className="min-w-0 flex-1 truncate">{leaf.label}</span></label>)}</div>}
                </div> : <label key={item.id} className={`flex cursor-pointer items-center gap-2 px-2 py-1.5 text-sm ${dropListOptionSurfaceClassName}`}>
                  <Checkbox checked={selected.has(parent) || selected.has(itemKey(group.id, item.id))} onCheckedChange={() => toggleItem(sourceGroup, item.id)} />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                </label>)}
            </div>}
          </section>;
        })}
        {filteredGroups.length === 0 && <p className="px-2 py-6 text-center text-sm text-muted-foreground">No matching options.</p>}
      </div>
      <DropListFooter
        selectionText={selectionCount ? `${selectionCount} selected` : "No selection"}
        onClear={() => { setDraft([]); onApply([]); setOpen(false); }}
        onApply={() => { onApply(draft); setOpen(false); }}
      />
    </DropListContent>
  </Popover>;
}
