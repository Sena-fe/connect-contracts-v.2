import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/obligations")({
  beforeLoad: () => {
    throw redirect({ to: "/consumption", replace: true });
  },
});