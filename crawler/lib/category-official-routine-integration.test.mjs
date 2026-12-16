import {trialOfficialRoutine} from './category-official-routine-integration.mjs'
import {scoreCanonicalProduct} from '../../lib/recommendation-scoring.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
const card=(key,no,role,area,purpose,method,canonical={})=>({key,market:'KR',sourceReviewed:true,lane:'official',
 url:'https://www.aritaum.com/shop/pr/productView/'+no+'.do',canonical,uses:[{role,area,purpose,method}],
 facts:[{id:no,market:'KR',role,area,purpose,method}]})
const water=card('hanyul','P0000000000000035101','makeup_remove','face','ordinary_makeup','wipe_no_rinse')
const happy=card('happy','P0000000000000037865','makeup_remove','face','ordinary_makeup','wipe_no_rinse')
const gel={...card('gel','innisfree-104688','moisturizer','face','hydrate','leave_on',{category:'moisturizer_gel'}),verifiedTexture:'gel',url:'https://www.innisfree.com/kr/ko/dp/product/104688'}
const cream={...card('cream','aestura-1021','moisturizer','face','hydrate','leave_on',{category:'moisturizer_cream'}),verifiedTexture:'cream',url:'https://www.aestura.com/web/product/view.do?prdSeq=1021'}
const eye=card('iope','P0000000000000059145','eye_hydration','outer_eye','leave_on_care','pat_absorb')
const input={profile:{survey:{dryness:'reported',breakoutConcern:true,optionalTreatmentRequested:true,needsClinicalAssessment:false},photo:{usable:true,dryAppearance:'not_observed'}},
 preference:{texture:'gel'},score:scoreCanonicalProduct,review:()=>{throw Error('no reviews in official lane')}}
const run=(request,products,profile=input.profile)=>trialOfficialRoutine({...input,request:{market:'KR',...request},products,profile})
test('dryness plus breakouts picks basic preference with evidence, without automatic retinoid',()=>{
 const r=run(gel.uses[0],[gel,cream])
 assert.deepEqual(r.choices,[{key:'gel',evidence:['innisfree-104688'],source:gel.url}])
 assert.equal(r.need,'basic');assert.equal(r.photoSurveyAgreement,'discordant')
 assert(!JSON.stringify(r).includes('score'))
 assert.equal(run({role:'optional_treatment'},[]).status,'not_planned')
})
test('no-rinse makeup options tie; no-rinse ordinary cleansing is not inferred',()=>{
 assert.equal(run(water.uses[0],[water,happy]).status,'tied')
 assert.equal(run({...water.uses[0],role:'daily_cleanse',purpose:'daily_cleanse'},[water,happy]).status,'held')
})
test('existing sunscreen is delegated and eye-care is optional only after explicit request',()=>{
 assert.equal(run({role:'sun'},[]).status,'delegate_existing_sunscreen')
 assert.equal(run(eye.uses[0],[eye]).status,'not_planned')
 const r=run(eye.uses[0],[eye],{survey:{eyeCareRequested:true}})
 assert.equal(r.need,'optional')
 assert.deepEqual(r.choices,[{key:'iope',evidence:['P0000000000000059145'],source:eye.url}])
})
test('relevant product with missing scoped proof does not become a recommendation',()=>{
 assert.equal(run(gel.uses[0],[{...gel,facts:[]}]).status,'held')
})
