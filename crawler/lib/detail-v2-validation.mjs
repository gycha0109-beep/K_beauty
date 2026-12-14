// Offline validation of v2 exported evidence, never a production writer or scorer.
const requireOk=(x,code)=>{if(!x)throw Error(code)};
const count=x=>Number.isSafeInteger(x)&&x>=0;
const id=x=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;
const text=x=>typeof x==='string'&&x.trim().length>0;
const norm=x=>x.normalize('NFKC').replace(/\s+/g,'').toLowerCase();
const equalMap=(a,b)=>b&&Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([k,v])=>Object.hasOwn(b,k)&&b[k]===v);
export function summarizeFlags(values){
 requireOk(Array.isArray(values)&&values.every(v=>v===true||v===false||v===null),'invalid_flags');
 return {any_true:values.includes(true)?true:values.length&&values.every(v=>v===false)?false:null,unknown_count:values.filter(v=>v===null).length};
}
export function gradeBucket(v){
 if(v==null)return 'unknown';
 requireOk(typeof v==='string'&&/^(?:[1-9]|10)(?:_(?:[1-9]|10))?$/.test(v),'invalid_ewg_range');
 const a=v.split('_').map(Number);requireOk(a.length===1||a[0]<=a[1],'invalid_ewg_range');
 const high=Math.max(...a);return high<=2?'low_1_2':high<=6?'mid_3_6':'high_7_10';
}
export function capacityTotal(raw){
 if(!text(raw))return null;
 const parts=raw.normalize('NFKC').split('+').map(s=>/^\s*(\d+(?:\.\d+)?)\s*(ml|g)(?:(?:\s*[*×x]\s*(\d+))|(?:\s+(\d+)\s*개))?\s*$/i.exec(s));
 if(parts.some(p=>!p))return null;
 const unit=parts[0][2].toLowerCase();let total=0;
 for(const p of parts){const amount=Number(p[1]),qty=Number(p[3]??p[4]??1);if(p[2].toLowerCase()!==unit||!Number.isFinite(amount)||amount<=0||!Number.isSafeInteger(qty)||qty<1||qty>1000)return null;total+=amount*qty;}
 return Number.isFinite(total)?{unit,total}:null;
}
export function validateDetailV2(p){
 requireOk(p?.schema_version==='2.0.0'&&p?.source==='hwahae_web_ssr_payload','invalid_schema');
 const product=p.product,g=p.sales?.goods,r=p.reviews?.rating;
 requireOk(id(product?.product_id)&&text(product.encrypted_product_id)&&id(g?.goods_id)&&id(g.option_id),'invalid_identity');
 requireOk(r?.distribution_status==='ok'&&Array.isArray(r.distribution_order)&&r.distribution_order.join(',')==='1,2,3,4,5','invalid_distribution');
 const d=[1,2,3,4,5].map(k=>r.rating_distribution?.[k]);
 requireOk(d.every(count)&&count(r.review_count)&&r.review_count>0,'invalid_rating_counts');
 const total=d.reduce((s,v)=>s+v,0);requireOk(Number.isSafeInteger(total)&&[r.review_count,r.filter_total_count,r.product_meta_total_count,r.rating_distribution_total].every(v=>v===total),'rating_population_mismatch');
 const mean=d.reduce((s,v,i)=>s+v*(i+1),0)/total;
 requireOk(typeof r.avg_rating==='number'&&Math.abs(mean-r.avg_rating)<=0.005000001,'rating_mean_mismatch');
 const groups={};let score_order_mismatch_groups=0;
 for(const polarity of ['positive','negative']){
  const block=p.labels?.[polarity],rows=block?.items;requireOk(Array.isArray(rows)&&rows.length<=7&&block.count===rows.length&&block.status===(rows.length?'ok':'empty'),'invalid_topic_collection');
  const seen=new Set();groups[polarity]=rows.map((t,i)=>{requireOk(t.rank===i+1&&text(t.name)&&t.is_positive===(polarity==='positive')&&count(t.review_count)&&t.review_count<=total&&typeof t.score==='number'&&Number.isFinite(t.score),'invalid_topic');const key=norm(t.name);requireOk(!seen.has(key),'duplicate_topic');seen.add(key);return {label:t.name,count:t.review_count,source_score:t.score,source_order:i+1};});
  if(rows.some((t,i)=>i>0&&t.score>rows[i-1].score))score_order_mismatch_groups++;
 }
 const variants=p.ingredients?.variants;requireOk(Array.isArray(variants)&&variants.length>0&&p.ingredients.variant_count===variants.length,'invalid_variants');
 const variantIds=new Set(),verified=variants.map(v=>{
  const key=v.sub_product_id===null?'base':String(v.sub_product_id);requireOk(v.sub_product_id===null||id(v.sub_product_id),'invalid_variant_id');requireOk(!variantIds.has(key),'duplicate_variant');variantIds.add(key);
  requireOk(v.list_status==='ok'&&Array.isArray(v.items)&&v.items.length>0&&v.count===v.items.length,'invalid_ingredient_list');
  const grades={low_1_2:0,mid_3_6:0,high_7_10:0,unknown:0},purposes=Object.create(null);let unknownPurposes=0;
  for(const [i,it] of v.items.entries()){
   requireOk(it.order===i+1&&(text(it.korean)||text(it.english)),'invalid_ingredient');grades[gradeBucket(it.ewg)]++;
   if(it.purposes===null){requireOk(it.purposes_status==='unavailable','invalid_purpose_status');unknownPurposes++;}else{requireOk(Array.isArray(it.purposes)&&it.purposes.every(text)&&it.purposes_status===(it.purposes.length?'ok':'empty'),'invalid_purposes');for(const k of it.purposes)purposes[k]=(purposes[k]??0)+1;}
  }
  requireOk(equalMap(grades,v.grade_counts_computed),'grade_count_mismatch');
  if(key==='base'&&!unknownPurposes)requireOk(equalMap(purposes,p.ingredients.purpose_counts_computed),'purpose_count_mismatch');
  return {ingredient_count:v.items.length,grades,allergy:summarizeFlags(v.items.map(i=>i.is_allergy)),twenty:summarizeFlags(v.items.map(i=>i.is_twenty)),unknownPurposes};
 });
 const options=p.sales?.options;requireOk(options?.status==='unavailable'?options.items===null&&options.count===null:Array.isArray(options?.items)&&options.count===options.items.length&&options.status===(options.items.length?'ok':'empty'),'invalid_options');
 const optionIds=options.items?.map(x=>x.goods_id)??null;if(optionIds!==null)requireOk(optionIds.every(id)&&new Set(optionIds).size===optionIds.length,'invalid_option_ids');
 const capacity=capacityTotal(g.capacity);requireOk(count(g.price),'invalid_price');
 return {source_product_id:product.product_id,source_goods_id:g.goods_id,capacity,option_ids:optionIds,price:g.price,price_per_10_units:capacity?Math.round(g.price*100/capacity.total)/10:null,review_count:total,ratings:d,topics:groups,variants:verified,score_order_mismatch_groups,production_eligible:false};
}
export function validateDetailBatch(payload,expectedGoods){
 requireOk(payload?.schema_version==='2.0.0'&&Array.isArray(payload.products)&&Array.isArray(expectedGoods)&&expectedGoods.every(id)&&new Set(expectedGoods).size===expectedGoods.length,'invalid_batch');
 const rows=payload.products.map(validateDetailV2);
 requireOk(rows.length===expectedGoods.length&&new Set(rows.map(r=>r.source_goods_id)).size===rows.length&&rows.every(r=>expectedGoods.includes(r.source_goods_id)),'batch_goods_mismatch');
 const numeric=new Map(),opaque=new Map();for(const p of payload.products){const n=p.product.product_id,o=p.product.encrypted_product_id;requireOk((!numeric.has(n)||numeric.get(n)===o)&&(!opaque.has(o)||opaque.get(o)===n),'batch_identity_conflict');numeric.set(n,o);opaque.set(o,n);}
 return rows;
}
