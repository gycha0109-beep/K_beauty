// Client presentation boundary only: never mutate evidence, scoring or saved snapshots.
// Retain source attribution and explanatory copy; exclude internal raw signal objects.
const INTERNAL_FIELDS = new Set([
  "review_signals", "market_signals", "ingredient_signals",
  "reviewSignals", "marketSignals", "ingredientSignals",
  "external_id", "externalId", "external_type", "externalType",
  "__proto__", "constructor", "prototype"
]);
const IMAGE_FIELDS = new Set([
  "image_url", "imageUrl", "thumbnail_url", "thumbnailUrl",
  "product_image", "productImage", "product_image_url", "productImageUrl"
]);
function isExternalImage(value) {
  return typeof value === "string" && /^(?:https?:)?\/\//i.test(value.trim());
}
function isLegacyRetailerLink(value) {
  if (typeof value !== "string") return false;
  return /^https:\/\/(?:www\.)?hwahae\.co\.kr(?:\/|$)/i.test(value.trim());
}
export function projectCustomerProductData(value) {
  const seen = new WeakSet();
  function visit(current, depth = 0) {
    if (!current || typeof current !== "object") return current;
    if (depth > 32 || seen.has(current)) return null;
    seen.add(current);
    try {
      if (Array.isArray(current)) return current.map(item => visit(item, depth + 1));
      const result = {};
      for (const [key, child] of Object.entries(current)) {
        if (INTERNAL_FIELDS.has(key)) continue;
        // Do not fetch third-party images from customer browsers. Local assets
        // and existing face-image data remain untouched.
        if (IMAGE_FIELDS.has(key) && isExternalImage(child)) continue;
        // A missing verified commerce link is not replaced with a fabricated one.
        // Attribution/source URLs are separate and remain intact.
        if ((key === "buy_link" || key === "buyLink") && isLegacyRetailerLink(child)) {
          result[key] = "";
          continue;
        }
        result[key] = visit(child, depth + 1);
      }
      return result;
    } finally {
      seen.delete(current);
    }
  }
  return visit(value);
}
