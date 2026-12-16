import test from 'node:test'
import assert from 'node:assert/strict'
import {scoreCanonicalProduct} from '../../lib/recommendation-scoring.ts'
import {computeReviewSignalScore} from '../../lib/review-signals.js'
import {adjustPassedRole} from './category-role-preference-shadow.mjs'
const c=(key,texture,finish)=>({key,lane:'official',verifiedTexture:texture,verifiedFinish:finish,textureEvidenceKey:'declared-form',finishEvidenceKey:'separate-finish-statement',canonical:{category:'moisturizer_'+texture}})
const cream=c('AESTURA cream','cream')
const lotion=c('AESTURA lotion','lotion','fresh')
const gel=c('INNISFREE green tea panthenol gel cream','gel','soft_matte')
function run(candidates,preference,matched=candidates.map(p=>p.key),review=computeReviewSignalScore){
 return adjustPassedRole({roleResult:{matched},preference,candidates,score:scoreCanonicalProduct,review})
}
for(const [products,preference,expected] of [
 [[lotion,cream],{texture:'lotion'},[[lotion.key,10],[cream.key,5]]],
 [[cream,gel],{texture:'gel'},[[gel.key,10],[cream.key,-6]]],
 [[cream,gel],{finish:'soft_matte'},[[gel.key,8],[cream.key,0]]],
])test('public labels '+JSON.stringify(preference),()=>{
 const r=run(products,preference)
 assert.deepEqual(r.rows.map(p=>[p.key,p.preferenceTotal]),expected)
 assert(r.rows.every(p=>p.review===null))
 assert.equal(r.productionEligible,false)
})
test('requested traits absent leaves a tie, excluded candidate stays excluded',()=>{
 assert.equal(run([cream,gel],{}).decision,'tied')
 assert.deepEqual(run([cream,gel],{texture:'gel'},[cream.key]).rows.map(x=>x.key),[cream.key])
})
test('synthetic provenance: same evidence cannot boost both components; official reviews ignored',()=>{
 let same={...gel,finishEvidenceKey:gel.textureEvidenceKey,reviewLink:true,reviewEvidenceKey:'other-review'}
 const r=run([same],{texture:'gel',finish:'soft_matte'},[same.key],()=>{throw Error('unsupported review invoked')})
 assert.deepEqual(r.rows.map(p=>[p.texture,p.finish,p.review]),[[10,0,null]])
})
test('synthetic linked lane calls canonical normalizer and keeps bounded legacy review',()=>{
 const verified={...cream,lane:'acquired',reviewLink:true,reviewEvidenceKey:'linked-cohort',reviewSignals:{source:'hwahae_ai_review',positive:[{label:'보습잘되는',count:90,mapped:['barrier']}],negative:[]}}
 const r=run([verified],{},[verified.key])
 assert.equal(r.rows[0].review,computeReviewSignalScore(verified.reviewSignals,{},verified.canonical).total)
 assert(Math.abs(r.rows[0].review)<=10)
})
test('synthetic linked freshness: preference changes review direction and existing top-three clamp applies',()=>{
 const signal=i=>({label:'산뜻한'+i,count:90,mapped:['fresh']})
 const p={...gel,lane:'acquired',reviewLink:true,reviewEvidenceKey:'linked',reviewSignals:{source:'hwahae_ai_review',positive:[1,2,3,4,5].map(signal),negative:[]}}
 const a=run([p],{texture:'gel'}).rows[0].review
 const b=run([p],{}).rows[0].review
 assert(a>0&&a<=10);assert.equal(b,0)
 assert.equal(computeReviewSignalScore(p.reviewSignals,{preferredTexture:'gel'},p.canonical).details.length,3)
 console.log('linked synthetic gel/neutral',a,b)
})
test('synthetic sensitive-profile irritation reaches legacy lower bound',()=>{
 const p={...cream,lane:'acquired',reviewLink:true,reviewEvidenceKey:'linked',reviewSignals:{source:'hwahae_ai_review',positive:[],negative:[1,2,3].map(i=>({label:'따가운'+i,count:99999,mapped:['irritation_risk']}))}}
 const a=run([p],{reviewAnswers:{sensitivity:'high'}}).rows[0].review
 assert.equal(a,-10)
})
