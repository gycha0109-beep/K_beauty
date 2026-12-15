import {createHmac} from 'node:crypto'
import {RULES, validateSample} from './category-validation-v2.mjs'

const usableKey=x=>typeof x==='string'&&/^[A-Za-z0-9._:-]{1,100}$/.test(x)
const cohortScope=new Set(['offer_version','product_version'])

export function auditBlindReviewReadiness(input){
  if(!Array.isArray(input)||input.length>2000) throw new TypeError('invalid_review_intake')
  const categories=Object.fromEntries(Object.keys(RULES).map(k=>[k,{
    reviewed:0,awaitingVersionOrLabel:0,awaitingReviewCohort:0,ambiguousOrInvalid:0,
    classificationOnly:0,readyDistinctFamilies:0,canPrepareComparison:false
  }]))
  const rows=[], identities=new Map(), families=new Map(), versions=new Map(), memberships=new Map()
  for(const row of input){
    const s=row?.sample
    if(!s||!Object.hasOwn(RULES,s.category)||!usableKey(row.family)) throw new TypeError('invalid_review_case')
    const v=validateSample(s), stats=categories[s.category]
    stats.reviewed++
    const key=JSON.stringify([s.identity?.market,s.identity?.provider,s.identity?.id])
    const version=JSON.stringify([key,s.identity?.formulation])
    const membership=JSON.stringify([s.category,version])
    if(!v.errors.length){
      if(!identities.has(key))identities.set(key,new Set())
      identities.get(key).add(row.family)
      if(s.formula?.complete===true){
        if(!versions.has(version))versions.set(version,new Set())
        versions.get(version).add(s.formula.digest)
      }
      memberships.set(membership,(memberships.get(membership)??0)+1)
    }
    rows.push({row,v,key,version,membership})
  }
  for(const {row,v,key,version,membership} of rows){
    const s=row.sample, stats=categories[s.category]
    if(v.errors.length||identities.get(key)?.size!==1||versions.get(version)?.size>1||memberships.get(membership)>1){ stats.ambiguousOrInvalid++;continue }
    if(s.category==='sun_other'){ stats.classificationOnly++;continue }
    const reviewOK=v.reviewValid===true&&cohortScope.has(s.review?.scope)
    if(!reviewOK) stats.awaitingReviewCohort++
    const unknownMarket=s.identity.market==='ZZ'
    if(unknownMarket||v.hold.some(r=>!r.startsWith('review_')))stats.awaitingVersionOrLabel++
    if(unknownMarket||!reviewOK||v.hold.length)continue
    const group=JSON.stringify([s.category,s.identity.market])
    if(!families.has(group))families.set(group,new Set())
    families.get(group).add(row.family)
  }
  for(const [key,set] of families){
    const [category]=JSON.parse(key), stats=categories[category]
    stats.readyDistinctFamilies+=set.size
    if(set.size>=2)stats.canPrepareComparison=true
  }
  return {categories,caseCount:rows.length,productionEligible:false}
}

// An opaque token for assembling separately stored private reviewer materials.
// The caller must use an independent random secret per review cycle.
export function blindToken({market,category,subject},secret){
  if(typeof secret!=='string'||!/^[a-f0-9]{64}$/.test(secret)||
    typeof market!=='string'||!(/^[A-Z]{2}$/.test(market))||!Object.hasOwn(RULES,category)||!usableKey(subject))
    throw new TypeError('invalid_blind_scope')
  return createHmac('sha256',Buffer.from(secret,'hex')).update(JSON.stringify([market,category,subject])).digest('hex').slice(0,32)
}
