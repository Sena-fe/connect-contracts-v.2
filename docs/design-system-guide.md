# Connect Contracts UI guide

This is the initial product layer combining the Celebration palette with the project's existing shadcn/ui setup. It records the supplied Celebration tokens and the semantic mapping used in Connect Contracts; it is not a replacement for the Celebration library. The token source is `src/styles.css`, the supplied reference is `Celebration_Tokens.csv`, and shadcn configuration is in `components.json`.

## Foundation

- Framework styling: Tailwind CSS v4 with CSS variables.
- Components: shadcn/ui New York style using Radix primitives. Keep the existing Radix base; do not migrate to Base UI as part of page work.
- Icons: Lucide React.
- Font: IBM Plex Sans, with system sans-serif fallbacks.
- Theme: light mode is the established baseline. Use semantic tokens instead of hard-coded color values.
- Page canvas: `bg-page-canvas` is the light gray app background; content cards use white `bg-card` surfaces.

## Component patterns

| Need | Standard |
| --- | --- |
| Action | Shared shadcn `Button` with Celebration's `primary`, `secondary`, `tertiary`, `ghost`, `inverted`, and `danger` variants and `xSmall`, `small`, `medium`, and `large` sizes. It supports label-only, icon-left, icon-right, and icon-only content plus disabled/loading states. Use `asChild` for router links. |
| Icon-only action | Shared `IconButton`, built on `Button`, with an accessible label and the tertiary white surface; hover uses the pale yellow fill and amber border. Use it for table filters, row actions, and compact navigation controls. |
| Hover or click feedback | Use `Tooltip` for short, non-interactive hover/focus hints and `Popover` for click-triggered content or actions. Both use the same neutral surface. `PopoverMessage` standardizes titled success, error, and neutral messages with supporting text and an optional action/content slot. |
| Page or section heading | Shared `Heading` composition with `ghost` or `filled` appearance, a semantic title level (`h1`–`h6`), and content, breadcrumb, status, icon, description, and responsive action slots. `PageHeader` adapts existing page headings to this component. |
| Search query | Shared `InputSearch` with native search semantics, fixed 16px search icon, `large`/`medium`/`small` density, optional accessible label/helper text, custom prefix, and controlled or uncontrolled clear behavior. Hover and focus use the pale yellow fill with amber stroke. |
| Content grouping | `Card` with `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, and optional `CardFooter`; use its orientation, border, and selected visual props instead of repeating shell styles. |
| Upcoming dated events | Shared `UpcomingMilestonesCard` composed with `Card`; accepts dated items, an optional title, description, status, and destination link. |
| Short status or count | `Badge` with semantic variants (`default`, `secondary`, `destructive`, `outline`). Avoid badges for decoration. |
| Static category or status label | Shared `Tag` with `filled` or `outline` appearance, semantic tone, optional icon, and `small`/`medium`/`large` sizing. Use `outline` for compact workflow statuses and linked-entity labels on page or table surfaces. |
| Person or supplier identity | Shared `IdentityAvatar` composition with generated or supplied initials, optional image/icon, status dot, and optional adjacent name. Interactive identity buttons use the shared amber hover and visible focus treatment. |
| Application navigation | `ConnectSidebar` keeps persona-aware product destinations in a fixed-width rail and a Settings submenu in the bottom shortcuts region. |
| Top navigation | `AppShell` pairs the One Connect logo with the Connect Contracts workspace on the left, and keeps Notifications and the account profile on the right. Search, AI, and project selection are omitted from this product header. |
| Mutually exclusive pill filter | Shared `PillFilterGroup` with an accessible label, a controlled value, and `small` or `medium` density. It uses the same selected and hover treatment on My Work and My Contracts. |
| Toggle inside a tertiary action | Shared `TertiaryToggleButton`; the full 32px button surface, including its switch indicator, toggles the same setting. Do not nest an independent switch inside a button. |
| Row collections | Semantic `ul`/`li` inside `CardContent`; make the row link the focus target and retain visible focus treatment. |
| Data tables | Shared `DataTable` owns filtering, sorting, column selection, views, and row behavior. Use `IconButton` for icon-only table actions; header filters may use the compact transparent treatment documented below. |
| Empty content | Reuse the existing `WorkEmptyState` composition in My Work; do not add another empty-state API until a second use case establishes the need. |
| Icons | Use Lucide icons already installed. Give standalone icon-only controls an accessible name; mark decorative icons `aria-hidden` or use the established `data-icon` placement convention inside buttons. |

Use the existing primitives before adding dependencies or custom controls. Keep business state and filtering in the page; use shared components for repeated visual behavior.

On My Work, section headings, counts, View All actions, and Waiting for Others filters sit directly on the page canvas. The white `Card` surface wraps the rows only. Linked rows use the pale yellow fill and amber border on hover and focus. Upcoming uses the shared `UpcomingMilestonesCard` also shown in contract details.

Use `Heading` for page and section titles. Prefer the default `ghost` appearance on the page canvas; use `filled` when the heading itself needs a white surface. Set `HeadingTitle` to the native level dictated by the document outline, and keep actions inside `HeadingActions` so they move below the editorial content on narrow screens.

### Card

`Card` is a white, composable surface with no default shadow. `orientation` defaults to `vertical`; `horizontal` arranges the regions side by side on wider screens while keeping the content region flexible. `hasBorder` defaults to `true`; use `false` when the surrounding layout already separates the surface. `selected` defaults to `false` and adds only visual treatment. A clickable card can use the same pale yellow fill and brand border on hover. The card does not add a role, accessible name, tab stop, `aria-selected`, or event handlers.

The header and footer stay outside the flexible content region. With an explicit card height, only `CardContent` scrolls vertically. Without a height constraint, it grows naturally. `CardTitle` is limited to two lines and `CardDescription` to one. If a card handles clicks, the consuming pattern must supply its keyboard interaction and semantics; selected visuals do not provide them.

`PillFilterGroup` is the shared single-select pill control. Use `size="medium"` for repository-level filters and `size="small"` for compact groups such as Waiting for Others. Pass an accessible `ariaLabel` and typed options. An empty value is supported for unanswered forms; by default selecting the active pill does not clear it. Set `allowEmptySelection` and `onClear` only when clearing is a valid user action. Options may add a leading `icon`, an inline information icon with `description` (the same text opens on pill hover/focus), a hover-only `tooltip` (useful for disabled options), and semantic `warning` or `danger` tone. Tone colors apply while unselected; selecting a pill uses the standard primary selected treatment. Hover uses the pale yellow fill and amber border. Tooltips attach to a wrapper around the selectable control so Radix tooltip state cannot override the toggle's selected state.

`Tag` is a static, read-only label for category and status metadata. Use `appearance="outline"` for the unfilled treatment, with a semantic `tone` such as `positive`, `warning`, or `danger`; use `filled` when a tinted surface is needed. Tags may include a decorative icon and support three sizes. Keep interactive filtering in `PillFilterGroup`, not `Tag`.

`InputSearch` uses a native `type="search"` field with `large` (48px), `medium` (40px), or `small` (32px) density. Its default leading icon stays 16px; `prefix={null}` hides it. Provide a visible label or an accessible name. Controlled values use `value` and `onChange`; uncontrolled values may use `defaultValue`. The clear action appears only for a non-empty value when `onClear` is supplied. Helper text and clear content are hidden when disabled. Hover and focus use the pale yellow fill with amber stroke.

The button reference is adapted to the Celebration screenshot. Primary uses `action/default`; secondary uses `brand/100`; and tertiary uses a white surface with an `input` stroke. These three variants share a pale yellow `action/hover` fill and amber `action/default` stroke on hover. Tertiary supports `outlined={false}` to remove only its resting stroke. Inverted uses `brand/600`, and danger uses `feedback/danger/600`. Tertiary is intended for supporting controls such as Columns, Layout, Filters, and Sort. Legacy shadcn variants (`default`, `destructive`, `outline`, and `link`) and sizes remain available during gradual migration. Buttons have no default shadow. The default size follows Celebration's `xSmall` contract.

| Variant | Surface | Hover | Typical use |
| --- | --- | --- | --- |
| `primary` | `action/default` | `action/hover` + `action/default` stroke | Main action in a view, such as Create New |
| `secondary` | `brand/100` | `action/hover` + `action/default` stroke | Supporting action, such as Export Excel |
| `tertiary` | White with `input` stroke by default | `action/hover` + `action/default` stroke | Supporting controls, such as Columns, Layout, Filters, and Sort |

All three variants support `xSmall`, `small`, `medium`, and `large` sizes (32px, 36px, 40px, and 48px tall). Their hover treatment follows the variant at every size. The shared component also keeps disabled and loading behavior: loading shows a spinner and disables activation; disabled takes precedence over loading.

Button content modes are `content="labelOnly"` (default), `content="labelIconLeft"`, `content="labelIconRight"`, and `content="iconOnly"`. Icon modes take a consumer-supplied `icon` React node. Use custom `children` for compound labels such as “Layout · Table” with a chevron; this preserves the chosen variant, size, hover, and state behavior while allowing styled text inside the control. Icon-only buttons must provide an accessible name with `aria-label` or `aria-labelledby`. `outlined` only changes tertiary buttons and defaults to `true`.

```tsx
<Button variant="primary" size="small">Create New</Button>
<Button variant="secondary" size="small" content="labelIconLeft" icon={<Download />}>
  Export Excel
