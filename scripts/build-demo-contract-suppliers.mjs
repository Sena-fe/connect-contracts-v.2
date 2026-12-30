import { readFile, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';

const catalogBytes = await readFile('public/data/supplier-catalog-v1.json.gz');
const catalog = JSON.parse(gunzipSync(catalogBytes));
const reference = JSON.parse(await readFile('src/data/dag-reference-data.json', 'utf8'));
const packageByName = new Map(reference.procurementPackages.map(item => [item.package.toLocaleLowerCase(), item]));
const aliases = {
  TECHNOLOGY: 'Technology', SOFTWARE: 'Technology', SERVICES: 'Services', 'PROFESSIONAL SERVICES': 'Services',
  TRANSPORT: 'Transport & Logistics Services', 'LOGISTICS SUPPORT': 'Transport & Logistics Services',
  MAINTENANCE: 'Maintenance', MARKETING: 'Marketing', SALES: 'Sales', FEES: 'Fees', LEGAL: 'Legal',
  TRAVEL: 'Travel', PEOPLE: 'People', INSTITUTIONAL: 'Institutional',
  'LEASES AND RENTALS': 'Leases / Rentals', 'OFFICE UTILITIES': 'Energy, Gasses and Water', UTILITIES: 'Energy, Gasses and Water',
  'AUXILIARY MATERIALS': 'Auxiliary materials', GLUES: 'Auxiliary materials',
  CANS: 'Packaging Materials', BOTTLES: 'Packaging Materials', 'FOLDING CARTONS': 'Packaging Materials',
  'METAL CLOSURES': 'Packaging Materials', LABELS: 'Packaging Materials', 'OTHER PACKAGING': 'Packaging Materials',
  'RAW MATERIALS': 'Raw materials', MALT: 'Raw materials', HOPS: 'Raw materials', BARLEY: 'Raw materials', SUGAR: 'Raw materials', ADJUNCTS: 'Raw materials',
  'BEER DISPENSE MATERIALS': 'Auxiliary materials', 'FRIDGES & COOLERS': 'Leases / Rentals',
};
const normalizeChannel = value => ({ 'GPO LED': 'GPO-Led', LOCAL: 'Local' })[value] ?? value;
const candidates = [];
for (const [code, name, contexts] of catalog.records) {
  for (const [zone, country, channel, mainCategory, sourceCategory, parentName] of contexts) {
    const packageName = aliases[sourceCategory.toLocaleUpperCase()];
    const pkg = packageName ? packageByName.get(packageName.toLocaleLowerCase()) : undefined;
    if (!zone || !country || !pkg?.subcategories?.length || !['GPO', 'GPO LED', 'RPO', 'LOCAL'].includes(channel)) continue;
    const hash = [...code].reduce((sum, character) => (sum * 31 + character.charCodeAt(0)) >>> 0, 7);
    candidates.push({
      supplierCode: code,
      supplier: name,
      parentSupplier: parentName || name,
      zone,
      country,
      collaborationModel: normalizeChannel(channel),
      mainCategory,
      category: pkg.package,
      subcategory: pkg.subcategories[hash % pkg.subcategories.length],
    });
  }
}

const zones = ['AFR', 'APAC', 'EUR', 'GHQ', 'MAZ', 'NAZ', 'SAZ'];
const slots = [];
for (const [channel, mainCategory] of [['GPO', 'INDIRECT'], ['GPO LED', 'INDIRECT'], ['RPO', 'INDIRECT'], ['RPO', 'LOGISTICS'], ['RPO', 'DIRECT']]) {
  for (const zone of zones) slots.push({ zone, channel, mainCategory });
}
for (const zone of ['AFR', 'APAC', 'EUR', 'MAZ', 'NAZ']) slots.push({ zone, channel: 'LOCAL', mainCategory: 'INDIRECT' });
const used = new Set();
const chosen = [];
for (const slot of slots) {
  const match = candidates.find(candidate => candidate.zone === slot.zone && candidate.collaborationModel === normalizeChannel(slot.channel) && candidate.mainCategory === slot.mainCategory && !used.has(candidate.supplierCode));
  if (match) { chosen.push(match); used.add(match.supplierCode); }
}
for (const candidate of candidates) {
  if (chosen.length >= 40) break;
  if (!used.has(candidate.supplierCode)) { chosen.push(candidate); used.add(candidate.supplierCode); }
}
if (chosen.length !== 40) throw new Error(`Only selected ${chosen.length} distinct supplier codes.`);
await writeFile('src/data/demo-contract-suppliers.json', `${JSON.stringify(chosen, null, 2)}\n`);
process.stdout.write(`Wrote ${chosen.length} distinct real supplier contexts across ${new Set(chosen.map(item => item.zone)).size} zones and ${new Set(chosen.map(item => item.collaborationModel)).size} collaboration models.\n`);
