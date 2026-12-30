import { SUPPLIER_PROFILES } from '@/data/contracts';

export type SupplierDirectoryProfile = {
  id: string;
  name: string;
  parentName: string;
  supplierCode?: string;
  category: string;
  subcategory?: string;
  zone?: string;
  country?: string;
  contexts?: SupplierCatalogContext[];
  collaborationModel?: string;
  headquarters: string;
  contact: string;
  contactRole: string;
  email: string;
  reason?: string;
};
export type SupplierCatalogContext = { zone: string; country: string; channel: string; mainCategory: string; category: string; parentName: string };
export type SupplierParentProfile = { id: string; name: string; headquarters: string; reason: string; category?: string; subcategory?: string; coverage?: string[]; coverageOther?: string; contact?: string; email?: string; supplierNames?: string[] };
export type SupplierDirectoryState = { suppliers: SupplierDirectoryProfile[]; parents: SupplierParentProfile[] };
export type SupplierDirectoryPermissions = { createSupplier: boolean; createParent: boolean };
export type MdmRequest = { id: string; contractId: string; supplier: string; parent: string; issue: string; details: string; createdAt: string };

const DIRECTORY_KEY = 'connect-supplier-directory-v1';
const PERMISSIONS_KEY = 'connect-supplier-directory-permissions-v1';
const REQUESTS_KEY = 'connect-mdm-requests-v1';
const listeners = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event('connect-supplier-directory-updated')); };
const normalizedParent = (name: string) => `${name.trim()} Group`;
type CompactCatalog = { version: number; records: [string, string, [string, string, string, string, string, string][]][] };
let catalogProfiles: SupplierDirectoryProfile[] | null = null;
let catalogParents: SupplierParentProfile[] = [];
let catalogLoad: Promise<void> | null = null;
let directoryRevision = 0;
let cachedDirectoryRevision = -1;
let cachedDirectory: SupplierDirectoryState | null = null;

