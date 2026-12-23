import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DocPage, DocSection, DocSectionTitle } from "@/lib/docs/DocPage";
import { GUARDRAILS_WHY, GUIDES_INTRO, OPEN_SOURCE, OUR_GROUPS, OUR_RULES, REQUEST_TITLE, RULES_TITLE, SKILL_NEXT_INTRO, SKILL_NEXT_TITLE, guardrailNumber, type Guardrail } from "@/lib/docs/guardrails";
import { GUARDRAIL_EXAMPLES } from "@/lib/docs/guardrail-examples";
import { hasVisual } from "@/lib/docs/guardrail-visual-ids";
import { highlightDiff } from "@/lib/docs/highlight";
import { GuidesDiagram } from "./guides-diagram";
import { RequestSteps } from "./request-steps";
import { GroupIcon, GuardrailsOverview, OpenSourceList, RuleList, type OverviewRow, type RuleView } from "./rule-list";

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
    <DocPage
      title="Guardrails"
      slug="guardrails"
      description={`The ${OUR_RULES.length} rules of the system, checked automatically on every change.`}
      introTitle="Why guardrails"
      intro={GUARDRAILS_WHY.map((text, i) => (
        <span key={i} className="block not-first:pt-3">
          {text}
        </span>
      ))}
    >
      <DocSection>
        <DocSectionTitle>{REQUEST_TITLE}</DocSectionTitle>
        <RequestSteps />
      </DocSection>

      <DocSection>
        <div className="flex flex-col gap-2">
          <DocSectionTitle>How it fits together</DocSectionTitle>
          <p className="text-site-body text-muted-foreground">{GUIDES_INTRO}</p>
        </div>
        <GuidesDiagram />
      </DocSection>

      <div className="mt-12 flex flex-col gap-6 border-t border-border pt-20">
        <DocSectionTitle>{RULES_TITLE}</DocSectionTitle>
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
          <DocSectionTitle>Open source best practices</DocSectionTitle>
          <p className="text-site-body text-muted-foreground">
            The rules above are my opinions on design. The system also includes the ones below, with full credit to their authors.
          </p>
        </div>
        <OpenSourceList items={OPEN_SOURCE} />
      </DocSection>

      <DocSection spacious>
        <div className="flex flex-col gap-2">
          <DocSectionTitle>{SKILL_NEXT_TITLE}</DocSectionTitle>
          <p className="text-site-body text-muted-foreground">{SKILL_NEXT_INTRO}</p>
        </div>
        <Button asChild variant="primary" className="self-start">
          <Link href="/docs/skill">Explore the skill</Link>
        </Button>
      </DocSection>
    </DocPage>
  );
}