</Button>
<Button variant="tertiary" size="xSmall" outlined={false}>
  <span className="text-muted-foreground">Layout</span>
  <span className="font-medium">Table</span>
  <ChevronDown aria-hidden="true" />
</Button>
```

Icon-only content becomes square at each size and requires an accessible name. `icon` accepts a React node (normally a Lucide icon) because the product is using shadcn rather than Celebration's icon registry. `children` takes precedence over `label` when both are supplied.

## Color tokens

Use the semantic CSS variables through Tailwind classes (for example `bg-background`, `text-foreground`, `border-border`, `text-muted-foreground`, `bg-primary-soft`). Raw color values belong in the token definitions, not page markup. Celebration's confirmed palette is available both as raw palette utilities (`text-brand-600`, `bg-feedback-info-100`) and as shadcn semantic aliases.

| Celebration token | Value | Intended role |
| --- | --- | --- |
| `contrast/brand`, `contrast/white`, `contrast/focus` | `#0E0E0E`, `#FFFFFF`, `#490C97` | Primary text, white contrast, keyboard focus |
| `action/default`, `action/hover` | `#FFC629`, `#FCECC5` | Main action and hover state |
| `brand/100`–`brand/600` | `#FCECC5`, `#F9DC95`, `#FFC629`, `#EBB01B`, `#BC850D`, `#8A620A` | Brand scale from soft surfaces to stronger emphasis |
| `feedback/warning/100`–`/500` | `#FFF0DE`, `#FFD0AD`, `#FF9040`, `#DB5C00`, `#943E00` | Warning surfaces through warning text/icon |
| `feedback/danger/600` | `#7A130A` | Danger/destructive text and controls |
| `feedback/info/100`–`/600` | `#DEECFF`, `#AACDFC`, `#559CF8`, `#2B83F7`, `#0057C9`, `#00357A` | Information surfaces and emphasis |
| `feedback/positive/100`–`/600` | `#E1FCE9`, `#D0EFBD`, `#00B261`, `#08663B`, `#053821`, `#273F32` | Positive surfaces and emphasis |
| `neutral/100`–`/600` | `#FFFFFF`, `#D9D9D9`, `#BFBFBF`, `#666666`, `#292929`, `#0E0E0E` | Neutral surfaces, dividers, and text |

