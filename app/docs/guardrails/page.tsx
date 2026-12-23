import { DocPage, DocSection, DocSectionTitle } from "@/lib/docs/DocPage";
import { GUARDRAILS_WHY, OPEN_SOURCE, OUR_GROUPS, OUR_RULES, guardrailNumber, type Guardrail } from "@/lib/docs/guardrails";
import { GUARDRAIL_EXAMPLES } from "@/lib/docs/guardrail-examples";
import { hasVisual } from "@/lib/docs/guardrail-visual-ids";
import { highlightDiff } from "@/lib/docs/highlight";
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

const INSTALLED = OUR_RULES.filter((r) => r.installs).length;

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
      description="The dos and don’ts of the system, as lint rules that check every change before it ships."
      introTitle="Why lint rules"
      intro={GUARDRAILS_WHY.map((text, i) => (
        <span key={i} className={i ? "mt-3 block" : "block"}>
          {text}
        </span>
      ))}
    >
      <DocSection>
        <p className="text-site-body text-muted-foreground">
          {`${OUR_RULES.length} rules. ${INSTALLED} check the code in your project, and the other ${OUR_RULES.length - INSTALLED} only check ours.`}
        </p>
        <GuardrailsOverview rows={OVERVIEW} />
      </DocSection>

      {groups.map((group) => (
        <DocSection key={group.title}>
          <div id={slug(group.title)} className="flex scroll-mt-6 flex-col gap-2">
            <GroupIcon icon={group.icon} />
            <DocSectionTitle>{group.title}</DocSectionTitle>
            <p className="text-site-body text-muted-foreground">{group.intro}</p>
          </div>
          <RuleList rules={group.views} />
        </DocSection>
      ))}

      <DocSection>
        <div className="flex flex-col gap-2">
          <DocSectionTitle>Open source best practices</DocSectionTitle>
          <p className="text-site-body text-muted-foreground">
            The rules above are our opinions. These are good practice in any project, and yours can run them too.
          </p>
        </div>
        <OpenSourceList items={OPEN_SOURCE} />
      </DocSection>
    </DocPage>
  );
}
