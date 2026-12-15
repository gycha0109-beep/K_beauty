// Only the reviewed domestic 23-sheet label; never infer from product names or INCI.
const reviewed='4ec86fd76ca9849421f0f39e1ff16cf5c6b7531029fbd6043833d4cfdb1f4a6f'
export function compareSpotPatchUse(label,r){
 const out=(status,reason)=>({status,reason,score:null,productionEligible:false})
 const hold=reason=>out('held',reason)
 const outside=reason=>out('outside_labeled_protocol',reason)
 if(label?.digest!==reviewed||label.market!=='KR'||r?.market!=='KR')return hold('unknown_source_or_market')
 if(r.area==='eye_area'||r.wound===true||r.reuse===true||
    (Number.isSafeInteger(r.ageYears)&&r.ageYears>=0&&r.ageYears<=3))return outside('label_caution_or_exclusion')
 if(r.area!=='local_spot'||r.wound!==false||r.reuse!==false||!Number.isSafeInteger(r.ageYears)||r.ageYears<4)
   return hold('scope_unverified')
 if(r.strongAdhesiveReaction!==false)return hold('adhesive_caution')
 if(r.start==='wet')return outside('dry_start_required')
 if(r.start!=='clean_dry'||r.pressSeconds!==10||!Number.isFinite(r.wearHours)||r.wearHours<6||r.wearHours>8)
   return hold('approximate_timing_or_preparation_unconfirmed')
 return out('label_use_matches','directions_only')
}
