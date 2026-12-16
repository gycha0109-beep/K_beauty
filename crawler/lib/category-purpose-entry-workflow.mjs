// Offline crosswalk from Pickle's category slugs. A lane is not a recommendation.
export const PURPOSE_ROLES = Object.freeze({
 cleansing_gel:['daily_cleanse'],cleansing_soap:['daily_cleanse'],cleansing_powder:['daily_cleanse'],
 cleansing_oil:['makeup_remove'],cleansing_balm:['makeup_remove'],cleansing_water:['makeup_remove'],
 cleansing_lotion_cream:['daily_cleanse','makeup_remove'],cleansing_tissue_pad:['makeup_remove'],
 lip_eye_remover:['local_makeup_remove'],scrub_peeling:['exfoliate'],scrub_peeling_pad:['exfoliate'],
 eye_care:['eye_hydration'],face_oil:['moisture'],mist:['moisture'],
 wash_off_pack:['wash_off_mask'],peel_off_pack:['peel_off_mask'],sleeping_pack:['overnight_mask'],
 sheet_mask:['sheet_mask'],partial_mask:['local_mask'],partial_mask_pad:['local_mask'],
 patch:['spot_patch'],nose_pack:['nose_pack'],
 sun_stick:['sun'],sun_spray:['sun'],sun_cushion_pact:['sun'],sun_etc:[]
})
// The same validated option may fill only the first matching requested role.
// Slot priority follows input order, not brand, rating, or category priority.
export function auditPurposeRoles(requests,candidates,evaluateReview){
 const picked=new Set()
 const evidenceFields=['market','area','purpose','method']
 const roles=requests.map(req=>{
   const candidatesForRole=[]
   for(const c of candidates){
     if(typeof c?.key!=='string'||picked.has(c.key)||!Object.hasOwn(PURPOSE_ROLES,c.slug)||
         !PURPOSE_ROLES[c.slug].includes(req.role))continue
     if(req.role==='sun'){candidatesForRole.push({key:c.key,status:'delegate_existing_sunscreen'});continue}
     if(!evidenceFields.every(k=>typeof req[k]==='string'&&req[k]&&c[k]===req[k])||
         req.market!=='KR'||c.labelVerified!==true||c.role!==req.role||!c.labelRef||
         (c.lane!=='official'&&!(c.lane==='acquired'&&c.versionLink===true))){
       candidatesForRole.push({key:c.key,status:'held'});continue
     }
     if(candidates.filter(x=>x?.key===c.key&&x.role===req.role).length!==1){
       candidatesForRole.push({key:c.key,status:'held_duplicate'});continue
     }
     picked.add(c.key)
     const review=c.lane==='acquired'&&c.reviewLink===true&&c.reviewSignals&&c.reviewEvidenceKey&&
       !c.usedEvidenceKeys?.includes(c.reviewEvidenceKey)
       ? evaluateReview(c.reviewSignals,req.answers??{},{category:c.category,product_form:c.form}).total:null
     candidatesForRole.push({key:c.key,status:'candidate_only',labelRef:c.labelRef,review})
   }
   return {role:req.role,candidates:candidatesForRole,productionEligible:false}
 })
 const classification=candidates.filter(c=>c?.slug==='sun_etc').length
 return {roles,classification,productionEligible:false}
}
