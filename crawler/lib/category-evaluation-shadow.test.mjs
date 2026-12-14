import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORY_EVALUATION_V1 as registry, evaluateCategoryShadow as evaluate } from './category-evaluation-shadow.mjs';
import { computeReviewSignalScore } from '../../lib/review-signals.js';

const verified = Object.freeze({identityVerified:true, marketVerified:true, formulaVerified:true, intendedAreaVerified:true, admissionVerified:true});
const probes = {dry:{skinType:'dry'}, oily:{skinType:'oily'}, sensitive:{skinType:'sensitive',sensitivity:'high'}, makeup:{mainConcern:'pilling'}};
test('26 types and approved partition, with unique labels', () => {
  assert.equal(Object.keys(registry).length,26);
  assert.equal(new Set(Object.values(registry).map(p=>p.label)).size,26);
  for (const [mode,n] of Object.entries({extend:6,adapt:8,new:11,classify:1})) {
    assert.equal(Object.values(registry).filter(p=>p.mode===mode).length,n);
  }
});
for (const [category,p] of Object.entries(registry)) test(category+' abstains without evidence across four profiles', () => {
  for(const profile of Object.values(probes)){
    const v=evaluate({category,intent:p.intents[0],profile});
    assert.equal(v.score,null);
    assert.equal(v.productionEligible,false);
    assert.equal(v.status,p.mode==='classify'?'needs_classification':'held');
  }
});
test('eye-care separates eye discomfort, skin comfort and unsupported efficacy', () => {
  const e={...verified,reviewPopulationVerified:true,eyeTopics:{review_count:10,positive:[{label:'촉촉한',count:4}],negative:[{label:'눈시림있는',count:1}]}};
  const v=evaluate({category:'eye_care',intent:'hydration',evidence:e});
  assert.equal(v.axisCoverage.hydration,'one_direction');
  assert.equal(v.axisCoverage.dark_circles,'unknown');
  assert.deepEqual(v.warnings,['reported_eye_sting']);
  for(const intent of ['wrinkles','dark_circles','puffiness','milia']) assert.equal(evaluate({category:'eye_care',intent,evidence:e}).status,'unsupported_intent');
  assert.equal(evaluate({category:'eye_care',intent:'hydration',evidence:{...e,reviewPopulationVerified:false}}).axisCoverage,null);
});
test('allergen is a hard exclusion and missing formula is not safe', () => {
  const input={category:'eye_care',intent:'hydration'};
  assert.equal(evaluate({...input,evidence:{...verified,verifiedAllergenConflict:true}}).status,'excluded');
  assert(evaluate({...input,evidence:{...verified,formulaVerified:false}}).reasons.includes('formulaVerified'));
});
test('eye-care rejects duplicates and out-of-population counts', () => {
  for (const positive of [[{label:'촉촉한',count:11}],[{label:'촉촉한',count:3},{label:' 촉촉한',count:1}]]) {
    const v=evaluate({category:'eye_care',intent:'hydration',evidence:{...verified,reviewPopulationVerified:true,eyeTopics:{review_count:10,positive,negative:[]}}});
    assert(v.reasons.includes('validEyeTopics'));
  }
});
test('spray requires label and verified application while other sun is classification-only', () => {
  const v=evaluate({category:'sun_spray',intent:'sun_reapplication',evidence:verified});
  assert.deepEqual(v.reasons,['verifiedSunLabel','verifiedApplicationInstructions']);
  assert.equal(evaluate({category:'sun_other',intent:'sun_reapplication',evidence:{...verified,verifiedSunLabel:true}}).status,'needs_classification');
});
test('sensitivity changes abrasion warning; damaged skin excludes exfoliants', () => {
  const i={category:'peeling_pad',intent:'exfoliation',evidence:{...verified,exfoliationMethod:'mechanical'}};
  assert.deepEqual(evaluate({...i,profile:probes.sensitive}).warnings,['mechanical_exfoliation_sensitivity']);
  assert.deepEqual(evaluate({...i,profile:probes.oily}).warnings,[]);
  assert.equal(evaluate({...i,profile:{sunburn:true}}).status,'excluded');
});
test('only legacy review scorer may supply a single capped adjustment; source score ignored', () => {
  const product={category:'cleanser'};
  const signals={positive:[{label:'촉촉한',count:100,mapped:['dehydration'],score:9999}],negative:[]};
  const profile={mainConcern:'dehydration',skinType:'dry'};
  const payload={category:'cleanser_gel',intent:'daily_cleanse',product,profile,evidence:{...verified,reviewPopulationVerified:true,reviewMappingVerified:true,reviewSignalsApproved:true,reviewSignals:signals}};
  const old=computeReviewSignalScore(signals,profile,product);
  assert(old.positive.length>0);
  const result=evaluate(payload);
  assert.equal(result.reviewAdjustment,old.total);
  assert(Math.abs(result.reviewAdjustment)<=10);
  assert.equal(result.score,null);
  assert.equal(evaluate({...payload,evidence:{...payload.evidence,reviewPopulationVerified:false}}).reviewAdjustment,null);
});
test('unexpected JS object keys and unrelated categories are not routed', () => {
  for(const category of ['constructor','__proto__','cleanser','sunscreen','toner_pad']) assert.equal(evaluate({category}).status,'not_in_scope');
});