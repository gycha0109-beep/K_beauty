import test from 'node:test';
import assert from 'node:assert/strict';
import {compareDeclaredFormulas as compare} from './category-declared-formula-compare.mjs';
const source={kind:'manufacturer',documentHash:'a'.repeat(64),checkedOn:'2026-12-15'};
const official={source,complete:true,ingredients:['정제수','1,2-헥산다이올','소듐벤조에이트(0.5%)']};
const row=(id,ingredients)=>({sub_product_id:id,list_status:'ok',count:ingredients.length,items:ingredients.map(korean=>({korean}))});
const list=['정제수, 증류수, 물','1,2-헥산다이올, 1,2-헥산디올(구명칭)','소듐벤조에이트'];
test('aliases and decimal declarations do not split the ingredient or imply concentrations',()=>{
 const r=compare(official,[row(null,list)]);
 assert.equal(r.status,'single_ordered_match_binding_unverified');
 assert.equal(r.counts.orderedMatches,1);
 assert.equal(r.exactMarketedFormulaVerified,false);
 assert.equal(r.score,null);assert.equal(r.productionEligible,false);
});
test('variant-only and reordered lists never become a single selectable base',()=>{
 const r=compare(official,[{sub_product_id:null,list_status:'unavailable',count:0,items:[]},row(1,list),row(2,list.slice().reverse()),row(3,['정제수','1,2-헥산다이올','알란토인'])]);
 assert.equal(r.status,'single_ordered_match_binding_unverified');
 assert.deepEqual(r.counts,{compared:3,baseMissing:true,orderedMatches:1,orderDiffers:1,different:1});
 assert.equal(compare(official,[row(1,list),row(2,list)]).status,'multiple_compatible_declarations');
});
test('whole formulation is not asserted even after verified option binding',()=>{
 const r=compare(official,[row(null,list)],{marketMatch:true,optionMatch:true,versionMatch:true});
 assert.equal(r.status,'single_ordered_match_with_binding_evidence');
 assert.equal(r.exactMarketedFormulaVerified,false);
});
test('official source rejects unusual digests, dates and unverifiable publisher',()=>{
 for(const s of [undefined,{...source,documentHash:'x'},{...source,checkedOn:'2026-02-30'},{...source,kind:'storefront'}]){
  assert.equal(compare({...official,source:s},[row(null,list)]).status,'official_declaration_unverified');
 }
});

test('a valid thousands separator in a concentration does not change declared ingredient identity',()=>{
 const publicList={source:{kind:'manufacturer',documentHash:'d'.repeat(64),checkedOn:'2026-12-15'},complete:true,ingredients:['파파인(1,923ppm)']};
 const comparison=compare(publicList,[{list_status:'ok',sub_product_id:null,count:1,items:[{korean:'파파인'}]}]);
 assert.equal(comparison.status,'single_ordered_match_binding_unverified');
 assert.equal(comparison.exactMarketedFormulaVerified,false);
 assert.equal(comparison.score,null);
 assert.equal(compare({...publicList,ingredients:['파파인(1,92ppm)']},[{list_status:'ok',count:1,items:[{korean:'파파인'}]}]).status,'ingredient_mismatch_review');
});
