import {buildShadowRoles,matchShadowRole,evaluateShadowRoutine} from './category-routine-role-shadow.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
const base={role:'cleanser',form:'water',marketVersionVerified:true,useCompatibility:'match',requiresClinicalAssessment:false}
const e=(kind,evidenceKey,value,cohortBound=true)=>({kind,evidenceKey,value,cohortBound,verified:true})
const rank=items=>matchShadowRole({role:'cleanser'},items)
test('discordant and unavailable shapes are distinct, no auto retinoid in breakout',()=>{
 const profile={survey:{dryness:'reported',breakoutConcern:true,optionalTreatmentRequested:true,needsClinicalAssessment:false},photo:{usable:true,dryAppearance:'not_observed'}}
 const r=buildShadowRoles(profile)
 assert.equal(r.agreement,'discordant')
 assert.equal(buildShadowRoles({...profile,photo:{usable:false}}).agreement,'unconfirmed')
 assert.equal(r.roles.filter(x=>x.role==='moisturizer').length,1)
 assert(!r.roles.some(x=>x.role==='optional_treatment'))
})
test('public Korean water and milk: no-rinse excludes mandatory rinse, but unbound actual options both held',()=>{
 const a={...base,key:'public Hanyul water',verifiedMethod:'no_rinse'}
 const b={...base,key:'public Aestura milk',form:'milk',verifiedMethod:'emulsify_rinse',adjustments:[e('reviews','fixture',99)]}
 const role=buildShadowRoles({survey:{cleanseMethod:'no_rinse'}}).roles[0]
 assert.equal(matchShadowRole(role,[a,b]).selected,a.key)
 assert.equal(matchShadowRole(role,[a,b].map(p=>({...p,marketVersionVerified:false}))).status,'held')
 assert.equal(rank([a,{...b,adjustments:[e('reviews','unbound',99,false)]}]).status,'tied')
})
test('same claim cannot get two boosts, conflicting duplicate suppressed, review cap stays ten',()=>{
 const a={...base,key:'a',adjustments:[e('ingredients','same',4),e('ingredients','same',4),e('claims','conflict',8),e('form','conflict',9)]}
 const b={...base,key:'b',adjustments:[e('form','other',5)]}
 assert.equal(rank([a,b]).selected,'b')
 assert.equal(rank([{...a,adjustments:[e('reviews','r',50)]},{...b,adjustments:[e('form','v',10)]}]).status,'tied')
 assert.equal(rank([{...a,useCompatibility:'mismatch'},{...b,requiresClinicalAssessment:true}]).status,'held')
})
test('one hydration choice, no photo-driven extra item; legacy sun delegated',()=>{
 const p={...base,key:'cream',role:'moisturizer',form:'cream',verifiedGoal:'hydration_support',adjustments:[e('form','preference',1)]}
 const r=evaluateShadowRoutine({survey:{dryness:'reported'}},[p,{...p,key:'mask',form:'hydrating_mask',adjustments:[]}])
 assert.equal(r.results.filter(x=>x.role==='moisturizer').length,1)
 assert.equal(r.results.find(x=>x.role==='moisturizer').selected,'cream')
 assert.equal(r.results.find(x=>x.role==='sun').status,'delegate_existing')
 assert.equal(r.productionEligible,false)
})
