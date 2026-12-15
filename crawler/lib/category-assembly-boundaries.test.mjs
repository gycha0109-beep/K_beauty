import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyObservedAssembly as classify, resolveNumberedTableGaps as resolve} from './category-assembly-boundaries.mjs';
const t=(name,id=1)=>({sub_product_name:name,sub_product_id:id,list_status:'ok',items:[{ingredient:'sanitized'}]});
const none={...t('기본',null),list_status:'missing',items:null};
test('same-name renewal is not two steps, and base absence is not a zero',()=>{
 const r=classify('nose_pack',[none,t('까만 참숯 코팩'),t('리뉴얼 전. 까만 참숯 코팩',2)]);
 assert.equal(r.classification,'renewal_candidates');
 assert.equal(r.historicalTables,1);
 assert.equal(r.baseTables,0);
 assert.equal(r.score,null);
});
test('step gaps remain uncovered, not filled by guessed or merged ingredients',()=>{
 const r=classify('nose_pack',[none,t('STEP1'),t('STEP3',3)]);
 assert.equal(r.classification,'component_labels_with_step_gap');
 assert.deepEqual(r.missingNumberedSteps,[2]);
 assert.equal(r.mergeIngredientTables,false);
 assert.equal(r.productionEligible,false);
});
test('label roles can identify candidates but fuzzy and duplicated roles must abstain',()=>{
 assert.equal(classify('peel_off_pack',[none,t('앰플'),t('파우더',2)]).classification,'multiple_component_candidates');
 assert.equal(classify('peel_off_pack',[none,t('카밍파우더팩'),t('식물앰플파우더',2)]).classification,'unresolved_variants');
 assert.equal(classify('nose_pack',[t('1제'),t('STEP01',2)]).classification,'unresolved_variants');
 assert.equal(classify('nose_pack',[t('기본',null)]).classification,'single_list_observed');
});
test('an exact-version official tool instruction can explain, but never fill, a missing table',()=>{
 const observed=classify('nose_pack',[none,t('STEP1'),t('STEP3',3)]);
 const label={exactSaleVersion:true,source:{type:'manufacturer',digest:'a'.repeat(64)},
  steps:[{number:1,role:'cosmetic'},{number:2,role:'tool_only'},{number:3,role:'cosmetic'}]};
 assert.equal(resolve(observed,label).status,'tool_step_not_ingredient_table');
 assert.equal(resolve(observed,label).score,null);
 assert.equal(resolve(observed,{...label,exactSaleVersion:false}).reason,'exact_protocol_unverified');
 assert.equal(resolve(observed,{...label,steps:[{number:2,role:'cosmetic'}]}).reason,'cosmetic_step_table_missing');
 assert.equal(resolve(observed,{...label,steps:[{number:2,role:'tool_only'},{number:2,role:'cosmetic'}]}).reason,'invalid_protocol_step');
});