### shadcn semantic mapping

| shadcn variable | Celebration source |
| --- | --- |
| `background`, `card`, `popover` | `neutral/100` |
| `foreground`, `card-foreground`, `popover-foreground` | `contrast/brand` |
| `primary` / `primary-foreground` / `primary-hover` | `action/default` / `contrast/brand` / `action/hover` |
| `primary-soft` | `brand/100` |
| `secondary`, `muted`, `border`, `input` | `neutral/200` |
| `muted-foreground` | `neutral/400` |
| `accent` | `action/hover` |
| `ring` | `contrast/focus` |
| `destructive`, `unfavorable` | `feedback/danger/600` |
| `danger` | `feedback/danger/600` for danger text and icons |
| `warning` / `warning-soft` | `feedback/warning/500` for warning text and icons / `feedback/warning/100` for soft surfaces |
| `favorable` / `favorable-soft` | `feedback/positive/400` / `feedback/positive/100` |
| `unfavorable-soft` | `feedback/warning/100` (temporary closest provided light feedback surface; CSV has no danger light token) |

The CSV's contrast and neutral scales are limited, so verify component contrast in context as the rest of the product adopts these mappings. Do not invent a missing danger surface token; keep its temporary mapping explicit. The stylesheet remains authoritative for the actual shadcn variables.

`accent`, chart, sidebar, and Stellar tokens are also present in `src/styles.css`; use them only for their matching semantic contexts. The variables are the authoritative values if this guide and the stylesheet drift.

## Spacing tokens

