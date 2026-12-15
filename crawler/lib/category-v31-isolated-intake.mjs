import { createHash } from 'node:crypto';
import { CATEGORY_EVALUATION_V1 } from './category-evaluation-shadow.mjs';
import { auditBlindReviewReadiness } from './category-blind-review-readiness.mjs';
import { assessTrial, RULES, verifyBatch } from './category-validation-v2.mjs';

const map = `eye_care eye_care 001:001:006
cleansing_gel cleanser_gel 001:002:003
cleansing_soap cleanser_soap 001:002:006
cleansing_powder cleanser_powder 001:002:011
cleansing_oil cleanser_oil 001:002:004
cleansing_balm cleanser_balm 001:002:012
cleansing_water cleanser_water 001:002:002
cleansing_lotion_cream cleanser_milk 001:002:005
cleansing_tissue_pad cleanser_wipe 001:002:007
lip_eye_remover lip_eye_remover 001:002:008
sheet_mask sheet_mask 001:003:001
partial_mask partial_mask 001:003:002
wash_off_pack wash_off_mask 001:003:003
peel_off_pack peel_off_mask 001:003:004
sleeping_pack sleeping_mask 001:003:005
partial_mask_pad partial_mask_pad 001:003:008
scrub_peeling scrub_peel 001:002:009
scrub_peeling_pad peeling_pad 001:002:010
face_oil face_oil 001:001:004
sun_stick sun_stick 001:004:004
sun_spray sun_spray 001:004:002
sun_cushion_pact sun_cushion 001:004:005
sun_etc sun_other 001:004:003
patch patch 001:003:006
nose_pack nose_strip 001:003:007
mist mist 001:001:007`;
export const SOURCE_CATEGORIES = Object.freeze(Object.fromEntries(map.split('\n').map(line => {
  const [slug,key,code] = line.split(' '); return [slug,Object.freeze({key,code})];
})));
const byCode = Object.fromEntries(Object.values(SOURCE_CATEGORIES).map(row=>[row.code,row.key]));
const a = x=>Array.isArray(x)?x:[];
const norm = s=>typeof s==='string'?s.normalize('NFKC').replace(/\s+/g,''):'';

const validCount=n=>Number.isSafeInteger(n)&&n>0;
const terms = {
  cleansing:[['세정잘되는','노폐물제거되는'],['세정안되는','노폐물제거안되는']],
  removal:[['화장잘지워지는','워터프루프지워지는'],['화장잘안지워지는','워터프루프안지워지는']],
  after_feel:[['뽀드득거리지않는','당기지않는'],['당기는','건조한']],
  irritation:[['자극없는','따갑지않은'],['자극있는','따가운','가려운','알러지반응오는']],
  eye_sting:[['눈통증없는','눈시림없는'],['눈통증있는','눈시림있는']],
  residue:[['잔여물안남는','끈적하지않은'],['잔여물남는','끈적한','미끌거리는']],
  pilling:[['밀림없는'],['밀림있는','때처럼나오는']],
  fit:[['밀착잘되는'],['밀착안되는']],
  hydration:[['보습잘되는','수분있는'],['보습안되는','건조한']],
  drip:[['흘러내리지않는'],['흘러내리는']],
  oil_finish:[['유분없는','뽀송한'],['유분있는','번들거리는']],
  exfoliation_impression:[['각질제거잘되는','피부결좋아지는'],['각질제거안되는']],
  spread:[['잘발리는'],['잘안발리는']],
  finish:[['끈적하지않은','산뜻한'],['끈적한','미끌거리는']],
  abrasion:[[],['거친','뻣뻣한']],
  friction:[[],['마찰감있는','거친']],
  removal_friction:[['잘떼어지는'],['떼어낼때아픈']],
  drag:[['잘발리는'],['뻑뻑한']],
  melt:[['잘녹는'],['안녹는']]
};
const profiles=[{skinType:'dry'}, {skinType:'oily'}, {skinType:'combination'}, {skinType:'sensitive',sensitivity:'high'},
  {skinType:'sensitive',skinCurrentlyDamaged:true,eyeAreaInflamed:true}];
const bin=(n)=>!validCount(n)?'review_count_missing':n<100?'review_count_below_100':'review_count_100_plus';
const unique = rows=>new Set(rows.map(x=>String(x.id))).size;

