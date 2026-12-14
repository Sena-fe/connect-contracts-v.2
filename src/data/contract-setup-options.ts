import type { TreeSelectGroup } from "@/components/connect/TreeMultiSelect";
import { DAG_COUNTRIES_BY_ZONE, PROCUREMENT_CATEGORY_PACKAGES } from "@/data/dag-reference-data";

const categoryFamilies = new Map<string, Map<string, Set<string>>>();
for (const item of PROCUREMENT_CATEGORY_PACKAGES) {
  const packages = categoryFamilies.get(item.family) ?? new Map<string, Set<string>>();
  packages.set(item.package, new Set([...(packages.get(item.package) ?? []), ...item.subcategories]));
  categoryFamilies.set(item.family, packages);
}

export const CONTRACT_CATEGORY_GROUPS: TreeSelectGroup[] = [...categoryFamilies].map(([family, packages]) => ({
  id: family,
  label: family,
  items: [...packages].map(([category, subcategories]) => ({
    id: category,
    label: category,
    children: [...subcategories].map((subcategory) => ({ id: `${category}::${subcategory}`, label: subcategory })),
  })),
}));

export const CONTRACT_ZONE_GROUPS: TreeSelectGroup[] = [
  ...Object.entries(DAG_COUNTRIES_BY_ZONE).map(([zone, countries]) => ({
    id: zone,
    label: zone,
    items: countries.map((country) => ({ id: country, label: country })),
  })),
];

const sameValue = (left: string, right: string) => left.trim().toLocaleLowerCase() === right.trim().toLocaleLowerCase();
const normalizedZone = (zone: string) => zone.toLocaleUpperCase() === 'AFR' ? 'AFRICA' : zone.toLocaleUpperCase();
const normalizedCountry = (country: string) => {
  if (sameValue(country, 'USA') || sameValue(country, 'US') || sameValue(country, 'United States')) return 'united states';
  if (sameValue(country, 'Dominican Rep.') || sameValue(country, 'Dominican Republic')) return 'dominican republic';
  return country.trim().toLocaleLowerCase();
};

/** Match persisted category/package values against the same three-level tree used in Contract Setup. */
export function matchesContractCategorySelection(selection: string[], category: string, subcategory: string) {
  if (!selection.length) return true;
  const selectedCategory = category.trim();
  const selectedSubcategory = subcategory.trim();
  return selection.some(key => {
    if (key.startsWith('group:')) {
      const group = CONTRACT_CATEGORY_GROUPS.find(item => item.id === key.slice(6));
      return Boolean(group?.items.some(item => sameValue(item.id, selectedCategory)
        && (!selectedSubcategory || item.children?.some(child => sameValue(child.label, selectedSubcategory)))));
    }
    if (!key.startsWith('item:')) return false;
    const separator = key.indexOf(':', 5);
    if (separator < 0) return false;
    const groupId = key.slice(5, separator);
    const leaf = key.slice(separator + 1);
    const delimiter = leaf.indexOf('::');
    const packageName = delimiter < 0 ? leaf : leaf.slice(0, delimiter);
    const subcategoryName = delimiter < 0 ? '' : leaf.slice(delimiter + 2);
    return CONTRACT_CATEGORY_GROUPS.some(group => group.id === groupId && group.items.some(item =>
      sameValue(item.id, packageName) && (subcategoryName
        ? sameValue(subcategoryName, selectedSubcategory)
        : !selectedSubcategory || item.children?.some(child => sameValue(child.label, selectedSubcategory)))));
  });
}

/** Match selected zone/country tree nodes, including legacy country aliases in seeded contracts. */
export function matchesContractZoneSelection(selection: string[], zone: string, country: string) {
  if (!selection.length) return true;
  return selection.some(key => {
    if (key.startsWith('group:')) return normalizedZone(key.slice(6)) === normalizedZone(zone);
    if (!key.startsWith('item:')) return false;
    const separator = key.indexOf(':', 5);
    if (separator < 0) return false;
    return normalizedZone(key.slice(5, separator)) === normalizedZone(zone)
      && normalizedCountry(key.slice(separator + 1)) === normalizedCountry(country);
  });
}
