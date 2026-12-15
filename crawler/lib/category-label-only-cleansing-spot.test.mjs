import test from 'node:test'
import assert from 'node:assert/strict'
import {compareRinseUse} from './category-rinse-use-gate.mjs'
import {compareSpotPatchUse} from './category-spot-patch-use.mjs'
const KR=(plan,purposes,digest)=>({market:'KR',exactPublicLabelVersion:true,source:{type:'label',checkedOn:'2026-12-16',digest},routines:[{area:'face',purposes,plan,rinseExplicitlyRequired:plan!=='wipe_without_rinse'}]})
const milk=KR('dry_face_massage_lukewarm_emulsify_rinse',['ordinary_makeup'],'2af27614d45041cad4c9543a167d1977836f156994b1163b6103d0b7c0c516be')
const water=KR('wipe_without_rinse',['ordinary_makeup'],'4c386fe3b644acdf8ce5759a284604110b66710f770f97da836057b7da2e53fb')
const results=(a,b)=>[a,b].map(v=>{assert.equal(v.score,null);assert.equal(v.productionEligible,false);return v.status})
for(const [delta,expected] of [
 [{},['label_use_matches','outside_labeled_protocol']],
 [{plan:'dry_face_massage_lukewarm_emulsify_rinse'},['held','label_use_matches']],
 [{purpose:'waterproof_makeup'},['held','held']],
 [{area:'eye_area'},['held','held']],
])test('KR water versus milk '+JSON.stringify(delta),()=>{
 const r={market:'KR',area:'face',purpose:'ordinary_makeup',plan:'wipe_without_rinse',...delta}
 assert.deepEqual(results(compareRinseUse(water,r),compareRinseUse(milk,r)),expected)
})
const patch={digest:'4ec86fd76ca9849421f0f39e1ff16cf5c6b7531029fbd6043833d4cfdb1f4a6f',market:'KR'}
for(const [delta,expected] of [
 [{},'label_use_matches'],
 [{area:'eye_area'},'outside_labeled_protocol'],
 [{wearHours:null},'held'],
])test('single KR patch '+JSON.stringify(delta),()=>{
 const r={market:'KR',area:'local_spot',ageYears:30,wound:false,reuse:false,strongAdhesiveReaction:false,start:'clean_dry',pressSeconds:10,wearHours:7,...delta}
 const v=compareSpotPatchUse(patch,r)
 assert.equal(v.status,expected);assert.equal(v.score,null);assert.equal(v.productionEligible,false)
})
