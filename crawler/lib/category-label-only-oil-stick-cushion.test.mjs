import {evaluateSunProtocol} from './category-sun-label-gate.mjs'
import {compareRinseUse} from './category-rinse-use-gate.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
const src={type:'label',digest:'a'.repeat(64),checkedOn:'2026-12-16'} // fixture marker, not a raw document hash
const oil={source:src,market:'KR',exactPublicLabelVersion:true,routines:[{
 area:'face',purposes:['ordinary_makeup'],plan:'dry_face_massage_lukewarm_emulsify_rinse',
 rinseExplicitlyRequired:true,noAddedWaterExplicit:true
}]}
const oilReq={market:'KR',area:'face',purpose:'ordinary_makeup',plan:'dry_face_massage_lukewarm_emulsify_rinse'}
for(const [delta,expected] of [
 [{},'label_use_matches'],[{plan:'wipe_without_rinse'},'outside_labeled_protocol'],
 [{purpose:'waterproof_makeup'},'held'],[{area:'eye_area'},'held']
])test('KR oil '+JSON.stringify(delta),()=>assert.equal(compareRinseUse(oil,{...oilReq,...delta}).status,expected))
const stick={source:src,market:'KR',exactVersion:true,form:'stick',explicitPurposes:['face_touchup']}
const cushion={...stick,form:'cushion',explicitPurposes:['face_touchup','full_face_primary'],spf:'SPF50+',pa:'PA+++'}
const protocol={market:'KR',purpose:'face_touchup',method:'standard'}
for(const [delta,a,b] of [
 [{},'protocol_matches','protocol_matches'],
 [{purpose:'full_face_primary'},'held','protocol_matches'],
 [{purpose:'body_application'},'held','held'],
 [{market:'US'},'held','held'],
])test('KR stick and cushion '+JSON.stringify(delta),()=>{
 const actual=[stick,cushion].map(x=>evaluateSunProtocol(x,{...protocol,...delta}))
 assert.deepEqual(actual.map(x=>x.status),[a,b])
 assert(actual.every(x=>x.score===null&&x.canRecommend===false))
})
