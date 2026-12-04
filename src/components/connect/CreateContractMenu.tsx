import { useMemo, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { ChevronDown, Copy, FilePlus2, FileText, Search, Upload } from 'lucide-react';
import { CONTRACTS } from '@/data/contracts';
import { stageContractCreation } from '@/lib/contract-creation-start';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

type StartDialog = 'copy' | 'upload' | null;

export function CreateContractMenu({ label = 'Create New', size = 'default', variant = 'default', className }: { label?: string; size?: 'default' | 'sm' | 'lg'; variant?: 'default' | 'secondary' | 'outline' | 'ghost'; className?: string }) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<StartDialog>(null);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [file, setFile] = useState<File | null>(null);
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
  function startFromFile() {
    if (!file) return;
    stageContractCreation({ kind: 'upload', file });
    setDialog(null);
    void navigate({ to: '/contract-creation' });
  }

  return <>
    <Popover open={menuOpen} onOpenChange={setMenuOpen}>
      <PopoverTrigger asChild>
        <Button type="button" size={size} variant={variant} className={className} aria-haspopup="menu" aria-expanded={menuOpen}>{label}<ChevronDown className="size-4" /></Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-72 p-1.5">
        <p className="px-2.5 pb-1.5 pt-2 text-xs font-medium text-muted-foreground">Start a new workflow</p>
        <button type="button" onClick={startFromScratch} className="flex w-full items-start gap-3 rounded-md px-2.5 py-2.5 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <FilePlus2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><span><span className="block text-sm font-medium">Start from scratch</span><span className="mt-0.5 block text-xs text-muted-foreground">Begin with a blank draft.</span></span>
        </button>
        <button type="button" onClick={() => { setQuery(''); setSelectedId(''); openDialog('copy'); }} className="flex w-full items-start gap-3 rounded-md px-2.5 py-2.5 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Copy className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><span><span className="block text-sm font-medium">Copy and reuse a contract</span><span className="mt-0.5 block text-xs text-muted-foreground">Reuse its details in a new draft.</span></span>
        </button>
        <button type="button" onClick={() => { setFile(null); openDialog('upload'); }} className="flex w-full items-start gap-3 rounded-md px-2.5 py-2.5 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Upload className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><span><span className="block text-sm font-medium">Use a document</span><span className="mt-0.5 block text-xs text-muted-foreground">Extract details from a PDF or DOCX.</span></span>
        </button>
      </PopoverContent>
    </Popover>

    <Dialog open={dialog === 'copy'} onOpenChange={open => { if (!open) setDialog(null); }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader><DialogTitle>Copy an existing contract</DialogTitle><DialogDescription>Choose an agreement to reuse its available details and start a separate draft.</DialogDescription></DialogHeader>
        <div className="relative"><Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input aria-label="Search contracts to copy" placeholder="Search by CW Number, name or supplier" value={query} onChange={e => setQuery(e.target.value)} className="pl-9" /></div>
        <div role="listbox" aria-label="Contracts" className="max-h-72 overflow-y-auto rounded-md border">
          {matches.map(c => <button key={c.id} type="button" role="option" aria-selected={selectedId === c.id} onClick={() => setSelectedId(c.id)} className={`flex w-full items-start gap-3 border-b px-3 py-3 text-left last:border-0 hover:bg-muted ${selectedId === c.id ? 'bg-primary-soft/60' : ''}`}>
            <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{c.title}</span><span className="mt-0.5 block truncate text-xs text-muted-foreground">{c.id} · {c.supplier} · {c.type}</span></span>
          </button>)}
          {!matches.length && <p className="px-3 py-8 text-center text-sm text-muted-foreground">No matching contracts.</p>}
        </div>
        <DialogFooter><Button type="button" variant="outline" onClick={() => setDialog(null)}>Cancel</Button><Button type="button" disabled={!selectedId} onClick={startFromCopy}>Continue with selected contract</Button></DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog open={dialog === 'upload'} onOpenChange={open => { if (!open) setDialog(null); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Start from a document</DialogTitle><DialogDescription>Upload a PDF or DOCX. Connect will extract suggested details for you to review in the draft.</DialogDescription></DialogHeader>
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-5 py-9 text-center transition-colors hover:border-primary/60 hover:bg-muted/40">
          <Upload className="size-5 text-muted-foreground" />
          <span className="text-sm font-medium">{file?.name ?? 'Choose a PDF or DOCX file'}</span>
          <span className="text-xs text-muted-foreground">File stays in this browser session.</span>
          <input type="file" accept=".pdf,.docx" className="sr-only" onChange={e => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <DialogFooter><Button type="button" variant="outline" onClick={() => setDialog(null)}>Cancel</Button><Button type="button" disabled={!file} onClick={startFromFile}>Continue to draft</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
