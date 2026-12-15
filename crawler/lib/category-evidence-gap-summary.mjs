import { SOURCE_CATEGORIES } from './category-v31-isolated-intake.mjs';

const keys=Object.values(SOURCE_CATEGORIES).map(x=>x.key).sort();
const count=(x,ceiling)=>Number.isSafeInteger(x)&&x>=0&&x<=ceiling;

// Aggregate-only output; it accepts sanitized audit counts, not product records.
export function summarizeCategoryGaps(audit){
 if(Object.keys(audit?.byCategory??{}).sort().join(',')!==keys.join(','))throw Error('category_scope_mismatch');
 const categories={};let memberships=0;
 for(const key of keys){
  const g=audit.byCategory[key];
  if(!count(g?.new,1e6)||!count(g?.legacy,1e6)||g.new+g.legacy===0)throw Error('invalid_label_count');
  const n=g.new+g.legacy;
  const fields=[g.missingBaseListing,g.review_count_below_100,g.review_count_100_plus,g.review_count_missing,g.availability?.missing??0];
  if(!fields.every(v=>count(v,n))||fields[1]+fields[2]+fields[3]!==n)throw Error('inconsistent_review_bins');
  const axisRows=Object.entries(g.axes??{});
  if(!axisRows.length||!axisRows.every(([k,v])=>/^[a-z_]+$/.test(k)&&
   ['positive_only','negative_only','mixed','not_observed'].every(f=>count(v?.[f],n))&&
   v.positive_only+v.negative_only+v.mixed+v.not_observed===n))throw Error('inconsistent_axis_bins');
  const unobserved=axisRows.filter(([,v])=>v.not_observed===n).map(([k])=>k).sort();
  const independentUseEvidence=unobserved.filter(k=>k==='coverage'&&key.startsWith('sun_'));
  categories[key]={sampleMemberships:n,missingBaseListing:fields[0],under100Reviews:fields[1],
   unknownReviewCount:fields[3],missingAvailability:fields[4],unobservedAxes:unobserved,
   independentUseEvidence,requiresReviewCohort:true,productionEligible:false};
  memberships+=n;
 }
 if(memberships!==audit.categoryMemberships)throw Error('inconsistent_membership_total');
 return {memberships,categoriesWithUnobservedAxes:Object.values(categories).filter(c=>c.unobservedAxes.length).length,categories,productionEligible:false};
}
