import {compareOfficialProducts} from './category-official-role-shadow.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
const publicFact=(key,url,role,area,purpose,method)=>({key,url,market:'KR',sourceReviewed:true,uses:[{role,area,purpose,method}]})
const eye=publicFact('iope-eye','https://www.aritaum.com/shop/pr/productView/P0000000000000059145.do','eye_hydration','outer_eye','leave_on_eye_care','pat_absorb')
const wash=publicFact('mamonde-clay','https://www.aritaum.com/shop/pr/productView/P0000000000000063702.do','wash_off_mask','face','wash_off_mask','dry_face_then_lukewarm_rinse')
const peel=publicFact('sulwhasoo-peel','https://www.sulwhasoo.com/product/%EC%98%A5%EC%9A%A9%ED%8C%A9/24/','peel_off_mask','face','formed_film','fully_dry_then_peel')
const pad=publicFact('mustus-pad','https://www.aritaum.com/shop/pr/productView/P0000000000000048139.do','exfoliate','face','pad_wipe','gauze_then_cotton')
wash.exclusions=[{...wash.uses[0],area:'eye_area'},{...wash.uses[0],area:'lip_area'}]
pad.exclusions=[{...pad.uses[0],area:'eye_area'}]
for(const [item,change,expected] of [
 [eye,{},'matches_official_use'],[eye,{area:'inside_eye'},'use_unverified'],[eye,{role:'local_makeup_remove'},'use_unverified'],
 [wash,{},'matches_official_use'],[wash,{area:'eye_area'},'outside_official_use'],[wash,{method:'leave_on_overnight'},'use_unverified'],
 [peel,{},'matches_official_use'],[peel,{method:'peel_before_dry'},'use_unverified'],
 [pad,{},'matches_official_use'],[pad,{area:'eye_area'},'outside_official_use'],[pad,{method:'attach_as_mask'},'use_unverified']
])test(item.key+' '+JSON.stringify(change),()=>{
 const r=compareOfficialProducts({market:'KR',...item.uses[0],...change},[item])
 assert.equal(r.cases[0].status,expected)
 assert.equal(r.score,null)
 assert.equal(r.productionEligible,false)
})
