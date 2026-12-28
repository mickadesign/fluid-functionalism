/* eslint-disable no-restricted-syntax -- the examples quote the very classes the FF checks ban */
// One before/after per rule on /docs/guardrails: `-` lines are what the rule
// reports, `+` lines the fix. Highlighted at build time by highlightDiff
// (lib/docs/highlight.ts). tests/guardrails.test.ts fails when a listed rule
// has no example here.

export interface GuardrailExample {
  /** The file the snippet pretends to live in, shown in the block's header. */
  file: string;
  diff: string;
}

const tsx = (file: string, diff: string): GuardrailExample => ({ file, diff: diff.replace(/^\n/, "") });

export const GUARDRAIL_EXAMPLES: Record<string, GuardrailExample> = {
  // Type
  "ff/type-styles": tsx("settings.tsx", `
- <p className="text-sm text-muted-foreground">Saved</p>
+ <p className={cn(typeClass("body"), "text-muted-foreground")}>Saved</p>`),
  "ff/three-weights": tsx("plan-card.tsx", `
- <span className="font-medium">Pro</span>
+ <span style={{ fontVariationSettings: fontWeights.semibold }}>Pro</span>`),
  "ff/no-case-or-tracking": tsx("section.tsx", `
- <h3 className="uppercase tracking-wide">Billing</h3>
+ <h3 className={typeClass("subtitle")}>Billing</h3>`),
  "ff/component-type-size": tsx("toolbar.tsx", `
- <Button className="text-[13px]">Export</Button>
+ <Button size="compact">Export</Button>`),
  "ff/registry-type-scale": tsx("badge.tsx", `
- "h-6 px-2.5 text-[12px] leading-[16px]"
+ cn("h-6 px-2.5", typeClass("caption"))`),
  "outtrue/smart-punctuation": tsx("empty-state.tsx", `
- <p>You haven't added anything yet...</p>
+ <p>You haven’t added anything yet…</p>`),
  "outtrue/text-wrap": tsx("hero.tsx", `
- <h1 className={typeClass("display")}>Components that move like one system</h1>
+ <h1 className={cn(typeClass("display"), "text-balance")}>Components that move like one system</h1>`),
  "outtrue/tabular-numbers": tsx("usage-table.tsx", `
- <td>{seconds.toFixed(1)}s</td>
+ <td className="tabular-nums">{seconds.toFixed(1)}s</td>`),
  "outtrue/antialiased-on-root": tsx("app/layout.tsx", `
- <body>
-   <main className="antialiased">{children}</main>
+ <body className="antialiased">
+   <main>{children}</main>`),
  "outtrue/font-preload-crossorigin": tsx("app/layout.tsx", `
- <link rel="preload" href="/inter.woff2" as="font" type="font/woff2" />
+ <link rel="preload" href="/inter.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />`),

  // Accessibility
  "ff/icon-tooltip": tsx("row-actions.tsx", `
- <Button size="icon" aria-label="Archive"><Archive /></Button>
+ <Tooltip content="Archive">
+   <Button size="icon" aria-label="Archive"><Archive /></Button>
+ </Tooltip>`),

  "ff/balanced-headings": tsx("pricing.tsx", `
- <h1>Pick the plan that fits your team</h1>
+ <h1 className="text-balance">Pick the plan that fits your team</h1>`),
  "ff/pretty-descriptions": tsx("billing.tsx", `
- <p>We’ll email you a receipt on the first day of every month.</p>
+ <p className="text-pretty">We’ll email you a receipt on the first day of every month.</p>`),
  "ff/scroll-fade": tsx("members.tsx", `
- <ul className="max-h-64 overflow-y-auto">{rows}</ul>
+ <ul className="scroll-fade max-h-64 overflow-y-auto">{rows}</ul>`),
  "ff/field-label": tsx("sign-up.tsx", `
- <Input placeholder="Email" />
+ <Input placeholder="you@company.com" aria-label="Email" />`),
  "ff/allow-zoom": tsx("layout.tsx", `
- export const viewport = { width: "device-width", maximumScale: 1 };
+ export const viewport = { width: "device-width" };`),
  "ff/one-primary": tsx("save-bar.tsx", `
- <Button>Cancel</Button>
+ <Button variant="secondary">Cancel</Button>
  <Button>Save</Button>`),
  "ff/screen-height": tsx("checkout.tsx", `
- <main className="flex h-screen flex-col">
+ <main className="flex h-dvh flex-col">`),
  "ff/layers": tsx("toast.tsx", `
- <div className="fixed bottom-4 z-[9999]">
+ <div className="fixed bottom-4 z-(--z-popover)">`),
  "ff/no-emoji-icons": tsx("deploy.tsx", `
- <Button>🚀 Deploy</Button>
+ <Button leadingIcon={Rocket}>Deploy</Button>`),
  "ff/isolate-blends": tsx("cover.tsx", `
- <div className="relative">
+ <div className="relative isolate">
    <h2 className="mix-blend-overlay">Lisbon</h2>`),
  "ff/swap-together": tsx("copy-button.tsx", `
- <AnimatePresence mode="wait">
+ <AnimatePresence mode="popLayout">`),
  "ff/icon-stroke": tsx("toolbar.tsx", `
- <Bell size={16} strokeWidth={2.75} />
+ <Bell size={16} strokeWidth={1.5} />`),

  // Spacing
  "ff/spacing-scale": tsx("plan-card.tsx", `
- <div className="flex gap-[13px] p-[18px]">
+ <div className="flex gap-3 p-4">`),
  "ff/gap-not-margins": tsx("members.tsx", `
- <ul>{people.map((p) => <li key={p.id} className="mb-3">{p.name}</li>)}</ul>
+ <ul className="flex flex-col gap-3">{people.map((p) => <li key={p.id}>{p.name}</li>)}</ul>`),
  "ff/no-negative-margins": tsx("profile.tsx", `
- <h2 className="-mt-8">Ada Moreau</h2>
+ <h2>Ada Moreau</h2>`),
  "ff/no-spacers": tsx("settings.tsx", `
- <Profile />
- <div className="h-8" />
- <Billing />
+ <div className="flex flex-col gap-8">
+   <Profile />
+   <Billing />
+ </div>`),

  // Navigation
  "ff/current-page": tsx("settings-nav.tsx", `
- <Link key={p.href} href={p.href}>{p.label}</Link>
+ <Link key={p.href} href={p.href} aria-current={p.href === path ? "page" : undefined}>{p.label}</Link>`),
  "ff/real-links": tsx("footer.tsx", `
- <a href="#">Privacy</a>
+ <Link href="/privacy">Privacy</Link>`),
  "ff/no-page-reload": tsx("header.tsx", `
- <a href="/pricing">Pricing</a>
+ <Link href="/pricing">Pricing</Link>`),
  "ff/real-back": tsx("invoice.tsx", `
- <Button onClick={() => router.back()}>Back</Button>
+ <Button asChild><Link href="/invoices">Invoices</Link></Button>`),
  "ff/named-menus": tsx("docs-layout.tsx", `
- <nav>
+ <nav aria-label="On this page">`),

  // Loading and speed
  "ff/skeletons": tsx("invoices.tsx", `
- if (!invoices) return <Loader className="animate-spin" />;
+ if (!invoices) return <Skeleton className="h-9 w-full bg-hover" />;`),
  "ff/button-loading": tsx("save.tsx", `
- <Button>{saving && <Loader className="animate-spin" />} Save</Button>
+ <Button loading={saving}>Save</Button>`),
  "ff/image-size": tsx("post.tsx", `
- <img src={post.cover} alt="" />
+ <img src={post.cover} alt="" className="aspect-video w-full" />`),
  "ff/icon-imports": tsx("toolbar.tsx", `
- import * as Icons from "lucide-react";
+ import { Bold, Italic, Link } from "lucide-react";`),

  // Color
  "ff/two-text-colors": tsx("row.tsx", `
- <span className="text-foreground/60">Last edited</span>
+ <span className="text-muted-foreground">Last edited</span>`),
  "ff/focus-ring-room": tsx("files.tsx", `
- <ul className="scroll-fade overflow-y-auto">
+ <ul className="scroll-fade overflow-y-auto p-1">
    {files.map((f) => <li key={f.id}><Button>{f.name}</Button></li>)}
  </ul>`),
  "ff/focus-ring-token": tsx("chip.tsx", `
- "focus-visible:ring-2 focus-visible:ring-blue-500"
+ "focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]"`),
  "ff/accent-token": tsx("switch.tsx", `
- checked && "bg-[#6B97FF]"
+ checked && "bg-[var(--fluid-accent,#6B97FF)]"`),
  "ff/state-fills": tsx("file-row.tsx", `
- <button className="hover:bg-muted">Rename</button>
+ <button className="hover:bg-hover active:bg-active">Rename</button>`),
  "ff/no-shadcn-only-colors": tsx("card.tsx", `
- <div className="bg-primary text-primary-foreground">
+ <div className="bg-foreground text-background">`),
  "outtrue/semantic-tokens-only": tsx("checkbox-group.tsx", `
- "border-neutral-400 dark:border-neutral-500"
+ "border-[color-mix(in_oklab,var(--foreground)_40%,transparent)]"`),
  "outtrue/known-tokens": tsx("divider.tsx", `
- <hr className="border-bordr" />
+ <hr className="border-border" />`),
  "outtrue/dark-variant-matches-theme": tsx("app/globals.css", `
- @custom-variant dark (&:where(.dark, .dark *));
- /* while the theme switches on [data-theme="dark"] */
+ @custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));`),

  // Accessibility
  "outtrue/visible-focus": tsx("tab.tsx", `
- <button className="outline-none">Overview</button>
+ <button className="outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]">Overview</button>`),
  "outtrue/reveal-on-focus": tsx("code-row.tsx", `
- <CopyButton className="opacity-0 group-hover:opacity-100" />
+ <CopyButton className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100" />`),
  "outtrue/no-hidden-focusable": tsx("carousel.tsx", `
- <div aria-hidden={!active}>
-   <a href={slide.href}>{slide.title}</a>
+ <div aria-hidden={!active} inert={!active}>
+   <a href={slide.href}>{slide.title}</a>`),
  "outtrue/min-hit-area": tsx("changelog.tsx", `
- <a href={"#" + id} className="size-4"><LinkIcon /></a>
+ <a href={"#" + id} className="relative size-4 after:absolute after:-inset-1"><LinkIcon /></a>`),
  "outtrue/icon-button-label": tsx("toolbar.tsx", `
- <button onClick={close}><X /></button>
+ <button onClick={close} aria-label="Close"><X /></button>`),
  "outtrue/aria-label-needs-role": tsx("combobox.tsx", `
- <span aria-label={label}>{label}</span>
+ <span>{label}</span>`),
  "outtrue/label-in-name": tsx("save.tsx", `
- <button aria-label="Submit form">Save</button>
+ <button>Save</button>`),
  "outtrue/no-redundant-aria-label": tsx("nav.tsx", `
- <a href="/pricing" aria-label="Pricing">Pricing</a>
+ <a href="/pricing">Pricing</a>`),
  "outtrue/descriptive-link-text": tsx("intro.tsx", `
- Read the motion guide <a href="/docs/motion">here</a>.
+ Read the <a href="/docs/motion">motion guide</a>.`),
  "outtrue/dialog-needs-name": tsx("dialog.tsx", `
- <div role="dialog">
+ <div role="dialog" aria-labelledby="dialog-title">
    <h2 id="dialog-title">Rename project</h2>`),
  "outtrue/image-needs-name": tsx("avatar.tsx", `
- <img src={user.photo} />
+ <img src={user.photo} alt={user.name} />`),
  "outtrue/no-dangling-label": tsx("field.tsx", `
- <label htmlFor="email">Email</label>
- <input id="e-mail" type="email" />
+ <label htmlFor="email">Email</label>
+ <input id="email" type="email" />`),
  "outtrue/no-double-disabled": tsx("button.tsx", `
- <button disabled={busy} aria-disabled={busy}>Save</button>
+ <button disabled={busy}>Save</button>`),
  "outtrue/stable-live-region": tsx("confirmation.tsx", `
- {done && <span role="status">Approved</span>}
+ <span role="status" className="sr-only">{done ? "Approved" : ""}</span>`),
  "outtrue/no-hidden-live-region": tsx("search.tsx", `
- <p role="status" className="hidden">{count} results</p>
+ <p role="status" className="sr-only">{count} results</p>`),
  "outtrue/muted-autoplay": tsx("hero.tsx", `
- <video src="/demo.mp4" autoPlay loop />
+ <video src="/demo.mp4" autoPlay loop muted playsInline />`),
  "outtrue/pausable-video": tsx("hero.tsx", `
- <video src="/demo.mp4" autoPlay loop muted />
+ <video src="/demo.mp4" autoPlay loop muted controls />`),
  "outtrue/reduced-motion-scroll": tsx("toc.tsx", `
- el.scrollIntoView({ behavior: "smooth" });
+ el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });`),

  // Controls
  "outtrue/link-for-navigation": tsx("right-panel.tsx", `
- <Button onClick={() => window.open(GITHUB_URL)}>GitHub</Button>
+ <Button asChild>
+   <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">GitHub</a>
+ </Button>`),
  "outtrue/no-link-in-button-part": tsx("dialog.tsx", `
- <DialogClose asChild><a href="/">Close</a></DialogClose>
+ <DialogClose asChild><Button>Close</Button></DialogClose>`),
  "outtrue/no-disabled-submit": tsx("signup.tsx", `
- <Button type="submit" disabled={!valid}>Create account</Button>
+ <Button type="submit">Create account</Button>`),
  "outtrue/input-autocomplete": tsx("login.tsx", `
- <input type="email" name="email" />
+ <input type="email" name="email" autoComplete="email" />`),
  "outtrue/no-number-input-for-codes": tsx("verify.tsx", `
- <input type="number" name="code" />
+ <input inputMode="numeric" autoComplete="one-time-code" name="code" />`),
  "ff/external-new-tab": tsx("footer.tsx", `
- <a href="https://github.com/acme">GitHub</a>
+ <a href="https://github.com/acme" target="_blank" rel="noopener noreferrer">GitHub</a>`),
  "ff/no-browser-popups": tsx("delete-project.tsx", `
- <Button onClick={() => confirm("Delete it?") && remove()}>Delete</Button>
+ <Button onClick={() => setAsking(true)}>Delete</Button>
+ {asking && <Confirmation title="Delete it?" onApprove={remove} />}`),
  "ff/native-pickers": tsx("role-field.tsx", `
- <select value={role} onChange={(e) => setRole(e.target.value)}>…</select>
+ <Select value={role} onValueChange={setRole}>…</Select>`),
  "ff/touch-fields": tsx("rename-field.tsx", `
- <input className="h-9 text-[13px]" />
+ <input className={cn("h-9", useSize().field)} />`),
  "outtrue/no-paste-block": tsx("password.tsx", `
- <input type="password" onPaste={(e) => e.preventDefault()} />
+ <input type="password" autoComplete="new-password" />`),
  "outtrue/closed-variants": tsx("badge.tsx", `
- variant?: string;
+ variant?: "solid" | "dot" | "ghost";`),
  "outtrue/classname-passthrough": tsx("tag.tsx", `
- function Tag({ className, children }: TagProps) {
-   return <span>{children}</span>;
+ function Tag({ className, children }: TagProps) {
+   return <span className={cn("inline-flex", className)}>{children}</span>;`),
  "ff/use-installed": tsx("save-bar.tsx", `
- <button className="h-9 bg-foreground px-4 text-background">Save</button>
+ <Button variant="primary">Save</Button>`),
  "ff/one-icon-set": tsx("nav.tsx", `
- import { House } from "@phosphor-icons/react";
+ import { House } from "lucide-react";`),
  "ff/one-flavor": tsx("user-menu.tsx", `
- import { Menu } from "@base-ui/react/menu";
+ import { Dropdown } from "@/components/ui/dropdown";`),
  "outtrue/primitive-naming": tsx("components/ui/button-new.tsx", `
- export function ButtonNew() {}
+ export function Button() {}`),

  // Layout and surfaces
  "outtrue/no-squashed-icons": tsx("menu-item.tsx", `
- <span className="flex gap-2"><Folder className="size-4" />{longName}</span>
+ <span className="flex gap-2"><Folder className="size-4 shrink-0" />{longName}</span>`),
  "outtrue/minmax-fr-tracks": tsx("table.tsx", `
- <div className="grid grid-cols-[1fr_auto]">
+ <div className="grid grid-cols-[minmax(0,1fr)_auto]">`),
  "outtrue/overlay-fits-viewport": tsx("dialog.tsx", `
- <div className="fixed top-1/2 left-1/2 -translate-1/2">
+ <div className="fixed top-1/2 left-1/2 max-h-[85dvh] overflow-y-auto -translate-1/2">`),
  "outtrue/contain-overlay-scroll": tsx("dropdown.tsx", `
- <div className="max-h-80 overflow-y-auto">
+ <div className="max-h-80 overflow-y-auto overscroll-contain">`),
  "outtrue/concentric-border-radius": tsx("card.tsx", `
- <div className="rounded-xl p-2"><img className="rounded-xl" /></div>
+ <div className="rounded-xl p-2"><img className="rounded-sm" /></div>`),
  "outtrue/no-dead-variants": tsx("link.tsx", `
- <a href={href} className="disabled:opacity-50">Docs</a>
+ <a href={href} className="aria-disabled:opacity-50">Docs</a>`),
  "outtrue/no-sticky-hover": tsx("tile.tsx", `
- "hover:bg-hover"
+ "[@media(hover:hover)]:hover:bg-hover"`),
  "ff/elevated-panels": tsx("filter-panel.tsx", `
- <div className="absolute top-full bg-card shadow-lg">
+ <Elevated offset={2} className="absolute top-full">`),
  "ff/shape-radius": tsx("plan-card.tsx", `
- <div className="rounded-xl bg-card p-4">
+ <div className={cn("bg-card p-4", useShape().container)}>`),
  "ff/key-cap": tsx("search-hint.tsx", `
- <kbd className="border px-1">⌘K</kbd>
+ <KeyCap>⌘K</KeyCap>`),
  "outtrue/sized-next-image": tsx("gallery.tsx", `
- <Image src={src} alt={alt} fill />
+ <Image src={src} alt={alt} fill sizes="(min-width: 768px) 33vw, 100vw" />`),

  // Motion
  "outtrue/valid-transition-list": tsx("bento-card.tsx", `
- "transition-[shadow,border-color]"
+ "transition-[box-shadow,border-color]"`),
  "outtrue/transition-covers-change": tsx("thumb.tsx", `
- <div className={cn("transition-colors", pressed && "scale-95")} />
+ <div className={cn("transition-[color,transform]", pressed && "scale-95")} />`),
  "outtrue/no-transition-all": tsx("row.tsx", `
- "transition-all duration-150"
+ "transition-colors duration-150"`),
  "outtrue/inert-when-invisible": tsx("toolbar.tsx", `
- <motion.button animate={{ opacity: open ? 1 : 0 }}>Edit</motion.button>
+ <motion.button animate={{ opacity: open ? 1 : 0 }} inert={!open}>Edit</motion.button>`),
  "outtrue/no-press-when-disabled": tsx("button.tsx", `
- <motion.button whileTap={{ scale: 0.97 }} disabled={busy} />
+ <motion.button whileTap={busy ? undefined : { scale: 0.97 }} disabled={busy} />`),
  "outtrue/unique-layout-id": tsx("tabs.tsx", `
- {tabs.map((t) => <motion.span layoutId="pill" key={t.id} />)}
+ {tabs.map((t) => t.id === active && <motion.span layoutId={id + "-pill"} key={t.id} />)}`),
  "outtrue/origin-from-trigger": tsx("popover.tsx", `
- <motion.div initial={{ scale: 0.96 }} className="origin-center" />
+ <motion.div initial={{ scale: 0.96 }} className="origin-(--transform-origin)" />`),
  "outtrue/reduced-motion-guard": tsx("reveal.tsx", `
- <motion.div initial={{ y: 12 }} animate={{ y: 0 }} />
+ <motion.div initial={{ y: reduceMotion ? 0 : 12 }} animate={{ y: 0 }} />`),
  "ff/spring-tokens": tsx("side-panel.tsx", `
- <motion.aside animate={{ x: 0 }} transition={{ duration: 0.3 }} />
+ <motion.aside animate={{ x: 0 }} transition={spring.slow} />`),
  "ff/one-hover": tsx("file-list.tsx", `
- <ul>
-   {files.map((f) => <li key={f.id} className="hover:bg-hover">{f.name}</li>)}
+ <ul ref={ref} {...hover.handlers} className="relative">
+   <FluidHoverHighlight hover={hover} />
+   {files.map((f, i) => <Row key={f.id} index={i} registerItem={hover.registerItem} {...f} />)}
  </ul>`),
  "ff/page-reveals": tsx("app/page.tsx", `
- <main>
-   <motion.section initial={{ opacity: 0 }} whileInView={{ opacity: 1 }}>
+ <main className="reveal-landing">
+   <section>`),
  "ff/no-auto-size": tsx("details.tsx", `
- <motion.div animate={{ height: open ? "auto" : 0 }}>
-   {children}
+ <motion.div animate={{ height: open ? contentHeight : 0 }}>
+   <div ref={contentRef}>{children}</div>`),
  "ff/one-motion": tsx("toast.tsx", `
- import { motion } from "framer-motion";
+ import { motion } from "motion/react";`),
  "ff/no-slow-selectors": tsx("toolbar.tsx", `
- <div className="has-[[data-state=open]]:bg-hover">
+ <div data-open={open || undefined} className="data-open:bg-hover">`),
  "outtrue/touch-action-on-drag": tsx("slider.tsx", `
- <motion.div drag="x" />
+ <motion.div drag="x" className="touch-pan-y" />`),
  "outtrue/lazy-motion-features": tsx("app/layout.tsx", `
- <LazyMotion features={domAnimation}>
+ <LazyMotion features={domMax}>
    {/* pages use layout and drag */}`),
  "outtrue/no-measure-on-animated": tsx("accordion.tsx", `
- <motion.div ref={ref} animate={{ height: ref.current?.offsetHeight }} />
+ <motion.div animate={{ height: measured }}><div ref={ref}>{children}</div></motion.div>`),
  "outtrue/no-theme-switch-transition": tsx("theme-toggle.tsx", `
- document.documentElement.classList.toggle("dark");
+ disableTransitions(() => document.documentElement.classList.toggle("dark"));`),

  // React
  "react-hooks/rules-of-hooks": tsx("panel.tsx", `
- if (open) { const [tab, setTab] = useState("a"); }
+ const [tab, setTab] = useState("a");`),
  "react-hooks/exhaustive-deps": tsx("search.tsx", `
- useEffect(() => { fetchResults(query); }, []);
+ useEffect(() => { fetchResults(query); }, [query]);`),
  "react-hooks/static-components": tsx("list.tsx", `
- function List() { const Row = () => <li />; return <Row />; }
+ const Row = () => <li />;
+ function List() { return <Row />; }`),
  "react-hooks/purity": tsx("calendar.tsx", `
- const today = new Date();
+ const today = useToday();`),
  "react-hooks/immutability": tsx("table.tsx", `
- rows.sort(byName); setRows(rows);
+ setRows([...rows].sort(byName));`),
  "react-hooks/globals": tsx("counter.tsx", `
- function Item() { renders++; return <li />; }
+ function Item() { useEffect(() => { renders++; }); return <li />; }`),
  "react-hooks/refs": tsx("field.tsx", `
- return <p>{inputRef.current?.value}</p>;
+ return <p>{value}</p>;`),
  "react-hooks/set-state-in-effect": tsx("filter.tsx", `
- useEffect(() => { setVisible(items.filter(match)); }, [items]);
+ const visible = items.filter(match);`),
  "react-hooks/set-state-in-render": tsx("pager.tsx", `
- if (page > last) setPage(last);
+ const shown = Math.min(page, last);`),
  "react-hooks/use-memo": tsx("chart.tsx", `
- useMemo(() => { track("render"); }, []);
+ const points = useMemo(() => toPoints(data), [data]);`),
  "react-hooks/preserve-manual-memoization": tsx("grid.tsx", `
- const cols = useMemo(() => build(props), [props.width]);
+ const cols = useMemo(() => build(props), [props]);`),
  "react-hooks/incompatible-library": tsx("data-table.tsx", `
- const table = useReactTable(options); // memoized as if it were plain data
+ const table = useReactTable(options); // eslint-disable-line react-hooks/incompatible-library -- TanStack returns a mutable instance`),
  "react-hooks/error-boundaries": tsx("preview.tsx", `
- try { return <Demo />; } catch { return <Fallback />; }
+ <ErrorBoundary fallback={<Fallback />}><Demo /></ErrorBoundary>`),
  "react-hooks/unsupported-syntax": tsx("format.tsx", `
- with (options) { return label; }
+ return options.label;`),
  "react-hooks/config": tsx("next.config.ts", `
- reactCompiler: { compilationMode: "anotated" }
+ reactCompiler: { compilationMode: "annotation" }`),
  "react-hooks/gating": tsx("next.config.ts", `
- reactCompiler: { gating: { source: "flags" } }
+ reactCompiler: { gating: { source: "flags", importSpecifierName: "isCompilerOn" } }`),

  // Next.js
  "@next/next/no-img-element": tsx("logo.tsx", `
- <img src="/logo.png" alt="Acme" />
+ <Image src="/logo.png" alt="Acme" width={96} height={24} />`),
  "@next/next/google-font-display": tsx("app/layout.tsx", `
- <link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet" />
+ <link href="https://fonts.googleapis.com/css2?family=Inter&display=swap" rel="stylesheet" />`),
  "@next/next/google-font-preconnect": tsx("app/layout.tsx", `
- <link href="https://fonts.gstatic.com" />
+ <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />`),
  "@next/next/no-page-custom-font": tsx("pages/pricing.tsx", `
- <Head><link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet" /></Head>
+ const inter = Inter({ subsets: ["latin"] }); // in the root layout`),
  "@next/next/no-css-tags": tsx("app/layout.tsx", `
- <link rel="stylesheet" href="/styles.css" />
+ import "./globals.css";`),
  "@next/next/no-sync-scripts": tsx("app/layout.tsx", `
- <script src="https://example.com/widget.js" />
+ <Script src="https://example.com/widget.js" strategy="lazyOnload" />`),
  "@next/next/inline-script-id": tsx("app/layout.tsx", `
- <Script>{"window.ready = true"}</Script>
+ <Script id="ready">{"window.ready = true"}</Script>`),
  "@next/next/next-script-for-ga": tsx("app/layout.tsx", `
- <script async src="https://www.googletagmanager.com/gtag/js?id=G-1" />
+ <Script src="https://www.googletagmanager.com/gtag/js?id=G-1" strategy="afterInteractive" />`),
  "@next/next/no-before-interactive-script-outside-document": tsx("pages/index.tsx", `
- <Script src="/consent.js" strategy="beforeInteractive" />
+ <Script src="/consent.js" strategy="afterInteractive" />`),
  "@next/next/no-script-component-in-head": tsx("pages/index.tsx", `
- <Head><Script src="/a.js" /></Head>
+ <Script src="/a.js" />`),
  "@next/next/no-unwanted-polyfillio": tsx("app/layout.tsx", `
- <Script src="https://polyfill.io/v3/polyfill.min.js" />
+ {/* Next ships the polyfills it needs */}`),
  "@next/next/no-html-link-for-pages": tsx("nav.tsx", `
- <a href="/docs">Docs</a>
+ <Link href="/docs">Docs</Link>`),
  "@next/next/no-async-client-component": tsx("stats.tsx", `
- "use client";
- export default async function Stats() {}
+ export default async function Stats() {}`),
  "@next/next/no-head-element": tsx("pages/about.tsx", `
- <head><title>About</title></head>
+ <Head><title>About</title></Head>`),
  "@next/next/no-typos": tsx("pages/post.tsx", `
- export async function getStaticprops() {}
+ export async function getStaticProps() {}`),
  "@next/next/no-assign-module-variable": tsx("lib/load.ts", `
- let module = await import("./data");
+ const data = await import("./data");`),
  "@next/next/no-document-import-in-page": tsx("pages/index.tsx", `
- import Document from "next/document";
+ import Head from "next/head";`),
  "@next/next/no-duplicate-head": tsx("pages/_document.tsx", `
- <Head /><Head />
+ <Head />`),
  "@next/next/no-head-import-in-document": tsx("pages/_document.tsx", `
- import Head from "next/head";
+ import { Head } from "next/document";`),
  "@next/next/no-styled-jsx-in-document": tsx("pages/_document.tsx", `
- <style jsx>{"body { margin: 0 }"}</style>
+ {/* global styles live in globals.css */}`),
  "@next/next/no-title-in-document-head": tsx("pages/_document.tsx", `
- <Head><title>Acme</title></Head>
+ <Head />`),

  // Code
  "outtrue/disable-needs-reason": tsx("file-thumbnail.tsx", `
- {/* eslint-disable-next-line @next/next/no-img-element */}
+ {/* eslint-disable-next-line @next/next/no-img-element -- a blob: URL, which next/image can't take */}`),
  "@typescript-eslint/no-unused-vars": tsx("chip.tsx", `
- import { useMemo, useState } from "react";
+ import { useState } from "react";`),
  "@typescript-eslint/no-explicit-any": tsx("api.ts", `
- function parse(row: any) {}
+ function parse(row: unknown) {}`),
  "@typescript-eslint/ban-ts-comment": tsx("legacy.ts", `
- // @ts-ignore
+ // @ts-expect-error: the vendor types miss the second argument`),
  "@typescript-eslint/no-unused-expressions": tsx("menu.tsx", `
- open && close;
+ if (open) close();`),
  "@typescript-eslint/no-require-imports": tsx("config.ts", `
- const path = require("node:path");
+ import path from "node:path";`),
  "@typescript-eslint/no-empty-object-type": tsx("types.ts", `
- type Props = {};
+ type Props = Record<string, never>;`),
  "@typescript-eslint/no-unsafe-function-type": tsx("events.ts", `
- onChange: Function;
+ onChange: (value: string) => void;`),
  "@typescript-eslint/no-wrapper-object-types": tsx("types.ts", `
- label: String;
+ label: string;`),
  "@typescript-eslint/no-array-constructor": tsx("grid.ts", `
- const cells = new Array(0, 1, 2);
+ const cells = [0, 1, 2];`),
  "@typescript-eslint/no-non-null-asserted-optional-chain": tsx("user.ts", `
- const name = user?.profile!.name;
+ const name = user?.profile?.name;`),
  "@typescript-eslint/no-extra-non-null-assertion": tsx("ref.ts", `
- ref.current!!.focus();
+ ref.current!.focus();`),
  "@typescript-eslint/no-duplicate-enum-values": tsx("status.ts", `
- enum Status { Open = 1, Active = 1 }
+ enum Status { Open = 1, Active = 2 }`),
  "@typescript-eslint/no-misused-new": tsx("types.ts", `
- interface Point { new (): Point }
+ class Point { constructor() {} }`),
  "@typescript-eslint/no-namespace": tsx("utils.ts", `
- namespace Format { export const date = () => {}; }
+ export const formatDate = () => {};`),
  "@typescript-eslint/prefer-namespace-keyword": tsx("globals.d.ts", `
- declare module Analytics { const id: string; }
+ declare namespace Analytics { const id: string; }`),
  "@typescript-eslint/no-this-alias": tsx("timer.ts", `
- const self = this; setTimeout(function () { self.tick(); });
+ setTimeout(() => this.tick());`),
  "@typescript-eslint/no-unnecessary-type-constraint": tsx("list.ts", `
- function first<T extends unknown>(items: T[]) {}
+ function first<T>(items: T[]) {}`),
  "@typescript-eslint/no-unsafe-declaration-merging": tsx("store.ts", `
- interface Store { size: number }
- class Store {}
+ class Store { size = 0 }`),
  "@typescript-eslint/prefer-as-const": tsx("sizes.ts", `
- const size: "compact" = "compact";
+ const size = "compact" as const;`),
  "@typescript-eslint/triple-slash-reference": tsx("env.ts", `
- /// <reference types="node" />
+ import type { Buffer } from "node:buffer";`),

  // Next (not on yet)
  "outtrue/layout-only-classname": tsx("pricing.tsx", `
- <Button className="bg-foreground text-background h-10">Upgrade</Button>
+ <Button variant="primary" className="mt-4">Upgrade</Button>`),
  "outtrue/no-reach-in-selectors": tsx("toolbar.tsx", `
- <Button className="[&_svg]:size-3">Share</Button>
+ <Button size="compact">Share</Button>`),
  "outtrue/no-theme-overrides": tsx("dialog.tsx", `
- "bg-black/50 dark:bg-black/80"
+ "bg-(--scrim)"`),
  "outtrue/text-contrast": tsx("tag.tsx", `
- <span className="bg-blue-500 text-background">New</span>
+ <span className="bg-foreground text-background">New</span>`),
  "outtrue/wrapped-libraries": tsx("app/table/page.tsx", `
- import * as Checkbox from "@radix-ui/react-checkbox";
+ import { Checkbox } from "@/components/ui/checkbox";`),
};
