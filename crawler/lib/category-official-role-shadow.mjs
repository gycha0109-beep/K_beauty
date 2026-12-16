// Shadow-only public-label lane. Callers must supply manually reviewed KR label facts.
// No join, review payload, ingredient inference, or production rank in this interface.
export function compareOfficialProducts(request, products){
 const cases=products.map(p=>{
   const r=status=>({key:p?.key??null,status,reviewStatus:'not_applicable_to_official_only_lane'})
   if(request?.market!=='KR'||p?.market!=='KR'||p.sourceReviewed!==true||
     typeof p.key!=='string'||!/^https:\/\//.test(p.url??''))return r('label_unverified')
   if((p.exclusions??[]).some(e=>e.role===request.role&&e.area===request.area&&e.purpose===request.purpose))
     return r('outside_official_use')
   const examples=(p.uses??[]).filter(e=>e.role===request.role&&e.area===request.area)
   if(!examples.length)return r('use_unverified')
   if(examples.some(e=>e.method===request.method&&e.purpose===request.purpose))return r('matches_official_use')
   if(examples.some(e=>e.purpose===request.purpose&&e.rinseRequired===true)&&request.method==='wipe_no_rinse')
     return r('outside_official_use')
   return r('use_unverified')
 })
 const matched=cases.filter(p=>p.status==='matches_official_use')
 return {cases,decision:matched.length>1?'tied':matched.length===1?'one_confirmed':'held',
   matched:matched.map(p=>p.key),score:null,productionEligible:false}
}
// Separate acquired sample information: no same-name join is attempted.
export function assessAcquiredScope(access={}){
 return {
   versionLink:access.versionLink===true?'verified':'unverified',
   reviewLink:access.versionLink===true&&access.reviewLink===true?'verified':'unverified'
 }
}
