import { createHash } from 'node:crypto';
import { CATEGORY_EVALUATION_V1 as base } from './category-evaluation-shadow.mjs';

const matrix = "eye_care|leave_on|eye_specific|hydration,eye_sting,pilling\ncleanser_gel|rinse|cleansing_use|cleansing,after_feel,irritation\ncleanser_soap|rinse|face_label|cleansing,after_feel,irritation\ncleanser_powder|rinse|mixing_method|cleansing,residue,abrasion\ncleanser_oil|rinse|removal_target,emulsification|removal,residue,eye_sting\ncleanser_balm|rinse|removal_target,emulsification|removal,melt,residue\ncleanser_water|wipe|removal_target,rinse_instruction|removal,friction,residue\ncleanser_milk|rinse_or_wipe|rinse_instruction|cleansing,residue,after_feel\ncleanser_wipe|wipe|removal_target,wipe_material|removal,friction,irritation\nlip_eye_remover|wipe|eye_or_lip_specific,removal_target|removal,eye_sting,friction\nsheet_mask|apply_remove|wear_time,sheet_material|fit,hydration,irritation\npartial_mask|apply_remove|wear_time,target_area|fit,hydration,drip\nwash_off_mask|rinse|wear_time,mask_purpose|after_feel,hydration,oil_finish,irritation\npeel_off_mask|peel|removal_instruction,wear_time|removal_friction,residue,irritation\nsleeping_mask|leave_on|overnight_label|hydration,residue,irritation\npartial_mask_pad|apply_remove|wear_time,target_area,pad_mode|fit,hydration,drip,irritation\nscrub_peel|rinse_or_leave|exfoliation_method,contact_instruction|abrasion,exfoliation_impression,irritation\npeeling_pad|wipe_or_leave|exfoliation_method,contact_instruction,pad_mode|abrasion,exfoliation_impression,irritation\nface_oil|leave_on|face_label|residue,spread,after_feel\nsun_stick|leave_on|sun_label,reapplication_instruction|coverage,drag,pilling\nsun_spray|spray|sun_label,face_label,spray_instruction|coverage,eye_sting,residue\nsun_cushion|leave_on|sun_label,reapplication_instruction|coverage,pilling,finish\nsun_other|classify|exact_form|coverage\npatch|apply_remove|target_area,wear_time,adhesive_type|fit,removal_friction,irritation\nnose_strip|peel|nose_specific,removal_instruction|fit,removal_friction,irritation\nmist|spray|mist_family,spray_instruction|drip,finish,eye_sting";
export const RULES=Object.freeze(Object.fromEntries(matrix.split('\n').map(r=>{
  const [category,mode,fields,axes]=r.split('|');
  return [category,Object.freeze({mode,fields:Object.freeze(fields.split(',')),axes:Object.freeze(axes.split(','))})];
})));
const TOKEN=/^[a-z0-9][a-z0-9._:-]{0,95}$/i;
const HASH=/^[a-f0-9]{64}$/;
const has=(o,k)=>Object.hasOwn(o,k);
const dict=o=>o!==null && typeof o==='object' && !Array.isArray(o);
const token=x=>typeof x==='string' && TOKEN.test(x);
const iso=x=>typeof x==='string' && /^\d{4}-\d\d-\d\d$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10)===x;
const norm=x=>typeof x==='string' ? x.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ') : '';
const verifiedSource=(s,types)=>dict(s)&&types.includes(s.type)&&typeof s.digest==='string'&&HASH.test(s.digest)&&iso(s.checkedOn);
const official=(s)=>verifiedSource(s,['label','manufacturer','regulatory']);
const marketOk=x=>typeof x==='string'&&/^[A-Z]{2}$/.test(x);
const whole=(n,min)=>Number.isSafeInteger(n)&&n>=min;
const VALUE_RULES={
  eye_specific:v=>v==='eye_area',
  eye_or_lip_specific:v=>['eye_area','lip','both'].includes(v),
  exfoliation_method:v=>['mechanical','chemical','combined'].includes(v),
  mist_family:v=>['water','oil','cream'].includes(v),
  pad_mode:v=>['lay_on','wipe','dual'].includes(v),
  face_label:v=>v==='face',
  nose_specific:v=>v==='nose',
  sun_label:v=>dict(v)&&Number.isFinite(v.spf)&&v.spf>=2&&v.spf<=100&&typeof v.uva==='string'&&/^(PA\+{1,4}|broad_spectrum|uva_circle)$/i.test(v.uva),
  spray_instruction:v=>['indirect_face','direct_face_per_label','target_area_only','body_only'].includes(v),
  wear_time:v=>whole(v,1)&&v<=1440,
  mask_purpose:v=>['hydration','oil_control','both'].includes(v),
  removal_target:v=>['ordinary_makeup','waterproof_makeup','both'].includes(v),
  cleansing_use:v=>['everyday','second_cleanse','both'].includes(v)
};
function fact(f,field) {
  if(!dict(f)||!official(f.source)) return false;
  return (has(VALUE_RULES,field)?VALUE_RULES[field]:token)(f.value);
}
function identityKey(p) { return JSON.stringify([p.provider,p.id,p.market,p.formulation]); }
export const formulaFingerprint=ingredients=>createHash('sha256').update(JSON.stringify(ingredients.map(norm))).digest('hex');
const sameIdentity=(a,b)=>dict(a)&&dict(b)&&identityKey(a)===identityKey(b);
function analyzeReviews(review,identity,policy) {
  const reasons=[];
  if(!dict(review)||!sameIdentity(review.identity,identity)||!verifiedSource(review.source,['licensed_review','internal_review'])) return {valid:false,reasons:['review_identity_or_source_unverified'],axes:null};
  if(!token(review.population)||!['product_version','offer_version'].includes(review.scope)||!whole(review.total,1)||
      (review.scope==='offer_version'&&(!token(identity.offer)||review.offer!==identity.offer))||
      (review.scope==='product_version'&&review.offer!=null)) return {valid:false,reasons:['review_population_unverified'],axes:null};
  const axes=Object.create(null), groups=new Map(), terms=new Set();
  if (!Array.isArray(review.topics)||review.topics.length>100) return {valid:false,reasons:['review_topics_invalid'],axes:null};
  const allowed=new Set(policy.axes);
  for (const row of review.topics) {
    if(!dict(row)||!token(row.id)||!token(row.axis)||!allowed.has(row.axis)||!['positive','negative'].includes(row.polarity)||
       !whole(row.count,1)||row.count>review.total||!norm(row.label)||row.label.length>150||row.population!==review.population) {
      reasons.push('review_topic_invalid');continue;
    }
    const term=JSON.stringify([row.polarity,norm(row.label)]);
    if(groups.has(row.id)||terms.has(term)){reasons.push('duplicate_review_topic');continue;}
    terms.add(term);
    groups.set(row.id,row);
    (axes[row.axis]??=new Set()).add(row.polarity);
  }
  return reasons.length ? {valid:false,reasons:[...new Set(reasons)],axes:null} :
    {valid:true,reasons:[],axes:Object.fromEntries(policy.axes.map(k=>[k,axes[k]?.size===2?'mixed':axes[k]?.has('positive')?'positive_observed':axes[k]?.has('negative')?'negative_observed':'unobserved']))};
}

