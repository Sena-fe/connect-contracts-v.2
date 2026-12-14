import { createFileRoute } from "@tanstack/react-router";
import { ModulePage } from "@/components/connect/ModulePage";
import { pageHead } from "@/lib/meta";
import { SupplierDirectoryAccessSettings } from "@/components/connect/SupplierDirectoryAccessSettings";

export const Route = createFileRoute("/access")({
  head: pageHead('Access & permissions', 'Roles, data security and audit (display only).'),
  component: Page,
});
function Page() { return <><ModulePage id="access" /><SupplierDirectoryAccessSettings /></>; }
