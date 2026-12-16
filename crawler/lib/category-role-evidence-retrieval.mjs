// Local evidence retrieval only: no generation, embedding, or review lookup.
export function retrieveRoleEvidence(r,products){
 return products.map(p=>{
   const cited=p.facts.filter(f=>f.market===r.market&&f.role===r.role&&f.area===r.area&&f.purpose===r.purpose)
   const match=cited.filter(f=>f.method===r.method)
   return {key:p.key,match:match.length>0,cites:match.map(f=>f.id).sort(),missing:match.length?null:'official_use_unverified'}
 }).sort((a,b)=>a.key.localeCompare(b.key))
}
export function assembleEvidenceDecision(request,products,gate){
 const allowed=new Set(gate.matched)
 const retrieved=retrieveRoleEvidence(request,products)
 const choices=retrieved.filter(p=>p.match&&allowed.has(p.key))
 return {choices,status:choices.length>1?'tied':choices.length===1?'one_supported':'held',productionEligible:false}
}
