/* eslint-disable no-restricted-syntax -- the cases quote the very classes the checks ban */
/**
 * @fluid/guardrails, the lint config that installs into other projects.
 * Run here the way a project runs it: each of its own rules catches the drift
 * and passes the fix, and every file the registry installs passes the whole
 * config, so a new app never opens with errors in code nobody wrote.
 */
import { afterAll, describe, expect, it } from "vitest";
import { ESLint, Linter } from "eslint";
import tsParser from "@typescript-eslint/parser";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { checks, outtrueRules, projectRules } from "@/registry/default/guardrails/checks.mjs";
import { files as LINTED, ignores, layoutOnly } from "@/registry/default/guardrails/plugin.mjs";
import guardrails from "@/registry/default/guardrails/index.mjs";
import { STARTER_DEFAULTS } from "@/lib/starter/settings";
import { setupFiles, starterFiles } from "@/lib/starter/install";
import { getAllPresetComponents } from "@/lib/preset/codec";
import { PRESET_GENERATORS } from "@/lib/preset/generators";
import "@/lib/preset/components";

const root = new URL("..", import.meta.url).pathname;

const config = [
  {
    files: ["**/*.tsx"],
    languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
    // Shipped files disable rules of this repo that the config doesn't carry.
    linterOptions: { reportUnusedDisableDirectives: "off" },
  },
  ...guardrails,
] as Linter.Config[];

const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: config });

