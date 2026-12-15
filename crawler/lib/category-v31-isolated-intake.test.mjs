import test from 'node:test';
import assert from 'node:assert/strict';
import { auditObservedIntake, SOURCE_CATEGORIES } from './category-v31-isolated-intake.mjs';

const raw=(records)=>({schema_version:'3.1.0',records});
const sample=(slug,id=1)=>{
 const {code}=SOURCE_CATEGORIES[slug];
 return {category_slug:slug,payload:{product:{product_id:id,categories:[{code}],obsolete:false},integrity:{anomalies:[]},topics:{positive:{items:[]},negative:{items:[]}},ingredients:{variants:[]},sales:{goods:null},reviews:{rating:{review_count:99}}}};
};

test('every source code reaches a distinct shadow category without production promotion',()=>{
 const result=auditObservedIntake(raw(Object.keys(SOURCE_CATEGORIES).map((k,i)=>sample(k,i+1))),[]);
 assert.equal(result.categoryCount,26);
 assert.equal(result.scenarioCount,130);
 assert.equal(result.productionEligible,0);
 assert.equal(result.signedGate.perCategory.sun_other.held,1);
 assert.equal(result.byCategory.sun_spray.scenarios.dry.held,1);
 assert.equal(result.byCategory.peeling_pad.scenarios.sensitive_barrier_caution.exclude,1);
});

test('dual pads share one identity but two category observations',()=>{
 const old={sample_key:100,tags:[{code:'001:002:010'},{code:'001:003:008'}]};
 const r=auditObservedIntake(raw([sample('mist')]),[old]);
 assert.equal(r.uniqueProducts,2);assert.equal(r.categoryMemberships,3);assert.equal(r.crossListedProducts,1);
 assert.equal(r.byCategory.peeling_pad.legacy,1);assert.equal(r.byCategory.partial_mask_pad.overlappingProducts,1);
 assert.throws(()=>auditObservedIntake(raw([sample('mist',100)]),[old]),/legacy_identity_overlap/);
});

test('placeholder base is never a formula; availability and sample count stay separate',()=>{
 const x=sample('eye_care');x.payload.ingredients.variants=[
  {sub_product_id:null,list_status:'unavailable',items:[]},
  {sub_product_id:5,list_status:'ok',items:[{korean:'물'}]}];
 x.payload.sales.goods={sale_status:'SELNG',available_stockcnt:999999999};
 const r=auditObservedIntake(raw([x]),[]);
 assert.equal(r.newMissingBase,1);assert.equal(r.newUntrustedStockValues,1);assert.equal(r.newLowReviewCount,1);
 assert.equal(r.byCategory.eye_care.availability.listed,1);assert.equal(r.signedGate.perCategory.eye_care.accepted,0);
});

test('label observations require matching polarity and positive counts; ambiguous evidence is not reused',()=>{
 const x=sample('wash_off_pack');x.payload.topics.positive.items=[{name:'보습잘되는',review_count:2},{name:'따가운',review_count:3}];
 x.payload.topics.negative.items=[{name:'따가운',review_count:1},{name:'눈통증있는',review_count:0}];
 const y=auditObservedIntake(raw([x]),[]).byCategory.wash_off_mask;
 assert.equal(y.ambiguousTopicLabels,0);
 assert.equal(y.axes.hydration.positive_only,1);
 assert.equal(y.axes.irritation.negative_only,1);assert.equal(y.axes.after_feel.not_observed,1);assert.equal(y.axes.eye_sting.not_observed,1);
});

test('incompatible and misclassified source payloads fail closed',()=>{
 const x=sample('mist');assert.throws(()=>auditObservedIntake({records:[x]},[]),/invalid_batch/);
 x.payload.product.categories=[];assert.throws(()=>auditObservedIntake(raw([x]),[]),/new_identity_or_category_mismatch/);
});
