import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const profiles = [
  { skinType:'dry', mainConcern:'dehydration', preferredTexture:'cream' },
  { skinType:'oily', mainConcern:'oiliness', preferredTexture:'gel' },
  { skinType:'combination', mainConcern:'pores', preferredTexture:'lotion', sunscreenIntent:true },
  { skinType:'sensitive', sensitivity:'high', mainConcern:'barrier', eyeSensitive:true, verySensitivePeriod:true }
];

async function main() {
  const [referenceEngine, compareEngine]=process.argv.slice(2);
  if(!referenceEngine||!compareEngine)throw new TypeError('engines_required');
  const products=JSON.parse(readFileSync(0,'utf8'));
  if(!Array.isArray(products)||new Set(products.map(p=>p?.id)).size!==products.length)throw new TypeError('invalid_snapshot');
  const [a,b]=await Promise.all([referenceEngine,compareEngine].map(p=>import(pathToFileURL(resolve(p)).href)));
  const ids=(engine)=>products.filter(p=>engine.CATEGORY_ORDER.includes(engine.getProductCategorySlot(p))).map(p=>p.id);
  assert.deepEqual(ids(a),ids(b),'catalog eligibility changed');
  const allowed=new Set(ids(a)), eligible=products.filter(p=>allowed.has(p.id));
  const results=profiles.map(profile=>{
    const rank=engine=>eligible.map(p=>engine.scoreCanonicalProduct(p,profile)).sort(engine.compareRankedProducts)
      .map(({id,score,score_breakdown,matched_signals})=>({id,score,score_breakdown,matched_signals}));
    assert.deepEqual(rank(a),rank(b),'existing score or ranking changed');
    const sun=engine=>{
      const groups=engine.filterSunscreenCandidates(eligible.filter(p=>engine.getProductCategorySlot(p)==='sunscreen'),profile);
      const raw=groups.strictCandidates.length?groups.strictCandidates:groups.penaltyOnlyCandidates;
      const {topPick,altPick,meta}=engine.pickTopSunscreen(raw.map(p=>engine.scoreSunscreenProduct(p,profile)));
      return {topPick:topPick?.id,altPick:altPick?.id,meta};
    };
    assert.deepEqual(sun(a),sun(b),'sunscreen selection changed');return {compared:eligible.length,sunscreenSelection:'match'};
  });
  console.log(JSON.stringify({catalog:products.length,eligible:eligible.length,comparisons:results.reduce((sum,r)=>sum+r.compared,0),profiles:results}));
}
main().catch(()=>{console.error('Existing recommendation parity failed. No private rows emitted.');process.exitCode=1;});
