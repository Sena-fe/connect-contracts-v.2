import { NativeSelect } from "@/components/ui/select";
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Bell, Check, CheckCheck, LogOut, Settings2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IdentityAvatar } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRequests } from "@/components/connect/RequestContext";
import { ProcessCard, useProcessCenter } from "@/components/connect/ProcessCenter";
import { PROCESS_MODULES, filterProcess, needsActionCount, type ProcessModule } from "@/lib/process-center";
import { DEMO_USER } from "@/lib/notifications";
import { cn } from "@/lib/utils";
import { usePersona } from "@/components/connect/PersonaContext";
import { repositoryRows } from "@/data/contracts";
import { PERSONAS, PERSONA_SPECS } from "@/lib/personas";

export function HeaderMenus() {
  const [open, setOpen] = useState(false);
  const { persona, setPersona, supplierOrg, setSupplierOrg } = usePersona();
  const { repositoryRecords, drafts, approvals, signaturePackets, negotiations } = useRequests();
  const supplierOrgs = [...new Set(repositoryRows(drafts, approvals, signaturePackets, negotiations, repositoryRecords).map((r) => r.supplier))].sort();
  const navigate = useNavigate();
  const pc = useProcessCenter();
  const [module, setModule] = useState<ProcessModule | "All">("All");
  const pendingCount = needsActionCount(pc.items, pc.log);
  const bellItems = filterProcess(pc.items, pc.log, { module, group: "Needs action", query: "" }).slice(0, 8);

  return (
    <div className="flex items-center gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Process Center${pendingCount ? `, ${pendingCount} need action` : ""}`} className="relative h-9 w-9">
            <Bell className="h-5 w-5" />
            {pendingCount > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-unfavorable px-1 text-[10px] font-semibold text-background">
                {pendingCount}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[420px] max-w-[calc(100vw-1rem)] p-0">
          <header className="border-b px-3 py-2">
            <div className="text-sm font-semibold">
              Process Center
              <span className="ml-2 text-xs font-normal text-muted-foreground">{pendingCount} need your decision</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {(["All", ...PROCESS_MODULES] as const).map((m) => (
                <button key={m} type="button" onClick={() => setModule(m)} className={cn("rounded-full border px-2.5 py-0.5 text-xs", module === m ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}>{m}</button>
              ))}
            </div>
          </header>
          <div className="max-h-[60vh] overflow-y-auto">
            {bellItems.map((item) => (
              <ProcessCard key={item.id} item={item} run={pc.run} log={pc.log} record={pc.record} compact onOpen={() => setOpen(false)} />
            ))}
            {!bellItems.length && <p className="px-3 py-8 text-center text-sm text-muted-foreground">Nothing waiting for your decision.</p>}
          </div>
          <footer className="flex items-center justify-between gap-2 border-t px-3 py-2">
            <Link to="/notifications" onClick={() => setOpen(false)} className="text-xs font-medium text-primary hover:underline">
              Open Process Center
            </Link>
            <Link to="/notifications" hash="preferences" onClick={() => setOpen(false)} className="flex items-center gap-1 text-xs text-muted-foreground hover:underline">
              <Settings2 className="size-3.5" /> Preferences
            </Link>
          </footer>
        </PopoverContent>
      </Popover>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-10 p-0 hover:bg-transparent" aria-label="Account menu">
            <IdentityAvatar name={DEMO_USER.name} icon={<UserRound className="size-4" aria-hidden="true" />} size="small" showName={false} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72">
          <DropdownMenuLabel>
            <div className="text-sm font-semibold">{DEMO_USER.name}</div>
            <div className="text-xs font-normal text-muted-foreground">
              {DEMO_USER.role} · {DEMO_USER.entity}
            </div>
            <div className="mt-1 text-[11px] font-normal text-muted-foreground">{DEMO_USER.email}</div>
          </DropdownMenuLabel>
          <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">Change persona (demo)</DropdownMenuLabel>
          {PERSONAS.map((p) => (
            <DropdownMenuItem
              key={p}
              onSelect={() => {
                setPersona(p);
                navigate({ to: "/" });
                toast(`Viewing as ${p}`, { description: PERSONA_SPECS[p].description });
              }}
              className="flex items-start gap-2"
            >
              <Check className={cn("mt-0.5 size-4", p === persona ? "opacity-100" : "opacity-0")} />
              <span className="flex flex-col">
                <span className="text-sm font-medium">{p}</span>
                <span className="text-xs text-muted-foreground">{PERSONA_SPECS[p].description}</span>
              </span>
            </DropdownMenuItem>
          ))}
          {persona === "Supplier" && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">Acting as: {supplierOrg}</DropdownMenuLabel>
              <div className="px-2 pb-1">
                <NativeSelect aria-label="Acting as supplier" className="w-full rounded-md border bg-background px-2 py-1 text-sm" value={supplierOrg} onChange={(e) => { setSupplierOrg(e.target.value); toast(`Acting as ${e.target.value}`); }}>
                  {[...new Set([supplierOrg, ...supplierOrgs])].map((s) => <option key={s}>{s}</option>)}
                </NativeSelect>
              </div>
            </>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => toast("Demo session — this prototype keeps data in memory only, so there is no account to sign out of.")}
          >
            <LogOut className="size-4" /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
