import { SUPPLIER_PROFILES } from '@/data/contracts';

export type SupplierDirectoryProfile = {
  id: string;
  name: string;
  parentName: string;
  category: string;
  subcategory?: string;
  zone?: string;
  country?: string;
  headquarters: string;
  contact: string;
  contactRole: string;
  email: string;
  reason?: string;
};
export type SupplierParentProfile = { id: string; name: string; headquarters: string; reason: string; category?: string; subcategory?: string; coverage?: string[]; coverageOther?: string; contact?: string; email?: string; supplierNames?: string[] };
export type SupplierDirectoryState = { suppliers: SupplierDirectoryProfile[]; parents: SupplierParentProfile[] };
export type SupplierDirectoryPermissions = { createSupplier: boolean; createParent: boolean };
export type MdmRequest = { id: string; contractId: string; supplier: string; parent: string; issue: string; details: string; createdAt: string };

const DIRECTORY_KEY = 'connect-supplier-directory-v1';
const PERMISSIONS_KEY = 'connect-supplier-directory-permissions-v1';
const REQUESTS_KEY = 'connect-mdm-requests-v1';
const listeners = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event('connect-supplier-directory-updated')); };
const normalizedParent = (name: string) => `${name.trim()} Group`;

export function supplierDirectory(): SupplierDirectoryState {
  const baseSuppliers = SUPPLIER_PROFILES.map(profile => ({ id: profile.id, name: profile.name, parentName: normalizedParent(profile.name), category: profile.category, headquarters: profile.headquarters, contact: profile.contact, contactRole: profile.contactRole, email: profile.email }));
  const baseParents = [...new Set(baseSuppliers.map(supplier => supplier.parentName))].map((name, index) => ({ id: `PG-${index + 1}`, name, headquarters: '', reason: 'Existing supplier group' }));
  if (typeof window === 'undefined') return { suppliers: baseSuppliers, parents: baseParents };
  try {
    const saved = JSON.parse(localStorage.getItem(DIRECTORY_KEY) ?? '{}') as Partial<SupplierDirectoryState>;
    const suppliers = new Map(baseSuppliers.map(profile => [profile.id, profile]));
    for (const profile of Array.isArray(saved.suppliers) ? saved.suppliers : []) suppliers.set(profile.id, { ...suppliers.get(profile.id), ...profile });
    const parents = new Map(baseParents.map(parent => [parent.id, parent]));
    for (const parent of Array.isArray(saved.parents) ? saved.parents : []) parents.set(parent.id, { ...parents.get(parent.id), ...parent });
    return { suppliers: [...suppliers.values()], parents: [...parents.values()] };
  } catch { return { suppliers: baseSuppliers, parents: baseParents }; }
}
function saveDirectory(state: SupplierDirectoryState) { localStorage.setItem(DIRECTORY_KEY, JSON.stringify(state)); listeners(); }
export function addSupplierProfile(profile: SupplierDirectoryProfile) {
  const current = supplierDirectory();
  const suppliers = [...current.suppliers.filter(item => item.id !== profile.id), profile];
  const parentExists = current.parents.some(item => item.name.toLocaleLowerCase() === profile.parentName.toLocaleLowerCase());
  const parents = profile.parentName && !parentExists ? [...current.parents, { id: `PG-${Date.now()}`, name: profile.parentName, headquarters: profile.headquarters, reason: 'Supplier profile' }] : current.parents;
  saveDirectory({ suppliers, parents });
}
export function addSupplierParent(parent: SupplierParentProfile) {
  const current = supplierDirectory();
  const supplierNames = new Set(parent.supplierNames ?? []);
  const suppliers = current.suppliers.map(profile => supplierNames.has(profile.name) ? { ...profile, parentName: parent.name } : profile);
  const parents = [...current.parents.filter(item => item.id !== parent.id && item.name.toLocaleLowerCase() !== parent.name.toLocaleLowerCase()), parent];
  saveDirectory({ suppliers, parents });
}
export function supplierDirectoryPermissions(): SupplierDirectoryPermissions {
  if (typeof window === 'undefined') return { createSupplier: true, createParent: true };
  try { return { createSupplier: true, createParent: true, ...JSON.parse(localStorage.getItem(PERMISSIONS_KEY) ?? '{}') }; }
  catch { return { createSupplier: true, createParent: true }; }
}
export function saveSupplierDirectoryPermissions(value: SupplierDirectoryPermissions) { localStorage.setItem(PERMISSIONS_KEY, JSON.stringify(value)); listeners(); }
export function saveMdmRequest(request: MdmRequest) {
  const current = (() => { try { return JSON.parse(localStorage.getItem(REQUESTS_KEY) ?? '[]') as MdmRequest[]; } catch { return []; } })();
  localStorage.setItem(REQUESTS_KEY, JSON.stringify([request, ...current]));
}
export function similarSupplierNames(name: string, names: string[]) {
  const clean = (value: string) => value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const target = clean(name);
  const distance = (a: string, b: string) => {
    const row = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i++) { let previous = row[0]!; row[0] = i; for (let j = 1; j <= b.length; j++) { const old = row[j]!; row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1)); previous = old; } }
    return row[b.length]!;
  };
  return names.filter(candidate => { const other = clean(candidate); if (!target || !other || target === other) return target === other; const ratio = 1 - distance(target, other) / Math.max(target.length, other.length); return ratio >= 0.78 || target.split(' ').some(token => token.length > 3 && other.split(' ').includes(token)); }).slice(0, 4);
}
