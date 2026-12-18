import { DocPage, DocSection, DocSectionTitle } from "@/lib/docs/DocPage";
import {
  GUARDRAIL_COUNT,
  GUARDRAIL_GROUPS,
  GUARDRAIL_RULES,
  GUARDRAILS_NEXT,
  GUARDRAILS_OFF,
  guardrailUrl,
  type Guardrail,
  type GuardrailSource,
} from "@/lib/docs/guardrails";
import { GUARDRAIL_EXAMPLES } from "@/lib/docs/guardrail-examples";
import { highlightDiff } from "@/lib/docs/highlight";
import { GuardrailsOverview, LeftOffCards, RuleCards, type OverviewRow, type RuleView } from "./rule-list";

// A server component: every example is colored here, at build time, so the
// page ships HTML and no highlighter.

const count = (source: GuardrailSource) => GUARDRAIL_RULES.filter((r) => r.source === source).length;

/** "9 of our own, 56 from outtrue, …": where the rules come from, count first. */
const SOURCES = [
  `${count("Fluid Functionalism")} of our own`,
  `${count("outtrue")} from outtrue`,
  `${count("React")} from React`,
  `${count("Next.js")} from Next.js`,
  `${count("TypeScript")} from TypeScript`,
].join(", ");

const slug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const OFF_COUNT = GUARDRAILS_OFF.reduce((n, g) => n + g.ids.length, 0);

const OVERVIEW: OverviewRow[] = [
  ...GUARDRAIL_GROUPS.map((g) => ({ id: slug(g.title), title: g.title, intro: g.intro, count: g.rules.length, icon: g.icon })),
  { id: "next", title: "Next", intro: "Rules our own code doesn’t pass yet.", count: GUARDRAILS_NEXT.length, icon: "clock" },
  { id: "left-off", title: "Left off", intro: "Rules we tried and turned off, and why.", count: OFF_COUNT, icon: "minus" },
];

/** The fix alone, for the copy button: the `+` lines without their marker. */
const fixOf = (diff: string) =>
  diff
    .split("\n")
    .filter((line) => !line.startsWith("-"))
    .map((line) => line.replace(/^[+ ] ?/, ""))
    .join("\n");

async function views(rules: Guardrail[]): Promise<RuleView[]> {
  return Promise.all(
    rules.map(async (rule) => {
      const example = GUARDRAIL_EXAMPLES[rule.id];
      return {
        id: rule.id,
        name: rule.name,
        why: rule.why,
        url: guardrailUrl(rule),
        shipped: rule.shipped,
        example: example && {
          file: example.file,
          fix: fixOf(example.diff),
          html: await highlightDiff(example.diff, example.file.endsWith(".css") ? "css" : "tsx"),
        },
      };
    }),
  );
}

function GroupHeader({ index, title, intro }: { index: number; title: string; intro: string }) {
  return (
    <div id={slug(title)} className="flex scroll-mt-6 flex-col gap-2">
      <span className="font-mono text-site-caption text-muted-foreground">{String(index).padStart(2, "0")}</span>
      <DocSectionTitle>{title}</DocSectionTitle>
      <p className="text-site-body text-muted-foreground">{intro}</p>
    </div>
  );
}

export default async function GuardrailsDoc() {
  const groups = await Promise.all(GUARDRAIL_GROUPS.map(async (g) => ({ ...g, views: await views(g.rules) })));
  const next = await views(GUARDRAILS_NEXT);
  return (
    <DocPage
      title="Guardrails"
      slug="guardrails"
      showInstall={false}
      description="The dos and don’ts of the system, as lint rules that check every change before it ships."
      intro={`${GUARDRAIL_COUNT} rules check every change: ${SOURCES}. Every component you install was built against them, and the list grows as the system does.`}
    >
      <DocSection>
        <GuardrailsOverview rows={OVERVIEW} />
      </DocSection>

      {groups.map((group, i) => (
        <DocSection key={group.title}>
          <GroupHeader index={i + 1} title={group.title} intro={group.intro} />
          <RuleCards rules={group.views} />
        </DocSection>
      ))}

      <DocSection>
        <GroupHeader
          index={GUARDRAIL_GROUPS.length + 1}
          title="Next"
          intro={`${GUARDRAILS_NEXT.length} rules our own code doesn’t pass yet. Each one goes on once it does.`}
        />
        <RuleCards rules={next} />
      </DocSection>

      <DocSection>
        <GroupHeader
          index={GUARDRAIL_GROUPS.length + 2}
          title="Left off"
          intro={`${OFF_COUNT} rules we tried and turned off, and why.`}
        />
        <LeftOffCards groups={GUARDRAILS_OFF} />
      </DocSection>
    </DocPage>
  );
}
