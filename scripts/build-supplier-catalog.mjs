import { createReadStream } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import Papa from 'papaparse';

const inputPath = process.argv[2];
if (!inputPath) throw new Error('Pass the supplier master CSV path as the first argument.');

const clean = value => {
  const text = String(value ?? '').trim();
  return !text || /^null$/i.test(text) ? '' : text;
};
const suppliers = new Map();
const parser = Papa.parse(Papa.NODE_STREAM_INPUT, { header: true, skipEmptyLines: true });
parser.on('data', row => {
  if (!/^true$/i.test(clean(row.in_scope))) return;
  const code = clean(row.supplier_code);
  const name = clean(row.supplier_name_translated) || clean(row.supplier_name);
  if (!code || !name) return;
  const parentName = clean(row.parent_company) || clean(row.parent_company_raw);
  const context = [clean(row.zone_code), clean(row.country_text) || clean(row.country), clean(row.channel), clean(row.main_category), clean(row.gpo_category), parentName];
  let record = suppliers.get(code);
  if (!record) {
    record = { code, name, contexts: new Map() };
    suppliers.set(code, record);
  }
  const key = JSON.stringify(context);
  if (!record.contexts.has(key)) record.contexts.set(key, context);
});

parser.on('error', error => { throw error; });
parser.on('end', async () => {
  const records = [...suppliers.values()].map(({ code, name, contexts }) => [code, name, [...contexts.values()]]);
  const output = resolve('public/data/supplier-catalog-v1.json.gz');
  const bytes = gzipSync(JSON.stringify({ version: 1, records }), { level: 9 });
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, bytes);
  process.stdout.write(`Wrote ${records.length.toLocaleString()} suppliers (${(bytes.length / 1024 / 1024).toFixed(2)} MiB gzipped) to ${output}\n`);
});

createReadStream(inputPath, { encoding: 'utf8' }).pipe(parser);
