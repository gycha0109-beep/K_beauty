// Offline only. Inputs are normalized, attributable observations, not diagnoses.
const slots={
 cleanser:new Set(['foam','gel','water','oil','balm','milk']),
 moisturizer:new Set(['cream','essence','hydrating_mask']),
 sun:new Set(['sunscreen']),
 eye:new Set(['eye_care']),
 optional_treatment:new Set(['retinoid','soothing_mask'])
}
export function buildShadowRoles({survey={},photo={}}={}){
 const hydration=['reported','not_reported'].includes(survey.dryness)?survey.dryness:null
 const observed=photo.usable===true&&['present','not_observed'].includes(photo.dryAppearance)?photo.dryAppearance:null
 const agreement=hydration===null||observed===null?'unconfirmed':(hydration==='reported')===(observed==='present')?'aligned':'discordant'
 const cleanseMethod=['no_rinse','emulsify_rinse','wet_lather_rinse'].includes(survey.cleanseMethod)?survey.cleanseMethod:null
 const roles=[{role:'cleanser',need:'basic',method:cleanseMethod},{role:'moisturizer',need:'basic',goal:hydration==='reported'?'hydration_support':'basic_moisture'},{role:'sun',need:'basic',delegate:'existing_sunscreen'}]
 if(survey.eyeCareRequested===true)roles.push({role:'eye',need:'optional'})
 if(survey.optionalTreatmentRequested===true&&survey.breakoutConcern!==true&&survey.needsClinicalAssessment===false)
   roles.push({role:'optional_treatment',need:'optional'})
 return {roles,agreement,hydration,breakoutReported:survey.breakoutConcern===true}
}
export function matchShadowRole(role,products){
 if(role?.role==='sun')return {status:'delegate_existing',selected:null}
 if(!Object.hasOwn(slots,role?.role))return {status:'held',selected:null}
 const qualified=[]
 for(const p of products){
   if(!p||typeof p.key!=='string'||products.filter(x=>x?.key===p.key).length!==1||
    p.marketVersionVerified!==true||p.role!==role.role||!slots[role.role].has(p.form)||
    p.useCompatibility!=='match'||(role.method!=null&&p.verifiedMethod!==role.method)||
    (role.goal!=null&&p.verifiedGoal!==role.goal)||p.requiresClinicalAssessment!==false)continue
   const sources=new Map()
   for(const e of p.adjustments??[]){
     if(!e||!['form','ingredients','claims','instructions','reviews'].includes(e.kind)||
       typeof e.evidenceKey!=='string'||!e.evidenceKey||e.verified!==true||!Number.isFinite(e.value)||
       (e.kind==='reviews'&&e.cohortBound!==true))continue
     if(!sources.has(e.evidenceKey))sources.set(e.evidenceKey,[])
     sources.get(e.evidenceKey).push(e)
   }
   let adjustment=0,reviews=0
   for(const group of sources.values()){
     const [{value,kind}]=group
     if(!group.every(e=>e.value===value&&e.kind===kind))continue
     if(kind==='reviews')reviews+=value
     else adjustment+=value
   }
   if(!Number.isFinite(adjustment)||!Number.isFinite(reviews))continue
   qualified.push({key:p.key,score:adjustment+Math.min(10,Math.max(-10,reviews))})
 }
 qualified.sort((a,b)=>b.score-a.score)
 if(!qualified.length)return {status:'held',selected:null}
 if(qualified[1]?.score===qualified[0].score)return {status:'tied',selected:null}
 return {status:'matched',selected:qualified[0].key}
}
export function evaluateShadowRoutine(profile,products){
 const plan=buildShadowRoles(profile)
 const used=new Set()
 return {...plan,results:plan.roles.map(role=>{
   const r=matchShadowRole(role,products.filter(p=>!used.has(p?.key)))
   if(r.selected!==null)used.add(r.selected)
   return {...role,...r}
 }),productionEligible:false}
}
