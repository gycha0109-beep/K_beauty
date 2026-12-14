// Offline evidence preparation. No network, database client, or scorer dependency.
// This contract is deliberately not a live SSR adapter; source field shapes
// must be verified against the actual permitted capture before connecting it.
export const SCHEMA_VERSION = "detail-observation-shadow-v1";
const TOPIC_LIMIT = 7;
const fail = (code) => { throw new Error(code); };
function id(v, name) {
  if (typeof v === "number" && Number.isSafeInteger(v) && v > 0) return String(v);
  if (typeof v === "string" && /^[1-9]\d{0,30}$/.test(v)) return v;
  fail("invalid_" + name);
}
function count(v, name) {
  if (!Number.isSafeInteger(v) || v < 0) fail("invalid_" + name);
  return v;
}
function text(v, name) {
  if (typeof v !== "string" || !v.trim() || v.length > 512) fail("invalid_" + name);
  return v.trim();
}
export function normalizeCapacity(raw) {
  const unknown = { state: "unknown", raw: typeof raw === "string" ? raw : null, parts: null, total: null, unit: null, units: null };
  if (typeof raw !== "string" || raw.length > 200) return unknown;
  const pieces = raw.normalize("NFKC").trim().split("+");
  const parts = [];
  for (const piece of pieces) {
    const m = /^\s*(\d+(?:\.\d+)?)\s*(ml|g)(?:\s*[*×x]\s*(\d+))?\s*$/i.exec(piece);
    if (!m) return unknown;
    const amount = Number(m[1]), units = Number(m[3] ?? 1);
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isSafeInteger(units) || units <= 0 || units > 1000) return unknown;
    parts.push({ amount, unit: m[2].toLowerCase(), units });
  }
  const sameUnit = parts.every(p => p.unit === parts[0].unit);
  const total = sameUnit ? parts.reduce((sum,p)=>sum+p.amount*p.units,0) : null;
  if (total !== null && !Number.isFinite(total)) return unknown;
  return { state: sameUnit ? "observed" : "mixed_units", raw, parts, total, unit: sameUnit ? parts[0].unit : null, units: parts.reduce((sum,p)=>sum+p.units,0) };
}
export function normalizeRatingDistribution(values, population) {
  if (values == null) return { state: "unknown", counts: null, total: null };
  if (!Array.isArray(values) || values.length !== 5) fail("invalid_rating_shape");
  const counts = values.map(v=>count(v,"rating_count"));
  const total = counts.reduce((a,b)=>a+b,0);
  if (!Number.isSafeInteger(total)) fail("invalid_rating_total");
  if (population == null) return { state: "population_unverified", counts, total };
  return { state: total === count(population,"rating_population") ? "observed" : "population_mismatch", counts, total };
}
function normalizeTopics(rows, expected) {
  if (!Array.isArray(rows) || rows.length > TOPIC_LIMIT) fail("invalid_topic_list");
  const labels = new Set();
  return rows.map((row,i)=>{
    if (!row || row.is_positive !== expected) fail("topic_polarity_conflict");
    const label = text(row.label,"topic_label");
    const key = label.normalize("NFKC").replace(/\s+/g,"").toLowerCase();
    if (labels.has(key)) fail("duplicate_topic_label");
    labels.add(key);
    if (typeof row.score !== "number" || !Number.isFinite(row.score)) fail("invalid_topic_score");
    return { label, key, is_positive: expected, review_count: count(row.review_count,"topic_count"), score: row.score, source_order: i+1 };
  });
}
export function observeTopic(observation, label, polarity) {
  if (typeof polarity !== "boolean") fail("invalid_topic_polarity");
  const key = text(label,"topic_label").normalize("NFKC").replace(/\s+/g,"").toLowerCase();
  const rows = polarity ? observation.topics.positive : observation.topics.negative;
  const found = rows.find(r=>r.key===key);
  return found ? { state: "observed", review_count: found.review_count } : { state: "not_observed", review_count: null };
}
export function prepareDetailObservation(input) {
  if (!input || typeof input !== "object") fail("invalid_observation");
  const productId = id(input.product_id,"product_id");
  const encrypted = text(input.encrypted_product_id,"encrypted_product_id");
  const goodsId = input.goods_id == null ? null : id(input.goods_id,"goods_id");
  if (goodsId === null && (input.capacity_text != null || input.price != null)) fail("offer_without_identity");
  const price = input.price == null ? null : count(input.price,"price");
  const capacity = normalizeCapacity(input.capacity_text);
  return {
    schema_version: SCHEMA_VERSION,
    // Product ID and opaque ID are separate fields; no canonical DB ID is inferred.
    product: { source_product_id: productId, source_encrypted_product_id: encrypted },
    offer: goodsId === null ? null : { source_goods_id: goodsId, capacity, price, price_per_unit: price !== null && capacity.total > 0 ? price / capacity.total : null },
    ratings: normalizeRatingDistribution(input.rating_distribution,input.rating_population),
    topics: { positive: normalizeTopics(input.positive_topics,true), negative: normalizeTopics(input.negative_topics,false), coverage: "limited_to_observed_source_topics" }
  };
}
export function compareProductIdentity(a,b) {
  const sameNumeric = a.product.source_product_id === b.product.source_product_id;
  const sameOpaque = a.product.source_encrypted_product_id === b.product.source_encrypted_product_id;
  return sameNumeric && sameOpaque ? "same_source_product" : sameNumeric || sameOpaque ? "identity_conflict" : "distinct_source_product";
}
