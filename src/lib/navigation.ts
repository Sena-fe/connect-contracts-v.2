import type { LucideIcon } from "lucide-react";
import type { LinkProps } from "@tanstack/react-router";
import { Home, FileText, ScrollText } from "lucide-react";

type To = NonNullable<LinkProps["to"]>;
export type NavEntry = { label: string; description: string; to: To };
export type NavGroup = { label: string; description: string; icon: LucideIcon; entries: NavEntry[]; tabs?: { label: string; to: To }[] };

const one = (label: string, description: string, icon: LucideIcon, to: To, tabs?: NavGroup["tabs"]): NavGroup => ({ label, description, icon, entries: [{ label, description, to }], ...(tabs ? { tabs } : {}) });

export const NAV_GROUPS: NavGroup[] = [
  one("My work", "Everything waiting on you", Home, "/"),
  one("Contracts", "All contracts & renewals", FileText, "/my-contracts"),
  one("Outline agreements", "OLAs, releases and consumption", ScrollText, "/outline-agreements"),
];

const SECTION: Record<string, string> = {
  "/my-tasks": "/", "/my-requests": "/", "/notifications": "/", "/help": "/", "/intelligence": "/",
  "/authoring": "/contract-creation", "/clauses": "/contract-creation", "/negotiation": "/contract-creation", "/supplier-collaboration": "/contract-creation",
  "/approvals": "/approvals-signature", "/signature": "/approvals-signature",
  "/manage": "/my-contracts", "/repository": "/my-contracts", "/compliance": "/my-contracts",
  "/my-drafts": "/my-contracts", "/expiring": "/my-contracts", "/archived": "/my-contracts",
  "/search": "/my-contracts", "/families": "/my-contracts", "/import": "/requests", "/amendments": "/my-contracts", "/performance": "/my-contracts",
  "/price-adjustments": "/my-contracts", "/commitments": "/my-contracts", "/opportunities": "/my-contracts",
  "/supplier-risk": "/my-contracts", "/supplier-performance": "/my-contracts",
  "/approval-matrix": "/governance", "/playbooks": "/governance", "/integrations": "/architecture", "/ai-config": "/access", "/analytics": "/governance",
  "/dag-approvals": "/workflow-config",
};

export function entryMatches(path: string, to: string) {
  return to === "/" ? path === "/" : path === to || path.startsWith(to + "/");
}

export function activeGroup(path: string) {
  const base = "/" + (path.split("/")[1] ?? "");
  if (["/governance", "/workflow-config", "/dag-approvals", "/architecture", "/access", "/supplier-risk", "/supplier-performance"].includes(base)) return "";
  const p = SECTION[base] ?? path;
  return NAV_GROUPS.find((g) => [...g.entries, ...(g.tabs ?? [])].some((e) => entryMatches(p, e.to)))?.label ?? "My work";
}
