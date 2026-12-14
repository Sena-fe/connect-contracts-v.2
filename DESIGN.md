# Design principles

## Direction

- Build a mature enterprise contract product with clear information hierarchy, readable typography, purposeful density, aligned layouts, and restrained visual decoration.
- Keep interactions predictable and reveal secondary detail progressively.
- Use Linear, Stripe, Attio, Notion, and Raycast as references for quality in their respective strengths, never as visual templates.
- Avoid gratuitous gradients, glass effects, card proliferation, arbitrary rounding, decorative badges, meaningless icons, generic filler copy, and excessive whitespace in data-heavy areas.

## Existing implementation baseline

- Styling: Tailwind CSS v4 with CSS variables in `src/styles.css`.
- Component conventions: shadcn/ui New York style, Radix primitives, and Lucide icons (`components.json`).
- Type: Celebration's confirmed IBM Plex Sans family and available heading measures, with system sans-serif fallbacks.
- Accent and semantic colors: Celebration palette mapped into shadcn semantic variables in `src/styles.css`.
- Actions: shared shadcn `Button` follows the supplied Celebration variants, sizes, content layouts, and disabled/loading states; migrate legacy variants gradually.
- Shared application layout and Contracts navigation live in `src/components/connect/AppShell.tsx`.
- `ConnectSidebar` owns the fixed-width, persona-aware application rail and the Settings shortcut at the bottom.
- Reuse existing tokens and components before adding new patterns or dependencies.
- The maintained component inventory, adoption map, page template, tokens, and review playbook are documented in [`docs/design-system-guide.md`](docs/design-system-guide.md). Treat `src/styles.css` as the token source of truth and My Work as the first reference page.

## Quality expectations

- Support keyboard navigation, visible focus, accessible names, adequate contrast, responsive layouts, and useful loading, empty, error, success, and disabled states.
- Keep styling consistent with established tokens. If a new durable token or shared component pattern is approved, record it here and implement it in the design system.
- No new product direction or visual rebrand has been approved for V2 yet; confirm with the user before making broad identity changes.

## Contract authoring forms

- Keep authoring task navigation compact and make form sections directly reachable through a slim, keyboard-accessible section rail. Hover and focus may reveal each section's label and short description.
- Omit the section rail on Supporting documents, Contract Review and DAG Approval tasks.
- Before DAG starts, use a two-column layout: editable approver groups on the left and start requirements on the right. Keep the approver controls on this screen, use the reviewer selection cards from Supplier Review, and place Start DAG actions above requirements and below the groups.
- Use a document-centric split workspace with independent form and preview scrolling. Keep form content near 680–800px wide and allow users to resize the divider where both panes are visible.
- Form hierarchy: 24px task title, 18px section titles, 14px medium field labels, 13px supporting text, 40–44px controls, roughly 20px between fields, and 32–40px between sections.
- Keep choice title and subtitle inline when there is room; allow natural wrapping on narrow panes. Use radio indicators and a restrained selected border.
- Supporting documents are a dedicated authoring task. Project Evidence is the required item for DAG start; other document categories remain visible together.
- Use a fixed contextual footer for the task's Done action when a form can scroll independently.
