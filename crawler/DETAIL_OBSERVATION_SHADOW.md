# Detail observation shadow pilot

Status: offline only, not production authority. No new dependency or DB write.
Existing recommendation scores, mapped tags, ranking collection and product admission remain unchanged.

The source report describes product vs goods IDs, five rating buckets, and at most seven positive and seven negative topics. This module validates an explicit normalized input, not an assumed live SSR schema. No missing topic is converted into zero or a safety claim. Product source IDs are kept separately; no canonical product merge is performed. An unknown/mixed capacity is not used for unit price.

Run: node --test crawler/lib/detail-observation-shadow.test.mjs (Node 22).

Next gate: obtain the investigator's actual permitted samples.json and extractor, check their exact field types and population definitions, reconcile the five existing eye-care rows against source bindings and existing product_offers. Compare old and new evidence in isolation; do not update production or scoring before approval. Keep only necessary non-personal evidence. Ingredient/variant adapter and category scoring are intentionally not implemented until the actual source shape is verified.