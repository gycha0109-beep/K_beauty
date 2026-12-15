import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluateSunProtocol} from './category-sun-label-gate.mjs'
// Public-label transcriptions; digest is a synthetic fixture placeholder, not provenance.
const label=(form,market,explicitPurposes,extra={})=>({form,market,explicitPurposes,exactVersion:true,source:{type:'manufacturer',digest:'a'.repeat(64)},...extra})
const powder=label('powder','KR',['face_touchup'])
const patch=label('patch','KR',['local_cover'])
const serum=label('serum','KR',['full_face_primary'])
const mist=label('mist','JP',['full_face_primary'],{faceDelivery:'indirect_only'})
for(const [name,product,request,expected,reason] of [
 ['powder touch-up',powder,{purpose:'face_touchup'},'protocol_matches'],
 ['powder primary use not verified (not explicitly barred)',powder,{purpose:'full_face_primary'},'held','requested_purpose_unverified'],
 ['patch local coverage',patch,{purpose:'local_cover'},'protocol_matches'],
 ['patch cannot cover whole face',patch,{purpose:'full_face_primary'},'incompatible','patch_covers_local_area_only'],
 ['serum primary protection label unverified',serum,{purpose:'full_face_primary'},'held','spf_and_pa_labels_unverified'],
 ['JP label cannot decide KR face mist',mist,{purpose:'full_face_primary',method:'direct'},'held','unverified_market_or_version'],
 ['JP label specifically excludes direct face mist',mist,{purpose:'full_face_primary',method:'direct',market:'JP'},'incompatible','label_excludes_direct_face_spray'],
])test(name,()=>{
 const v=evaluateSunProtocol(product,{market:'KR',method:'standard',...request})
 assert.equal(v.status,expected);if(reason)assert.equal(v.reason,reason)
 assert.equal(v.score,null);assert.equal(v.canRecommend,false)
})
