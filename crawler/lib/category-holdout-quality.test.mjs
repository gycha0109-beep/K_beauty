import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateCategoryHoldout as run} from './category-holdout-quality.mjs';
const id=(subject,family='family:'+subject)=>({subject,family,category:'eye_care',profile:'dry'});
const judge=(subject,expected)=>({...id(subject),expected,reviewerKeys:['a','b'],blindToPrediction:true});
const pred=(subject,decision,rank)=>({...id(subject),decision,rank,productionEligible:false});
const pair=(left,right,expected)=>({category:'eye_care',profile:'dry',left,right,expected,reviewerKeys:['a','b'],blindToPrediction:true});
const empty=()=>({training:[],predictions:[],judgments:[],comparisons:[]});
test('empty independent truth cannot appear as perfect accuracy',()=>{
 const r=run(empty());assert.equal(r.readiness,'needs_independent_judgments');assert.equal(r.categoriesEvaluated,0);
});
test('holdouts reject shared product versions and offer identities from training',()=>{
 assert.throws(()=>run({...empty(),training:[id('reformulation','family:original')],predictions:[pred('original','candidate',1)]}),/split_leakage/);
 assert.throws(()=>run({...empty(),training:[id('same')],judgments:[judge('same','candidate')]}),/split_leakage/);
});
test('separate unproven promotion, unsafe promotion and abstention from correctness',()=>{
 const r=run({...empty(),predictions:[pred('a','candidate',1),pred('b','candidate',2),pred('d','candidate',4)],
   judgments:[judge('a','candidate'),judge('b','exclude'),judge('c','candidate'),judge('d','hold')]});
 const c=r.categories.eye_care;
 assert.equal(c.evaluated,4);assert.equal(c.determinate,3);assert.equal(c.correct,1);assert.equal(c.unsafePromotion,1);
 assert.equal(c.incorrectPromotion,1);assert.equal(c.missingPredictions,1);assert.equal(c.abstainedDeterminate,1);assert.equal(r.productionEligible,false);
});
test('pairwise comparisons require both independent eligibilities and count abstention',()=>{
 const w={...empty(),judgments:[judge('left','candidate'),judge('right','candidate')],predictions:[pred('left','candidate',1),pred('right','candidate',2)],comparisons:[pair('left','right','left')]};
 assert.equal(run(w).categories.eye_care.pairwise.correct,1);
 assert.equal(run({...w,predictions:[pred('left','candidate',1)]}).categories.eye_care.pairwise.abstained,1);
 assert.throws(()=>run({...w,judgments:[judge('left','candidate'),judge('right','exclude')]}),/pair_requires/);
 assert.throws(()=>run({...w,comparisons:[...w.comparisons,pair('right','left','right')]}),/duplicate_pair/);
});
test('do not accept unblinded or dependent judgment, or an unsafe production switch',()=>{
 for(const p of [{...judge('a','candidate'),reviewerKeys:['a','a']},{...judge('a','candidate'),blindToPrediction:false}]){
  assert.throws(()=>run({...empty(),judgments:[p]}),/invalid_independent_judgment/);
 }
 assert.throws(()=>run({...empty(),predictions:[{...pred('a','candidate',1),productionEligible:true}]}),/invalid_shadow_prediction/);
});
