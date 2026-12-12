# Detail observation shadow pilot

Status: offline only, not production authority. No new dependency or DB write.
Existing recommendation scores, mapped tags, ranking collection and product admission remain unchanged.

The source report describes product vs goods IDs, five rating buckets, and at most seven positive and seven negative topics. This module validates an explicit normalized input, not an assumed live SSR schema. No missing topic is converted into zero or a safety claim. Product source IDs are kept separately; no canonical product merge is performed. An unknown/mixed capacity is not used for unit price.

Run: node --test crawler/lib/detail-observation-shadow.test.mjs (Node 22).

Next gate: obtain the investigator's actual permitted samples.json and extractor, check their exact field types and population definitions, reconcile the five existing eye-care rows against source bindings and existing product_offers. Compare old and new evidence in isolation; do not update production or scoring before approval. Keep only necessary non-personal evidence. Ingredient/variant adapter and category scoring are intentionally not implemented until the actual source shape is verified.
## Capture review (2026-12-13)
The supplied summary is not a raw SSR capture: 11 page records / 10 distinct numeric product IDs, only two full rating distributions, no per-topic source scores or complete ingredient lists. The other four current eye-care products are represented by previous count-only crosschecks. All 64 existing DB label/count/polarity/order entries across the five current products match the supplied summary (read-only check). Existing offer rows: zero for these five. Existing source bindings: one per product. No raw sample, individual reviews or IDs copied to this repository.
The supplied console extractor was tested against an isolated synthetic payload: it loses the missing-vs-empty topic distinction and missing-vs-false ingredient flag distinction, omits the exact rating population, and accepts an image path on a different host. It must not be connected as-is. The new offline capture adapter validates reported field names, keeps unknowns explicit and emits no review-user or image fields. Real capture shape still needs to be verified; synthetic tests do not establish live compatibility. No production changes or scoring changes.

## Eye-care evidence experiment
The isolated experimental evaluator uses observed topic counts, existing review population and explicit coverage. Weights, max-per-direction, smoothing constant 100, negative multiplier 2 and minimum 60% weighted coverage are provisional design choices, not validated efficacy/risk estimates. One-sided evidence does not establish safety. Dark circles, puffiness and milia remain unsupported. Functional ingredient summaries are not treated as observed efficacy. No existing scoring rule is edited.
Node 22.16.0: 12/12 new unit tests passed locally. Actual supplied summary and five existing DB populations exercised for five profiles (25 cases); 4 cases withheld for insufficient coverage. Eye-sting evidence visible on only one of five current products and only one direction. No raw source records committed. The experiment has no production eligibility. Full current-product extraction, live schema and safety/efficacy calibration remain unverified.
Run: node --test crawler/lib/eye-care-evidence-experiment.test.mjs
