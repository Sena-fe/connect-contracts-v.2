import { Fragment, useEffect } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/connect/primitives";
import { activeGroup, entryMatches } from "@/lib/navigation";
import { PERSONA_SPECS, canSee, navForPersona, perspectiveFor } from "@/lib/personas";
import { usePersona } from "@/components/connect/PersonaContext";
import { Button } from "@/components/ui/button";
import { JourneyMilestones } from "@/components/connect/ContractJourney";
import { HeaderMenus } from "@/components/connect/HeaderMenus";
import { ConnectSidebar } from "@/components/connect/ConnectSidebar";

export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { persona, setPersona, supplierOrg } = usePersona();
  const appName = "Buyers";
  const groups = navForPersona(persona);
  const current = activeGroup(path);
  const tabs = groups.find((g) => g.label === current)?.tabs;
  const allowed = canSee(persona, path);
  const creationWorkspace = path === "/contract-creation";
  useEffect(() => {
    if (!creationWorkspace) return;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    const previousBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.body.style.overflow = previousBodyOverflow;
    };
  }, [creationWorkspace]);
  if (path.startsWith('/supplier-review/')) return <div className="min-h-screen bg-page-canvas"><main className="min-h-screen min-w-0 px-4 sm:px-8"><Fragment>{children}</Fragment></main></div>;
  return (
    <div className={`${creationWorkspace ? "h-dvh overflow-hidden" : "min-h-screen"} bg-background`}>
      {!creationWorkspace && <header className="sticky top-0 z-50 flex h-[76px] items-center border-b bg-card px-4 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <img src="/brand/one-connect.png" alt="One Connect" className="h-14 w-auto max-w-[140px] object-contain" onError={event=>{event.currentTarget.hidden=true;const fallback=event.currentTarget.nextElementSibling as HTMLElement|null;if(fallback)fallback.hidden=false;}} />
            <span hidden className="text-sm font-semibold tracking-tight" aria-label="One Connect">One Connect</span>
            <span className="h-7 w-px shrink-0 bg-border" aria-hidden="true" />
            <span className="truncate text-sm font-semibold tracking-tight sm:text-base">{appName}</span>
          </div>
          <HeaderMenus />
        </div>
      </header>}
      <div className={`${creationWorkspace ? "h-dvh min-h-0 overflow-hidden" : ""} flex`}>
        {!creationWorkspace && <ConnectSidebar path={path} />}
        <main className={`${creationWorkspace ? "flex h-full min-h-0 flex-col overflow-hidden" : "min-h-[calc(100vh-76px)]"} min-w-0 flex-1 bg-page-canvas px-4 pb-6 pt-3 sm:px-6 sm:pb-6 sm:pt-4`}>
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
      <JourneyMilestones />
    </div>
  );
}

