// outtrue as an Oxlint plugin, told where this project keeps its components.
// oxlint.json loads it.
import outtrue from "outtrue";
import { NEEDS_UI, hasUi, idle, told } from "./plugin.mjs";

export default {
  meta: { name: "outtrue" },
  rules: Object.fromEntries(
    Object.entries(outtrue.rules).map(([id, rule]) => [id, !hasUi && NEEDS_UI.includes(id) ? idle(rule) : told(rule)]),
  ),
};
