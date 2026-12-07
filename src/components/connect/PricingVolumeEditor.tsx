import { FileSpreadsheet, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { toast } from 'sonner';

export type PricingVolumeTable = { columns: { id: string; label: string }[]; rows: string[][] };

// This table is edited directly in React and rendered in the contract preview.
// Keep imports within a range the browser can parse and display comfortably.
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_EXPANDED_BYTES = 30 * 1024 * 1024;
const MAX_ROWS = 200;
const MAX_COLUMNS = 20;

async function readBoundedStream(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > MAX_EXPANDED_BYTES) {
      await reader.cancel();
      throw new Error('This Excel file expands beyond the 30 MB processing limit. Reduce the workbook before importing.');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

async function readExcelRows(file:File):Promise<unknown[][]> {
  const bytes=new Uint8Array(await file.arrayBuffer());const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let endRecord=-1;
  for(let offset=Math.max(0,bytes.length-65_557);offset<=bytes.length-22;offset++)if(view.getUint32(offset,true)===0x06054b50)endRecord=offset;
  if(endRecord<0)throw new Error('This is not a readable .xlsx workbook.');
  const count=view.getUint16(endRecord+10,true);let cursor=view.getUint32(endRecord+16,true);const files=new Map<string,string>();
  for(let index=0;index<count;index++){
    if(view.getUint32(cursor,true)!==0x02014b50)throw new Error('The Excel workbook directory is damaged.');
    const method=view.getUint16(cursor+10,true);const compressedSize=view.getUint32(cursor+20,true);const nameLength=view.getUint16(cursor+28,true);const extraLength=view.getUint16(cursor+30,true);const commentLength=view.getUint16(cursor+32,true);const localOffset=view.getUint32(cursor+42,true);
    const name=new TextDecoder().decode(bytes.slice(cursor+46,cursor+46+nameLength));
    if(view.getUint32(localOffset,true)!==0x04034b50)throw new Error('The Excel workbook contains an unreadable worksheet.');
    const localNameLength=view.getUint16(localOffset+26,true);const localExtraLength=view.getUint16(localOffset+28,true);const start=localOffset+30+localNameLength+localExtraLength;const packed=bytes.slice(start,start+compressedSize);
    let content:Uint8Array;
    if(method===0)content=packed;
    else if(method===8){const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));content=await readBoundedStream(stream);}
    else throw new Error('This Excel workbook uses an unsupported compression method.');
    files.set(name,new TextDecoder().decode(content));
    if([...files.values()].reduce((sum, entry) => sum + entry.length, 0) > MAX_EXPANDED_BYTES) throw new Error('This Excel file expands beyond the 30 MB processing limit. Reduce the workbook before importing.');
    cursor+=46+nameLength+extraLength+commentLength;
  }
  const workbookXml=files.get('xl/workbook.xml');const relationshipsXml=files.get('xl/_rels/workbook.xml.rels');
  if(!workbookXml)throw new Error('The Excel workbook has no workbook metadata.');
  const workbookDocument=new DOMParser().parseFromString(workbookXml,'application/xml');const firstSheet=workbookDocument.getElementsByTagName('sheet')[0];
  const relationId=firstSheet?.getAttribute('r:id');let sheetPath='xl/worksheets/sheet1.xml';
  if(relationId&&relationshipsXml){const relDocument=new DOMParser().parseFromString(relationshipsXml,'application/xml');const relationship=Array.from(relDocument.getElementsByTagName('Relationship')).find(item=>item.getAttribute('Id')===relationId);const target=relationship?.getAttribute('Target');if(target)sheetPath=target.startsWith('/')?target.slice(1):`xl/${target.replace(/^\.\//,'')}`;}
  const sheetXml=files.get(sheetPath);if(!sheetXml)throw new Error('Could not find the first worksheet in this Excel workbook.');
  if ((sheetXml.match(/<row\b/g) ?? []).length > MAX_ROWS + 1) throw new Error(`Pricing tables can contain up to ${MAX_ROWS} rows. Remove extra rows and import again.`);
  if ((sheetXml.match(/<c\b[^>]*\br="[A-Z]{3,}/gi) ?? []).length) throw new Error(`Pricing tables can contain up to ${MAX_COLUMNS} columns. Remove extra columns and import again.`);
  const referencedColumns = [...sheetXml.matchAll(/<c\b[^>]*\br="([A-Z]+)\d+"/gi)].map(match => match[1] ?? 'A').reduce((max, letters) => {
    let column = 0;
    for (const letter of letters) column = column * 26 + letter.toUpperCase().charCodeAt(0) - 64;
    return Math.max(max, column);
  }, 0);
  if (referencedColumns > MAX_COLUMNS) throw new Error(`Pricing tables can contain up to ${MAX_COLUMNS} columns. Remove extra columns and import again.`);
  const sharedXml=files.get('xl/sharedStrings.xml');const shared=sharedXml?Array.from(new DOMParser().parseFromString(sharedXml,'application/xml').getElementsByTagName('si')).map(item=>Array.from(item.getElementsByTagName('t')).map(node=>node.textContent??'').join('')):[];
  const sheet=new DOMParser().parseFromString(sheetXml,'application/xml');
  return Array.from(sheet.getElementsByTagName('row')).map(row=>{
    const values:unknown[]=[];
    for(const cell of Array.from(row.getElementsByTagName('c'))){const ref=cell.getAttribute('r')??'';const letters=ref.match(/^[A-Z]+/i)?.[0]?.toUpperCase()??'';let column=0;for(const letter of letters)column=column*26+letter.charCodeAt(0)-64;column=Math.max(0,column-1);const value=cell.getElementsByTagName('v')[0]?.textContent??'';const kind=cell.getAttribute('t');values[column]=kind==='s'?shared[Number(value)]??'':kind==='inlineStr'?Array.from(cell.getElementsByTagName('t')).map(node=>node.textContent??'').join(''):value;}
    return values;
  });
}

export function PricingVolumeEditor({ value, onChange }: { value: PricingVolumeTable | undefined; onChange: (value: PricingVolumeTable | undefined) => void }) {
  const table = value ?? { columns: [{ id: 'item', label: 'Item' }, { id: 'price', label: 'Unit price' }, { id: 'volume', label: 'Volume' }], rows: [['', '', '']] };
  const updateColumn = (columnIndex: number, label: string) => onChange({ ...table, columns: table.columns.map((column, index) => index === columnIndex ? { ...column, label } : column) });
  const removeColumn = (columnIndex: number) => onChange({
    columns: table.columns.filter((_, index) => index !== columnIndex),
    rows: table.rows.map(row => row.filter((_, index) => index !== columnIndex)),
  });
  const updateCell = (rowIndex: number, columnIndex: number, cell: string) => onChange({ ...table, rows: table.rows.map((row, index) => index === rowIndex ? row.map((item, col) => col === columnIndex ? cell : item) : row) });
  const importTable = async (file:File) => {
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error('Pricing table files must be 10 MB or smaller. Split this file into smaller schedules and import again.');
      let values:unknown[][]=[];
      if(/\.csv$/i.test(file.name)) {
        const Papa=await import('papaparse');
        const parsed=Papa.parse<string[]>(await file.text(),{skipEmptyLines:'greedy',preview:MAX_ROWS+2});
        if(parsed.errors.length)throw new Error(parsed.errors[0]?.message??'Could not read the CSV file.');
        if(parsed.data.length>MAX_ROWS+1)throw new Error(`Pricing tables can contain up to ${MAX_ROWS} rows. Remove extra rows and import again.`);
        values=parsed.data;
      } else {
        values=await readExcelRows(file);
      }
      const cellText=(cell:unknown):string=>{
        if(cell==null)return '';
        if(typeof cell==='object'){
          const value=cell as {text?:unknown;richText?:{text?:unknown}[];result?:unknown};
          if(value.text!=null)return String(value.text);
          if(value.richText)return value.richText.map(part=>String(part.text??'')).join('');
          if(value.result!=null)return cellText(value.result);
        }
        return String(cell).trim();
      };
      const rows=values.map(row=>row.map(cellText));
      while(rows.length&&rows[rows.length-1]?.every(cell=>!cell.trim()))rows.pop();
      const headers=rows.shift()?.map((label,index)=>label.trim()||`Column ${index+1}`)??[];
      const columnCount=Math.max(headers.length,...rows.map(row=>row.length));
      if(!columnCount)throw new Error('No table data found. Add column headings in the first row.');
      if(columnCount>MAX_COLUMNS)throw new Error(`Pricing tables can contain up to ${MAX_COLUMNS} columns. Remove extra columns and import again.`);
      if(rows.length>MAX_ROWS)throw new Error(`Pricing tables can contain up to ${MAX_ROWS} rows. Remove extra rows and import again.`);
      const columns=Array.from({length:columnCount},(_,index)=>({id:`import-${Date.now()}-${index}`,label:headers[index]??`Column ${index+1}`}));
      const importedRows=rows.filter(row=>row.some(cell=>cell.trim())).map(row=>columns.map((_,index)=>row[index]??''));
      onChange({columns,rows:importedRows.length?importedRows:[columns.map(()=> '')]});
      toast.success(`Imported ${columns.length} columns and ${importedRows.length} pricing rows.`);
    } catch(error) {
      toast.error(error instanceof Error?error.message:'Could not import this pricing table.');
    }
  };
  const importControl=<label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted focus-within:ring-2 focus-within:ring-ring"><FileSpreadsheet className="size-3.5"/>Import table<input type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" aria-label="Import pricing table from CSV or Excel" onChange={event=>{const file=event.currentTarget.files?.[0];if(file)void importTable(file);event.currentTarget.value='';}}/></label>;

  return <section className="space-y-3" aria-label="Pricing and volume table">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="text-sm font-semibold">Pricing & volume</h3><p className="mt-1 text-xs text-muted-foreground">Build a schedule with editable column names and values.</p></div>
      <div className="flex flex-wrap gap-2">{importControl}<Button type="button" size="sm" variant="outline" onClick={() => onChange({ ...table, columns: [...table.columns, { id: `col-${Date.now()}`, label: 'New column' }], rows: table.rows.map(row => [...row, '']) })}><Plus className="size-3.5"/>Add column</Button><Button type="button" size="sm" variant="outline" onClick={() => onChange({ ...table, rows: [...table.rows, table.columns.map(() => '')] })}><Plus className="size-3.5"/>Add row</Button></div>
    </div>
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full min-w-[520px] table-fixed border-collapse text-sm"><thead className="bg-muted/60"><tr>{table.columns.map((column, index) => <th key={column.id} className="min-w-36 max-w-64 border-b p-2 text-left font-medium"><label className="sr-only" htmlFor={`pv-head-${column.id}`}>Column {index + 1} name</label><InputGroup className="h-8 bg-background"><InputGroupInput id={`pv-head-${column.id}`} aria-label={`Column ${index + 1} name`} value={column.label} onChange={event => updateColumn(index, event.target.value)} className="min-w-0 px-2 font-medium"/><InputGroupAddon align="inline-end" className="!mr-0 pr-2"><InputGroupButton type="button" variant="ghost" size="icon-xs" className="mr-1" aria-label={`Remove ${column.label || `column ${index + 1}`} column`} title="Remove column" disabled={table.columns.length <= 1} onClick={() => removeColumn(index)}><Trash2 className="size-3.5"/></InputGroupButton></InputGroupAddon></InputGroup></th>)}<th className="w-10 border-b p-1"><span className="sr-only">Remove row</span></th></tr></thead><tbody>{table.rows.map((row, rowIndex) => <tr key={rowIndex}>{table.columns.map((column, columnIndex) => <td key={column.id} className="max-w-64 border-b p-1.5"><Input aria-label={`${column.label || `Column ${columnIndex + 1}`}, row ${rowIndex + 1}`} value={row[columnIndex] ?? ''} onChange={event => updateCell(rowIndex, columnIndex, event.target.value)} className="h-9" /></td>)}<td className="border-b p-1"><Button type="button" variant="ghost" size="icon" aria-label={`Remove row ${rowIndex + 1}`} onClick={() => onChange({ ...table, rows: table.rows.filter((_, index) => index !== rowIndex) })}><Trash2 className="size-4"/></Button></td></tr>)}</tbody></table>
    </div>
  </section>;
}
