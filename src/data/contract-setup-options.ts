import type { TreeSelectGroup } from "@/components/connect/TreeMultiSelect";
import { CATEGORIES, SUBCATEGORIES } from "@/data/contracts";

export const CONTRACT_CATEGORY_GROUPS: TreeSelectGroup[] = CATEGORIES.map((category) => ({
  id: category,
  label: category,
  items: (SUBCATEGORIES[category] ?? []).map((subcategory) => ({ id: subcategory, label: subcategory })),
}));

export const CONTRACT_ZONE_GROUPS: TreeSelectGroup[] = [
  { id: "GLOBAL", label: "Global", items: [] },
  { id: "SAZ", label: "SAZ", items: [{ id: "Brazil", label: "Brazil" }] },
  { id: "NAZ", label: "NAZ", items: [{ id: "United States", label: "United States" }] },
  { id: "MAZ", label: "MAZ", items: [] },
  { id: "APAC", label: "APAC", items: [] },
  { id: "AFR", label: "AFR", items: [] },
  { id: "EUR", label: "EUR", items: [{ id: "Germany", label: "Germany" }, { id: "United Kingdom", label: "United Kingdom" }] },
];
