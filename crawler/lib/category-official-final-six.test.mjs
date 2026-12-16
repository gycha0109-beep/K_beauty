import {compareOfficialProducts} from './category-official-role-shadow.mjs'
import {evaluateSunProtocol} from './category-sun-label-gate.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
const f=(id,role,area,purpose,method)=>({role,area,purpose,method,key:id,market:'KR',sourceReviewed:true,
 url:'https://www.aritaum.com/shop/pr/productView/'+id+'.do'})
const cases=[
 ['P0000000000000047960','daily_cleanse','face','cleanse','lather_massage_rinse',{method:'wipe_no_rinse'}],
 ['P0000000000000047332','moisture','face','final_skin_care','press_in_leave_on',{purpose:'makeup_removal'}],
 ['P0000000000000045829','sheet_mask','face','sheet_mask','remove_10_to_20_min_then_pat',{method:'leave_on_overnight'}],
 ['P0000000000000001697','local_mask','cheeks','local_mask','remove_around_15_min_then_pat',{area:'full_face'}],
 ['P0000000000000064404','local_mask_pad','targeted_skin','local_mask','place_pad',{method:'leave_overnight'}],
 ['P0000000000000030044','sun','face','sun_application','apply_by_hand',{method:'direct_spray'}],
]
for(const [id,role,area,purpose,method,change] of cases)test(id,()=>{
 const p=f(id,role,area,purpose,method)
 const request={role,area,purpose,method,market:'KR'}
 const uses=[request]
 // Documented for this spray only; never transpose to other aerosol labels.
 // Comparator exclusions are area-wide, so don't model a method-specific exclusion
 // as a prohibition on all use at that area. Direct spray stays outside the matched set.
 const example={...p,uses}
 assert.equal(compareOfficialProducts(request,[example]).cases[0].status,'matches_official_use')
 assert.equal(compareOfficialProducts({...request,...change},[example]).cases[0].status,'use_unverified')
 assert.equal(compareOfficialProducts(request,[example]).score,null)
})

test('domestic face spray explicit hand-only and labeled body use',()=>{
 const p={form:'spray',market:'KR',exactVersion:true,faceDelivery:'indirect_only',explicitPurposes:['face_touchup','body_application'],source:{type:'label',digest:'a'.repeat(64)}}
 const r={market:'KR',purpose:'face_touchup',method:'direct'}
 assert.equal(evaluateSunProtocol(p,r).status,'incompatible')
 assert.equal(evaluateSunProtocol(p,{...r,method:'indirect'}).status,'protocol_matches')
 assert.equal(evaluateSunProtocol(p,{...r,purpose:'body_application'}).status,'protocol_matches')
})
