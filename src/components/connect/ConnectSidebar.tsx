import { Link } from "@tanstack/react-router";
import { Settings2 } from "lucide-react";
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
import { entryMatches, type NavGroup } from "@/lib/navigation";

const SETTINGS_LINKS = [
  { label: "Policies", to: "/governance" },
  { label: "Workflows", to: "/workflow-config" },
  { label: "DAG approvals", to: "/dag-approvals" },
  { label: "Integrations", to: "/architecture" },
  { label: "Access & AI", to: "/access" },
] as const;

type ConnectSidebarProps = {
  groups: NavGroup[];
  current: string;
  path: string;
};

export function ConnectSidebar({ groups, current, path }: ConnectSidebarProps) {
  const { persona } = usePersona();
  const settingsLinks = SETTINGS_LINKS.filter(item => canSee(persona, item.to));
  const settingsActive = SETTINGS_LINKS.some(item => entryMatches(path, item.to));

  const shortcutClass = "group flex w-full items-center justify-center px-0 py-2 text-muted-foreground hover:bg-transparent hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
  const mainClass = "group flex w-full flex-col items-center gap-1 px-1 py-2 text-foreground";

  return <aside
    className="sticky top-[76px] z-40 h-[calc(100vh-76px)] flex w-[76px] shrink-0 flex-col overflow-y-auto overflow-x-hidden border-r bg-sidebar"
    aria-label="Application sidebar"
    data-state="collapsed"
  >
    <nav className="flex flex-col py-2" aria-label="Main">
      {groups.map((group, index) => {
        const active = group.label === current || group.entries.some(entry => entryMatches(path, entry.to));
        return <div key={group.label}>
          {index === groups.length - 2 && groups.length > 4 && <div className="mx-auto my-2 h-px w-[calc(100%-32px)] bg-border" />}
          <Link to={group.entries[0]?.to ?? "/"} title={group.label} aria-label={group.label} aria-current={active ? "page" : undefined} className={mainClass}>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] transition-colors ${active ? "bg-primary text-primary-foreground" : "group-hover:bg-primary-soft group-focus-visible:bg-primary-soft"}`}><group.icon className="h-5 w-5" aria-hidden="true" /></span>
            <span className="max-w-full text-center text-[10px] leading-3">{group.label}</span>
          </Link>
        </div>;
      })}
    </nav>

    <div className="mt-auto pb-3 pt-2">
      <div className="mx-auto mb-2 h-px w-[calc(100%-32px)] bg-border" />
      <nav className="flex flex-col gap-1 px-2" aria-label="Shortcuts">
        {settingsLinks.length > 0 && <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" title="Settings" aria-label="Settings" aria-current={settingsActive ? "page" : undefined} className={`${shortcutClass} h-auto shadow-none`}>
              <span className={`flex h-9 w-9 items-center justify-center rounded-[10px] transition-colors ${settingsActive ? "bg-primary text-primary-foreground" : "group-hover:bg-primary-soft group-focus-visible:bg-primary-soft"}`}>
                <Settings2 className="size-5 shrink-0" aria-hidden="true" />
              </span>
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
  </aside>;
}
