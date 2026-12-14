// Internal comparison only: never change the production score formula or auto-promote evidence.
export function buildDetailReviewCandidate(product, observation) {
  if (!product || !observation || product.id !== observation.product_id) return {status:"held",reason:"identity_mismatch"};
  const flags=observation.review_flags||{}, topics=observation.topic_data, rating=observation.rating_data||{};
  if (!product.category) return {status:"held",reason:"category_unresolved"};
  if (flags.obsolete===true || flags.renewal_review_required || flags.market_variant_review_required || flags.review_count_scope_differs || (flags.reported_issues||[]).length) return {status:"held",reason:"evidence_scope_review"};
  if (!Number.isInteger(rating.review_count)||rating.review_count<=0) return {status:"held",reason:"review_population_unavailable"};
  const candidate={source:"hwahae_ai_review",updated_at:observation.observed_at};
  for (const polarity of ["positive","negative"]) {
    const group=topics?.[polarity];
    if (!group || !["ok","empty"].includes(group.status)||!Array.isArray(group.items)||group.items.length!==group.count) return {status:"held",reason:"topic_group_unavailable"};
    const old=new Map((product.review_signals?.[polarity]||[]).map(x=>[x.label,x.mapped]));
    const names=new Set();
    candidate[polarity]=[];
    for (const t of group.items) {
      if (typeof t.name!=="string" || !t.name.trim() || names.has(t.name) || !Number.isInteger(t.review_count) || t.review_count<0 || t.review_count>rating.review_count || t.is_positive!==(polarity==="positive")) return {status:"held",reason:"topic_scope_invalid"};
      names.add(t.name);
      if (t.review_count===0) continue;
      const item={label:t.name,count:t.review_count};
      // Retain existing category-specific manual mappings when labels are unchanged.
      if(Array.isArray(old.get(t.name))) item.mapped=[...old.get(t.name)];
      candidate[polarity].push(item);
    }
  }
  if(!candidate.positive.length&&!candidate.negative.length) return {status:"held",reason:"empty_topics"};
  return {status:"comparison_ready",review_signals:candidate};
}
export function compareDetailReviewCandidate(product, observation, profiles, score) {
  const result=buildDetailReviewCandidate(product,observation);
  if(result.status!=="comparison_ready") return result;
  return {status:result.status,profiles:profiles.map(answers=>{
    const baseline=score(product.review_signals,answers,product);
    const proposed=score(result.review_signals,answers,product);
    return {baseline:baseline.total,proposed:proposed.total,delta:Math.round((proposed.total-baseline.total)*10)/10};
  })};
}