export function auditObservedIntake(raw, legacy) {
  if(raw?.schema_version!=='3.1.0'||!Array.isArray(raw.records)||!Array.isArray(legacy)) throw Error('invalid_batch');
  const source={};const observations=[];const seenNew=new Set();const seenOld=new Set();let topicCount=0,ingredientCount=0;
  for(const r of raw.records){
    const p=r?.payload;const spec=SOURCE_CATEGORIES[r?.category_slug];
    const id=p?.product?.product_id;
    if (!spec||!Number.isSafeInteger(id)||id<=0||seenNew.has(id)||!a(p.product.categories).some(x=>x?.code===spec.code)) throw Error('new_identity_or_category_mismatch');
    if(a(p.integrity?.anomalies).length)throw Error('source_integrity_hold');
    seenNew.add(id);
    const variants=a(p.ingredients?.variants);
    const topics={positive:a(p.topics?.positive?.items),negative:a(p.topics?.negative?.items)};
    topicCount+=topics.positive.length+topics.negative.length;
    ingredientCount+=variants.reduce((s,v)=>s+a(v?.items).length,0);
    const goods=p.sales?.goods;
    const row={id,key:spec.key,source:'new',topics,reviewCount:p.reviews?.rating?.review_count,formulaTables:variants.filter(v=>v?.list_status==='ok'&&a(v?.items).length>0).length,
      baseListed:variants.some(v=>v?.sub_product_id==null&&v?.list_status==='ok'&&a(v?.items).length>0),availability:!goods?'missing':p.product.obsolete?'discontinued':goods.sale_status==='SLDOT'?'sold_out':goods.sale_status==='SELNG'?'listed':'unconfirmed',
      stockUntrusted:Number.isSafeInteger(goods?.available_stockcnt)&&goods.available_stockcnt>=1e8};
    if(p.product.obsolete)row.availability='discontinued';
    observations.push(row);
  }
  for(const r of legacy){
    const id=Number(r?.sample_key);
    if(!Number.isSafeInteger(id)||id<=0||seenOld.has(id)||seenNew.has(id))throw Error('legacy_identity_overlap');
    const keys=[...new Set(a(r.tags).map(t=>byCode[t?.code]).filter(Boolean))];
    if(!keys.length)throw Error('legacy_scope_mismatch');
    seenOld.add(id);
    const allowed=a(r.topics);
    for(const key of keys)observations.push({id,key,source:'legacy',topics:{positive:allowed.filter(x=>x.polarity==='positive'),negative:allowed.filter(x=>x.polarity==='negative')},
      reviewCount:r.ratings?.review_count,formulaTables:a(r.formulas).filter(v=>v?.status==='ok'&&validCount(v.count)).length,
      baseListed:a(r.formulas).some(v=>v?.id==null&&v?.status==='ok'&&validCount(v.count)),
      availability:r.obsolete?'discontinued':r.goods_status==='ok'?'observed':'missing',stockUntrusted:false});
  }
  const multiplicity=new Map();for(const o of observations)multiplicity.set(o.id,(multiplicity.get(o.id)??0)+1);
  const samples=observations.map(o=>({category:o.key,identity:{provider:'private_observation',id:createHash('sha256').update('private-identity:'+o.id).digest('hex'),market:'ZZ',formulation:'unverified'},facts:{}}));
  const signedGate=verifyBatch({schemaVersion:'category-validation-v2',samples});
  // Placeholder groups never become comparison material: market, labels and review cohorts are all unverified.
  const blindReadiness=auditBlindReviewReadiness(samples.map(sample=>({sample,family:sample.identity.id})));
  for (const [i,o] of observations.entries()) {
    const spec=RULES[o.key];
    const evidenceAxes=o.key==='wash_off_mask'?[...spec.axes,'eye_sting']:spec.axes;
    const cat=source[o.key]??={new:0,legacy:0,overlappingProducts:0,review_count_below_100:0,review_count_100_plus:0,review_count_missing:0,missingBaseListing:0,multipleProvidedTables:0,availability:{},stockFlags:0,axes:{},ambiguousTopicLabels:0,scenarios:{},observedCautions:{}};
    cat[o.source]++;cat.overlappingProducts+=Number(multiplicity.get(o.id)>1);cat[bin(o.reviewCount)]++;
    cat.missingBaseListing+=Number(!o.baseListed);cat.multipleProvidedTables+=Number(o.formulaTables>1);
    cat.availability[o.availability]=(cat.availability[o.availability]??0)+1;cat.stockFlags+=Number(o.stockUntrusted);
    const directions={}, mapped={positive:new Set(),negative:new Set()};
    for(const [pol,i] of [['positive',0],['negative',1]]){
      const labels=new Set(a(o.topics[pol]).filter(x=>validCount(x?.count??x?.review_count)).map(x=>norm(x.label||x.name)).filter(Boolean));
      for(const label of labels){
        const matches=evidenceAxes.filter(axis=>terms[axis]?.[i]?.includes(label));
        if(matches.length===1)mapped[pol].add(matches[0]);
        else if(matches.length>1)cat.ambiguousTopicLabels++;
      }
    }
    for(const axis of evidenceAxes){
      const positive=mapped.positive.has(axis),negative=mapped.negative.has(axis);
      const which=positive&&negative?'mixed':positive?'positive_only':negative?'negative_only':'not_observed';
      directions[axis]=which;
      const stat=cat.axes[axis]??={positive_only:0,negative_only:0,mixed:0,not_observed:0};stat[which]++;
    }
    for(const profile of profiles){
      const intent=CATEGORY_EVALUATION_V1[o.key].intents[0];
      const trial=assessTrial(samples[i],{...profile,intent});
      if(trial.score!==null||trial.productionEligible)throw Error('observational_promotion_violation');
      const k=(profile.skinType)+(profile.skinCurrentlyDamaged?'_barrier_caution':'');
      const scenario=cat.scenarios[k]??={count:0,held:0,exclude:0,classify_first:0,trial_ready:0};
      scenario.count++;
      if(Object.hasOwn(scenario,trial.status))scenario[trial.status]++;
      const axes=['eye_sting','irritation','after_feel','abrasion'];
      if((profile.sensitivity==='high'||profile.skinType==='dry')&&axes.some(x=>['negative_only','mixed'].includes(directions[x]))) cat.observedCautions[k]=(cat.observedCautions[k]??0)+1;
    }
  }
  const newObs=observations.filter(o=>o.source==='new');
  return {newProducts:seenNew.size,legacyProducts:seenOld.size,uniqueProducts:unique(observations),categoryMemberships:observations.length,crossListedProducts:[...multiplicity.values()].filter(n=>n>1).length,newTopicEntries:topicCount,newIngredientEntries:ingredientCount,
    newMissingBase:newObs.filter(o=>!o.baseListed).length,newLowReviewCount:newObs.filter(o=>bin(o.reviewCount)==='review_count_below_100').length,newDiscontinued:newObs.filter(o=>o.availability==='discontinued').length,newMissingOffer:newObs.filter(o=>o.availability==='missing').length,newUntrustedStockValues:newObs.filter(o=>o.stockUntrusted).length,
    scenarioCount:observations.length*profiles.length,categoryCount:Object.keys(source).length,signedGate,blindReadiness,byCategory:source,finalized:0,productionEligible:0};
}

