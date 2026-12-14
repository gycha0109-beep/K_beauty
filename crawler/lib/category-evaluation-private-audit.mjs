import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { CATEGORY_EVALUATION_V1 as registry, evaluateCategoryShadow } from './category-evaluation-shadow.mjs';

// Run on a private, minimized export. Only aggregate counts are emitted.
const rows = JSON.parse(readFileSync(0,'utf8'));
if (!Array.isArray(rows)) throw Error('Expected a private observation array');
const profiles = [{skinType:'dry'},{skinType:'oily'},{sensitivity:'high'},{mainConcern:'makeup'}];
const result = {uniqueProducts:0, comparisons:0, categories:{}};
const seen = new Set();
for (const row of rows) {
  if (!Number.isSafeInteger(row.sample) || seen.has(row.sample)) throw Error('Missing or duplicate catalog sample');
  seen.add(row.sample);
  for (const [category,p] of Object.entries(registry)) {
    if (!row.labels?.includes(p.label)) continue;
    const stats = result.categories[category] ??= {products:0, catalogAgreement:0, comparisons:0, held:0, observedAxes:{}};
    stats.products++;
    if (row.catalog_category === category || category === 'cleanser_gel' && row.catalog_category === 'cleanser') stats.catalogAgreement++;
    for (const [i,profile] of profiles.entries()) {
      const v = evaluateCategoryShadow({category, intent:p.intents[0], profile, evidence:{
        observedTopics:{positive:row.positive,negative:row.negative},
        // The current export does not prove a unified review population, exact
        // marketed formulation, use instructions, or category admission.
        reviewPopulationVerified:false
      }});
      assert.equal(v.productionEligible,false);
      assert.equal(v.score,null);
      stats.comparisons++;
      stats.held+=Number(v.status==='held');
      result.comparisons++;
      if (!i) for (const [axis,status] of Object.entries(v.axisCoverage??{})) {
        if(status!=='unknown') stats.observedAxes[axis]=(stats.observedAxes[axis]??0)+1;
      }
    }
  }
}
result.uniqueProducts=seen.size;
console.log(JSON.stringify(result,null,2));