The Celebration CSV marks spacing values as pending, so no Celebration spacing values are inferred from it. Until confirmed, these are Connect Contracts aliases layered on Tailwind's 4px spacing base. Use the named aliases for recurring layout roles and `gap-*` for spacing between siblings. Avoid `space-x-*` and `space-y-*` in new compositions.

| Utility | Value | Use |
| --- | ---: | --- |
| `gap-inline`, `p-inline`, `py-inline` | 8px | Tight inline separation |
| `gap-control` | 12px | Related controls and compact row content |
| `gap-content`, `p-content`, `px-content` | 16px | Card content and standard row inset |
| `py-row` | 14px | Vertical padding in dense work rows |
| `gap-section`, `py-section` | 24px | Separation within a page and roomy empty states |
| `gap-layout`, `gap-x-layout` | 32px | Major page columns |

These aliases are implemented in `@theme inline` in `src/styles.css`; spacing remains responsive through normal Tailwind breakpoints.

## Typography tokens

Use `font-sans` (IBM Plex Sans) for the product interface. The supplied CSV confirms regular 400 and semibold 600; it lists a medium token but leaves its numeric value unconfirmed. The Google Fonts stylesheet also loads 500 and 700 to support existing Tailwind utility usage while those weights are not confirmed as Celebration tokens. `font-heading` is an alias to `font-sans`, so hierarchy comes from size and weight rather than a second typeface.

| Utility | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| `text-page-title` | 24px / 36px | 600 | Desktop Heading SM from CSV |
| `text-page-title-compact` | 20px / 30px | 600 | Desktop Heading XS from CSV |
| `text-section-title` | 16px / 24px | 600 | Local section-heading role using confirmed Celebration size and semibold weight |
| `text-default` reference | 16px / 24px | 400 | Celebration Desktop Text Default; use for standard text where suitable |
| `text-body` | 14px / 20px | 400 by default | Existing Contracts local alias; CSV's remaining text sizes are pending |
| `text-support` | 12px / 16px | 400 by default | Existing Contracts local alias; CSV's remaining text sizes are pending |

The remaining text sizes are Contracts aliases because the CSV does not include their numeric values. Use `tabular-nums` for changing numeric counts where alignment helps.

## Inputs and selection fields

Use `Input` for native single-line controls that already have a product-owned label layout. Use `InputField` when the field should own its label, required mark, helper/error copy, prefix/suffix, clear action, or character counter. Set `fieldSize` to `large`, `medium`, or `small`; defaults follow the Celebration field densities. `isInvalid`, `isDisabled`, and `isReadOnly` map to native attributes and the shared field treatment. Do not rely on placeholder text as a label.

`SelectTrigger`, `SearchSelect`, `SearchMultiSelect`, and `TreeMultiSelect` use the shared `field-control.ts` sizing, border, hover, focus, invalid, and disabled treatment. Use `fieldSize` and `isInvalid` where exposed instead of local height/color classes. Multi-select values use outline `Tag` chips with their existing remove or Apply behavior. Keep searchable menu and hierarchical tree semantics product-owned.

Use `DateInput` for date fields that need a persistent calendar affordance. It keeps the native date value/validation behavior and opens the browser picker from its compact calendar button. Do not add `display: flex` to the native input itself.

Use `OptionSelect` for selectable cards with a title and supporting description. It owns the radio semantics and the shared amber hover state. Use `Button` with `variant="tertiary"` and the `selected` prop for persistent answer choices such as Yes/No or governing-law options.

Use `DropListContent`, `DropListOption`, and `DropListFooter` for searchable single/multi option menus. The footer uses compact component buttons: tertiary without outline for Clear and primary for Apply. Add actions such as Create supplier as compact tertiary buttons without outline in the footer slot.

## Component inventory and adoption

This is the current product baseline. Prefer these components and patterns when extending another route. Extend a shared API when a real repeated use case needs a variation; avoid recreating the same control with one-off markup.

