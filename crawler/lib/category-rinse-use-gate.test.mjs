import test from 'node:test'
import assert from 'node:assert/strict'
import {compareRinseUse} from './category-rinse-use-gate.mjs'

const gel = {market:'KR', exactPublicLabelVersion:true,
  source:{type:'manufacturer', digest:'a'.repeat(64), checkedOn:'2026-12-15'},
  routines:[{area:'face', purposes:['ordinary_cleanse'], plan:'no_added_water_massage_wipe_rinse',
    rinseExplicitlyRequired:true,noAddedWaterExplicit:true}]}
const request = {market:'KR', area:'face', purpose:'ordinary_cleanse', plan:'no_added_water_massage_wipe_rinse'}
test('no-added-water application can include a mandatory rinse after wiping',()=>{
  assert.deepEqual(compareRinseUse(gel,request),{status:'label_use_matches',
    reason:'application_only_not_efficacy_or_tolerance',score:null,productionEligible:false})
  assert.equal(compareRinseUse(gel,{...request,plan:'wipe_without_rinse'}).reason,'label_requires_final_rinse')
  assert.equal(compareRinseUse(gel,{...request,plan:'wet_lather_rinse'}).reason,'label_starts_without_added_water')
  assert.equal(compareRinseUse(gel,{...request,plan:'no_added_water_massage_rinse'}).status,'held')
})
test('gel format or generic makeup language does not expand area, wear, or regional permission',()=>{
  for(const r of [{market:'US'},{area:'eye_area'},{purpose:'waterproof_makeup'},{purpose:'ordinary_makeup'}])
    assert.equal(compareRinseUse(gel,{...request,...r}).status,'held')
  assert.equal(compareRinseUse({...gel,source:{...gel.source,checkedOn:'2026-02-31'}},request).status,'held')
  assert.equal(compareRinseUse({...gel,routines:[],form:'gel'},request).status,'held')
})
test('step requirements only apply to the same area and use; other valid routines are not blocked',()=>{
  const another = {area:'face',purposes:['ordinary_makeup'],plan:'wet_lather_rinse'}
  const multi={...gel,routines:[...gel.routines,another]}
  assert.equal(compareRinseUse(multi,{...request,plan:another.plan,purpose:'ordinary_makeup'}).status,'label_use_matches')
  assert.equal(compareRinseUse(multi,{...request,plan:another.plan}).status,'outside_labeled_protocol')
  assert.equal(compareRinseUse({...gel,routines:[{...gel.routines[0],rinseExplicitlyRequired:false}]},
    {...request,plan:'wipe_without_rinse'}).status,'held')
})
