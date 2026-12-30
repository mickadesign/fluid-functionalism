# Fluid Functionalism — component catalog

Install with `npx shadcn@latest add @fluid/<registry name>` (add `--overwrite`
when stock shadcn files exist). A second name in the Registry column means the
component has a Base UI flavor — use it when the project depends on
`@base-ui/react`. Every row links to its doc page or the closest parent page,
with live examples, props, and a Copy prompt button. Its Craft column points
to the exact section in [craft.md](craft.md) to read before composing;
standalone parts without their own page point to the parent component whose
behavior they extend.

## Components

| Component | Registry name | What it does | Craft |
|---|---|---|---|
| [Accordion](https://www.fluidfunctionalism.com/docs/accordion) | `accordion` · `base/accordion` | Collapsible sections with animated expand/collapse and fluid hover in grouped mode | [Accordion](craft.md#accordion) |
| [AskUserQuestions](https://www.fluidfunctionalism.com/docs/ask-user-questions) | `ask-user-questions` · `base/ask-user-questions` | Stepped question flow with single/multi-select, an inline "other" input, skip, and multi-question navigation | [AskUserQuestions](craft.md#ask-user-questions) |
| [Autocomplete](https://www.fluidfunctionalism.com/docs/autocomplete) | `autocomplete` · `base/autocomplete` | Free-text field with inline completion (Tab takes the rest of the best match), suggestions that draw the match heavier, a limit, and async loading | [Autocomplete](craft.md#autocomplete) |
| [Badge](https://www.fluidfunctionalism.com/docs/badge) | `badge` | Compact label with solid, dot, and ghost variants, the Tailwind color palette, and 2 sizes | [Badge](craft.md#badge) |
| [Banner](https://www.fluidfunctionalism.com/docs/banner) | `banner` | Status message in 5 statuses and 2 contrasts (`contrast` low or high): status icon, title, optional description, up to 3 actions (primary, secondary, ghost), a dismiss that collapses its height, and a fixed full-bleed variant | [Banner](craft.md#banner) |
| [Confirmation](https://www.fluidfunctionalism.com/docs/banner) | `confirmation` | A Banner that asks a yes or no question before something runs (an agent's tool call): Approve and Deny give way to the answer in the same slot | [Banner](craft.md#banner) |
| [Breadcrumb](https://www.fluidfunctionalism.com/docs/breadcrumb) | `breadcrumb` | Trail of links to the current page with one fluid hover across every crumb (chevron trailing each crumb, no gaps), icons, a Dropdown on a step (optionally on hover), a collapsed middle with a hidden-step count, and a long page name that truncates in place | [Breadcrumb](craft.md#breadcrumb) |
| [Button](https://www.fluidfunctionalism.com/docs/button) | `button` · `base/button` | Variants (primary, secondary, tertiary, ghost, destructive), sizes, loading state, icon slots, and a weight shift on hover | [Button](craft.md#button) |
| [Calendar](https://www.fluidfunctionalism.com/docs/calendar) | `calendar` · `base/calendar` | Month grid on DayPicker v10 for a day or a range (`mode`): one fluid hover across 1 or 2 months (`numberOfMonths`, `orientation` auto/horizontal/vertical), a range band that previews the end, `booked` / `available` / `disabled` matchers, `cellSize`, `fill`, ISO week numbers | [Calendar](craft.md#calendar) |
| [Card](https://www.fluidfunctionalism.com/docs/card) | `card` | shadcn's compositional card with stacked, inline, and grid layouts, borderless dividers, media/logo/feature slots, and 2-D fluid hover | [Card](craft.md#card) |
| [CarouselDots](https://www.fluidfunctionalism.com/docs/carousel-dots) | `carousel-dots` | Carousel dots, static or on autoplay (`autoplay` prop): fluid-hover click areas, a pill that fills over each slide | [CarouselDots](craft.md#carousel-dots) |
| [ChatMessage](https://www.fluidfunctionalism.com/docs/chat-message) | `chat-message` | Chat transcript bubble with baked-in motion, user/assistant alignment, and file attachments | [ChatMessage](craft.md#chat-message) |
| [Checkbox](https://www.fluidfunctionalism.com/docs/checkbox) | `checkbox` · `base/checkbox` | A single checkbox: a hairline square that darkens on hover and a check that draws itself | [Checkbox](craft.md#checkbox) |
| [CheckboxGroup](https://www.fluidfunctionalism.com/docs/checkbox-group) | `checkbox-group` · `base/checkbox-group` | Checkbox group with merged backgrounds for contiguous selections | [CheckboxGroup](craft.md#checkbox-group) |
| [CodeBlock](https://www.fluidfunctionalism.com/docs/code-block) | `code-block` | Code or command output with a language header, a copy button whose check draws itself, line numbers, and a height cap | [CodeBlock](craft.md#code-block) |
| [ColorPicker](https://www.fluidfunctionalism.com/docs/color-picker) | `color-picker` · `base/color-picker` | HEX, RGB, HSL, and OKLCH formats with alpha, swatches, and eyedropper, inline or in a popover | [ColorPicker](craft.md#color-picker) |
| [Combobox](https://www.fluidfunctionalism.com/docs/combobox) | `combobox` · `base/combobox` | Type-to-filter field with keyboard highlight, fluid hover, chips for multiple selection, and a create-from-query row | [Combobox](craft.md#combobox) |
| [CommandMenu](https://www.fluidfunctionalism.com/docs/command-menu) | `command-menu` · `base/command-menu` | Type to filter a list of actions, arrow through them, press Enter: groups, shortcut caps, suggestions, and a dialog shell on ⌘K | [CommandMenu](craft.md#command-menu) |
| [ContextMenu](https://www.fluidfunctionalism.com/docs/context-menu) | `context-menu` · `base/context-menu` | The Dropdown opened where you right-click: the same items, submenus and keys, a `filter` for what opens it, Shift + F10 from the keyboard | [ContextMenu](craft.md#context-menu) |
| [DataTable](https://www.fluidfunctionalism.com/docs/data-table) | `data-table` · `base/data-table` | TanStack Table on the fluid hover Table: resizable, draggable columns, sort headers with a gliding hover, a ghost search field, a Columns menu, a selection column with spreadsheet keys, a row menu, pagination, editable cells (text, link, number, date, tags, select), sub-rows, and a floating selection bar with ⌘K actions | [DataTable](craft.md#data-table) |
| [DatePicker](https://www.fluidfunctionalism.com/docs/date-picker) | `date-picker` · `base/date-picker` | Field or ghost trigger (`variant`) for a date or a range, with optional `presets`, and editable `time` / `timeRange` fields whose slot lists show each duration; each segment opens its own popover | [DatePicker](craft.md#date-picker) |
| [Dialog](https://www.fluidfunctionalism.com/docs/dialog) | `dialog` · `base/dialog` | Modal with spring enter/exit and overlay in 3 widths, the largest a canvas for a sidebar | [Dialog](craft.md#dialog) |
| [Dropdown](https://www.fluidfunctionalism.com/docs/dropdown) | `dropdown` · `base/dropdown` | Menu-style dropdown with fluid hover, animated selection, and an optional search field in the popup | [Dropdown](craft.md#dropdown) |
| [Field](https://www.fluidfunctionalism.com/docs/field) | `field` (brings `input`, `textarea`) | Label, control, help text, and error composed into one accessible field: fieldsets, legends, horizontal or responsive layout, choice cards | [Field](craft.md#field) |
| [FileThumbnail](https://www.fluidfunctionalism.com/docs/input-message) | `file-thumbnail` | Read-only square preview of a File: images object-cover, PDFs render their first page (strict CSP: `setPdfWorkerSrc()` to self-host the worker) | [InputMessage](craft.md#input-message) |
| [MessageScroller](https://www.fluidfunctionalism.com/docs/input-message) | `message-scroller` | Ships with InputMessage. Scroll position for the transcript above the composer: follows a streamed reply, lets go when the reader scrolls, glides each new turn to the top | [InputMessage](craft.md#input-message) |
| [Input](https://www.fluidfunctionalism.com/docs/input) | `input` | Single-line text field in the Select trigger's hairline, with a neutral focus border | [Input](craft.md#input) |
| [InputCopy](https://www.fluidfunctionalism.com/docs/input-copy) | `input-copy` · `base/input-copy` | Read-only input with copy-to-clipboard and animated check feedback | [InputCopy](craft.md#input-copy) |
| [InputGroup](https://www.fluidfunctionalism.com/docs/input-group) | `input-group` | Input fields with fluid hover, animated labels, and validation | [InputGroup](craft.md#input-group) |
| [InputMessage](https://www.fluidfunctionalism.com/docs/input-message) | `input-message` · `base/input-message` | Chat-style composer with auto-resizing textarea, file drop, action slots, and a built-in send button | [InputMessage](craft.md#input-message) |
| [Kbd](https://www.fluidfunctionalism.com/docs/kbd) | `kbd` | Keys and shortcuts in one filled cap: write "mod+k" once, it draws for the reader's platform, and useKeyboardShortcut listens for the same combo | [Kbd](craft.md#kbd) |
| [MusicPlayer](https://www.fluidfunctionalism.com/docs/music-player) | `music-player` · `base/music-player` | Music player in 3 views (mini bar, card, full) that morph into each other, with a waveform scrubber, a reorderable queue, synced lyrics, media keys and keyboard shortcuts | [MusicPlayer](craft.md#music-player) |
| [NumberField](https://www.fluidfunctionalism.com/docs/number-field) | `number-field` | Numeric field with hold-to-repeat steppers, a scrub label, and Intl formatting for currency, percent and units | [NumberField](craft.md#number-field) |
| [RadioGroup](https://www.fluidfunctionalism.com/docs/radio-group) | `radio-group` · `base/radio-group` | Radio buttons with fluid hover and animated selection | [RadioGroup](craft.md#radio-group) |
| [Select](https://www.fluidfunctionalism.com/docs/select) | `select` · `base/select` | Animated select with bordered/borderless variants, typeahead, and optional icons | [Select](craft.md#select) |
| [Sidebar](https://www.fluidfunctionalism.com/docs/sidebar) | `sidebar` · `base/sidebar` | Composable app sidebar: drag its edge to resize, collapse it away or press `[` or `]`, and a drawer on mobile | [Sidebar](craft.md#sidebar) |
| [Slider](https://www.fluidfunctionalism.com/docs/slider) | `slider` · `base/slider` | Spring-snapped thumb, step dots, range mode, and a click-to-edit value | [Slider](craft.md#slider) |
| [Switch](https://www.fluidfunctionalism.com/docs/switch) | `switch` · `base/switch` | Toggle with animated thumb and label | [Switch](craft.md#switch) |
| [Table](https://www.fluidfunctionalism.com/docs/table) | `table` | Data table with fluid hover on rows and semantic markup | [Table](craft.md#table) |
| [TableOfContents](https://www.fluidfunctionalism.com/docs/table-of-contents) | `table-of-contents` | A rail of bars in the page margin that opens into section links on hover: `items` (`id`, `label`, `level`), `side`, scroll spy or `activeId`, finds its own scroll container, and `useHeadings` to read them off the page | [TableOfContents](craft.md#table-of-contents) |
| [Tabs](https://www.fluidfunctionalism.com/docs/tabs) | `tabs` · `base/tabs` | Tab navigation with an animated pill indicator | [Tabs](craft.md#tabs) |
| [Textarea](https://www.fluidfunctionalism.com/docs/textarea) | `textarea` | Multi-line text field with the Input's hairline that grows with its content | [Textarea](craft.md#textarea) |
| [ThinkingIndicator](https://www.fluidfunctionalism.com/docs/thinking-indicator) | `thinking-indicator` | Animated status indicator with morphing SVG and cycling text | [ThinkingIndicator](craft.md#thinking-indicator) |
| [ThinkingSteps](https://www.fluidfunctionalism.com/docs/thinking-steps) | `thinking-steps` · `base/thinking-steps` | Chain-of-thought display with sequential animation and collapsible steps | [ThinkingSteps](craft.md#thinking-steps) |
| [Toolbar](https://www.fluidfunctionalism.com/docs/toolbar) | `toolbar` · `base/toolbar` | Row or column of controls with one tab stop, arrow-key focus, one fluid hover fill, shared tooltips, and single or multiple toggle groups | [Toolbar](craft.md#toolbar) |
| [Tooltip](https://www.fluidfunctionalism.com/docs/tooltip) | `tooltip` · `base/tooltip` | Spring-based floating tooltip with configurable placement; `TooltipGroup` glides one bubble along a row of triggers | [Tooltip](craft.md#tooltip) |
| [MobileDrawer](https://www.fluidfunctionalism.com/docs/sidebar) | `mobile-drawer` · `base/mobile-drawer` | Slide-in navigation drawer with scrim, focus trap, and scroll lock | [Sidebar](craft.md#sidebar) |

## Systems

Shared infrastructure — each installs as code, the same way. Components pull
these in automatically as dependencies; install one directly when custom code
needs it.

| System | Registry name | What it does | Craft |
|---|---|---|---|
| [Fluid Hover](https://www.fluidfunctionalism.com/docs/fluid-hover) | `use-fluid-hover` | One hook and one highlight per list. The highlight glides from item to item under your cursor instead of blinking between them | [Fluid Hover](craft.md#fluid-hover) |
| [Guardrails](https://www.fluidfunctionalism.com/docs/guardrails) | `guardrails` | The system's dos and don'ts as an ESLint or Oxlint config: spring tokens, one hover per list, type, color, accessibility | [Guardrails](craft.md#guardrails) |
| [Motion](https://www.fluidfunctionalism.com/docs/motion) | `springs` | 3 spring speeds — fast, moderate, slow — each with an exit one tier quicker than its entrance | [Motion](craft.md#motion) |
| [Reveal](https://www.fluidfunctionalism.com/docs/reveal) | `reveal` | 1 class reveals a whole page, on load and on scroll | [Reveal](craft.md#reveal) |
| [Scrollbars](https://www.fluidfunctionalism.com/docs/scrollbars) | `scroll-area` · `base/scroll-area` | A scrollbar that stays out of the way but never disappears, with native scroll on touch | [Scrollbars](craft.md#scrollbars) |
| [Sizes](https://www.fluidfunctionalism.com/docs/sizes) | `size-context` | 2 sizes, a 36px default and a 28px compact, shared by buttons, inputs, selects, tabs, and rows | [Sizes](craft.md#sizes) |
| [Surfaces](https://www.fluidfunctionalism.com/docs/surfaces) | `elevated` | 8 elevation levels so popovers, dropdowns, and dialogs stay visible at any depth, in light and dark | [Surfaces](craft.md#surfaces) |
| [Typography](https://www.fluidfunctionalism.com/docs/typography) | `typography` (brings `size-context`) | 6 type roles, each a size and a line height at both sizes, plus `.typeset`, a prose sheet for rendered markdown | [Typography](craft.md#typography) |

## Setup

Wiring for a whole app rather than one component. A new app can start from
the starter, which installs every component and wires all of this:
`npx shadcn@latest create -n my-app -t next https://www.fluidfunctionalism.com/r/starter/<settings>.json`,
where `<settings>` names what differs from the defaults (`radix`, `pill`,
`compact`, `lucide`/`tabler`/`phosphor`/`hugeicons`/`fluid`, `light`/`dark`), joined
by dashes, or is `default`. An existing app takes the same components and a
`components/fluid-root.tsx` wrapper from `/r/setup/<settings>.json`.

| Piece | Registry name | What it does |
|---|---|---|
| Fluid Provider | `fluid-provider` | One wrapper for the system: reduced motion that follows the OS, the radius (rounded, pill or sharp), the size step, and the icon set. Render it from a `"use client"` file near the root, since an icon map can't cross from a server layout |
| Icon sets | `icons-tabler` · `icons-phosphor` · `icons-hugeicons` · `icons-untitledui` · `icons-fluid` | Every icon slot filled from one library. Pass the map to `FluidProvider`'s `icons` prop (or `IconProvider`). Fluid's corners follow the Radius setting. The full Fluid set, and a skill that draws new icons in the same style, are at https://icons.fluidfunctionalism.com |

Other installable libs and hooks (usually arrive as dependencies):
`font-weight` (variable weight tokens for the ghost-span pattern),
`icon-context` (named icon slots, Lucide defaults, `IconProvider` override),
`shape-context` (rounded, pill or sharp), `surface-context` / `surface-classes` /
`tokens` (elevation plumbing and `bg-hover`/`bg-active` state tokens),
`popup` (shared popup chrome), `omit` (drops props before a spread),
`use-touch-primary`, `use-keyboard-nav-gate`, `use-merge-split` (the merged
selected-background animation).

## Blocks

Compositions that install as one item, with every component they use.

| Block | Registry name | What it is | Craft |
|---|---|---|---|
| [App Sidebar](https://www.fluidfunctionalism.com/docs/sidebar) | `sidebar-app` · `base/sidebar-app` | A complete app shell: workspace header, search field, collapsible sections with badges, user footer, and an inset topbar | [App Sidebar](craft.md#sidebar-app) |
| [Settings Dialog](https://www.fluidfunctionalism.com/docs/dialog) | `dialog-sidebar` · `base/dialog-sidebar` | The xl Dialog as a canvas, a Sidebar of sections down its left edge, and a scrolling panel of controls | [Settings Dialog](craft.md#dialog-sidebar) |
| [Queued message stack](https://www.fluidfunctionalism.com/docs/input-message) | `queued-stack` · `base/queued-stack` | Sonner-style stack of queued composer messages: fan out on hover, drag to reorder, morph into the sent message | [Queued stack](craft.md#queued-stack) |

Smaller sidebar blocks also install individually, and each has a Base UI
flavor too: `sidebar-workspace-header` · `base/sidebar-workspace-header`,
`sidebar-user-footer` · `base/sidebar-user-footer`, `sidebar-search-field` ·
`base/sidebar-search-field`, `sidebar-inset-topbar` ·
`base/sidebar-inset-topbar`. They are parts of the complete shell, so use the
[App Sidebar craft](craft.md#sidebar-app) plus the installed source for the
part itself.

## Choosing quickly

- App shell / navigation → `sidebar-app` block (or `sidebar` to compose your own)
- Settings surface → `dialog-sidebar` block
- Chat / AI interface → `input-message` (brings `message-scroller`) + `chat-message` +
  `thinking-steps` + `thinking-indicator` (+ `confirmation`, `code-block`,
  `queued-stack`, `ask-user-questions`), and `typography` for the markdown in
  replies (`.typeset`). Wiring to the AI SDK's `useChat`:
  [InputMessage craft](craft.md#input-message)
- Docs, changelogs, any rendered markdown → `typography` (`.typeset`)
- Action palette → `command-menu` (dialog shell on ⌘K included)
- Forms → `field` + `input`, `textarea`, `checkbox`, `input-group`, `select`, `combobox`, `checkbox-group`,
  `radio-group`, `switch`, `slider`, `color-picker`, `date-picker`
- Booking, scheduling, availability → `calendar` (`booked`, `available`),
  `date-picker` (ranges, times)
- Data display → `table`, `card` (grid layout has 2-D fluid hover), `badge`
- Custom list/menu/grid you're writing yourself → `use-fluid-hover` +
  `springs`, then follow
  [custom-motion.md](custom-motion.md)
- Text in custom UI → `typeClass(role, variant)` from `size-context` (the
  [Typography craft](craft.md#typography) says which role), never raw px