| Component or pattern | Source of truth | Applied in / current use |
| --- | --- | --- |
| Color, type, spacing, and page canvas tokens | `src/styles.css` | App shell and page surfaces; use `bg-page-canvas` for page backgrounds and white `bg-card` for content surfaces. |
| `Button` and `IconButton` | `src/components/ui/button.tsx` | Shared action hierarchy across My Work, My Contracts, Contract Creation, and Outline Agreements. `IconButton` uses tertiary behavior, an accessible label, and the amber hover treatment. |
| `PillFilterGroup` | `src/components/ui/pill-filter-group.tsx` | My Work / Waiting for Others, My Contracts filters, and Contract Creation single-choice fields. Supports compact and regular density, unanswered states, descriptions, icons, warning, and danger tones. |
| `TertiaryToggleButton` | `src/components/ui/tertiary-toggle-button.tsx` | Outline Agreements list control for showing linked legal contracts; the whole control toggles the setting. |
| `Card` and its composition regions | `src/components/ui/card.tsx` | My Work sections, summary tiles, and reusable page content surfaces. Keep section headings and toolbar controls outside cards when the page pattern calls for a lighter canvas. |
| `UpcomingMilestonesCard` | `src/components/connect/UpcomingMilestonesCard.tsx` | My Work / Upcoming and contract detail milestone presentation. |
| `Heading` and `PageHeader` | `src/components/ui/heading.tsx`, `src/components/connect/primitives.tsx` | My Work, My Contracts, and Outline Agreements page/section headings and their action groups. |
| `InputSearch` | `src/components/ui/input-search.tsx` | My Contracts and Outline Agreements search bars; use the compact size in table toolbars. |
| `Input` / `InputField` | `src/components/ui/input.tsx` | Shared single-line fields across authoring, lists, dialogs, and settings. `Input` is the native control primitive; `InputField` composes label, required mark, helper/error text, prefix/suffix, clear action, and character count. Both use shared field sizing and amber hover/focus treatment. |
| `DateInput` / `OptionSelect` | `src/components/ui/date-input.tsx`, `src/components/ui/option-select.tsx` | Contract Setup dates and agreement-type option cards use shared control sizing, calendar action, radio semantics, and amber hover. |
| Select controls | `src/components/ui/select.tsx`, `src/components/connect/SearchSelect.tsx` | Standard and searchable single-select triggers share field sizing, disabled, invalid, hover, and focus styling. |
| Drop lists and multi-select controls | `src/components/ui/drop-list.tsx`, `src/components/connect/SearchMultiSelect.tsx`, `src/components/connect/TreeMultiSelect.tsx` | Searchable flat and hierarchical selectors share list rows, compact footer actions, field styling, and outline `Tag` chips for selected values. |
| `Tag` and `Pill` | `src/components/ui/tag.tsx`, `src/components/connect/primitives.tsx` | Workflow status, linked agreement, contract state, and supplier metadata across My Work, My Contracts, and Outline Agreements. Use outline tags for compact unfilled statuses. |
| `IdentityAvatar` | `src/components/ui/avatar.tsx` | Profile, contract ownership, reviewer, and supplier identity displays. Optional adjacent name, icon/initials/photo, and status badge are supported. |
| `DataTable` | `src/components/connect/DataTable.tsx` | My Contracts and Outline Agreements lists, including shared sorting, filters, column configuration, and table views. |
| `PopoverMessage` | `src/components/ui/popover-message.tsx` | Contract Creation / Done confirmation and Outline Agreements / Send to SAP validation. Supports success, danger, and neutral message framing with optional content/actions. |
| `Popover`, `Tooltip`, and `HoverCard` surfaces | `src/components/ui/popover.tsx`, `src/components/ui/tooltip.tsx`, `src/components/ui/hover-card.tsx` | Click-triggered forms/actions and hover/focus hints. Their surfaces use the same neutral popover colors; tooltip content is non-interactive. |
| `ConnectSidebar` and top navigation | `src/components/connect/ConnectSidebar.tsx`, `src/components/connect/AppShell.tsx`, `src/components/connect/HeaderMenus.tsx` | Persistent fixed-width persona-aware navigation; top navigation pairs the One Connect logo and Connect Contracts workspace with Notifications and profile. Settings stays at the bottom of the sidebar. |

### Flows already brought into the shared pattern

- **My Work:** page canvas and typography, page/section headings, white content cards, Waiting for Others pills, work rows, and the shared upcoming milestone card. Keep section headings and actions directly on the canvas instead of adding an extra white title surface.
- **My Contracts:** shared page heading, search and toolbar controls, button hierarchy, tags, avatars, and data table behavior. Table row actions use `IconButton`.
- **Outline Agreements:** shared page canvas and heading, search and toolbar, toggle, table status tags, compact table filter buttons, and SAP validation feedback. Outline Agreement authoring also shares the same error-message structure used for other feedback popovers.
- **Contract Creation:** use the shared `Heading` composition for the authoring header, shared `Button`/`IconButton` variants for actions, and `PillFilterGroup` for single-choice setup fields (source, agreement scope, supplier status, term type, duration, value basis, and similar choices). Keep multi-select answers and agreement-type cards as their own semantic patterns, but apply the shared primary selection and amber hover treatment. Keep legal-document/email previews in their document-specific typography. The Done confirmation uses the shared `PopoverMessage` pattern; tooltips and other popovers use the neutral shared surface.
- **Application shell:** fixed-width sidebar with no hover expansion, Settings-only bottom shortcut, and top navigation without global search, AI, or project selection.

