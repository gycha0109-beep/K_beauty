// Offline role and presentation policy. Explicit bound evidence only for review scoring.
const forms={
 daily_cleanse:['foam','gel','soap'], makeup_remove:['water','oil','balm','milk','wipe'],
 local_makeup_remove:['lip_eye_remover'], exfoliate:['peel','exfoliating_pad'],
 moisturizer:['cream','lotion','gel_cream','essence','hydrating_mask'],
 eye:['eye_care'], sun:['sunscreen']
}
export function organiseRole(request,candidates,adjust){
 if(request.role==='sun')return {status:'delegate_existing'}
 const scope=forms[request.role]
 if(!Array.isArray(scope))return {status:'held'}
 const eligible=[], conditional=[]
 for(const p of candidates){
  if(!p||p.role!==request.role||!scope.includes(p.form)||p.verifiedUse!==true||
     p.area!==request.area||p.purpose!==request.purpose||p.noAdditionalClinicalEvaluationRequired!==true||
     candidates.filter(x=>x?.key===p.key).length!==1)continue
  if(request.method&&request.method!==p.method)continue
  if(p.condition&&request.confirmedCondition!==p.condition){conditional.push({key:p.key,condition:p.condition});continue}
  eligible.push(p)
 }
 const ranked=adjust(eligible).rows.filter(x=>Number.isFinite(x.preferenceTotal)&&eligible.some(p=>p.key===x.key)).sort((a,b)=>b.preferenceTotal-a.preferenceTotal)
 const equal=(i,j)=>ranked[i]&&ranked[j]&&ranked[i].preferenceTotal===ranked[j].preferenceTotal
 return {status:!ranked.length?'held':equal(0,1)?'tied':'preference_only',
   primary:equal(0,1)?null:ranked[0]?.key??null,
   alternative:equal(0,1)||equal(1,2)?null:ranked[1]?.key??null,
   conditional,productionEligible:false}
}
// Preserve existing review mapping and selection; no newly invented impact for
// a category cue that the legacy scorer does not score.
export function roleReview(candidate,answers,legacy){
 if(candidate.verifiedUse!==true||candidate.reviewLink!==true||!candidate.reviewEvidenceKey||
    candidate.usedEvidenceKeys?.includes(candidate.reviewEvidenceKey))return null
 return legacy(candidate.reviewSignals,answers,{
  category:candidate.canonicalCategory, product_form:candidate.form
 })
}
// Observational facets only. No synthetic boost for foam strength, cleansing
// mechanics or eye sting; the approved scorer remains the sole source of points.
export function describeCleansingCue({role,form,observedCue,preference}){
 if(role==='daily_cleanse'&&form==='foam'&&observedCue==='tight_finish')
   return preference==='avoid_tightness'?'conflicts_with_stated_feel_preference':'feel_observation_only'
 if(role==='makeup_remove'&&['oil','balm'].includes(form)&&observedCue==='emulsification')
   return 'follow_the_verified_rinse_method'
 if(role==='local_makeup_remove'&&form==='lip_eye_remover'&&observedCue==='eye_sting')
   return 'reported_discomfort_not_diagnosis'
 return 'not_in_context'
}
