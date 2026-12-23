// Fluid Functionalism's guardrails: the dos and don'ts of the system, as an
// ESLint flat config. Spread it at the end of eslint.config.mjs:
//
//   import fluidGuardrails from "./fluid-guardrails/index.mjs";
//   export default [...yourConfig, ...fluidGuardrails];
//
// On Oxlint, put "extends": ["./fluid-guardrails/oxlint.json"] in
// .oxlintrc.json instead, and turn a rule off in an "overrides" entry
// ({ "files": ["**/*.tsx"], "rules": { "ff/one-hover": "off" } }).
//
// Each rule has its own id, so one can be turned off in a later block
// ({ rules: { "ff/one-hover": "off" } }) or on one line with a reason
// (// eslint-disable-next-line ff/one-hover -- why).
// Installed components are skipped: they carry their own exact values.
// What each rule asks for, and why: https://www.fluidfunctionalism.com/docs/guardrails
import outtrue from "outtrue";
import { outtrueRules } from "./checks.mjs";
import { NEEDS_UI, files, hasUi, ignores, layoutOnly, rules, settings, ui } from "./plugin.mjs";

const config = [
  {
    name: "fluid-guardrails",
    files,
    ignores: [`${ui}/**`, ...ignores],
    plugins: { ff: { meta: { name: "fluid-guardrails" }, rules }, outtrue },
    settings,
    rules: {
      ...Object.fromEntries(Object.keys(rules).map((id) => [`ff/${id}`, "error"])),
      ...Object.fromEntries(outtrueRules.map((id) => [`outtrue/${id}`, "error"])),
      "outtrue/layout-only-classname": ["error", layoutOnly],
      ...(hasUi ? {} : Object.fromEntries(NEEDS_UI.map((id) => [`outtrue/${id}`, "off"]))),
    },
  },
];

export default config;
