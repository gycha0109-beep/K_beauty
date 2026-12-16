# User intent coverage audit, isolated

Audit the exact category registry `evaluateCategoryShadow` from the d89ad63 baseline (review and eye-care helpers not invoked because no approval/version/topic fields were supplied). Groups are preselected from the role and requested action, not ranked by high review counts. Tested 215 detailed entries and, separately, 265 category placements from the coverage report (including 50 legacy placements, 8 duplicate memberships; only the 215 were read as full records in this run). Do not call these 265 unique products or claim to have read those legacy rows individually.

| Role/request | Outside shortlist, new details | Held, new details | Classify, new details | Held/classify, full placement counts |
|---|---:|---:|---:|---:|
| Ordinary makeup, without final rinse | 160 | 55 | 0 | 60/0 |
| Waterproof makeup around eyes | 205 | 10 | 0 | 10/0 |
| Wash-off facial hydration | 212 | 3 | 0 | 10/0 |
| Same-market sunscreen touch-up | 182 | 28 | 5 | 28/5 |
| Local eye-care hydration | 211 | 4 | 0 | 10/0 |

Zero rankable acquired options for these scenarios. Not-in-role is category routing, not product exclusion for safety or efficacy. Category registry knows general makeup removal, not waterproof removal; it cannot supply that missing claim. The held aggregate includes unsupported intent and unmet version/role evidence. No pair gets a feature bonus until a trusted role-compatible link exists.

Separate public cases (previous fixtures): Hanyul no-rinse water vs AESTURA mandatory-rinse milk; ILLIYOON specifically claims waterproof scope while ETUDE scope remains unverified; Hanyul morning-wash cream vs Medicube formed film require distinct plans; the Innisfree powder supports touch-up but its scope does not transfer to patch/full-face or to first application; the eye makeup remover fixture is not an eye-care hydration product. Do not attach private reviews to these labels. New audit does not recalculate published direction totals. Fragrance, retinoid, and acid ingredient presence alone supply no automatic benefit or risk estimate.

Next inputs: verified market, sale option, prescription/window, area and use sequence; for eye waterproof add explicit target use separate from outer eye applicability; for sunscreen add exact SPF/PA and first application versus touch-up; for reviews supply same-version cohort link. Next implementation: trusted adapter to create verified candidate fields from this evidence and role contracts for local makeup removal, wash-off tasks and eye hydration; attach independent blinded decisions before adjusting weights. Until then no production output. Existing 704 baseline archive not present locally; no operating access or 704 rerun for this audit.
