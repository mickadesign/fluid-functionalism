"use client";

import { DocPage, DocSection, DocSectionTitle } from "@/lib/docs/DocPage";
import {
  GUARDRAIL_COUNT,
  GUARDRAIL_GROUPS,
  GUARDRAIL_RULES,
  GUARDRAILS_NEXT,
  GUARDRAILS_OFF,
  type GuardrailSource,
} from "@/lib/docs/guardrails";
import { GuardrailsOverview, RuleList, type OverviewRow } from "./rule-list";

const count = (source: GuardrailSource) => GUARDRAIL_RULES.filter((r) => r.source === source).length;

/** "9 of our own, 55 from outtrue, …": where the rules come from, count first. */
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
  ...GUARDRAIL_GROUPS.map((g) => ({ id: slug(g.title), title: g.title, intro: g.intro, count: g.rules.length })),
  { id: "next", title: "Next", intro: "Rules our own code doesn’t pass yet.", count: GUARDRAILS_NEXT.length },
  { id: "left-off", title: "Left off", intro: "Rules we tried and turned off, and why.", count: OFF_COUNT },
];

function GroupHeader({ index, title, intro }: { index: number; title: string; intro: string }) {
  return (
    <div id={slug(title)} className="flex scroll-mt-6 flex-col gap-2">
      <span className="font-mono text-site-caption text-muted-foreground">{String(index).padStart(2, "0")}</span>
      <DocSectionTitle>{title}</DocSectionTitle>
      <p className="text-site-body text-muted-foreground">{intro}</p>
    </div>
  );
}

export default function GuardrailsDoc() {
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

      {GUARDRAIL_GROUPS.map((group, i) => (
        <DocSection key={group.title}>
          <GroupHeader index={i + 1} title={group.title} intro={group.intro} />
          <RuleList rules={group.rules} />
        </DocSection>
      ))}

      <DocSection>
        <GroupHeader
          index={GUARDRAIL_GROUPS.length + 1}
          title="Next"
          intro={`${GUARDRAILS_NEXT.length} rules our own code doesn’t pass yet. Each one goes on once it does.`}
        />
        <RuleList rules={GUARDRAILS_NEXT} />
      </DocSection>

      <DocSection>
        <GroupHeader
          index={GUARDRAIL_GROUPS.length + 2}
          title="Left off"
          intro={`${OFF_COUNT} rules we tried and turned off, and why.`}
        />
        <dl className="flex flex-col gap-4">
          {GUARDRAILS_OFF.map((group) => (
            <div key={group.reason} className="flex flex-col gap-1">
              <dt className="text-site-body text-foreground">{group.reason}</dt>
              <dd className="flex flex-col gap-1">
                <span className="text-site-body text-muted-foreground">{group.why}</span>
                <span className="font-mono text-site-caption text-muted-foreground">
                  {group.ids.map((id) => `outtrue/${id}`).join(", ")}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </DocSection>
    </DocPage>
  );
}
