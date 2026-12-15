import test from 'node:test'
import assert from 'node:assert/strict'
// Exact public product fixtures: sequence compatibility only, no query of reviews.
const wipe={kind:'wipe',market:'KR',areas:['face'],required:'wipe_inner_to_outer'}
const remover={kind:'remover',market:'KR',areas:['eye_area','lip_area'],required:'shake_then_cotton_pad'}
function labelUse(l,r){
 if(l.market!==r.market)return 'held'
 if(l.kind==='remover'&&['inside_eye','inside_mouth'].includes(r.area))return 'outside_labeled_protocol'
 if(!l.areas.includes(r.area)||r.extras?.length)return 'held'
 if(l.kind==='remover'&&r.action==='unshaken_cotton_pad')return 'outside_labeled_protocol'
 return l.required===r.action?'label_use_matches':'held'
}
for(const [fixture,area,action,extras,expected] of [
 [wipe,'face','wipe_inner_to_outer',[],'label_use_matches'],
 [wipe,'face','wipe_inner_to_outer',['waterproof_removal'],'held'],
 [wipe,'eye_area','wipe_inner_to_outer',[],'held'],
 [remover,'eye_area','shake_then_cotton_pad',[],'label_use_matches'],
 [remover,'lip_area','shake_then_cotton_pad',[],'label_use_matches'],
 [remover,'eye_area','unshaken_cotton_pad',[],'outside_labeled_protocol'],
 [remover,'inside_eye','shake_then_cotton_pad',[],'outside_labeled_protocol'],
 [remover,'face','shake_then_cotton_pad',[],'held'],
])test(fixture.kind+' '+JSON.stringify([area,action,extras]),()=>assert.equal(labelUse(fixture,{market:'KR',area,action,extras}),expected))
