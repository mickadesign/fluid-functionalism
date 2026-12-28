import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TableOfContents, type TableOfContentsItem } from "@/components/ui/table-of-contents";
import { DocPage, DocSection, DocSectionTitle } from "@/lib/docs/DocPage";
import { BEST_PRACTICES, BEST_PRACTICES_INTRO, BEST_PRACTICES_TITLE, GUARDRAILS_WHY, GUIDES_INTRO, OUR_GROUPS, OUR_RULES, REQUEST_TITLE, RULES_INTRO, RULES_TITLE, SKILL_NEXT_INTRO, SKILL_NEXT_TITLE, guardrailNumber, type Guardrail } from "@/lib/docs/guardrails";
import { GUARDRAIL_EXAMPLES } from "@/lib/docs/guardrail-examples";
import { hasVisual } from "@/lib/docs/guardrail-visual-ids";
import { highlightDiff } from "@/lib/docs/highlight";
import { GuidesDiagram } from "./guides-diagram";
import { RequestSteps } from "./request-steps";
import { GroupIcon, GuardrailsOverview, BestPracticeList, RuleList, type OverviewRow, type RuleView } from "./rule-list";

// A server component: every example is colored here, at build time, so the
// page ships HTML and no highlighter.

const slug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const OVERVIEW: OverviewRow[] = OUR_GROUPS.map((g) => ({
  id: slug(g.title),
  title: g.title,
  intro: g.intro,
  count: g.rules.length,
  icon: g.icon,
}));

const WHY_TITLE = "Why guardrails";
const FIT_TITLE = "How it fits together";
const ALL_RULES_TITLE = `${OUR_RULES.length} ${RULES_TITLE}`;

const section = (title: string) => ({ id: slug(title), label: title });

// Down to the groups: a bar per rule would make a rail of 50.
const CONTENTS: TableOfContentsItem[] = [
  section(WHY_TITLE),
  section(REQUEST_TITLE),
  section(FIT_TITLE),
  { id: slug(RULES_TITLE), label: ALL_RULES_TITLE },
  ...OUR_GROUPS.map((g) => ({ ...section(g.title), level: 2 as const })),
  section(BEST_PRACTICES_TITLE),
  section(SKILL_NEXT_TITLE),
];

async function views(rules: Guardrail[]): Promise<RuleView[]> {
  return Promise.all(
    rules.map(async (rule) => {
      // A rule with a drawing shows it in place of the code.
      const example = hasVisual(rule.id) ? undefined : GUARDRAIL_EXAMPLES[rule.id];
      return {
        id: rule.id,
        number: guardrailNumber(rule.id)!,
        name: rule.name,
        why: rule.why,
        html: example && (await highlightDiff(example.diff, example.file.endsWith(".css") ? "css" : "tsx")),
      };
    }),
  );
}

export default async function GuardrailsDoc() {
  const groups = await Promise.all(OUR_GROUPS.map(async (g) => ({ ...g, views: await views(g.rules) })));
  return (
    <div className="relative">
      <DocPage
        title="Guardrails"
        slug="guardrails"
        description={`The ${OUR_RULES.length} rules of the system, checked automatically on every change.`}
        introTitle={WHY_TITLE}
        introId={slug(WHY_TITLE)}
        intro={GUARDRAILS_WHY.map((text, i) => (
          <span key={i} className="block not-first:pt-3">
            {text}
          </span>
        ))}
      >
        <DocSection>
          <DocSectionTitle id={slug(REQUEST_TITLE)}>{REQUEST_TITLE}</DocSectionTitle>
          <RequestSteps />
        </DocSection>

        <DocSection>
          <div className="flex flex-col gap-2">
            <DocSectionTitle id={slug(FIT_TITLE)}>{FIT_TITLE}</DocSectionTitle>
            <p className="text-site-body text-muted-foreground">{GUIDES_INTRO}</p>
          </div>
          <GuidesDiagram />
        </DocSection>

        <div className="mt-12 flex flex-col gap-6 border-t border-border pt-20">
          <div className="flex flex-col gap-2">
            <DocSectionTitle id={slug(RULES_TITLE)}>{ALL_RULES_TITLE}</DocSectionTitle>
            <p className="text-site-body text-muted-foreground">{RULES_INTRO}</p>
          </div>
          <GuardrailsOverview rows={OVERVIEW} />
        </div>

        {groups.map((group) => (
          <DocSection key={group.title} spacious>
            <div id={slug(group.title)} className="grid scroll-mt-6 grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
              <GroupIcon icon={group.icon} />
              {/* 8px over the title centers it on the 32px icon; the description stays 4px under it. */}
              <DocSectionTitle className="pt-2">{group.title}</DocSectionTitle>
              <p className="col-start-2 text-site-body text-muted-foreground">{group.intro}</p>
            </div>
            <RuleList rules={group.views} />
          </DocSection>
        ))}

        <DocSection spacious>
          <div className="flex flex-col gap-2">
            <DocSectionTitle id={slug(BEST_PRACTICES_TITLE)}>{BEST_PRACTICES_TITLE}</DocSectionTitle>
            <p className="text-site-body text-muted-foreground">{BEST_PRACTICES_INTRO}</p>
          </div>
          <BestPracticeList items={BEST_PRACTICES} />
        </DocSection>

        <DocSection spacious>
          <div className="flex flex-col gap-2">
            <DocSectionTitle id={slug(SKILL_NEXT_TITLE)}>{SKILL_NEXT_TITLE}</DocSectionTitle>
            <p className="text-site-body text-muted-foreground">{SKILL_NEXT_INTRO}</p>
          </div>
          <Button asChild variant="primary" className="self-start">
            <Link href="/docs/skill">Explore the skill</Link>
          </Button>
        </DocSection>
      </DocPage>
      {/* In the page's left margin, 12px before the column, as on the
          changelog. A phone has no margin, so it starts where one does. */}
      <div className="pointer-events-none absolute inset-y-0 right-full mr-3 max-md:hidden">
        <TableOfContents items={CONTENTS} className="pointer-events-auto sticky top-1/2 -translate-y-1/2" />
      </div>
    </div>
  );
}
