import { Fragment } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useState } from "react";
import { EmptyState } from "@/components/connect/primitives";
import { Home } from "lucide-react";
import { activeGroup, entryMatches } from "@/lib/navigation";
import { PERSONA_SPECS, canSee, navForPersona, perspectiveFor } from "@/lib/personas";
import { usePersona } from "@/components/connect/PersonaContext";
import { Button } from "@/components/ui/button";
import { AskConnect } from "@/components/connect/AskConnect";
import { JourneyMilestones } from "@/components/connect/ContractJourney";
import { HeaderMenus } from "@/components/connect/HeaderMenus";
import abinbevLogo from "@/assets/abinbev-logo.png.asset.json";
import oneLogo from "@/assets/one-scp-logo.png.asset.json";
import headerLogo from "@/assets/one-connect-header.png.asset.json";

export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const isContractCreation = path.startsWith('/contract-creation');
  const [expanded, setExpanded] = useState(false);
  const { persona, setPersona, supplierOrg } = usePersona();
  const appName = "Connect Contracts";
  const groups = navForPersona(persona);
  const current = activeGroup(path);
  const tabs = groups.find((g) => g.label === current)?.tabs;
  const allowed = canSee(persona, path);
  if (path.startsWith('/supplier-review/')) return <div className="min-h-screen bg-background"><main className="min-w-0 px-4 sm:px-8"><Fragment>{children}</Fragment></main></div>;
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 flex h-[76px] items-stretch bg-card">
        <div className="flex w-[76px] shrink-0 items-center justify-center bg-rail">
          <Link to="/" aria-label="Connect Contracts home" className="flex h-11 w-11 items-center justify-center rounded-md text-foreground hover:bg-muted">
            <Home className="h-6 w-6" />
          </Link>
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 border-b px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <img src={headerLogo.url} alt="One Connect" className="h-6 w-auto sm:h-8" />
            <span className="h-6 w-px shrink-0 bg-border" aria-hidden="true" />
            <span className="truncate text-base font-semibold tracking-tight sm:text-lg">{appName}</span>
          </div>


          <div className="flex items-center gap-2 text-sm">
            <span className="hidden text-xs text-muted-foreground xl:inline">Contract workspace</span>
            <HeaderMenus />
          </div>
        </div>
      </header>
      <div className="flex">
        <aside
          onMouseEnter={() => setExpanded(true)}
          onMouseLeave={() => setExpanded(false)}
          className={`sticky top-[76px] z-40 ${isContractCreation ? 'h-[calc(100vh-76px)]' : 'h-[calc(100vh-76px-64px)]'} shrink-0 overflow-y-auto overflow-x-hidden border-r bg-sidebar shadow-xl transition-[width] duration-200 ${expanded ? "w-[240px]" : "w-[76px]"}`}
          aria-expanded={expanded}
        >
          <nav className="flex flex-col py-2" aria-label="Main">
            {groups.map((g, i) => {
              const active = g.label === current || g.entries.some((e) => entryMatches(path, e.to));
              return (
                <div key={g.label}>
                  {i === groups.length - 2 && groups.length > 4 && <div className="mx-auto my-2 h-px w-[calc(100%-32px)] bg-border" />}
                  <Link to={g.entries[0]?.to ?? "/"} title={g.label} className={`flex w-full items-center gap-3 py-2 pl-[18px] pr-3 ${active ? "bg-primary-soft" : "hover:bg-muted"} ${expanded ? "" : "justify-center pl-0 pr-0"}`}>
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-sm ${active ? "bg-primary text-primary-foreground" : ""}`}><g.icon className="h-5 w-5" /></span>
                    {expanded && <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{g.label}</span><span className="block truncate text-[11px] text-muted-foreground">{g.description}</span></span>}
                  </Link>
                </div>
              );
            })}
          </nav>
        </aside>
        <main className={`min-w-0 flex-1 px-4 ${isContractCreation ? 'pb-6' : 'pb-24'} pt-3 sm:px-6 ${isContractCreation ? 'sm:pb-6' : 'sm:pb-24'} sm:pt-4`}>
          {tabs && <nav aria-label={`${current} sections`} className="mb-6 flex flex-wrap gap-2 border-b pb-3">{tabs.map((t) => <Link key={t.to} to={t.to} className={`rounded-sm px-3 py-1.5 text-xs font-medium ${entryMatches(path === "/manage" ? "/my-contracts" : path, t.to) ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-muted"}`}>{t.label}</Link>)}</nav>}
          {allowed && perspectiveFor(persona, path) && <p role="note" className="mb-4 rounded-md border-l-2 border-primary bg-primary-soft px-3 py-2 text-xs"><strong>{persona} view</strong> · {perspectiveFor(persona, path)}</p>}
          {allowed ? <Fragment key={persona === "Supplier" ? supplierOrg : "org"}>{children}</Fragment> : (
            <EmptyState title={`Not available for the ${persona} persona`} description={`This screen is outside the ${persona} view (${PERSONA_SPECS[persona].description.toLowerCase()}).`} actions={<>
                <Button asChild variant="outline"><Link to="/">Go to Home</Link></Button>
                <Button onClick={() => setPersona("Buyer")}>Switch to Buyer</Button>
              </>} />
          )}
        </main>
      </div>
      <footer className={`fixed inset-x-0 bottom-0 z-30 ${isContractCreation ? 'hidden' : 'flex'} h-16 items-center justify-center gap-8 border-t bg-card pl-[76px]`}>
        <img src={abinbevLogo.url} alt="AB InBev" className="h-[18px] w-auto" />
        <span className="h-6 w-px bg-border" aria-hidden="true" />
        <img src={oneLogo.url} alt="One Supply Chain Platform" className="h-[18px] w-auto" />
      </footer>
      <AskConnect />
      <JourneyMilestones />
    </div>
  );
}

