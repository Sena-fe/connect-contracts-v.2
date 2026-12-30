import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BarChart3, Bot, ChevronLeft, ClipboardList, House, Sparkles, Wrench } from "lucide-react";
import { usePersona } from "@/components/connect/PersonaContext";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { canSee } from "@/lib/personas";
import { entryMatches } from "@/lib/navigation";

const SETTINGS_LINKS = [
  { label: "Policies", to: "/governance" },
  { label: "Workflows", to: "/workflow-config" },
  { label: "DAG approvals", to: "/dag-approvals" },
  { label: "Integrations", to: "/architecture" },
  { label: "Access & AI", to: "/access" },
] as const;

const CONTRACT_LINKS = [
  { label: "My Work", to: "/" },
  { label: "All Contracts", to: "/my-contracts" },
  { label: "Outline Agreements", to: "/outline-agreements" },
  { label: "Templates", to: "/templates", legalOnly: true },
] as const;

type ConnectSidebarProps = {
  path: string;
};

export function ConnectSidebar({ path }: ConnectSidebarProps) {
  const { persona } = usePersona();
  const [openSection, setOpenSection] = useState<string | null>(null);
  const settingsLinks = SETTINGS_LINKS.filter(item => canSee(persona, item.to));
  const contractLinks = CONTRACT_LINKS.filter(item => (!('legalOnly' in item) || persona === "Legal") && canSee(persona, item.to));
  const settingsActive = SETTINGS_LINKS.some(item => entryMatches(path, item.to));
  const inContracts = path !== "/" && !entryMatches(path, "/analytics") && !entryMatches(path, "/architecture") && !entryMatches(path, "/access") && !entryMatches(path, "/governance") && !entryMatches(path, "/workflow-config") && !entryMatches(path, "/dag-approvals");

  const railLink = "group flex min-h-[72px] w-full flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] leading-3 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
  const railStatic = "flex min-h-[72px] w-full cursor-default flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] leading-3 text-foreground";
  const iconBox = (active: boolean) => `flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] transition-colors ${active ? "bg-[#ffcb05] text-[#171717]" : "text-[#171717] group-hover:bg-muted group-focus-visible:bg-muted"}`;

  return <aside
    className={`${path === "/contract-creation" ? "relative h-full" : "sticky top-[76px] h-[calc(100vh-76px)]"} z-40 w-[70px] shrink-0 overflow-visible border-r border-[#d8d8d8] bg-white text-[#171717]`}
    aria-label="Connect Buyers navigation"
    onMouseLeave={() => setOpenSection(null)}
  >
    <nav className="flex h-full flex-col items-stretch" aria-label="Products">
      <Link to="/" title="Home" aria-label="Home" aria-current={path === "/" ? "page" : undefined} className={railLink}>
        <span className={iconBox(path === "/")}><House className="size-[18px]" strokeWidth={1.8} aria-hidden="true" /></span>
        <span>Home</span>
      </Link>
      <div title="Ask Connect" className={railStatic} aria-label="Ask Connect" aria-disabled="true">
        <span className={iconBox(false)}><Bot className="size-[18px]" strokeWidth={1.8} aria-hidden="true" /></span>
        <span className="max-w-[58px] text-center">Ask<br />Connect</span>
      </div>
      <div title="Insights" className={railStatic} aria-label="Insights" aria-disabled="true">
        <span className={iconBox(false)}><Sparkles className="size-[18px]" strokeWidth={1.8} aria-hidden="true" /></span>
        <span>Insights</span>
      </div>
      <Link
        to="/my-contracts"
        title="Contracts"
        aria-label="Contracts"
        aria-haspopup="true"
        aria-expanded={openSection === "Contracts"}
        aria-current={inContracts ? "page" : undefined}
        onMouseEnter={() => setOpenSection("Contracts")}
        onFocus={() => setOpenSection("Contracts")}
        className={railLink}
      >
        <span className={iconBox(inContracts)}><ClipboardList className="size-[18px]" strokeWidth={1.8} aria-hidden="true" /></span>
        <span>Contracts</span>
      </Link>
      <div title="Data" className={railStatic} aria-label="Data" aria-disabled="true">
        <span className={iconBox(false)}><BarChart3 className="size-[18px]" strokeWidth={1.8} aria-hidden="true" /></span>
        <span>Data</span>
      </div>
      <div title="Tools Catalog" className={railStatic} aria-label="Tools Catalog" aria-disabled="true">
        <span className={iconBox(false)}><Wrench className="size-[18px]" strokeWidth={1.8} aria-hidden="true" /></span>
        <span className="max-w-[58px] text-center">Tools<br />Catalog</span>
      </div>

      {openSection === "Contracts" && <div
        className="absolute left-[70px] top-0 z-50 flex h-full w-[235px] flex-col border-r border-[#dedede] bg-white shadow-[4px_0_14px_rgba(0,0,0,0.08)]"
        onMouseEnter={() => setOpenSection("Contracts")}
        aria-label="Contracts menu"
      >
        <div className="flex h-[64px] items-center justify-between border-b px-7">
          <h2 className="text-[15px] font-semibold">Contracts</h2>
          <button type="button" onClick={() => setOpenSection(null)} aria-label="Close Contracts menu" className="flex size-7 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
        </div>
        <nav className="overflow-y-auto py-3" aria-label="Contracts sections">
          {contractLinks.map(item => {
            const active = entryMatches(path, item.to);
            return <Link key={item.to} to={item.to} onFocus={() => setOpenSection("Contracts")} className={`block border-l-2 px-7 py-2.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${active ? "border-[#ffcb05] bg-[#fff9df] font-semibold text-[#171717]" : "border-transparent text-[#555] hover:bg-[#f6f6f6] hover:text-[#171717]"}`}>
              {item.label}
            </Link>;
          })}
        </nav>
      </div>}

      <div className="mt-auto pb-3 pt-2">
        <div className="mx-auto mb-2 h-px w-9 bg-[#dedede]" />
        <nav className="flex flex-col gap-1 px-2" aria-label="Shortcuts">
          {settingsLinks.length > 0 && <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" title="Settings" aria-label="Settings" aria-current={settingsActive ? "page" : undefined} className="group flex h-auto w-full justify-center px-0 py-2 text-muted-foreground hover:bg-transparent hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <span className={iconBox(settingsActive)}><Wrench className="size-[18px]" aria-hidden="true" /></span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="end" className="w-52">
              <DropdownMenuLabel>Settings</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {settingsLinks.map(item => <DropdownMenuItem key={item.to} asChild><Link to={item.to}>{item.label}</Link></DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>}
        </nav>
      </div>
    </nav>
  </aside>;
}
