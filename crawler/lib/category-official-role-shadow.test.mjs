import {compareOfficialProducts,assessAcquiredScope} from './category-official-role-shadow.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
const ref=(key,id,area,role,method,purposes,rinseRequired=false)=>({
 key,market:'KR',sourceReviewed:true,url:'https://www.aritaum.com/shop/pr/productView/'+id+'.do',
 uses:purposes.map(purpose=>({area,role,method,purpose,rinseRequired}))
})
const hanyul=ref('hanyul-water','P0000000000000035101','face','cleanser','wipe_no_rinse',['ordinary_makeup'])
const happy=ref('happy-bath-water','P0000000000000037865','face','cleanser','wipe_no_rinse',['ordinary_makeup'])
const aestura=ref('aestura-milk','P0000000000000066046','face','cleanser','emulsify_rinse',['ordinary_makeup'],true)
const etude=ref('etude-remover','P0000000000000066041','outer_eye','makeup_remover','shake_and_cotton',['ordinary_makeup'])
const illiyoon=ref('illiyoon-remover','P0000000000000045720','outer_eye','makeup_remover','shake_and_cotton',['ordinary_makeup','waterproof_makeup'])
const face={market:'KR',role:'cleanser',area:'face',method:'wipe_no_rinse',purpose:'ordinary_makeup'}
const eye={market:'KR',role:'makeup_remover',area:'outer_eye',method:'shake_and_cotton',purpose:'waterproof_makeup'}
for(const [r,options,decision,status] of [
 [face,[hanyul,happy],'tied',['matches_official_use','matches_official_use']],
 [face,[happy,aestura],'one_confirmed',['matches_official_use','outside_official_use']],
 [eye,[etude,illiyoon],'one_confirmed',['use_unverified','matches_official_use']],
 [{...eye,purpose:'ordinary_makeup'},[etude,illiyoon],'tied',['matches_official_use','matches_official_use']],
 [{...eye,area:'inside_eye'},[etude,illiyoon],'held',['use_unverified','use_unverified']],
])test(JSON.stringify([r,options.map(x=>x.key)]),()=>{
 const x=compareOfficialProducts(r,options)
 assert.equal(x.decision,decision)
 assert.deepEqual(x.cases.map(c=>c.status),status)
 assert(x.cases.every(c=>c.reviewStatus==='not_applicable_to_official_only_lane'))
 assert.equal(x.score,null)
 assert.equal(x.productionEligible,false)
})
test('acquired linkage and review linkage have independent fields',()=>{
 assert.deepEqual(assessAcquiredScope({versionLink:true}),{versionLink:'verified',reviewLink:'unverified'})
 assert.deepEqual(assessAcquiredScope({reviewLink:true}),{versionLink:'unverified',reviewLink:'unverified'})
})
