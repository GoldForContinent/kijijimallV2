/* Checks the business catalogue is internally consistent: every group has
   types, every type has a flow, and the flows map onto the dashboards.
   Run with:  npx tsx scripts/check-catalogue.ts                             */

import { GROUPS, CATALOGUE, STORE_FLOWS, isStoreFlow, DASHBOARD_LABEL } from "@/lib/catalogue";

let failed = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`);
};

console.log(`catalogue: ${CATALOGUE.length} business types across ${GROUPS.length} groups\n`);

for (const g of GROUPS) {
  const items = CATALOGUE.filter((c) => c.group === g.key);
  check(items.length > 0, `group "${g.label}" has ${items.length} types`);
  for (const c of items) {
    const hasFlow = !!DASHBOARD_LABEL[c.flowType];
    check(hasFlow, `  ${c.name} -> flow "${c.flowType}" (${DASHBOARD_LABEL[c.flowType] ?? "UNKNOWN"})`);
    check(!!c.slug && !!c.name && !!c.icon, `  ${c.name} has a slug, name and icon`);
    check(c.blurb.length > 8, `  ${c.name} has a blurb`);
  }
}

console.log("");
const slugs = CATALOGUE.map((c) => c.slug);
check(new Set(slugs).size === slugs.length, "all slugs are unique");

const flows = [...new Set(CATALOGUE.map((c) => c.flowType))];
console.log(`\nflows used: ${flows.join(", ")}`);
for (const f of flows) check(!!DASHBOARD_LABEL[f], `flow "${f}" has a dashboard label`);

console.log(`\nstore-front flows: ${STORE_FLOWS.join(", ")}`);
for (const c of CATALOGUE) {
  const storefront = isStoreFlow(c.flowType);
  const listing = c.flowType === "listing" || c.flowType === "housing";
  check(storefront || listing, `  ${c.name}: storefront=${storefront} listing=${listing}`);
}

console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
