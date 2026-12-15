import test from 'node:test'
import assert from 'node:assert/strict'
import {auditBlindReviewReadiness,blindToken} from './category-blind-review-readiness.mjs'
import {formulaFingerprint} from './category-validation-v2.mjs'
const source={type:'manufacturer',digest:'3'.repeat(64),checkedOn:'2026-12-15'}
const make=(id,family,market='KR')=>{
  const identity={market,provider:'private-provider',id,formulation:'v1',source}
  const ingredients=['water'], fact=value=>({source,value})
  return {family,sample:{category:'cleanser_gel',identity,categorySource:source,
    formula:{identity,source,complete:true,ingredients,digest:formulaFingerprint(ingredients)},
    facts:{use_mode:fact('rinse'),cleansing_use:fact('everyday')},
    review:{identity,source:{...source,type:'licensed_review'},population:'separate-cohort',scope:'product_version',total:10,topics:[]}}}
}
test('readiness compares independent families in the same market; versions and markets are not pairs',()=>{
  const a=make('one','family-one'),b=make('two','family-one'),c=make('three','family-three','US')
  let report=auditBlindReviewReadiness([a,b,c])
  assert.equal(report.categories.cleanser_gel.readyDistinctFamilies,2)
  assert.equal(report.categories.cleanser_gel.canPrepareComparison,false)
  report=auditBlindReviewReadiness([a,b,c,make('four','family-four')])
  assert.equal(report.categories.cleanser_gel.canPrepareComparison,true)
  assert.equal(report.productionEligible,false)
})
test('unmatched review cohort and official version are tracked without revealing identities',()=>{
  const a=make('sensitive-product','family-one'),b=make('two','family-two')
  a.sample.review.population=null
  b.sample.formula=null
  const r=auditBlindReviewReadiness([a,b])
  assert.equal(r.categories.cleanser_gel.awaitingReviewCohort,1)
  assert.equal(r.categories.cleanser_gel.awaitingVersionOrLabel,1)
  assert.equal(r.categories.cleanser_gel.readyDistinctFamilies,0)
  for(const s of ['sensitive-product','private-provider','separate-cohort'])assert.ok(!JSON.stringify(r).includes(s))
})
test('same source product cannot be split across families; token depends on review cycle and context',()=>{
  const x=make('one','family-one'), y=make('one','family-two')
  const r=auditBlindReviewReadiness([x,y])
  assert.equal(r.categories.cleanser_gel.ambiguousOrInvalid,2)
  assert.equal(r.categories.cleanser_gel.canPrepareComparison,false)
  const c={market:'KR',category:'cleanser_gel',subject:'one'}
  const sec='a'.repeat(64), t=blindToken(c,sec)
  assert.match(t,/^[a-f0-9]{32}$/)
  assert.equal(blindToken(c,sec),t)
  assert.notEqual(blindToken(c,'b'.repeat(64)),t)
  assert.notEqual(blindToken({...c,market:'US'},sec),t)
})

test('duplicate memberships, conflicting same version and unknown market never become ready',()=>{
  const a=make('one','family-one'), conflict=make('one','family-one'), x=make('one','family-one','ZZ'), y=make('two','family-two','ZZ')
  conflict.sample.formula.ingredients=['glycerin']
  conflict.sample.formula.digest=formulaFingerprint(['glycerin'])
  const r=auditBlindReviewReadiness([a,conflict,x,y]).categories.cleanser_gel
  assert.equal(r.ambiguousOrInvalid,2)
  assert.equal(r.awaitingVersionOrLabel,2)
  assert.equal(r.canPrepareComparison,false)
})
