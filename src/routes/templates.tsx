import { createFileRoute } from "@tanstack/react-router";
import { TemplateWorkspace } from "@/components/connect/workspaces/TemplateWorkspace";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/templates")({
  head: pageHead("Contract templates", "Configure contract setup questions and clause rules."),
  validateSearch: (search: Record<string, unknown>): { workbook?: boolean } => search['workbook'] === true || search['workbook'] === "true" ? { workbook: true } : {},
  component: TemplateWorkspace,
});
