import test from 'node:test'
import assert from 'node:assert/strict'
import {scoreCanonicalProduct} from '../../lib/recommendation-scoring.ts'
import {compareOfficialProducts} from './category-official-role-shadow.mjs'
import {adjustPassedRole} from './category-role-preference-shadow.mjs'
import {assembleEvidenceDecision} from './category-role-evidence-retrieval.mjs'
const id='https://www.aritaum.com/shop/pr/productView/'
const f=(key,page,role,area,purpose,method,extra={})=>({key,market:'KR',url:id+page+'.do',sourceReviewed:true,
 uses:[{role,area,purpose,method,...extra}],facts:[{id:page,market:'KR',role,area,purpose,method}],...extra})
const water=f('hanyul','P0000000000000035101','cleanser','face','makeup','wipe_no_rinse')
const happy=f('happybath','P0000000000000037865','cleanser','face','makeup','wipe_no_rinse')
const milk=f('aestura','P0000000000000066046','cleanser','face','makeup','emulsify_rinse',{rinseRequired:true})
const etude=f('etude','P0000000000000066041','remover','outer_eye','ordinary','shake_cotton')
const illiyoon=f('illiyoon','P0000000000000045720','remover','outer_eye','waterproof','shake_cotton')
const brand=(key,page,texture)=>({...f(key,page,'moisturizer','face','moisturize','leave_on'),url:key==='gel'?'https://www.innisfree.com/kr/ko/dp/product/104688':'https://www.aestura.com/web/product/view.do?prdSeq=1021',lane:'official',verifiedTexture:texture,canonical:{category:'moisturizer_'+texture}})
const cream=brand('cream','aestura-1021','cream'),gel=brand('gel','innisfree-104688','gel')
const cases=[
 [{role:'cleanser',area:'face',purpose:'makeup',method:'wipe_no_rinse'},[water,happy],['happybath','hanyul'],['P0000000000000035101','P0000000000000037865'],null],
 [{role:'cleanser',area:'face',purpose:'makeup',method:'wipe_no_rinse'},[milk,water],['hanyul'],['P0000000000000035101'],null],
 [{role:'remover',area:'outer_eye',purpose:'waterproof',method:'shake_cotton'},[etude,illiyoon],['illiyoon'],['P0000000000000045720'],null],
 [{role:'remover',area:'inside_eye',purpose:'waterproof',method:'shake_cotton'},[etude,illiyoon],[],[],null],
 [{role:'moisturizer',area:'face',purpose:'moisturize',method:'leave_on'},[cream,gel],['cream','gel'],['aestura-1021','innisfree-104688'],'gel'],
]
for(const [i,[request,products,expectedKeys,expectedRefs,preferred]] of cases.entries())test('fixed pair '+i,()=>{
 const r={market:'KR',...request},gate=compareOfficialProducts(r,products)
 const baseline=adjustPassedRole({roleResult:gate,preference:{texture:preferred},candidates:products,score:scoreCanonicalProduct,review:()=>{throw Error('unexpected review') }})
 const evidence=assembleEvidenceDecision(r,products,gate)
 assert.deepEqual(gate.matched.slice().sort(),expectedKeys.slice().sort())
 assert.deepEqual(evidence.choices.map(x=>x.key).sort(),expectedKeys.slice().sort())
 assert.deepEqual(evidence.choices.flatMap(x=>x.cites).sort(),expectedRefs)
 assert.deepEqual(evidence,assembleEvidenceDecision(r,products.toReversed(),gate))
 assert.equal(evidence.status,expectedKeys.length===2?'tied':expectedKeys.length===1?'one_supported':'held')
 assert(baseline.rows.every(x=>x.review===null))
 if(preferred)assert.deepEqual(baseline.rows.map(x=>[x.key,x.preferenceTotal]),[['gel',10],['cream',-6]])
})
test('retrieval alone cannot re-admit a blocked key',()=>{
 assert.deepEqual(assembleEvidenceDecision({market:'KR',...cases[0][0]},[water],{matched:[]}).choices,[])
})
