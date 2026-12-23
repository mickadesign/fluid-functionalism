import { Fragment } from "react";
import { DocPage, DocSection, DocSectionTitle } from "@/lib/docs/DocPage";
import {
  GUARDRAIL_COUNT,
  GUARDRAIL_GROUPS,
  GUARDRAIL_RULES,
  GUARDRAILS_NEXT,
  GUARDRAILS_OFF,
  GUARDRAILS_WHY,
  INSTALLS_COUNT,
  PROJECT_ONLY_COUNT,
  guardrailNumber,
  guardrailUrl,
  type Guardrail,
  type GuardrailSource,
} from "@/lib/docs/guardrails";
import { GUARDRAIL_EXAMPLES } from "@/lib/docs/guardrail-examples";
import { highlightDiff } from "@/lib/docs/highlight";
import { GroupIcon, GuardrailsOverview, LeftOffCards, RuleCards, type OverviewRow, type RuleView } from "./rule-list";

// A server component: every example is colored here, at build time, so the
// page ships HTML and no highlighter.

const count = (source: GuardrailSource) => GUARDRAIL_RULES.filter((r) => r.source === source).length;

/** Where the rules come from, count first, after ours and outtrue's. */
const OTHER_SOURCES = [
  `${count("React")} from React`,
  `${count("Next.js")} from Next.js`,
  `${count("TypeScript")} from TypeScript`,
].join(", ");

const LINK =
  "text-foreground underline decoration-border underline-offset-4 outline-none transition-[text-decoration-color] duration-80 hover:decoration-foreground focus-visible:ring-1 focus-visible:ring-[color:var(--focus-ring,#6B97FF)]";

const slug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const OFF_COUNT = GUARDRAILS_OFF.reduce((n, g) => n + g.ids.length, 0);

const OTHER_INTRO = `Rules that aren’t on: ${GUARDRAILS_NEXT.length} coming next, ${OFF_COUNT} turned off for a reason.`;

const OTHER_ICON = "more-horizontal" as const;

const OVERVIEW: OverviewRow[] = [
  ...GUARDRAIL_GROUPS.map((g) => ({ id: slug(g.title), title: g.title, intro: g.intro, count: g.rules.length, icon: g.icon })),
  { id: "other", title: "Other", intro: OTHER_INTRO, count: GUARDRAILS_NEXT.length + OFF_COUNT, icon: OTHER_ICON },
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
        number: guardrailNumber(rule.id),
        name: rule.name,
        why: rule.why,
        url: guardrailUrl(rule),
        shipped: rule.shipped,
        installs: rule.installs,
        example: example && {
          file: example.file,
          fix: fixOf(example.diff),
          html: await highlightDiff(example.diff, example.file.endsWith(".css") ? "css" : "tsx"),
        },
      };
    }),
  );
}

function GroupHeader({ icon, title, intro }: Pick<OverviewRow, "icon" | "title" | "intro">) {
  return (
    <div id={slug(title)} className="flex scroll-mt-6 flex-col gap-2">
      <GroupIcon icon={icon} />
      <DocSectionTitle>{title}</DocSectionTitle>
      <p className="text-site-body text-muted-foreground">{intro}</p>
    </div>
  );
}

/** A subhead inside a long section. */
function PartHeader({ title, intro }: { title: string; intro: string }) {
  return (
    <div className="flex flex-col gap-1 pt-4">
      <h3 className="text-site-body text-foreground">{title}</h3>
      <p className="text-site-body text-muted-foreground">{intro}</p>
    </div>
  );
}

export default async function GuardrailsDoc() {
  const groups = await Promise.all(
    GUARDRAIL_GROUPS.map(async (g) => ({
      ...g,
      // A group without parts is one part with no subhead.
      parts: await Promise.all(
        (g.parts ?? [{ title: "", intro: "", rules: g.rules }]).map(async (p) => ({ ...p, views: await views(p.rules) })),
      ),
    })),
  );
  const next = await views(GUARDRAILS_NEXT);
  return (
    <DocPage
      title="Guardrails"
      slug="guardrails"
      description="The dos and don’ts of the system, as lint rules that check every change before it ships."
      intro={GUARDRAILS_WHY}
    >
      <DocSection>
        <p className="text-site-body text-muted-foreground">
          {`${GUARDRAIL_COUNT} rules: ${count("Fluid Functionalism")} of our own, ${count("outtrue")} from `}
          <a href="https://github.com/jakubkrehel/outtrue" target="_blank" rel="noopener noreferrer" className={LINK}>
            outtrue
          </a>
          {" by "}
          <a href="https://interfaces.dev" target="_blank" rel="noopener noreferrer" className={LINK}>
            Jakub Krehel
          </a>
          {`, ${OTHER_SOURCES}. ${INSTALLS_COUNT} of them install into your project and are marked “In your project”. ${PROJECT_ONLY_COUNT} of those run only there, since our docs take components apart to show how they work.`}
        </p>
        <GuardrailsOverview rows={OVERVIEW} />
      </DocSection>

      {groups.map((group) => (
        <DocSection key={group.title}>
          <GroupHeader icon={group.icon} title={group.title} intro={group.intro} />
          {group.parts.map((part) => (
            <Fragment key={part.title}>
              {part.title && <PartHeader title={part.title} intro={part.intro} />}
              <RuleCards rules={part.views} />
            </Fragment>
          ))}
        </DocSection>
      ))}

      <DocSection>
        <GroupHeader icon={OTHER_ICON} title="Other" intro={OTHER_INTRO} />
        <PartHeader
          title="Coming next"
          intro={`${GUARDRAILS_NEXT.length} ${GUARDRAILS_NEXT.length === 1 ? "rule" : "rules"} our own code doesn’t pass yet. On once it does.`}
        />
        <RuleCards rules={next} />
        <PartHeader title="Turned off" intro={`${OFF_COUNT} rules we tried and don’t use.`} />
        <LeftOffCards groups={GUARDRAILS_OFF} />
      </DocSection>
    </DocPage>
  );
}
