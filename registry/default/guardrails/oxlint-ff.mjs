// Fluid Functionalism's own rules as an Oxlint plugin. oxlint.json loads it.
import { checks, projectRules } from "./checks.mjs";
import { idle, rules, told } from "./plugin.mjs";

const all = { ...Object.fromEntries([...checks, ...projectRules].map((r) => [r.id.slice(3), idle()])), ...rules };

export default {
  meta: { name: "ff" },
  rules: Object.fromEntries(Object.entries(all).map(([id, rule]) => [id, told(rule)])),
};
