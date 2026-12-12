import assert from "node:assert/strict";
import { projectCustomerProductData } from "../lib/security/customer-product-data.js";
const input = {
  topPick: { id: "p1", name: "Example", brand: "Brand", score: 82,
    source: "hwahae", source_url: "https://www.hwahae.co.kr/products/1",
    review_signals: { positive: [] }, image_url: "https://img.hwahae.co.kr/example.jpg",
    buy_link: "https://www.hwahae.co.kr/goods/1" },
  nested: [{ marketSignals: {rating: 4}, ingredient_signals: {}, external_id: "raw",
    image_url: "/images/product.png", buy_link: "https://brand.example/products/1" }],
  faceLab: { image_url: "data:image/png;base64,AAAA" }
};
const result = projectCustomerProductData(input);
assert.equal(result.topPick.score, 82);
assert.equal(result.topPick.source, input.topPick.source);
assert.equal(result.topPick.source_url, input.topPick.source_url);
assert.equal(result.topPick.buy_link, "");
assert(!("review_signals" in result.topPick));
assert(!("image_url" in result.topPick));
assert(!("marketSignals" in result.nested[0]));
assert(!("ingredient_signals" in result.nested[0]));
assert(!("external_id" in result.nested[0]));
assert.equal(result.nested[0].image_url, input.nested[0].image_url);
assert.equal(result.nested[0].buy_link, input.nested[0].buy_link);
assert.equal(result.faceLab.image_url, input.faceLab.image_url);
assert(input.topPick.review_signals);
assert(input.topPick.image_url);
console.log("customer product data boundary passed");
