// Offline adapter for a captured detail-page payload. No requests, persistence,
// customer presentation, or changes to recommendation inputs.
import {prepareDetailObservation, normalizeRatingDistribution} from "./detail-observation-shadow.mjs";

const record = v => v !== null && typeof v === "object" && !Array.isArray(v);
const own = (v,k) => record(v) && Object.hasOwn(v,k);
const nullableFlag = v => typeof v === "boolean" ? v : null;
const integer = v => Number.isSafeInteger(v) && v >= 0 ? v : null;
function need(v,code){if(!v)throw new Error(code)}
function identifier(v){return (typeof v==="number" && Number.isSafeInteger(v) && v>0)||(typeof v==="string" && /^[1-9]\d{0,30}$/.test(v))}
function readTopics(pp,key,polarity){
  if (!own(pp,key) || pp[key] == null) return null;
  need(Array.isArray(pp[key]),"invalid_topic_collection");
  return pp[key].map(t=>{
    need(record(t) && t.is_positive===polarity,"topic_polarity_conflict");
    return {label:t.name,review_count:t.review_count,score:t.score,is_positive:t.is_positive};
  });
}
function readIngredientVariant(items,variantId,name){
  need(Array.isArray(items),"invalid_ingredient_list");
  return {variant_id:variantId,variant_name:typeof name==="string"?name:null,items:items.map((it,i)=>{
    need(record(it) && (typeof it.korean==="string" || typeof it.english==="string"),"invalid_ingredient_item");
    need(it.purposes==null || Array.isArray(it.purposes),"invalid_ingredient_purposes");
    return {source_order:i+1,korean:typeof it.korean==="string"?it.korean:null,english:typeof it.english==="string"?it.english:null,ewg:typeof it.ewg==="string"||typeof it.ewg==="number"?it.ewg:null,
      purposes:it.purposes==null?null:it.purposes.map(p=>{need(record(p)&&typeof p.group_name==="string","invalid_ingredient_purpose");return p.group_name}),
      is_twenty:nullableFlag(it.is_twenty),is_allergy:nullableFlag(it.is_allergy)};
  })};
}
function readIngredients(pp){
  const ing=pp.productIngredientInfoData;
  if(ing==null)return {state:"unknown",variants:null};
  need(record(ing),"invalid_ingredients");
  const variants=[];
  if(ing.ingredients!=null){const v=readIngredientVariant(ing.ingredients,null,null);if(v.items.length)variants.push(v)}
  if(ing.sub_product_ingredients!=null){
    need(Array.isArray(ing.sub_product_ingredients),"invalid_ingredient_variants");
    const ids=new Set();
    for(const sub of ing.sub_product_ingredients){
      need(record(sub)&&identifier(sub.sub_product_id),"invalid_ingredient_variant_id");
      const key=String(sub.sub_product_id);need(!ids.has(key),"duplicate_ingredient_variant");ids.add(key);
      variants.push(readIngredientVariant(sub.ingredients,key,sub.sub_product_name));
    }
  }
  return {state:variants.length?"observed_variants":"unknown",variants:variants.length?variants:null};
}
export function prepareCapturedDetail(payload){
  const pp=payload?.props?.pageProps;
  need(record(pp),"invalid_page_payload");
  const pair=pp.productGoodsPairData;
  need(record(pair)&&record(pair.product)&&identifier(pair.product.id),"missing_product_identity");
  const product=pair.product, goods=pair.goods, common=pair.common, meta=pp.productReviewSummaryData?.productReviewMetaData;
  need(goods==null||record(goods)&&identifier(goods.id),"invalid_offer_identity");
  if(goods?.product_id!=null)need(String(goods.product_id)===String(product.id),"offer_product_identity_conflict");
  const positive=readTopics(pp,"productTopicsPositive",true),negative=readTopics(pp,"productTopicsNegative",false);
  const population=integer(meta?.filterTotalCount);
  const ratings=normalizeRatingDistribution(meta?.reviewRatings,population);
  const issues=[];
  if(population===null)issues.push("rating_population_unverified");
  if(ratings.state==="unknown")issues.push("rating_distribution_missing");
  if(ratings.state==="population_mismatch")issues.push("rating_population_mismatch");
  if(typeof product.encrypted_product_id!=="string"||!product.encrypted_product_id.trim())issues.push("opaque_identity_missing");
  if(positive===null||negative===null)issues.push("topic_collection_missing");
  const ingredients=readIngredients(pp);
  if(ingredients.state==="unknown")issues.push("ingredient_variants_unknown");
  // Never substitute a zero, a guessed opaque identity, or a fabricated score.
  // No source image or representative review/user fields are emitted.
  const eligible=typeof product.encrypted_product_id==="string"&&product.encrypted_product_id.trim()&&positive!==null&&negative!==null;
  const observation=eligible?prepareDetailObservation({
    product_id:product.id, encrypted_product_id:product.encrypted_product_id,
    goods_id:goods?.id??null,capacity_text:goods?.capacity??null,price:goods?.price??null,
    rating_distribution:meta?.reviewRatings??null,rating_population:population,
    positive_topics:positive,negative_topics:negative
  }):null;
  return {state:issues.length?"review_required":"observed",issues,observation,ratings,ingredients,
    source_product_id:String(product.id), source_goods_id:goods==null?null:String(goods.id),
    displayed_review_count:integer(common?.review_count)};
}
