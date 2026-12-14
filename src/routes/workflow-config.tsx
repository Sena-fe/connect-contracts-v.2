import { createFileRoute } from "@tanstack/react-router";
import { ModulePage } from "@/components/connect/ModulePage";
import { pageHead } from "@/lib/meta";
import { SlaSettings } from "@/components/connect/SlaSettings";

export const Route = createFileRoute("/workflow-config")({
  head: pageHead('Workflow configuration', 'DAG routing by category, spend, zone, Collaboration Model and applicable conditions.'),
  component: Page,
});
function Page() { return <><ModulePage id="workflow-config" /><SlaSettings /></>; }
