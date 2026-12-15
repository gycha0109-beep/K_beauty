import test from 'node:test'
import assert from 'node:assert/strict'
import {compareSpotPatchUse} from './category-spot-patch-use.mjs'
const label={digest:'4ec86fd76ca9849421f0f39e1ff16cf5c6b7531029fbd6043833d4cfdb1f4a6f',market:'KR'}
const request={market:'KR',area:'local_spot',ageYears:30,reuse:false,wound:false,strongAdhesiveReaction:false,
 start:'clean_dry',pressSeconds:10,wearHours:6}
for(const [status,variations] of Object.entries({
 label_use_matches:[{},{wearHours:8}],
 outside_labeled_protocol:[{area:'eye_area'},{wound:true},{reuse:true},{ageYears:3},{start:'wet'}],
 held:[{ageYears:null},{area:'face'},{strongAdhesiveReaction:true},{strongAdhesiveReaction:null},
 {pressSeconds:6,wearHours:10},{wearHours:9},{wearHours:'6'},{market:'US'},{reuse:null}]
}))for(const delta of variations)test('spot label '+JSON.stringify(delta),()=>{
 const res=compareSpotPatchUse(label,{...request,...delta})
 assert.equal(res.status,status)
 assert.equal(res.productionEligible,false)
 assert.equal(res.score,null)
})
test('unreviewed patch never receives reviewed instructions',()=>{
 assert.equal(compareSpotPatchUse({...label,digest:'0'.repeat(64)},request).status,'held')
})