// Collector completion measures receipt, not evidence sufficiency or result quality.
export function checkCollectionSidecars(audit, coverage, unresolved) {
 const rows=a(coverage?.categories), adjusted=a(unresolved?.target_adjusted_categories);
 if(rows.length!==Object.keys(SOURCE_CATEGORIES).length||new Set(rows.map(r=>r?.slug)).size!==rows.length)throw Error('coverage_shape_mismatch');
 let targetAdjustments=0;
 for(const row of rows){
  const spec=SOURCE_CATEGORIES[row.slug],got=audit.byCategory[spec?.key];
  if(!spec||!got||row.hwahae_category_code!==spec.code||row.existing_samples!==got.legacy||row.new_samples!==got.new||row.total_samples!==got.legacy+got.new)throw Error('coverage_counts_mismatch');
  if(row.target_samples!==coverage.target_per_category){
   if(!adjusted.some(x=>x.slug===row.slug&&x.target_adjusted_to===row.target_samples))throw Error('coverage_adjustment_mismatch');
   targetAdjustments++;
  }
 }
 if(targetAdjustments!==adjusted.length||coverage.totals?.samples_total!==audit.categoryMemberships||
 coverage.totals?.samples_new!==audit.newProducts||coverage.totals?.samples_existing!==audit.categoryMemberships-audit.newProducts||
 unresolved?.unresolved_count!==a(unresolved?.unresolved).length)throw Error('coverage_totals_mismatch');
 return {categoriesMatched:rows.length,adjustedTargets:targetAdjustments,collectionUnresolved:unresolved.unresolved_count};
}
