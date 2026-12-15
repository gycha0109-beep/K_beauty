import test from 'node:test';
import assert from 'node:assert/strict';
import {SOURCE_CATEGORIES} from './category-v31-isolated-intake.mjs';
import {summarizeCategoryGaps} from './category-evidence-gap-summary.mjs';
const fixture=()=>({categoryMemberships:26,byCategory:Object.fromEntries(Object.values(SOURCE_CATEGORIES).map(({key})=>[key,{
 new:1,legacy:0,missingBaseListing:1,review_count_below_100:0,review_count_100_plus:0,review_count_missing:1,availability:{missing:1},product_id:'never-export',
 axes:{[key.startsWith('sun_')?'coverage':'hydration']:{positive_only:0,negative_only:0,mixed:0,not_observed:1}}
}]))});
test('reports aggregate blockers without product IDs, scores or live readiness',()=>{
 const x=summarizeCategoryGaps(fixture());
 assert.equal(x.memberships,26);
 assert.equal(x.categoriesWithUnobservedAxes,26);
 assert.equal(x.categories.eye_care.unknownReviewCount,1);
 assert.deepEqual(x.categories.sun_spray.independentUseEvidence,['coverage']);
 assert.deepEqual(x.categories.eye_care.independentUseEvidence,[]);
 assert.equal(JSON.stringify(x).includes('never-export'),false);
 assert.equal(x.productionEligible,false);
});
test('rejects incomplete scope, invalid bins, and inconsistent membership totals',()=>{
 const x=fixture();delete x.byCategory.eye_care;
 assert.throws(()=>summarizeCategoryGaps(x),/scope/);
 const y=fixture();y.byCategory.eye_care.axes.hydration.negative_only=1;
 assert.throws(()=>summarizeCategoryGaps(y),/axis_bins/);
 const z=fixture();z.categoryMemberships--;
 assert.throws(()=>summarizeCategoryGaps(z),/membership_total/);
});
