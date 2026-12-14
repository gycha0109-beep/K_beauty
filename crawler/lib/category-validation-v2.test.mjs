import assert from 'node:assert/strict';
import test from 'node:test';
import { CATEGORY_EVALUATION_V1 as base } from './category-evaluation-shadow.mjs';
import {RULES, assessTrial, validateSample, verifyBatch, formulaFingerprint} from './category-validation-v2.mjs';

const src=type=>({type,digest:'b'.repeat(64),checkedOn:'2026-12-14'});
const fact=value=>({value,source:src('label')});
function fixture(category){
  const spec=RULES[category], identity={provider:'mock',id:'fake-001',market:'KR',formulation:'fake-v1',source:src('manufacturer')};
  const ingredients=['Water','Glycerin'];
  const values={eye_specific:'eye_area',eye_or_lip_specific:'both',exfoliation_method:'mechanical',mist_family:'water',
    pad_mode:'dual',face_label:'face',nose_specific:'nose',sun_label:{spf:50,uva:'PA++++'},
    spray_instruction:'indirect_face',wear_time:15,mask_purpose:'both',removal_target:'both',cleansing_use:'both'};
  return {category,identity,categorySource:src('label'),formula:{identity,source:src('label'),complete:true,ingredients,digest:formulaFingerprint(ingredients)},
    facts:Object.fromEntries([['use_mode',fact(spec.mode)],...spec.fields.map(k=>[k,fact(values[k]??'declared')])]),
    review:{identity,source:src('internal_review'),population:'fixture-a',scope:'product_version',total:12,
      topics:[{id:'t1',axis:spec.axes[0],label:'가상 관측',polarity:'positive',count:3,population:'fixture-a'}]}};
}
test('all 26 original categories are covered, each with a unique evidence contract',()=>{
  assert.deepEqual(Object.keys(RULES).sort(),Object.keys(base).sort());
  assert.equal(new Set(Object.values(RULES).map(r=>JSON.stringify(r))).size,26);
});
for (const category of Object.keys(RULES))test('synthetic '+category,()=>{
  const s=fixture(category);
  assert.deepEqual(validateSample(s).hold,[]);
  for(const skinType of ['dry','oily','combination','sensitive']){
    const out=assessTrial(s,{intent:base[category].intents[0],skinType});
    assert.equal(out.status,category==='sun_other'?'classify_first':'trial_ready');
    assert.equal(out.score,null);assert.equal(out.productionEligible,false);
  }
  delete s.facts[RULES[category].fields[0]];
  assert(validateSample(s).hold.some(x=>x.startsWith('missing_')));
});
test('country and reformulation cannot be substituted',()=>{
  const s=fixture('eye_care');
  s.formula.identity={...s.identity,market:'US'};
  s.review.identity={...s.identity,formulation:'v2'};
  assert.deepEqual(validateSample(s).hold,['exact_formula_not_verified','review_identity_or_source_unverified']);
});
test('review population mismatch, impossible counts and duplicate tags block',()=>{
  for(const change of [s=>{s.review.topics[0].count=13;},s=>{s.review.topics[0].population='another';},s=>s.review.topics.push({...s.review.topics[0]})]){
    const s=fixture('cleanser_gel');change(s);assert.equal(validateSample(s).reviewValid,false);
  }
});
test('offer and product reviews are not interchangeable',()=>{
  const s=fixture('eye_care');s.review.scope='offer_version';s.review.offer='wrong';
  assert(validateSample(s).hold.includes('review_population_unverified'));
});
test('duplicate offers and conflicting same-version formula cannot inflate coverage',()=>{
  const a=fixture('eye_care'),b=structuredClone(a);b.identity.offer='alt-sale';b.formula.ingredients=['Water'];
  b.formula.digest=formulaFingerprint(b.formula.ingredients);
  let report=verifyBatch({schemaVersion:'category-validation-v2',samples:[a,b]});
  assert.equal(report.perCategory.eye_care.rejected,2);
  assert.equal(report.blockedReasons.conflicting_same_version_formula,2);
  b.identity.formulation='fake-v2';
  b.formula.identity.formulation='fake-v2';b.review.identity.formulation='fake-v2';
  report=verifyBatch({schemaVersion:'category-validation-v2',samples:[a,b]});
  assert.equal(report.perCategory.eye_care.accepted,2);
});
test('compound facts and missing formula are not safety assumptions',()=>{
  const s=fixture('eye_care'), profile={intent:'hydration',exactAvoidIngredients:[' glycerin ']};
  assert.equal(assessTrial(s,profile).status,'exclude');
  s.formula.complete=false;
  assert.equal(assessTrial(s,profile).status,'held');
  s.formula.complete=true;s.formula.ingredients.push('unhashed');
  assert.equal(assessTrial(s,profile).status,'invalid');
});
test('official intended area and user goal trump review positivity',()=>{
  let s=fixture('lip_eye_remover');s.facts.eye_or_lip_specific.value='lip';
  assert.equal(assessTrial(s,{area:'eye',intent:'makeup_removal'}).status,'exclude');
  s=fixture('wash_off_mask');s.facts.mask_purpose.value='oil_control';
  assert.equal(assessTrial(s,{intent:'hydration'}).status,'exclude');
});
test('category-specific checks hold for sunscreen spray and exfoliating pad',()=>{
  let s=fixture('sun_spray');s.facts.spray_instruction.value='body_only';
  assert.equal(assessTrial(s,{intent:'sun_reapplication'}).status,'exclude');
  s=fixture('peeling_pad');
  assert.equal(assessTrial(s,{intent:'exfoliation',skinCurrentlyDamaged:true}).status,'exclude');
  assert(assessTrial(s,{intent:'exfoliation',skinType:'sensitive'}).warnings.includes('mechanical_exfoliation_sensitivity'));
  s.facts.pad_mode.value='lay_on';
  assert.equal(assessTrial(s,{intent:'exfoliation'}).status,'held');
});
test('unobserved stays unobserved, source weights cannot alter output',()=>{
  const s=fixture('eye_care');s.review.topics=[];
  assert.equal(assessTrial(s,{intent:'hydration'}).axes.eye_sting,'unobserved');
  s.review.topics=[{id:'1',axis:'eye_sting',label:'가상 눈 자극',polarity:'negative',count:2,population:'fixture-a'}];
  const v=assessTrial(s,{intent:'hydration'});s.review.topics[0].rawScore=1e8;
  assert.deepEqual(assessTrial(s,{intent:'hydration'}),v);
  assert(v.warnings.includes('observed_eye_sting_review'));
});
test('partial and mixed valid/invalid submission returns only aggregates',()=>{
  const out=verifyBatch({schemaVersion:'category-validation-v2',samples:[fixture('eye_care'),{category:'__proto__'}]});
  assert.equal(out.sampleCount,2);assert.equal(out.perCategory.eye_care.accepted,1);
  assert.equal(out.perCategory.unknown.rejected,1);assert(!JSON.stringify(out).includes('fake-001'));
});