export function validateSample(sample) {
  const errors=[], hold=[];
  if(!dict(sample)||!has(RULES,sample.category)) return {errors:['unknown_category'],hold,axes:null};
  const {identity:p,formula,categorySource,facts}=sample;
  const spec=RULES[sample.category];
  if(!dict(p)||!token(p.provider)||!token(p.id)||!marketOk(p.market)||!token(p.formulation)||
     (p.offer!=null&&!token(p.offer))) return {errors:['identity_invalid'],hold,axes:null};
  if(!official(p.source)||!official(categorySource)) hold.push('identity_or_category_not_verified');
  if(!dict(formula)||!sameIdentity(formula.identity,p)||!official(formula.source)||formula.complete!==true) {
    hold.push('exact_formula_not_verified');
  } else if(!Array.isArray(formula.ingredients)||!formula.ingredients.length||formula.ingredients.length>500||
     formula.ingredients.some(x=>!norm(x)||x.length>200)||formula.digest!==formulaFingerprint(formula.ingredients)) {
    errors.push('formula_fingerprint_invalid');
  }
  if(!fact(facts?.use_mode,'use_mode')||facts.use_mode.value!==spec.mode) hold.push('use_mode_unverified');
  for(const field of spec.fields) if(!fact(facts?.[field],field)) hold.push('missing_'+field);
  const review=analyzeReviews(sample.review,p,spec);
  hold.push(...review.reasons);
  return {errors,hold,axes:review.axes,reviewValid:review.valid};
}

