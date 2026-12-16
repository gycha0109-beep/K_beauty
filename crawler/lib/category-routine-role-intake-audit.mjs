// Category-to-role bridge for isolated evidence audit. Output has no candidate IDs.
const marketLanes={
 cleansing_gel:'cleanser_gel',cleansing_soap:'cleanser_soap',cleansing_powder:'cleanser_powder',cleansing_oil:'cleanser_oil',cleansing_balm:'cleanser_balm',cleansing_water:'cleanser_water',cleansing_lotion_cream:'cleanser_milk',cleansing_tissue_pad:'cleanser_wipe',
 lip_eye_remover:'lip_eye_remover',scrub_peeling_pad:'peeling_pad',wash_off_pack:'wash_off_mask',eye_care:'eye_care',partial_mask_pad:'partial_mask_pad',face_oil:'face_oil',mist:'mist',sleeping_pack:'sleeping_mask',
 scrub_peeling:'scrub_peel',sheet_mask:'sheet_mask',partial_mask:'partial_mask',peel_off_pack:'peel_off_mask',patch:'patch',nose_pack:'nose_strip',sun_stick:'sun_stick',sun_spray:'sun_spray',sun_cushion_pact:'sun_cushion',sun_etc:'sun_other'
}
const requests=[
 ['no_final_rinse',['cleanser_gel','cleanser_water','cleanser_balm','cleanser_oil','cleanser_milk','cleanser_wipe'],'makeup_removal'],
 ['waterproof_eye',['lip_eye_remover'],'makeup_removal'],
 ['wash_off_skin',['wash_off_mask'],'hydration'],
 ['sun_touchup',['sun_stick','sun_spray','sun_cushion','sun_other'],'sun_reapplication'],
 ['local_eye_care',['eye_care'],'hydration'],
]
export function auditUnboundCatalog(slugs,evaluate){
 const counts={}
 for(const [request,lanes,intent] of requests){
   counts[request]={eligible:0,not_in_role:0,held:0,classification:0,other:0}
   for(const slug of slugs){
     const category=Object.hasOwn(marketLanes,slug)?marketLanes[slug]:null
     const c=counts[request]
     if(!lanes.includes(category)){c.not_in_role++;continue}
     // This audit is specifically for listings without a trusted option/version join.
     // No raw label or review from a same-name product crosses this interface.
     const verdict=evaluate({category,intent})
     if(verdict.status==='needs_classification')c.classification++
     else if(verdict.status==='held'||verdict.status==='unsupported_intent')c.held++
     else c.other++
   }
 }
 return counts
}
