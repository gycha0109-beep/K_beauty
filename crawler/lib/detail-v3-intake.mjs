// Private server-side batch preparation. No source URL, image, or individual reviewer data.
const pick=(x,keys)=>Object.fromEntries(keys.split(" ").filter(k=>x&&Object.hasOwn(x,k)).map(k=>[k,x[k]]));
const safe=x=>Array.isArray(x)?x.map(safe):x&&typeof x==="object"?Object.fromEntries(Object.entries(x).filter(([k,v])=>!/(^|_)(url|image|author|nickname|reviewer|user_id|profile_image|rating_distribution)(_|$)/i.test(k)&&!(typeof v==="string"&&/https?:\/\//i.test(v))).map(([k,v])=>[k,safe(v)])):x;
const norm=x=>String(x??"").normalize("NFKC").trim();
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function prepareDetailBatch(dataset){
  if(dataset?.schema_version!=="3.1.0"||!Array.isArray(dataset.products)||!dataset.products.length)throw Error("Invalid v3.1 dataset");
  if(dataset.counts?.collected_total!=null&&dataset.counts.collected_total!==dataset.products.length)throw Error("Count mismatch");
  const local=new Set(),sources=new Set();
  return dataset.products.map(x=>{
    const p=x.payload,t=x.target,r=p?.reviews?.rating,g=p?.sales?.goods,topics=p?.topics||p?.labels,tid=p?.product?.product_id,variants=p?.ingredients?.variants;
    const brand=norm(t?.brand_db??t?.brand),name=norm(t?.name_db??t?.name);
    if(!UUID.test(t?.db_id||"")||!brand||!name||local.has(t.db_id)||sources.has(tid)||!Number.isSafeInteger(tid)||tid<=0||!Number.isFinite(Date.parse(p.collected_at))||!Number.isInteger(r?.review_count)||r.review_count<0||!Array.isArray(variants)||!topics||p.integrity?.anomalies?.length)throw Error("Invalid or duplicate observation: "+x.key);
    if(g?.goods_id!=null&&(!Number.isSafeInteger(g.goods_id)||g.goods_id<=0))throw Error("Invalid goods: "+x.key);
    local.add(t.db_id);sources.add(tid);
    for(const pol of ["positive","negative"]){
      const group=topics[pol];const items=group?.items||[];
      if(!group||!Array.isArray(items)||(group.count!==null&&group.count!==items.length))throw Error("Topic count: "+x.key);
      for(let i=0;i<items.length;i++){const v=items[i];if(v.display_order!==i+1||!Number.isFinite(v.score)||!Number.isInteger(v.review_count)||v.review_count<0||v.is_positive!==(pol==="positive"))throw Error("Topic: "+x.key);}
    }
    for(const v of variants)if(v.list_status==="ok"&&(!Array.isArray(v.items)||v.items.length!==v.count||v.items.some((i,j)=>i.order!==j+1)))throw Error("Formula: "+x.key);
    return {catalog_brand:brand,catalog_name:name,product_id:t.db_id,source_product_id:tid,source_goods_id:g?.goods_id??null,observed_at:p.collected_at,record_key:String(x.key),source_group:String(x.source_group??"new_collection"),product_data:safe(pick(p.product,"product_id uid encrypted_product_id name brand brand_full_name brand_id buy_info obsolete is_domestic_sale categories attributes product_type")),rating_data:safe(pick(r,"avg_rating review_count common_avg_rating common_review_count")),topic_data:safe(Object.fromEntries(["positive","negative"].map(k=>[k,{...pick(topics[k],"status count display_order_source score_sort_assumed"),items:(topics[k].items||[]).map(i=>pick(i,"display_order name sentence review_count score is_positive topic_id sentiment"))}]))),formula_data:safe(pick(p.ingredients,"sub_products_status variant_count purpose_groups_declared purpose_counts_computed flag_totals_by_variant variants")),offer_data:safe(pick(p.sales,"goods_status goods options")),review_flags:{activation:"pending",original_binding:pick(t,"external_source external_type external_id"),category_candidate:t.category??null,reported_match_type:t.match?.match_confidence??null,reported_issues:x.validation?.issues??[],review_count_scope_differs:r.common_review_count!=null&&r.common_review_count!==r.review_count,base_formula_available:variants[0]?.list_status==="ok",renewal_review_required:["b09","b48"].includes(x.key)||t.match?.match_confidence==="renewed_current",market_variant_review_required:["b11","b24"].includes(x.key)||/^\(해외\)/.test(p.product.name||""),obsolete:p.product.obsolete??null}};
  });
}
const cols="product_id,source_product_id,source_goods_id,observed_at,record_key,source_group,product_data,rating_data,topic_data,formula_data,offer_data,review_flags";
const types="product_id uuid,source_product_id bigint,source_goods_id bigint,observed_at timestamptz,record_key text,source_group text,product_data jsonb,rating_data jsonb,topic_data jsonb,formula_data jsonb,offer_data jsonb,review_flags jsonb,catalog_brand text,catalog_name text";
export function buildDetailImportSql(rows){
  if(!Array.isArray(rows)||!rows.length)throw Error("No records");
  const parts=["BEGIN;","SET LOCAL TIME ZONE 'Asia/Seoul';","SET LOCAL standard_conforming_strings = on;","SELECT pg_advisory_xact_lock(60714154627);","CREATE TEMP TABLE detail_import_batch ("+types+") ON COMMIT DROP;"];
  let group=[],size=0;
  const flush=()=>{if(!group.length)return;parts.push("INSERT INTO detail_import_batch SELECT * FROM jsonb_to_recordset('"+JSON.stringify(group).replaceAll("'","''")+"'::jsonb) AS x("+types+");");group=[];size=0;};
  for(const row of rows){const s=JSON.stringify(row);if(size+s.length>270000)flush();group.push(row);size+=s.length;}flush();
  parts.push("DO $$ BEGIN IF EXISTS (SELECT 1 FROM detail_import_batch x LEFT JOIN public.products p ON p.id=x.product_id WHERE p.id IS NULL OR normalize(btrim(p.brand), NFKC) IS DISTINCT FROM x.catalog_brand OR normalize(btrim(p.name), NFKC) IS DISTINCT FROM x.catalog_name) THEN RAISE EXCEPTION 'Catalog identity mismatch; use existing candidate admission before importing'; END IF; IF EXISTS (SELECT 1 FROM detail_import_batch x JOIN bejewely_evidence.detail_observations o ON o.source_product_id=x.source_product_id WHERE o.product_id<>x.product_id) THEN RAISE EXCEPTION 'Source product belongs to another catalog product'; END IF; END $$;");
  parts.push("WITH incoming AS (SELECT "+cols+" FROM detail_import_batch), inserted AS (INSERT INTO bejewely_evidence.detail_observations("+cols+",content_hash) SELECT "+cols+",md5(to_jsonb(incoming)::text) FROM incoming ON CONFLICT(product_id,content_hash) DO NOTHING RETURNING 1) SELECT count(*) AS inserted FROM inserted;","COMMIT;");
  return parts.join("\n")+"\n";
}