async function ids(code: string, filePath = "app/page.tsx") {
  // null: the file is ignored by the config.
  const [result] = await eslint.lintText(code, { filePath: join(root, filePath) });
  // Other ids are disable comments for plugins this config doesn't load.
  return (result?.messages ?? [])
    .filter((m) => m.fatal || /^(ff|outtrue)\//.test(m.ruleId ?? ""))
    .map((m) => m.ruleId ?? `parse: ${m.message}`);
}

/** Puts the guardrails in a project where the registry puts them. */
function install(dir: string) {
  cpSync(join(root, "registry/default/guardrails"), join(dir, "fluid-guardrails"), { recursive: true });
  symlinkSync(join(root, "node_modules"), join(dir, "node_modules"));
}

/** What Oxlint reports in a project with the guardrails installed, by file.
 *  `cwd` is the folder it runs from. */
function oxlint(dir: string, cwd = dir): Record<string, string[]> {
  // Oxlint follows the link, so node_modules has to be named.
  writeFileSync(join(dir, ".oxlintrc.json"), JSON.stringify({ extends: ["./fluid-guardrails/oxlint.json"], ignorePatterns: ["node_modules"] }));
  let out: string;
  try {
    out = execFileSync("node", [join(root, "node_modules/oxlint/bin/oxlint"), "-f", "json", "-c", join(dir, ".oxlintrc.json"), dir], { cwd, encoding: "utf8", maxBuffer: 1 << 26, stdio: "pipe" });
  } catch (e) {
    // Exit code 1 is "found something"; the report is still on stdout.
    out = (e as { stdout: string }).stdout;
  }
  const report = JSON.parse(out) as { diagnostics: { code?: string; message: string; filename: string }[]; number_of_files: number };
  expect(report.number_of_files).toBeGreaterThan(0);
  const found: Record<string, string[]> = {};
  for (const d of report.diagnostics) {
    // "ff(one-hover)" is ESLint's "ff/one-hover"; a parse error has no code.
    const id = d.code ? d.code.replace(/^(.+)\((.+)\)$/, "$1/$2") : `parse: ${d.message}`;
    if (/^(ff|outtrue)\/|^parse/.test(id)) (found[relative(dir, resolve(cwd, d.filename))] ??= []).push(id);
  }
  return found;
}

/** confirm() as the project's own, whichever way the file got the name. */
const OWN_CONFIRM = [
  "const confirm = useConfirm();",
  'import { confirm } from "@/lib/dialogs";',
  'import confirm from "@/lib/dialogs";',
  "const { ask: confirm } = useDialogs();",
  "const { confirm } = useDialogs();",
  "const [confirm] = useDialogs();",
  "async function confirm(options) { return open(options); }",
].map((own) => `${own}\nexport default () => <Button onClick={() => confirm({ title: "Delete?" })} />;`);

/** Per rule: what it reports, and what it lets through. */
const CASES: Record<string, { bad: string[]; good: string[] }> = {
  "ff/type-styles": { bad: ['<p className="text-sm" />'], good: ['<p className={typeClass("body")} />'] },
  "ff/three-weights": {
    bad: ['<p className="font-medium" />'],
    good: ['<p style={{ fontVariationSettings: fontWeights.semibold }} />'],
  },
  "ff/no-case-or-tracking": {
    bad: ['<p className="uppercase" />', '<p className="tracking-wide" />'],
    good: ['<p className="tracking-normal" />'],
  },
  "ff/two-text-colors": {
    bad: ['<p className="text-foreground/60" />', '<span className="text-blue-500" />'],
    good: ['<p className="text-muted-foreground" />', '<CheckIcon className="text-green-500" />', '<p className="text-destructive" />'],
  },
  "ff/focus-ring-room": {
    bad: [
      '<ul className="scroll-fade overflow-y-auto"><li><button type="button">A</button></li></ul>',
      // The top and bottom rows still lose theirs.
      '<div className="scroll-fade overflow-y-auto px-4">{files.map((f) => <Button key={f}>{f}</Button>)}</div>',
      '<div role="listbox" className={cn("overflow-hidden p-0.5", x)}><a href={url}>A</a></div>',
    ],
    good: [
      '<ul className="scroll-fade overflow-y-auto p-1"><li><button type="button">A</button></li></ul>',
      '<div className={cn("scroll-fade overflow-y-auto px-4", "py-2")}>{files.map((f) => <Button key={f}>{f}</Button>)}</div>',
      '<ul className="overflow-hidden"><li><button type="button" className="focus-visible:ring-inset">A</button></li></ul>',
      '<ul className="scroll-fade overflow-y-auto"><li>Only text</li></ul>',
      '<ul className="flex flex-col"><li><button type="button">A</button></li></ul>',
    ],
  },
  "ff/focus-ring-token": {
    bad: ['<a className="focus-visible:ring-blue-500" />'],
    good: ['<a className="focus-visible:ring-[color:var(--focus-ring,#6B97FF)]" />'],
  },
  "ff/component-type-size": { bad: ['<Button className="text-[13px]" />'], good: ['<Button size="compact" />'] },
  "ff/accent-token": {
    bad: ['<i className="bg-[#6B97FF]" />', '<i style={{ color: "#6b97ff" }} />'],
    good: ['<i className="bg-[var(--fluid-accent,#6B97FF)]" />', '<html style={{ "--fluid-accent": "#6B97FF" }} />'],
  },
  "ff/spring-tokens": {
    bad: [
      "<motion.div transition={{ duration: 0.3 }} />",
      '<motion.div transition={{ type: "spring", stiffness: 300 }} />',
      "<motion.div exit={{ opacity: 0, transition: { duration: 0.1 } }} />",
    ],
    good: [
      "<motion.div transition={spring.fast} />",
      "<motion.div transition={{ duration: 0 }} />",
      "<motion.div transition={{ duration: 1.2, repeat: Infinity }} />",
      "<motion.div transition={{ duration: spring.fast.duration }} />",
    ],
  },
  "ff/one-hover": {
    bad: [
      '<ul>{xs.map((x) => <li key={x} className="hover:bg-hover" />)}</ul>',
      '<ul>{xs.map((x) => { return <a key={x} className={cn("p-2", "hover:bg-hover")} />; })}</ul>',
      '<ul>{xs.map((x) => <li key={x}><button className="hover:bg-hover" /></li>)}</ul>',
    ],
    good: ['<ul>{xs.map((x) => <li key={x} className="p-2" />)}</ul>', '<button className="hover:bg-hover" />'],
  },
  "ff/state-fills": {
    bad: ['<a className="hover:bg-muted" />', '<a className="hover:bg-black/5" />', '<a className="active:bg-zinc-200" />'],
    good: ['<a className="hover:bg-hover active:bg-active" />', '<a className="hover:bg-primary/90" />'],
  },
  "ff/elevated-panels": { bad: ['<div className="shadow-lg" />'], good: ['<div className="shadow-none" />', '<Elevated offset={2} />'] },
  "ff/key-cap": { bad: ["<kbd>K</kbd>"], good: ["<KeyCap>K</KeyCap>"] },
  "ff/page-reveals": { bad: ["<motion.div whileInView={{ opacity: 1 }} />"], good: ['<main className="reveal-landing" />'] },
  "ff/icon-tooltip": {
    bad: ['<Button size="icon" aria-label="Edit"><Pencil /></Button>', '<div><Button size="icon-compact" aria-label="Edit" /></div>'],
    good: [
      '<Tooltip content="Edit"><Button size="icon" aria-label="Edit"><Pencil /></Button></Tooltip>',
      '<Tooltip content="More"><DropdownTrigger render={<Button size="icon" aria-label="More" />} /></Tooltip>',
      "<Button>Edit</Button>",
    ],
  },
  "ff/external-new-tab": {
    bad: [
      '<a href="https://github.com">GitHub</a>',
      '<Link href="http://example.com">Site</Link>',
      '<a href={"//example.com"}>Site</a>',
      "<a href={`https://x.com/${name}`}>X</a>",
      '<a href="https://github.com" target="_self">GitHub</a>',
      '<Card href="https://github.com" />',
    ],
    good: [
      '<a href="https://github.com" target="_blank" rel="noopener noreferrer">GitHub</a>',
      '<Link href="/pricing">Pricing</Link>',
      '<Card href="https://github.com" external />',
      '<a href="#top">Top</a>',
      '<a href="mailto:hi@example.com">Email</a>',
      '<a href="https://github.com" target={external ? "_blank" : undefined}>GitHub</a>',
      '<link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />',
    ],
  },
  "ff/no-browser-popups": {
    bad: [
      '<Button onClick={() => confirm("Sure?")} />',
      "<Button onClick={() => window.alert(message)} />",
      '<button title="Edit" />',
      '<Button title="Edit" />',
    ],
    good: [
      '<iframe title="Map" />', '<Confirmation title="Sure?" />', "<Button onClick={() => confirm()} />", "<Button onClick={() => api.confirm(id)} />"],
  },
  "ff/native-pickers": {
    bad: ["<select><option>One</option></select>", '<input type="date" />', '<Input type={"date"} />'],
    good: ["<Select items={items} />", '<input type="text" />', "<DatePicker />", '<input type={type} />'],
  },
  "ff/no-auto-size": {
    bad: ['<motion.div animate={{ height: "auto" }} />', '<motion.div animate={{ height: open ? "auto" : 0 }} />'],
    good: ["<motion.div animate={{ height: h }} />", '<motion.div initial={{ height: open ? "auto" : 0 }} animate={{ height: h }} />', '<div style={{ height: "auto" }} />'],
  },
  "ff/one-motion": { bad: [], good: ["<i />"] },
  "ff/no-slow-selectors": {
    bad: [
      '<div className="has-[[data-state=open]]:bg-hover" />',
      '<div className="has-[:hover]:bg-hover" />',
      '<div className="has-data-popup-open:bg-hover" />',
      '<div className="group-has-[a]:p-2" />',
      '<div className="[&>*+*]:mt-2" />',
      '<div className="[&_h2+*]:mt-2" />',
    ],
    good: [
      '<div className="data-open:bg-hover" />',
      '<div className="[&>*:not(:first-child)]:mt-2" />',
      '<label className="has-[:checked]:bg-active" />',
      '<div className="group-data-open:p-2" />',
    ],
  },
  "ff/shape-radius": {
    bad: [
      '<div className="rounded-lg" />',
      '<div className={cn("rounded-t-xl", x)} />',
      '<div className="focus:rounded-md" />',
    ],
    good: [
      "<div className={shape.container} />",
      '<div className="rounded-full rounded-[3px]" />',
      '<div className={cn(sharp ? "rounded-[1px]" : "rounded-xl")} />',
      '<div className={cn({ pill: "rounded-full", rounded: "rounded-md", sharp: "rounded-[1px]" }[shape.variant])} />',
    ],
  },
  "ff/touch-fields": {
    bad: ['<input className="text-[13px]" />',
      '<select className="text-body" />',
      '<input className="max-sm:p-2 text-caption" />',
      '<textarea className={cn("p-2", typeClass("body"))} />'],
    good: [
      '<input className={cn("text-[13px]", fieldTouchClass)} />',
      '<input className={cn(typeClass("body"), fieldTouchClass)} />',
      '<input className="text-[13px] pointer-coarse:text-[16px]" />',
      '<input className="text-[16px]" />',
    ],
  },
  "ff/spacing-scale": {
    bad: ['<div className="gap-7" />', '<div className="p-[13px]" />', '<div className={cn("sm:mt-9", x)} />', '<div className="px-[1.1rem]" />', '<div className="py-1.25" />'],
    good: [
      '<div className="gap-2.5 p-3.5 py-5 mt-auto mb-0" />',
      '<div className="gap-10 py-28 p-[14px] mt-px" />',
      '<input className="pl-9 pr-[54px] text-[16px]" />',
      '<div className="py-[calc(0.5rem-1px)] p-(--inset)" />',
      '<div className="top-[13px] h-7 w-[13px]" />',
    ],
  },
  "ff/gap-not-margins": {
    bad: ['<div className="space-y-4" />', '<div className="flex -space-x-2 sm:space-x-3" />', '<ul>{xs.map((x) => <li key={x} className="mb-3" />)}</ul>'],
    good: ['<div className="flex flex-col gap-4" />', '<ul>{xs.map((x) => <li key={x} className="p-2 ml-auto" />)}</ul>', '<p className="mt-2" />'],
  },
  "ff/no-negative-margins": {
    bad: ['<div className="-mt-8" />', '<div className="sm:-ml-[22px]" />', '<div className="-mx-6 px-4" />'],
    good: ['<div className="-mx-3 -mt-px -ml-[5px]" />', '<div className="-mx-6 flex px-6" />', '<div className="pt-[0.25em] -mt-[0.25em]" />', '<div className="mt-8" />'],
  },
  "ff/no-spacers": {
    bad: ['<div className="h-8" />', '<div className="h-4 w-full"></div>', "<p>One<br /><br />Two</p>", "<p>One<br />\n<br />Two</p>"],
    good: ['<div className="h-px bg-border" />', '<div className="h-8" ref={ref} />', '<div className="h-8">Text</div>', "<p>One<br />Two</p>"],
  },
  "ff/current-page": {
    bad: [
      '<nav aria-label="Main">{xs.map((x) => <a key={x} href={x}>{x}</a>)}</nav>',
      '<nav aria-label="Main"><ul>{xs.map((x) => <li key={x}><Link href={x}>{x}</Link></li>)}</ul></nav>',
      "<SidebarMenu>{xs.map((x) => <SidebarMenuItem key={x}><SidebarMenuButton href={x}>{x}</SidebarMenuButton></SidebarMenuItem>)}</SidebarMenu>",
    ],
    good: [
      '<nav aria-label="Main">{xs.map((x) => <a key={x} href={x} aria-current={x === path ? "page" : undefined}>{x}</a>)}</nav>',
      '<nav aria-label="Main">{xs.map((x) => <NavItem key={x} href={x} />)}</nav>',
      '<footer><nav aria-label="Legal">{xs.map((x) => <a key={x} href={x}>{x}</a>)}</nav></footer>',
      "<SidebarMenu>{xs.map((x) => <SidebarMenuItem key={x}><SidebarMenuButton href={x} isActive={x === path}>{x}</SidebarMenuButton></SidebarMenuItem>)}</SidebarMenu>",
    ],
  },
  "ff/real-links": {
    bad: ['<a href="#">Privacy</a>', '<Link href="">Privacy</Link>', '<a href={"#"}>Privacy</a>', '<a href="javascript:void(0)">Privacy</a>'],
    good: ['<a href="#pricing">Pricing</a>', '<Link href="/privacy">Privacy</Link>', "<a href={`#${id}`}>Privacy</a>"],
  },
  "ff/no-page-reload": {
    bad: [
      '<a href="/pricing">Pricing</a>',
      '<a href={"/pricing"}>Pricing</a>',
      '<a href={user ? "/home" : "/login"}>Start</a>',
      '<a href={back ?? "/home"}>Back</a>',
      '<a href="/go?to=example.com">Go</a>',
      "<ul>{xs.map((x) => <li key={x}><a href=\"/pricing\">Pricing</a></li>)}</ul>",
      "<a href={`/posts/${id}`}>Post</a>",
      "<a href={`/posts/${id}/edit`}>Edit</a>",
      "<Button onClick={() => { window.location.href = `/posts/${id}`; }} />",
      '<Button onClick={() => { window.location.href = "/login"; }} />',
      '<Button onClick={() => location.assign("/login")} />',
    ],
    good: [
      '<Link href="/pricing">Pricing</Link>',
      '<a href="/terms.pdf">Terms</a>',
      '<a href="/api/export">Export</a>',
      "<a href={`/api/${id}`}>Export</a>",
      "<a href={`/files/${name}.pdf`}>Terms</a>",
      '<a href="/terms.pdf#page=2">Terms</a>',
      '<a href="/terms.pdf?v=3">Terms</a>',
      "<a href={`/terms.pdf#page=${page}`}>Terms</a>",
      "<a href={`/files/${name}.pdf?v=3`}>Terms</a>",
      '<a href={CDN + "/files"}>Files</a>',
      '<a href={withBase("/files")}>Files</a>',
      '<a href={path === "/files" ? url : other}>Files</a>',
      "<a href={`${CDN}/files`}>Files</a>",
      '<a href="/pricing" target="_blank" rel="noopener">Pricing</a>',
      "<Button onClick={() => location.reload()} />",
      '<Button onClick={() => { window.location.href = checkoutUrl; }} />',
    ],
  },
  "ff/real-back": {
    bad: ["<Button onClick={() => router.back()}>Back</Button>", "<Button onClick={() => window.history.back()}>Back</Button>", "<Button onClick={() => navigate(-1)}>Back</Button>"],
    good: ['<Link href="/invoices">Invoices</Link>', '<Button onClick={() => navigate("/invoices")} />', "<Button onClick={() => carousel.back()} />"],
  },
  "ff/named-menus": {
    bad: ["<nav />", '<nav className="p-2"><NavItem /></nav>'],
    good: ['<nav aria-label="Main" />', "<nav aria-labelledby={id} />", "<nav {...props} />"],
  },
  "ff/skeletons": {
    bad: ['<Loader className="animate-spin" />', "<Spinner />", "<p>Loading…</p>", "<div>Loading invoices...</div>"],
    good: ['<Skeleton className="h-9 bg-hover" />', "<p>Loading dock, door 4</p>", '<span className="sr-only">Loading…</span>', "<Button loading>Loading</Button>"],
  },
  "ff/button-loading": {
    bad: ['<Button><Loader className="animate-spin" /> Save</Button>', "<Button>{saving ? <Spinner /> : null} Save</Button>"],
    good: ["<Button loading={saving}>Save</Button>", "<Button><Check /> Save</Button>"],
  },
  "ff/image-size": {
    bad: ['<img src="/a.png" alt="" />', '<img src="/a.png" alt="" className="w-full rounded-full" />'],
    good: [
      '<img src="/a.png" alt="" width={20} height={20} />',
      '<img src="/a.png" alt="" className="aspect-video w-full" />',
      '<img src="/a.png" alt="" className={cn("size-10", x)} />',
      "<img {...props} />",
      '<Image src={photo} alt="" />',
    ],
  },
  "ff/scroll-fade": {
    bad: [
      '<ul className="max-h-64 overflow-y-auto"><li>A</li></ul>',
      '<div role="listbox" className={cn("overflow-auto", x)} />',
      '<div className="overflow-x-auto">{tabs.map((t) => <Tab key={t} />)}</div>',
      '<ScrollArea className="h-64"><div>{rows.map((r) => <Row key={r} />)}</div></ScrollArea>',
      '<div className="h-8 w-full bg-gradient-to-t from-background to-transparent" />',
      '<div className={cn("bg-linear-to-r from-transparent to-white dark:to-black", x)} />',
    ],
    good: [
      '<ul className="scroll-fade max-h-64 overflow-y-auto"><li>A</li></ul>',
      '<ul className="overflow-hidden"><li>A</li></ul>',
      '<main className="overflow-y-auto"><section>{rows.map((r) => <Row key={r} />)}</section></main>',
      '<div className={cn("overflow-x-auto", "scroll-fade-x")}>{tabs.map((t) => <Tab key={t} />)}</div>',
      '<ScrollArea viewportClassName="scroll-fade"><div>{rows.map((r) => <Row key={r} />)}</div></ScrollArea>',
      '<ScrollArea orientation="both">{rows.map((r) => <Row key={r} />)}</ScrollArea>',
      '<ScrollArea viewportClassName={viewport}>{rows.map((r) => <Row key={r} />)}</ScrollArea>',
      '<ScrollArea><p>One long note</p></ScrollArea>',
      '<div className="scroll-fade overflow-y-auto" />',
      '<div className="bg-linear-to-t from-black/60 to-transparent" />',
      '<div className="bg-gradient-to-t from-muted-foreground/70 to-transparent" />',
    ],
  },
  "ff/field-label": {
    bad: ['<input placeholder="Email" />', '<Input type="email" placeholder="Email" />', '<div><Textarea placeholder="Notes" /></div>'],
    good: [
      '<Input placeholder="you@company.com" aria-label="Email" />',
      '<Input id="email" placeholder="you@company.com" />',
      '<label>Email <input placeholder="you@company.com" /></label>',
      '<Field label="Email"><Input placeholder="you@company.com" /></Field>',
      '<Input placeholder="Email" {...props} />',
    ],
  },
  "ff/allow-zoom": {
    bad: ["<App viewport={{ userScalable: false }} />", "<App viewport={{ maximumScale: 1 }} />", '<meta name="viewport" content="width=device-width, maximum-scale=1" />'],
    good: ["<App viewport={{ initialScale: 1, maximumScale: 5 }} />", '<meta name="viewport" content="width=device-width, initial-scale=1" />'],
  },
  "ff/one-primary": {
    bad: [
      "<div><Button>Cancel</Button><Button>Save</Button></div>",
      '<div><Button variant="primary">Cancel</Button> <Button>Save</Button></div>',
      "<div>\n  <Button>Cancel</Button>\n  <Button>Save</Button>\n</div>",
    ],
    good: [
      '<div><Button variant="secondary">Cancel</Button><Button>Save</Button></div>',
      '<div><Button variant={first}>Cancel</Button><Button>Save</Button></div>',
      "<div><p><Button>Save</Button></p><p><Button>Send</Button></p></div>",
      "<div><Button>Save profile</Button><section /><Button>Save password</Button></div>",
      "<div><Button>Save</Button> or <Button>Send</Button></div>",
      "<div>{saved ? <Button>Open</Button> : <Button>Save</Button>}</div>",
    ],
  },
  "ff/screen-height": {
    bad: ['<main className="h-screen" />', '<main className="md:min-h-screen" />', '<main className={cn("h-[calc(100vh-4rem)]", x)} />', '<main style={{ minHeight: "100vh" }} />'],
    good: ['<main className="h-dvh" />', '<main className="min-h-dvh w-screen" />', '<main style={{ minHeight: "100dvh" }} />'],
  },
  "ff/layers": {
    bad: ['<div className="fixed z-50" />', '<div className="z-[9999]" />', "<div style={{ zIndex: 100 }} />"],
    good: ['<div className="fixed z-(--z-popover)" />', '<div className="z-[var(--z-modal,50)]" />', '<div className="relative z-10" />', "<div style={{ zIndex: 1 }} />"],
  },
  "ff/no-emoji-icons": {
    bad: ["<Button>🚀 Deploy</Button>", "<h2>✨ New</h2>", "<Button><span>⚡</span> Run</Button>", '<Feature {...{ icon: "🔒" }} />'],
    good: ["<Button leadingIcon={Rocket}>Deploy</Button>", "<p>Thanks 🙏</p>", "<Button>Save ✓</Button>", "<Button>🇫🇷 France</Button>"],
  },
  "ff/isolate-blends": {
    bad: ['<div className="relative"><i className="mix-blend-overlay" /></div>', '<div><i style={{ mixBlendMode: "multiply" }} /></div>'],
    good: ['<div className="relative isolate"><i className="mix-blend-overlay" /></div>', '<div className={cn("isolate", x)}><p><i style={{ mixBlendMode: "multiply" }} /></p></div>'],
  },
  "ff/swap-together": {
    bad: ['<AnimatePresence mode="wait"><i /></AnimatePresence>', '<AnimatePresence initial={false} mode={"wait"} />'],
    good: ['<AnimatePresence mode="popLayout"><i /></AnimatePresence>', "<AnimatePresence initial={false} />", '<Loader mode="wait" />'],
  },
  "ff/icon-stroke": {
    bad: ["<Bell strokeWidth={2.75} />", "<Bell strokeWidth={on ? 3 : 1.5} />", '<Bell strokeWidth="1" />'],
    good: ["<Bell strokeWidth={1.5} />", "<Bell strokeWidth={on ? 2 : 1.5} />", "<Bell strokeWidth={stroke} />", '<Line dataKey="x" strokeWidth={3} />', '<Series dataKey="x" strokeWidth={3} />', "<Bar strokeWidth={0} />", "<CartesianGrid strokeWidth={0.5} />", "<path strokeWidth={1.25} />"],
  },
  // Reads imports: its own test is below.
  "ff/icon-imports": { bad: [], good: ["<i />"] },
};

describe("the installed guardrails", () => {
  it("has a case for every rule of its own", () => {
    expect(Object.keys(CASES).sort()).toEqual(checks.map((c) => c.id).sort());
  });

  it.each(Object.entries(CASES))("%s catches the drift and passes the fix", async (id, { bad, good }) => {
    for (const jsx of bad) expect(await ids(`export default () => ${jsx};`), jsx).toContain(id);
    for (const jsx of good) expect(await ids(`export default () => ${jsx};`), jsx).not.toContain(id);
  });

  it("no-browser-popups leaves a confirm() of the project's own alone", async () => {
    for (const code of OWN_CONFIRM) expect(await ids(code), code).not.toContain("ff/no-browser-popups");
    expect(await ids('const [open] = useDialogs(); export default () => <Button onClick={() => confirm("Delete?")} />;')).toContain("ff/no-browser-popups");
  });

  it("reports the same on Oxlint", async () => {
    const snippets = [
      ...Object.values(CASES).flatMap(({ bad, good }) => [...bad, ...good]).map((jsx) => `export default () => ${jsx};`),
      ...OWN_CONFIRM,
      'import { motion } from "framer-motion";\nexport default motion;',
      'import * as Icons from "lucide-react";\nexport default Icons;',
      // A few of outtrue's, one per way it reads code.
      'export default () => <Button size="icon"><Pencil /></Button>;',
      'export default () => <a className="outline-none" href="/a">Learn more</a>;',
      'export default () => <div className="transition-all grid-cols-[1fr_auto]" />;',
      'export default () => <input type="email" name="email" />;',
    ];
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "ff-guardrails-")));
    try {
      mkdirSync(join(dir, "app"));
      install(dir);
      snippets.forEach((code, i) => writeFileSync(join(dir, `app/case-${i}.tsx`), code));
      const found = oxlint(dir);
      const own = (list: string[]) => list.filter((id) => !/^ff\/(one-icon-set|one-flavor|use-installed|balanced-headings|pretty-descriptions)$/.test(id)).sort();
      for (const [i, code] of snippets.entries()) {
        expect(own(found[`app/case-${i}.tsx`] ?? []), code).toEqual(own(await ids(code)));
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("oxlint.json turns on what index.mjs does", () => {
    const json = JSON.parse(readFileSync(join(root, "registry/default/guardrails/oxlint.json"), "utf8"));
    const rules = Object.fromEntries(
      [...checks, ...projectRules].map((r) => [r.id, "error"] as [string, unknown]).concat(
        outtrueRules.map((id) => [`outtrue/${id}`, id === "layout-only-classname" ? ["error", layoutOnly] : "error"]),
      ),
    );
    expect(json).toEqual({
      overrides: [{ files: LINTED, excludeFiles: ignores, jsPlugins: ["./oxlint-ff.mjs", "./oxlint-outtrue.mjs"], rules }],
    });
  });

  it("ff/one-motion reads imports, not JSX", async () => {
    expect(await ids('import { motion } from "framer-motion";')).toContain("ff/one-motion");
    expect(await ids('import * as m from "framer-motion/client";')).toContain("ff/one-motion");
    expect(await ids('import { motion } from "motion/react";')).toEqual([]);
  });

  it("ff/icon-imports reads imports, not JSX", async () => {
    for (const code of ['import * as Icons from "lucide-react";', 'import { icons } from "lucide-react";', 'import * as T from "@tabler/icons-react";']) {
      expect(await ids(code), code).toContain("ff/icon-imports");
    }
    expect(await ids('import { Check } from "lucide-react";\nimport * as React from "react";')).not.toContain("ff/icon-imports");
  });

  it("runs every rule it names, with no typo in an outtrue id", () => {
    const { rules, plugins } = guardrails[0] as unknown as {
      rules: Record<string, string>;
      plugins: { outtrue: { rules: Record<string, unknown> } };
    };
    for (const id of outtrueRules) {
      expect(plugins.outtrue.rules[id], id).toBeDefined();
      expect([rules[`outtrue/${id}`]].flat()[0]).toBe("error");
    }
    expect(new Set(outtrueRules).size).toBe(outtrueRules.length);
  });
});

describe("the rules that read your project", () => {
  const created: string[] = [];
  afterAll(() => {
    for (const dir of created) rmSync(dir, { recursive: true, force: true });
  });

  /** What the config reports on each snippet inside a project with these
   *  files. A process of its own: the config reads the project once, when it
   *  loads. `above` runs both linters from the folder that holds the project,
   *  as an editor open on a monorepo does. `at` is where the snippets go. */
  function lint(files: Record<string, string>, snippets: string[], { above = false, at = "app" } = {}): string[][] {
    const cwd = realpathSync(mkdtempSync(join(tmpdir(), "ff-guardrails-")));
    created.push(cwd);
    const dir = above ? join(cwd, "apps/web") : cwd;
    mkdirSync(join(dir, at), { recursive: true });
    install(dir);
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), content);
    }
    const script = `
      import { ESLint } from "eslint";
      import parser from "@typescript-eslint/parser";
      process.chdir(${JSON.stringify(cwd)});
      const { default: guardrails } = await import(${JSON.stringify(join(dir, "fluid-guardrails/index.mjs"))});
      const eslint = new ESLint({ cwd: process.cwd(), overrideConfigFile: true, overrideConfig: [
        { files: ["**/*.tsx"], languageOptions: { parser, parserOptions: { ecmaFeatures: { jsx: true } } } }, ...guardrails ] });
      const out = [];
      for (const code of ${JSON.stringify(snippets)}) {
        const [r] = await eslint.lintText(code, { filePath: ${JSON.stringify(join(dir, at, "page.tsx"))} });
        out.push(r.messages.map((m) => m.ruleId ?? m.message));
      }
      console.log(JSON.stringify(out));`;
    const eslint: string[][] = JSON.parse(execFileSync("node", ["--input-type=module", "-e", script], { cwd: root, encoding: "utf8" }));
    // Oxlint has to say the same, reading the same project.
    snippets.forEach((code, i) => writeFileSync(join(dir, at, `case-${i}.tsx`), code));
    const found = oxlint(dir, cwd);
    expect(snippets.map((_, i) => found[`${at}/case-${i}.tsx`] ?? [])).toEqual(eslint);
    return eslint;
  }

  // A Vite app with its components in src/ui.
  const custom = {
    "package.json": JSON.stringify({ dependencies: { vite: "*" } }),
    "components.json": JSON.stringify({ style: "base-nova", iconLibrary: "tabler", aliases: { ui: "@/ui" } }),
    "src/ui/button.tsx": "export function Button({ className }) { return <button className={className} />; }",
  };

  it.each([false, true])("reads the project it sits in, not the folder the linter runs from (above: %s)", (above) => {
    const code = [
      'import "@radix-ui/react-menu"',
      'import "lucide-react"',
      'export default () => <button type="button" className="h-9 px-4">Save</button>;',
      // No router here.
      'export default () => <a href="/pricing">Pricing</a>;',
    ];
    expect(lint(custom, code, { above, at: "src" })).toEqual([["ff/one-flavor"], ["ff/one-icon-set"], ["ff/use-installed"], []]);
  });

  it.each([false, true])("skips the components folder components.json names (above: %s)", (above) => {
    const code = ['export default () => <p className="text-sm" />;'];
    expect(lint(custom, code, { above, at: "src/ui" })).toEqual([[]]);
    // Not a folder whose name only starts the same.
    expect(lint(custom, code, { above, at: "src/ui-demos" })).toEqual([["ff/type-styles"]]);
  });

  it("one-flavor flags the primitive library the project isn't on", () => {
    // Radix's icons and colors go with either library, and one-icon-set asks
    // for those icons here.
    const code = ['import "@base-ui/react/menu"', 'import "@radix-ui/react-menu"', 'import "radix-ui"', 'import "@radix-ui/react-icons"', 'import "@radix-ui/colors/blue.css"'];
    const style = (style: string) => lint({ "components.json": JSON.stringify({ style, iconLibrary: "radix" }) }, code);
    const hit = ["ff/one-flavor"];
    expect(style("base-nova")).toEqual([[], hit, hit, [], []]);
    expect(style("radix-nova")).toEqual([hit, [], [], [], []]);
    // An older style doesn't say which.
    expect(style("new-york")).toEqual([[], [], [], [], []]);
  });

  it("one-icon-set follows the installed set, then components.json", () => {
    const code = ["lucide-react", "@phosphor-icons/react", "@tabler/icons-react", "react-icons/fa"].map((p) => `import "${p}"`);
    const hit = ["ff/one-icon-set"];
    const json = (iconLibrary?: string) => ({ "components.json": JSON.stringify({ iconLibrary }) });
    expect(lint(json(), code)).toEqual([[], hit, hit, hit]);
    expect(lint(json("tabler"), code)).toEqual([hit, hit, [], hit]);
    expect(lint({ ...json("lucide"), "lib/icons-phosphor.tsx": "" }, code)).toEqual([hit, [], hit, hit]);
    expect(lint({ ...json("lucide"), "src/lib/icons-phosphor.tsx": "" }, code)).toEqual([hit, [], hit, hit]);
    // The Fluid set covers the components' slots; Lucide fills in the rest.
    expect(lint({ ...json("lucide"), "lib/icons-fluid.tsx": "" }, code)).toEqual([[], hit, hit, hit]);
    expect(lint(json("something-else"), code)).toEqual([[], [], [], []]);
  });

  it("use-installed knows what is in components/ui, and leaves fluid hover rows alone", () => {
    const button = { "components/ui/button.tsx": "export function Button({ className }) { return <button className={className} />; }" };
    const raw = 'export default () => <button type="button" className="h-9 px-4">Save</button>;';
    const row =
      'import { useRegisterFluidHoverItem } from "@/hooks/use-fluid-hover";\nexport function Row({ ref }) { useRegisterFluidHoverItem(); return <button type="button" ref={ref} className="h-9 px-4">Row</button>; }';
    const loose = row.replace(" ref={ref}", "");
    expect(lint(button, [raw, row, loose])).toEqual([["ff/use-installed"], [], ["ff/use-installed"]]);
    expect(lint({}, [raw])).toEqual([[]]);
  });

  it("the wrapping rules read classes and stylesheets, a rule each", () => {
    const code = [
      "<h1>Pick the plan that fits your team</h1>",
      "<p>We email you a receipt every month</p>",
      '<h1 className="text-balance">Pick the plan that fits your team</h1>',
      '<p className="text-pretty">We email you a receipt every month</p>',
      "<h2>Your team</h2>",
    ].map((jsx) => `export default () => ${jsx};`);
    const heading = ["ff/balanced-headings"];
    const paragraph = ["ff/pretty-descriptions"];
    expect(lint({}, code)).toEqual([heading, paragraph, [], [], []]);
    const css = (rules: string) => ({ "package.json": "{}", "app/globals.css": `@import "tailwindcss";\n@layer base { ${rules} }` });
    expect(lint(css("h1, h2, h3 { text-wrap: balance; }"), code)).toEqual([[], paragraph, [], [], []]);
    expect(lint(css("h1, h2, h3 { text-wrap: balance; } p { text-wrap: pretty; }"), code)).toEqual([[], [], [], [], []]);
  });

  it("layout-only-classname lets a component be placed, not restyled", () => {
    const card = {
      "components/ui/button.tsx": 'export function Button({ className }) { return <button className={"bg-black " + className} />; }',
      "components/ui/card.tsx": 'export function Card({ className }) { return <div className={"bg-white " + className} />; }',
    };
    const use = (jsx: string) => `import { Button } from "@/components/ui/button";\nimport { Card } from "@/components/ui/card";\nexport default () => ${jsx};`;
    const hit = ["outtrue/layout-only-classname"];
    expect(
      lint(card, [
        use('<Button className="bg-destructive">Save</Button>'),
        use('<Button className="mt-4 w-full">Save</Button>'),
        use('<Button className="pl-8">Save</Button>'),
        use('<Card className="p-4">Save</Card>'),
      ]),
    ).toEqual([hit, [], [], []]);
  });
});