// Compare observations qualitatively; no raw source score, extra review bonus,
// assumed efficacy, percentage incidence, or production rank is emitted.
export function assessTrial(sample,profile={}) {
  const validation=validateSample(sample), warnings=[];
  const ret=(status,reasons)=>({status,reasons,warnings,axes:validation.axes,score:null,productionEligible:false});
  if(validation.errors.length) return ret('invalid',validation.errors);
  const key=sample.category, spec=RULES[key], p=base[key], facts=sample.facts??{};
  if(key==='sun_other') return ret('classify_first',['no_shared_sun_other_score']);
  const ingredientIntegrity=!validation.hold.includes('exact_formula_not_verified');
  const allergens=Array.isArray(profile.exactAvoidIngredients)?new Set(profile.exactAvoidIngredients.map(norm).filter(Boolean)):new Set();
  if(ingredientIntegrity&&sample.formula.ingredients.some(i=>allergens.has(norm(i)))) return ret('exclude',['verified_ingredient_conflict']);
  if(!p.intents.includes(profile.intent))return ret('unsupported_intent',['intent_not_supported']);
  if(['eye_care','lip_eye_remover'].includes(key)&&(profile.eyeAreaInflamed===true)) return ret('exclude',['eye_area_inflamed']);
  if(RULES[key].fields.includes('exfoliation_method')&&(profile.skinCurrentlyDamaged===true||profile.sunburn===true)) return ret('exclude',['exfoliation_on_damaged_skin']);
  const v=k=>fact(facts[k],k)?facts[k].value:null;
  if(key==='lip_eye_remover'&&((profile.area==='eye'&&v('eye_or_lip_specific')==='lip')||(profile.area==='lip'&&v('eye_or_lip_specific')==='eye_area'))) return ret('exclude',['verified_area_mismatch']);
  if(key==='sun_spray'&&['body_only','target_area_only'].includes(v('spray_instruction'))) return ret('exclude',['face_application_not_indicated']);
  if(['peeling_pad','partial_mask_pad'].includes(key)&&v('pad_mode')===(key==='peeling_pad'?'lay_on':'wipe')) return ret('held',['label_use_does_not_match_category']);
  if(key==='wash_off_mask'&&((profile.intent==='oil_control'&&v('mask_purpose')==='hydration')||(profile.intent==='hydration'&&v('mask_purpose')==='oil_control'))) return ret('exclude',['verified_purpose_mismatch']);
  if(profile.waterproof===true&&profile.intent==='makeup_removal'&&v('removal_target')==='ordinary_makeup') return ret('held',['waterproof_removal_not_verified']);
  if(spec.fields.includes('exfoliation_method')&&profile.alreadyUsingIrritatingActives===true)warnings.push('concurrent_actives');
  if((profile.skinType==='sensitive'||profile.sensitivity==='high')&&['mechanical','combined'].includes(v('exfoliation_method'))) warnings.push('mechanical_exfoliation_sensitivity');
  const negative=axis=>['mixed','negative_observed'].includes(validation.axes?.[axis]);
  if((profile.skinType==='dry'||profile.skinType==='sensitive')&&['after_feel','irritation','abrasion'].some(negative)) warnings.push('observed_discomfort_review');
  if(negative('eye_sting')) warnings.push('observed_eye_sting_review');
  if(profile.intent==='makeup'&&negative('pilling')) warnings.push('observed_pilling_review');
  return validation.hold.length?ret('held',validation.hold):ret('trial_ready',[]);
}

export function verifyBatch(input) {
  if(!dict(input)||input.schemaVersion!=='category-validation-v2'||!Array.isArray(input.samples)||!input.samples.length||input.samples.length>2000) throw new TypeError('invalid_sample_batch');
  const perCategory=Object.create(null), identities=new Map(), counts=new Map();
  for (const s of input.samples) {
    if(!dict(s?.identity)||!has(RULES,s.category)) continue;
    const k=identityKey(s.identity), pair=JSON.stringify([s.category,k]);
    counts.set(pair,(counts.get(pair)??0)+1);
    if(s.formula?.complete===true&&typeof s.formula.digest==='string'&&HASH.test(s.formula.digest)) {
      if(!identities.has(k)) identities.set(k,new Set());
      identities.get(k).add(s.formula.digest);
    }
  }
  const blockedReasons=Object.create(null);
  for (const s of input.samples) {
    const result=validateSample(s), k=dict(s?.identity)?identityKey(s.identity):null;
    const pair=JSON.stringify([s?.category,k]), id=has(RULES,s?.category)?s.category:'unknown';
    const stats=perCategory[id]??={accepted:0,held:0,rejected:0};
    if(counts.get(pair)>1)result.errors.push('duplicate_category_product_formula');
    if(identities.get(k)?.size>1)result.errors.push('conflicting_same_version_formula');
    if(s?.category==='sun_other')result.hold.push('classify_first');
    for(const reason of new Set([...result.errors,...result.hold]))blockedReasons[reason]=(blockedReasons[reason]??0)+1;
    stats[result.errors.length?'rejected':result.hold.length?'held':'accepted']++;
  }
  return {sampleCount:input.samples.length,perCategory,blockedReasons};
}
