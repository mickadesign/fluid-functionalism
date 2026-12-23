// The diagram's steps on one real request, as rows between dividers.

import { REQUEST_TITLE, requestSteps } from "@/lib/docs/guardrails";
import { cn } from "@/lib/utils";

export function RequestSteps() {
  return (
    <div className="flex flex-col gap-4 pt-6">
      <h3 className="text-site-subtitle text-foreground">{REQUEST_TITLE}</h3>
      <ol className="divide-y divide-border/60 border-y border-border/60">
        {requestSteps().map((step, i) => (
          <li
            key={i}
            className={cn(
              "grid gap-x-4 py-3 text-site-body sm:grid-cols-[11rem_minmax(0,1fr)]",
              step.accent && "-mx-3 bg-[color-mix(in_oklab,var(--fluid-accent,#6B97FF)_8%,transparent)] px-3"
            )}
          >
            <span className="text-foreground">{step.who}</span>
            <span className="text-muted-foreground">
              {step.quote && <span className="text-foreground">{step.quote}</span>}
              {step.quote && step.text && " "}
              {step.text}
              {step.slip && (
                <>
                  {" "}
                  <span className="text-foreground underline decoration-destructive decoration-wavy decoration-1 underline-offset-4">
                    {step.slip}
                  </span>
                  .
                </>
              )}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