describe("what the registry installs passes", () => {
  const DIRS: Record<string, string> = { "registry:ui": "components/ui", "registry:lib": "lib", "registry:hook": "hooks" };
  const files = new Map<string, string>();
  const out = join(root, "public/r");
  for (const dir of ["", "base"]) {
    for (const name of readdirSync(join(out, dir)).filter((f) => f.endsWith(".json") && f !== "registry.json")) {
      const item = JSON.parse(readFileSync(join(out, dir, name), "utf8"));
      for (const f of item.files ?? []) {
        const path = f.target?.replace(/^~\//, "") || `${DIRS[f.type] ?? "components"}/${f.path.split("/").pop()}`;
        // components/ui is skipped by the config; linting it would only be slow.
        if (path.endsWith(".tsx") && !path.startsWith("components/ui/")) files.set(`${path}#${dir}`, f.content);
      }
    }
  }
  for (const f of [...starterFiles(STARTER_DEFAULTS), ...setupFiles(STARTER_DEFAULTS)]) {
    if (f.target.endsWith(".tsx")) files.set(`${f.target}#starter`, f.content);
  }

  // A disable comment for a plugin the project doesn't have is an error of its
  // own: @next/next on Vite.
  it("no shipped file names a Next.js rule", () => {
    for (const dir of ["", "base"]) {
      for (const name of readdirSync(join(out, dir)).filter((f) => f.endsWith(".json"))) {
        expect(readFileSync(join(out, dir, name), "utf8"), name).not.toMatch(/disable[^\n]*@next\/next/);
      }
    }
  });

  it.each([...files.keys()])("%s", async (key) => {
    expect(await ids(files.get(key)!, key.split("#")[0])).toEqual([]);
  });

  // What the playgrounds' Copy prompt installs: the defaults, and each option
  // changed once.
  it.each(getAllPresetComponents().filter((def) => PRESET_GENERATORS[def.tag]).map((def) => [def.label, def] as const))(
    "the %s presets",
    async (_label, def) => {
      const defaults = def.defaults as Record<string, unknown>;
      const presets = [defaults];
      for (const field of def.versions[def.currentVersion]) {
        for (const value of field.values) presets.push({ ...defaults, [field.key]: value });
      }
      // The pile of callouts takes 2 options at once.
      if ("footerCalloutStacked" in defaults) {
        for (const footerCallout of ["inline", "banner"]) {
          for (const footerCalloutStacked of [true, false]) presets.push({ ...defaults, footerCallout, footerCalloutStacked });
        }
      }
      const seen = new Set<string>();
      const found = new Set<string>();
      for (const preset of presets) {
        for (const file of PRESET_GENERATORS[def.tag].files(preset as never)) {
          if (!file.path.endsWith(".tsx") || seen.has(file.path + file.content)) continue;
          seen.add(file.path + file.content);
          for (const id of await ids(file.content, file.path)) found.add(`${file.path} ${id}`);
        }
      }
      expect(seen.size).toBeGreaterThan(0);
      expect([...found]).toEqual([]);
    },
    60_000,
  );

  // The rules that compare code with components/ui need the real files there,
  // so this one writes a whole project and lints it as it would lint itself.
  it.each(["radix", "base"])("a %s project with every item in it", (flavor) => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "ff-guardrails-")));
    try {
      const write = (path: string, content: string) => {
        mkdirSync(dirname(join(dir, path)), { recursive: true });
        writeFileSync(join(dir, path), content);
      };
      write("components.json", JSON.stringify({ style: `${flavor}-nova` }));
      write("app/globals.css", readFileSync(join(root, "app/globals.css"), "utf8"));
      // The flavored items land on top of the single-source ones.
      for (const sub of flavor === "base" ? ["", "base"] : [""]) {
        for (const name of readdirSync(join(out, sub)).filter((f) => f.endsWith(".json") && !/^(registry|guardrails|icons-)/.test(f))) {
          for (const f of JSON.parse(readFileSync(join(out, sub, name), "utf8")).files ?? []) {
            write(f.target?.replace(/^~\//, "") || `${DIRS[f.type] ?? "components"}/${f.path.split("/").pop()}`, f.content);
          }
        }
      }
      for (const f of starterFiles({ ...STARTER_DEFAULTS, base: flavor as "radix" | "base", icons: "lucide" })) write(f.target.replace(/^~\//, ""), f.content);
      install(dir);
      const script = `
        import { ESLint } from "eslint";
        import parser from "@typescript-eslint/parser";
        process.chdir(${JSON.stringify(dir)});
        const { default: guardrails } = await import(${JSON.stringify(join(dir, "fluid-guardrails/index.mjs"))});
        const eslint = new ESLint({ cwd: process.cwd(), overrideConfigFile: true, overrideConfig: [
          { files: ["**/*.tsx"], languageOptions: { parser, parserOptions: { ecmaFeatures: { jsx: true } } } }, ...guardrails ] });
        const results = await eslint.lintFiles(["**/*.tsx"]);
        console.log(JSON.stringify({ files: results.length, found: results.flatMap((r) => r.messages
          .filter((m) => m.fatal || /^(ff|outtrue)\\//.test(m.ruleId ?? ""))
          .map((m) => r.filePath.slice(process.cwd().length + 1) + ":" + m.line + " " + m.ruleId + " " + m.message)) }));`;
      const { files: count, found } = JSON.parse(
        execFileSync("node", ["--input-type=module", "-e", script], { cwd: root, encoding: "utf8" }),
      );
      expect(found).toEqual([]);
      expect(count).toBeGreaterThan(10);
      expect(oxlint(dir)).toEqual({});
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
