import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateSunProtocol as check} from './category-sun-label-gate.mjs';
const s={type:'manufacturer',digest:'a'.repeat(64)};
const request={market:'KR',purpose:'full_face_primary',method:'standard'};
const l={source:s,market:'KR',exactVersion:true,form:'serum',spf:'SPF50+',pa:'PA++++',explicitPurposes:['full_face_primary']};
test('official serum protocol cannot award a protection or recommendation score',()=>{
 assert.deepEqual(check(l,request),{status:'protocol_matches',reason:'not_protection_or_rank_validation',lane:'topical_serum',score:null,canRecommend:false});
});
test('market, variant and source are mandatory',()=>{
 for(const x of [{market:'JP'},{exactVersion:false},{source:{...s,type:'shop'}}])assert.equal(check({...l,...x},request).status,'held');
});
test('patch never becomes whole-face sunscreen even with protection claims',()=>{
 const patch={...l,form:'patch',explicitPurposes:['local_cover'],spf:undefined,pa:undefined};
 assert.equal(check(patch,request).reason,'patch_covers_local_area_only');
 assert.equal(check(patch,{...request,purpose:'local_cover'}).status,'protocol_matches');
});
test('powder touchup cannot replace primary application',()=>{
 const p={...l,form:'powder',touchupOnly:true,explicitPurposes:['face_touchup']};
 assert.equal(check(p,request).status,'incompatible');
 assert.equal(check(p,{...request,purpose:'face_touchup'}).status,'protocol_matches');
});
test('body-only and indirect spray do not validate direct use on face',()=>{
 const m={...l,form:'mist',faceDelivery:'indirect_only'};
 assert.equal(check(m,{...request,method:'direct'}).status,'incompatible');
 assert.equal(check(m,{...request,method:'indirect'}).status,'protocol_matches');
 assert.equal(check({...m,explicitPurposes:['body_application']},{...request,method:'indirect'}).status,'held');
 assert.equal(check({...m,market:'JP'},{...request,method:'direct'}).reason,'unverified_market_or_version');
});
test('missing SPF/PA and UPF are not inferred; no missing score becomes zero',()=>{
 const result=check({...l,spf:'UPF50+'},request);
 assert.equal(result.reason,'spf_and_pa_labels_unverified');
 assert.equal(result.score,null);
});
