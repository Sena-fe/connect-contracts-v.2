import defaultAssignments from './dag-category-mapping.json';

export type DagCategoryAssignment = { category: string; subcategory: string; dagType: string };
export type DagCategoryConfig = { assignments: DagCategoryAssignment[]; dagTypes: string[] };

export const DEFAULT_DAG_TYPES = [
  'Procurement',
  'Marketing',
  'Leases & Rental',
  'Agro & Raw Materials',
  'UaaS',
  'Corporate Membership',
] as const;
export const DAG_CATEGORY_CONFIG_KEY = 'connect-contracts:dag-category-config:v1';
const defaults: DagCategoryConfig = {
  assignments: defaultAssignments as DagCategoryAssignment[],
  dagTypes: [...DEFAULT_DAG_TYPES],
};

const assignmentKey = (category: string, subcategory: string) => `${category.trim().toLocaleLowerCase()}|${subcategory.trim().toLocaleLowerCase()}`;

export function readDagCategoryConfig(): DagCategoryConfig {
  if (typeof window === 'undefined') return defaults;
  try {
    const saved = JSON.parse(window.localStorage.getItem(DAG_CATEGORY_CONFIG_KEY) ?? 'null') as Partial<DagCategoryConfig> | null;
    if (!saved || !Array.isArray(saved.assignments) || !Array.isArray(saved.dagTypes)) return defaults;
    return {
      assignments: defaults.assignments.map(item => {
        const match = saved.assignments?.find(candidate => assignmentKey(candidate.category, candidate.subcategory) === assignmentKey(item.category, item.subcategory));
        return match && saved.dagTypes?.includes(match.dagType) ? { ...item, dagType: match.dagType } : item;
      }),
      dagTypes: [...new Set([...DEFAULT_DAG_TYPES, ...saved.dagTypes.filter(type => typeof type === 'string' && type.trim())])],
    };
  } catch {
    return defaults;
  }
}

export function saveDagCategoryConfig(config: DagCategoryConfig) {
  if (typeof window !== 'undefined') window.localStorage.setItem(DAG_CATEGORY_CONFIG_KEY, JSON.stringify(config));
}

export function dagTypeForClassification(category: string, subcategory: string): string | undefined {
  const key = assignmentKey(category, subcategory);
  return readDagCategoryConfig().assignments.find(item => assignmentKey(item.category, item.subcategory) === key)?.dagType;
}

export function dagRuleSheetForClassification(category: string, subcategory: string): string | undefined {
  const dagType = dagTypeForClassification(category, subcategory);
  if (!dagType) return undefined;
  return dagType === 'Leases & Rental' ? 'Lease & Rentals' : dagType;
}