export function loadProcurementSupplierCatalog() {
  if (catalogProfiles) return Promise.resolve();
  if (catalogLoad) return catalogLoad;
  catalogLoad = (async () => {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}data/supplier-catalog-v1.json.gz`);
      if (!response.ok) throw new Error(`Supplier catalog request failed (${response.status})`);
      const bytes = await response.arrayBuffer();
      let payload: CompactCatalog;
      try { payload = JSON.parse(new TextDecoder().decode(bytes)) as CompactCatalog; }
      catch {
        if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot decompress the supplier catalog.');
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        payload = await new Response(stream).json() as CompactCatalog;
      }
      const loadedProfiles = payload.records.map(([code, name, rows]) => {
        const contexts = rows.map(([zone, country, channel, mainCategory, category, parentName]) => ({ zone, country, channel, mainCategory, category, parentName }));
        const first = contexts[0];
        return { id: code, supplierCode: code, name, parentName: contexts.find(item => item.parentName)?.parentName ?? `${name} Group`, category: first?.category ?? '', ...(first?.zone ? { zone: first.zone } : {}), ...(first?.country ? { country: first.country } : {}), contexts, headquarters: first?.country ?? '', contact: '', contactRole: '', email: '' };
      });
      catalogProfiles = loadedProfiles;
      const parentNames = new Set(loadedProfiles.flatMap(profile => profile.contexts?.map(context => context.parentName).filter(Boolean) ?? []));
      catalogParents = [...parentNames].sort((a, b) => a.localeCompare(b)).map((name, index) => ({ id: `PG-CATALOG-${index + 1}`, name, headquarters: '', reason: 'Supplier master data' }));
      directoryRevision++;
      cachedDirectory = null;
      listeners();
    } catch (error) {
      console.error('Could not load the supplier master catalog.', error);
    } finally {
      catalogLoad = null;
    }
  })();
  return catalogLoad;
}

export function supplierDirectory(): SupplierDirectoryState {
  if (cachedDirectory && cachedDirectoryRevision === directoryRevision) return cachedDirectory;
  const demoSuppliers = SUPPLIER_PROFILES.map(profile => ({ id: profile.id, name: profile.name, parentName: normalizedParent(profile.name), category: profile.category, headquarters: profile.headquarters, contact: profile.contact, contactRole: profile.contactRole, email: profile.email }));
  const baseSuppliers = [...(catalogProfiles ?? []), ...demoSuppliers];
  const baseParents = [...catalogParents, ...[...new Set(demoSuppliers.map(supplier => supplier.parentName))].map((name, index) => ({ id: `PG-DEMO-${index + 1}`, name, headquarters: '', reason: 'Existing supplier group' }))];
  if (typeof window === 'undefined') return { suppliers: baseSuppliers, parents: baseParents };
  try {
    const saved = JSON.parse(localStorage.getItem(DIRECTORY_KEY) ?? '{}') as Partial<SupplierDirectoryState>;
    const suppliers = new Map(baseSuppliers.map(profile => [profile.id, profile]));
    for (const profile of Array.isArray(saved.suppliers) ? saved.suppliers : []) suppliers.set(profile.id, { ...suppliers.get(profile.id), ...profile });
    const parents = new Map(baseParents.map(parent => [parent.id, parent]));
    for (const parent of Array.isArray(saved.parents) ? saved.parents : []) parents.set(parent.id, { ...parents.get(parent.id), ...parent });
    cachedDirectory = { suppliers: [...suppliers.values()], parents: [...parents.values()] };
    cachedDirectoryRevision = directoryRevision;
    return cachedDirectory;
  } catch { return { suppliers: baseSuppliers, parents: baseParents }; }
}
function saveDirectory(state: SupplierDirectoryState) {
  const demoSuppliers = SUPPLIER_PROFILES.map(profile => ({ id: profile.id, name: profile.name, parentName: normalizedParent(profile.name), category: profile.category, headquarters: profile.headquarters, contact: profile.contact, contactRole: profile.contactRole, email: profile.email }));
  const baseSuppliers = new Map([...(catalogProfiles ?? []), ...demoSuppliers].map(profile => [profile.id, profile]));
  const supplierKeys: (keyof SupplierDirectoryProfile)[] = ['name', 'parentName', 'supplierCode', 'category', 'subcategory', 'zone', 'country', 'contexts', 'collaborationModel', 'headquarters', 'contact', 'contactRole', 'email', 'reason'];
  const changedSuppliers = state.suppliers.filter(profile => {
    const base = baseSuppliers.get(profile.id);
    return !base || supplierKeys.some(key => profile[key] !== base[key]);
  });
  const baseParents = new Map([...catalogParents, ...[...new Set(demoSuppliers.map(supplier => supplier.parentName))].map((name, index) => ({ id: `PG-DEMO-${index + 1}`, name, headquarters: '', reason: 'Existing supplier group' }))].map(parent => [parent.id, parent]));
  const parentKeys: (keyof SupplierParentProfile)[] = ['name', 'headquarters', 'reason', 'category', 'subcategory', 'coverage', 'coverageOther', 'contact', 'email', 'supplierNames'];
  const changedParents = state.parents.filter(parent => {
    const base = baseParents.get(parent.id);
    return !base || parentKeys.some(key => parent[key] !== base[key]);
  });
  localStorage.setItem(DIRECTORY_KEY, JSON.stringify({ suppliers: changedSuppliers, parents: changedParents }));
  directoryRevision++;
  cachedDirectory = state;
  cachedDirectoryRevision = directoryRevision;
  listeners();
}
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
  const suppliers = current.suppliers.map(profile => supplierNames.has(profile.name) ? { ...profile, parentName: parent.name, ...(profile.contexts?.length ? { contexts: profile.contexts.map(context => ({ ...context, parentName: parent.name })) } : {}) } : profile);
  const existing = current.parents.find(item => item.name.toLocaleLowerCase() === parent.name.toLocaleLowerCase());
  const savedParent = existing ? { ...parent, id: existing.id } : parent;
  const parents = [...current.parents.filter(item => item.id !== savedParent.id && item.name.toLocaleLowerCase() !== parent.name.toLocaleLowerCase()), savedParent];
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
