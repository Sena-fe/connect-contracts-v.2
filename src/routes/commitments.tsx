import { createFileRoute, redirect } from "@tanstack/react-router";

// Duplicate of a real list; kept so old links still work.
export const Route = createFileRoute("/commitments")({
  beforeLoad: () => { throw redirect({ to: "/consumption", replace: true, statusCode: 301 }); },
});
