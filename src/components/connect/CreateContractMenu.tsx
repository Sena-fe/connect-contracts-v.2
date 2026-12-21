import { useMemo, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { ArrowRight, ChevronDown, Copy, Download, FilePlus2, FileSpreadsheet, FileText, Search, Sparkles } from 'lucide-react';
import { CONTRACTS } from '@/data/contracts';
import { stageAiCreationContext, stageBulkContractImport, stageContractCreation } from '@/lib/contract-creation-start';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

type StartDialog = 'copy' | 'excel' | null;
const bulkTemplateUrl = `${import.meta.env.BASE_URL}templates/bulk-contract-creation-template.xlsx`;

export function CreateContractMenu({ label = 'Create New', size = 'default', variant = 'default', className }: { label?: string; size?: 'default' | 'sm' | 'lg' | 'xSmall' | 'small' | 'medium' | 'large'; variant?: 'default' | 'primary' | 'secondary' | 'outline' | 'ghost' | 'inverted' | 'danger' | 'destructive' | 'link'; className?: string }) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<StartDialog>(null);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const existingContracts = useMemo(() => CONTRACTS.filter(c => !['Request', 'Authoring'].includes(c.stage)), []);
  const matches = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    const contracts = q ? existingContracts.filter(c => `${c.id} ${c.title} ${c.supplier} ${c.type}`.toLocaleLowerCase().includes(q)) : existingContracts;
    return contracts.slice(0, 40);
  }, [existingContracts, query]);

  function openDialog(next: Exclude<StartDialog, null>) {
    setMenuOpen(false);
    setDialog(next);
  }
  function startFromScratch() {
    setMenuOpen(false);
    void navigate({ to: '/contract-creation' });
  }
  function startFromCopy() {
    if (!selectedId) return;
    stageContractCreation({ kind: 'copy', contractId: selectedId });
    setDialog(null);
    void navigate({ to: '/contract-creation' });
  }
  function startWithAi() {
    setDialog(null);
    setMenuOpen(false);
    stageAiCreationContext({ createdWithCopilot: true });
    void navigate({ to: '/contract-bulk-import' });
  }
  function importExcel(selected: File | undefined) {
    if (!selected) return;
    stageBulkContractImport(selected);
    setDialog(null);
    void navigate({ to: '/contract-bulk-import' });
  }

  return <>
    <Popover open={menuOpen} onOpenChange={setMenuOpen}>
      <PopoverTrigger asChild>
        <Button type="button" size={size} variant={variant} className={className} aria-haspopup="menu" aria-expanded={menuOpen}>{label}<ChevronDown className="size-4" /></Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-[26rem] max-w-[calc(100vw-1.5rem)] rounded-xl p-2">
        <div className="px-2 pb-2 pt-1"><p className="text-sm font-semibold text-foreground">Create a contract draft</p></div>
        <Button type="button" variant="secondary" size="medium" onClick={startWithAi} className="group h-auto w-full justify-start gap-3 rounded-lg bg-amber-50 px-3 py-3 text-left text-foreground whitespace-normal hover:bg-amber-100 dark:bg-amber-950/30 dark:hover:bg-amber-950/50">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300"><Sparkles className="size-5" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Create with AI</span><span className="mt-0.5 block text-sm font-normal text-muted-foreground">Use the Excel instructions with any Copilot Chat.</span></span><ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </Button>
        <div className="mt-1.5 space-y-0.5">
          <Button type="button" variant="ghost" size="small" onClick={startFromScratch} className="h-auto w-full justify-start gap-3 rounded-md px-3 py-2.5 text-left"><FilePlus2 className="size-5 shrink-0 text-muted-foreground" /><span className="text-sm font-medium">Start from scratch</span></Button>
          <Button type="button" variant="ghost" size="small" onClick={() => { setQuery(''); setSelectedId(''); openDialog('copy'); }} className="h-auto w-full justify-start gap-3 rounded-md px-3 py-2.5 text-left"><Copy className="size-5 shrink-0 text-muted-foreground" /><span className="text-sm font-medium">Duplicate from Existing Contract</span></Button>
        </div>
        <div className="mx-1 my-2 border-t" />
        <p className="px-2 pb-1 pt-1 text-sm font-medium text-muted-foreground">Import existing information</p>
        <Button type="button" variant="ghost" size="small" onClick={() => { setMenuOpen(false); stageAiCreationContext({ sourceDocumentRequested: true, createdWithCopilot: true }); void navigate({ to: '/contract-bulk-import' }); }} className="h-auto w-full justify-start gap-3 rounded-md px-3 py-2.5 text-left"><FileText className="size-5 shrink-0 text-muted-foreground" /><span><span className="block text-sm font-medium">Import a document</span><span className="mt-0.5 block text-sm font-normal text-muted-foreground">PDF or Word · get help with AI</span></span></Button>
        <Button type="button" variant="ghost" size="small" onClick={() => { setFile(null); openDialog('excel'); }} className="h-auto w-full justify-start gap-3 rounded-md px-3 py-2.5 text-left"><FileSpreadsheet className="size-5 shrink-0 text-muted-foreground" /><span><span className="block text-sm font-medium">Import from Excel</span><span className="mt-0.5 block text-sm font-normal text-muted-foreground">One or multiple drafts</span></span></Button>
      </PopoverContent>
    </Popover>

    <Dialog open={dialog === 'copy'} onOpenChange={open => { if (!open) setDialog(null); }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader><DialogTitle>Duplicate from Existing Contract</DialogTitle><DialogDescription>Choose a contract to use as the starting point for a separate draft.</DialogDescription></DialogHeader>
        <div className="relative"><Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input aria-label="Search contracts to duplicate" placeholder="Search by CW Number, name or supplier" value={query} onChange={e => setQuery(e.target.value)} className="pl-9" /></div>
        <div role="listbox" aria-label="Contracts" className="max-h-72 overflow-y-auto rounded-md border">
          {matches.map(c => <Button key={c.id} type="button" variant="ghost" role="option" aria-selected={selectedId === c.id} onClick={() => setSelectedId(c.id)} className={`h-auto w-full items-start justify-start gap-3 rounded-none border-b px-3 py-3 text-left last:border-0 ${selectedId === c.id ? 'bg-primary-soft/60' : ''}`}><FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{c.title}</span><span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">{c.id} · {c.supplier} · {c.type}</span></span></Button>)}
          {!matches.length && <p className="px-3 py-8 text-center text-sm text-muted-foreground">No matching contracts.</p>}
        </div>
        <DialogFooter><Button type="button" variant="outline" onClick={() => setDialog(null)}>Cancel</Button><Button type="button" disabled={!selectedId} onClick={startFromCopy}>Continue with selected contract</Button></DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog open={dialog === 'excel'} onOpenChange={open => { if (!open) setDialog(null); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Import from Excel</DialogTitle><DialogDescription>Upload the Connect template to create one or more contract drafts.</DialogDescription></DialogHeader>
        <a href={bulkTemplateUrl} download className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"><Download className="size-4" />Download the Excel template</a>
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-5 py-8 text-center transition-colors hover:border-primary/60 hover:bg-muted/40"><FileSpreadsheet className="size-6 text-muted-foreground" /><span className="text-sm font-medium">{file?.name ?? 'Choose a completed .xlsx file'}</span><span className="text-xs text-muted-foreground">One or multiple drafts · .xlsx</span><input ref={excelInputRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={e => { const selected = e.target.files?.[0]; e.currentTarget.value = ''; setFile(selected ?? null); }} /></label>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"><span className="text-xs text-muted-foreground">Want help preparing the file?</span><Button type="button" variant="tertiary" size="small" onClick={startWithAi}><Sparkles className="size-4" />Create with AI<ArrowRight className="size-4" /></Button></div>
        <DialogFooter><Button type="button" variant="outline" onClick={() => setDialog(null)}>Cancel</Button><Button type="button" disabled={!file} onClick={() => importExcel(file ?? undefined)}>Upload and review</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
