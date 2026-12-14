# Eye-care scoring design v1 — review gate

Status: proposed design, offline only. No production activation, migration or change to existing scoring. This document extends the prior eye-care experiment rather than replacing the live scoring system.

## Actual evidence audit (2026-12-14)
Read-only database check: five existing eye-care products, all with a valid base formula. The 190-record final private dataset SHA-256 matches the collection report; its five eye-care records contain 7,277 aggregate review counts, 64 topic entries, and 226 ingredient entries. Product-level and goods-level populations are not combined. Common review counts are unavailable for these five, not zero.

Coverage by product, using the existing experimental axis labels (positive / negative / both):
- Hydration: 4 / 0 / 0
- Skin comfort: 5 / 4 / 4
- Eye sting: 1 / 0 / 0
- Light texture: 3 / 1 / 0
- Application: 5 / 1 / 1
- Pilling: 0 / 2 / 0
- Wrinkle: 1 / 2 / 0
- Elasticity: 0 / 2 / 0

Top topics are censored observations, not exhaustive review histories. No absent topic means zero occurrences. The observed eye-sting positive mention does not establish eye safety. No numeric efficacy ranking is justified for wrinkles, dark circles, puffiness or milia at this stage.

## Scoring contract
1. Eligibility gate: confirm product identity, explicit intended eye-area use, exact formulation/market, category authority and existing admission; preserve goods separately. Missing or conflicting evidence is held rather than coerced into a moisturizer category. Declared user ingredient allergy matching a verified formula excludes that item; an incomplete formula cannot establish absence. Do not infer safety from EWG or ingredient presence alone.
2. Reuse the existing base skin-fit evaluator for validated shared concerns and the existing review contribution budget (maximum +10 / -10, existing count confidence and top-three-by-count rules per polarity). No second independent review bonus. No global changes to existing rules, category scores, normalization or ranking. Eye-care-specific mappings are isolated to the new category; existing mappings, review signals and other categories are not rewritten. Raw source topic scores are retained privately but never substituted for service scores.
3. For eye-area comfort, separate generic skin discomfort (itching, rash, reported allergy) from explicit eye sting/pain. Generic comfort is not evidence of eye safety. Relevant observed adverse evidence is a caution even when outside the top three scoring topics; no double counting. A known individual allergen conflict is a gate, not a numerical trade-off.
4. Dryness: map observed hydration/comfort and validated formula facts to the shared fit rules. Texture and makeup: use lightness, spread, absorption and pilling according to user preference, not universally positive/negative texture; do not sum synonymous mentions as independent people. Wrinkle/elasticity: keep distinct, use product-specific substantiation for efficacy; consumer impressions are not clinical proof. Dark circles: distinguish pigment, vascular and structural/shadow causes; no automatic efficacy score from a brightening ingredient or a generic whitening label. Puffiness/milia: hold until relevant evidence and scope exist.
5. Display a scored recommendation only when category/identity/admission gates and intent-specific evidence coverage have been validated. Incomplete evidence is separately shown as limited/unknown rather than silently renormalized into a full score. Missing critical evidence prevents a definitive recommendation for that intent; no claims of safety or guaranteed improvement. Do not adopt provisional experiment weights, smoothing constants or coverage cutoffs as validated policy.

## Validation and rollout
- Next implementation: isolate eye-care category mapping and shadow scoring; reuse legacy score engine and single review cap. Add fixtures for missing/empty topics, asymmetric observations, overlap, low review counts, source population mismatch, formula/market conflict, user allergen, eye-sting vs generic comfort, and category-specific texture. Preserve source label order and use existing count ordering only in the scorer.
- Re-run the five current records across dry, sensitive, oily, makeup and wrinkle profiles. Report missing axes, reasons and differences; test dark-circle/puffiness/milia abstentions. Expand evidence from new eye-care candidates only after identity review; no rescrape of existing products.
- Run full existing-category score and ranking regression (exact baseline parity); test recommendation admission and public data exclusion. Until verified and separately authorized: no merge, deployment, DB writes or activation.

Research basis: FDA Eye Cosmetic Safety (https://www.fda.gov/cosmetics/cosmetic-products/eye-cosmetic-safety); systematic review of periorbital hyperpigmentation (https://pubmed.ncbi.nlm.nih.gov/32740208/); 2025 topical therapies review (https://pubmed.ncbi.nlm.nih.gov/39412152/). These support evidence separation and caution, not numerical weights or efficacy certification.
