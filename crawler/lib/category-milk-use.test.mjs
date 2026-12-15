import test from 'node:test'
import assert from 'node:assert/strict'
import { compareRinseUse } from './category-rinse-use-gate.mjs'

// Public KR 200 mL directions, not bound to an acquired product or review pool.
const plan='dry_face_massage_lukewarm_emulsify_rinse'
const label={market:'KR',exactPublicLabelVersion:true,
  source:{type:'label',checkedOn:'2026-12-16',digest:'2af27614d45041cad4c9543a167d1977836f156994b1163b6103d0b7c0c516be'},
  routines:[{area:'face',purposes:['ordinary_makeup'],plan,noAddedWaterExplicit:true,rinseExplicitlyRequired:true}]}
for (const [delta,status] of [
  [{},'label_use_matches'],
  [{plan:'wet_lather_rinse'},'outside_labeled_protocol'],
  [{plan:'wipe_without_rinse'},'outside_labeled_protocol'],
  [{plan:'no_added_water_massage_rinse'},'held'],
  [{market:'US'},'held'],
  [{area:'eye_area'},'held'],
  [{purpose:'waterproof_makeup'},'held'],
]) test('milk public instructions: '+JSON.stringify(delta),()=>{
  const res=compareRinseUse(label,{market:'KR',area:'face',purpose:'ordinary_makeup',plan,...delta})
  assert.equal(res.status,status)
  assert.equal(res.productionEligible,false)
  assert.equal(res.score,null)
})
