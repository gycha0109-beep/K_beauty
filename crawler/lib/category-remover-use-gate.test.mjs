import test from 'node:test';
import assert from 'node:assert/strict';
import {compareRemoverUse as gate} from './category-remover-use-gate.mjs';
const lash={area:'lashes',makeup:'mascara',wear:'waterproof'};
const lip={area:'lips',makeup:'lip_color',wear:'ordinary'};
const label={market:'KR',exactSaleVersion:true,source:{type:'label',digest:'a'.repeat(64)},
 allowedAreas:['lashes','lips'],explicitUses:[lash,lip]};
const run=(l,r)=>gate(l,{...r,market:'KR'});
test('mascara evidence must not extend to waterproof lipstick or eyeliner',()=>{
 assert.equal(run(label,lash).status,'label_use_matches');
 assert.equal(run(label,lip).status,'label_use_matches');
 assert.equal(run(label,{...lip,wear:'waterproof'}).status,'held');
 assert.equal(run(label,{...lash,makeup:'eyeliner'}).status,'held');
 assert.equal(run(label,{...lash,area:'full_face'}).status,'outside_label_scope');
});
test('formula resemblance, overseas label, pick-up listings and unbound options cannot replace local evidence',()=>{
 for(const bad of [{market:'US'},{exactSaleVersion:false},{source:{type:'retailer',digest:'a'.repeat(64)}}]){
  const r=run({...label,...bad},lash);
  assert.equal(r.status,'held');assert.equal(r.score,null);assert.equal(r.productionEligible,false);
 }
});
test('incorrect scope mapping and general safety guarantees are not accepted',()=>{
 assert.equal(run({...label,allowedAreas:['eyelid']},lash).reason,'invalid_scope_evidence');
 assert.equal(run(label,{...lash,area:'inner_eye'}).reason,'request_not_mapped');
 assert.equal(run(label,lash).reason,'no_removal_ranking_or_safety_inference');
});