## Page template

Use this sequence as the default when assembling a new Connect Contracts route:

1. Render the route inside `AppShell` so it inherits the app canvas, top navigation, and persona-aware sidebar.
2. Start with `Heading`/`PageHeader`: semantic page title, optional description, and page actions. Use the ghost appearance on the canvas unless a filled heading surface is needed by the reference.
3. Put search and compact controls in one toolbar row. Use `InputSearch`, shared button variants, pills, and toggles instead of recreating their styles.
4. Keep content on the gray page canvas. Use white `Card` surfaces for grouped data and preserve the lighter My Work treatment: do not add a second white container behind section headings and controls by default.
5. For records, use `DataTable` and `Tag`/`Pill` as appropriate. Reserve `IconButton` for concise icon-only actions and always provide an accessible label.
6. Reuse the existing empty, loading, error, and success components/patterns. Record any approved exception or new variant in this guide and in the component's source documentation.

### Interaction and density rules

- Use `Popover` for click-triggered content that contains actions, forms, or selectable items. Use `Tooltip` or `HoverCard` for hover/focus information; hover content must remain informational and non-interactive.
- Both interaction types use a neutral white surface with a border and restrained shadow. Amber is reserved for control hover/focus feedback, not the floating panel background.
- Use `PopoverMessage` when a brief title and supporting sentence need an optional action or a list of actionable details. Success and error tones identify the state without changing the common layout.
- Use `IconButton` for table row actions and compact navigation controls. Standard icon actions use the tertiary surface and amber hover/stroke. Table header filters are a deliberate compact exception: 24px transparent resting target, 12px icon, muted resting color, amber hover treatment.
- Keep the table header's neutral gray surface. Align compact filter controls to the header label baseline; don't put a separate white button tile around each filter.
- Keep interactive hit targets as large as the layout allows. If a dense table needs a smaller visual control, preserve a visible focus state and do not shrink the whole row's accessible/focus area.

## Review playbook for the next flow

When a new page or component is brought for review, use this repeatable pass:

1. **Map the flow:** list its routes, user tasks, roles/personas, page states, and important actions. Include success, validation, disabled, empty, and loading states rather than reviewing only the default screenshot.
2. **Inventory current UI:** identify headings, toolbars, fields, buttons, chips, tags, cards, tables, menus, popovers/tooltips, and row actions. Note where the same job is implemented more than once.
3. **Compare to this guide:** check tokens, sizing, typography, surfaces, spacing, hover/focus, keyboard behavior, labels, and responsive behavior. Use My Work for the light page/card template and the shared component API for exact interaction patterns.
4. **Classify each difference:** reuse as-is; add a documented variant to an existing component; or create a new shared component only when the behavior is distinct and will recur. Keep a one-off difference local only when the flow has a concrete product reason.
5. **Implement the smallest shared change:** update the primitive first, then migrate its repeated uses in the flow. Preserve business rules and data behavior while standardizing the visual/interaction layer.
6. **Review the result:** inspect the route at desktop and narrow widths, test hover/focus/keyboard and interactive states, and check that overlays do not obscure or trap the user unexpectedly. Run only the checks requested for that task.
7. **Update this guide:** add the component/API, source file, flows adopted, and any intentional exception. Keep `src/styles.css` as the token source of truth and remove outdated guidance when a pattern changes.

### Decisions to record for each reviewed flow

| Record | What to capture |
| --- | --- |
| Flow and route | Product area and route(s) reviewed |
| Shared components reused | Existing components adopted without changes |
| New or extended components | API/variant, source path, and why the existing component needed extension |
| Migration coverage | Repeated instances updated on the route or across neighboring pages |
| Exceptions | The product reason and exact scope of any visual or interaction difference |
| Open questions | Missing reference, behavior, or token that still needs a product decision |

## My Work reference

My Work (`src/components/connect/BuyerHome.tsx`) is the first page using these standards: page title and action group, a responsive two-column card grid, reusable work rows, status badges, and a single-select waiting filter. Keep its content hierarchy and existing data/filter behavior intact when refining the visual layer.
