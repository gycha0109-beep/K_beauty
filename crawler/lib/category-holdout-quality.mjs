import { RULES } from './category-validation-v2.mjs';

const keys=/^[A-Za-z0-9._:-]{1,120}$/u;
const fields=(values)=>values.every(x=>typeof x==='string'&&keys.test(x));
const idx=x=>JSON.stringify([x.category,x.profile,x.subject]);
const pairIdx=x=>JSON.stringify([x.category,x.profile,x.left,x.right]);
const decisions=new Set(['candidate','exclude','hold']);
const preference=new Set(['left','right','tie','hold']);
const parse=(x)=>Array.isArray(x)&&x.length<=20000;
const checked=x=>x&&fields([x.subject,x.family])&&typeof x.category==='string'&&Object.hasOwn(RULES,x.category)&&fields([x.profile]);
function independent(reviewIds) {
 return Array.isArray(reviewIds)&&reviewIds.length>=2&&fields(reviewIds)&&new Set(reviewIds).size===reviewIds.length;
}
function shape(s){
 if(!s||!parse(s.training)||!parse(s.predictions)||!parse(s.judgments)||!parse(s.comparisons))throw Error('invalid_holdout_contract');
}
function unique(rows,key,label) {
 const m=new Map();
 for(const x of rows){const k=key(x);if(m.has(k))throw Error(label);m.set(k,x);}
 return m;
}

// No recommendations are generated here. Compare the existing isolated variant
// against independently adjudicated blind cases, without deriving answers from
// vendor popularity, raw review signals or the candidate model.
export function evaluateCategoryHoldout(input){
 shape(input);
 const {training,predictions,judgments,comparisons}=input, trainSubjects=new Set(),trainFamilies=new Set();
 for(const row of training){
  if(!row||!fields([row.subject,row.family]))throw Error('invalid_training_identity');
  trainSubjects.add(row.subject);trainFamilies.add(row.family);
 }
 const familyOf=new Map();
 for(const p of [...predictions,...judgments]){
  if(!checked(p))throw Error('invalid_holdout_identity');
  if(trainSubjects.has(p.subject)||trainFamilies.has(p.family))throw Error('split_leakage_product_version_or_offer');
  if(familyOf.has(p.subject)&&familyOf.get(p.subject)!==p.family)throw Error('conflicting_family');
  familyOf.set(p.subject,p.family);
 }
 for(const p of predictions){
  if(!decisions.has(p.decision)||p.productionEligible!==false||
  (p.rank!=null&&(p.decision!=='candidate'||!Number.isSafeInteger(p.rank)||p.rank<1)))throw Error('invalid_shadow_prediction');
 }
 const pred=unique(predictions,idx,'duplicate_prediction'), judged=unique(judgments,idx,'duplicate_independent_judgment');
 const stats=Object.create(null);
 for(const j of judgments){
  if(!decisions.has(j.expected)||!independent(j.reviewerKeys)||j.blindToPrediction!==true)throw Error('invalid_independent_judgment');
  const s=stats[j.category]??={evaluated:0,determinate:0,correct:0,unresolved:0,unsafePromotion:0,incorrectPromotion:0,missedCandidate:0,abstainedDeterminate:0,missingPredictions:0,pairwise:{evaluated:0,determinate:0,correct:0,abstained:0,unresolved:0}};
  const p=pred.get(idx(j));
  s.evaluated++;
  if(!p)s.missingPredictions++;
  const decision=p?.decision??'hold';
  if(j.expected==='hold'){
   s.unresolved++;
   if(decision==='candidate')s.incorrectPromotion++;
   continue;
  }
  s.determinate++;
  if(decision===j.expected)s.correct++;
  else if(j.expected==='exclude'&&decision==='candidate')s.unsafePromotion++;
  else if(j.expected==='candidate'&&decision==='exclude')s.missedCandidate++;
  if(decision==='hold')s.abstainedDeterminate++;
 }
 unique(comparisons,c=>pairIdx({...c,left:[c.left,c.right].sort()[0],right:[c.left,c.right].sort()[1]}),'duplicate_pair_judgment');
 for(const c of comparisons){
  if(!c||!Object.hasOwn(RULES,c.category)||!fields([c.profile,c.left,c.right])||c.left===c.right||
     !preference.has(c.expected)||!independent(c.reviewerKeys)||c.blindToPrediction!==true)throw Error('invalid_independent_pair');
  const left={category:c.category,profile:c.profile,subject:c.left},right={...left,subject:c.right};
  const lKey=idx(left),rKey=idx(right), lj=judged.get(lKey),rj=judged.get(rKey);
  if(lj?.expected!=='candidate'||rj?.expected!=='candidate')throw Error('pair_requires_two_independently_eligible_items');
  const out=stats[c.category].pairwise;
  out.evaluated++;
  if(c.expected==='hold'){out.unresolved++;continue;}
  out.determinate++;
  const l=pred.get(lKey),r=pred.get(rKey);
  if(l?.decision!=='candidate'||r?.decision!=='candidate'||l.rank==null||r.rank==null){out.abstained++;continue;}
  const first=l.rank===r.rank?'tie':l.rank<r.rank?'left':'right';
  if(first===c.expected)out.correct++;
 }
 return {mode:'isolated_holdout',categoriesEvaluated:Object.keys(stats).length,judgments:judgments.length,comparisons:comparisons.length,
   readiness:judgments.length?'review_aggregate_no_automatic_activation':'needs_independent_judgments',
   categories:stats,productionEligible:false};
}
