const domains=new Set(['lips','eyelid','lashes','full_face']);
const makeup=new Set(['lip_color','eye_shadow','eyeliner','mascara','base_makeup']);
const wear=new Set(['ordinary','waterproof']);
const market=x=>typeof x==='string'&&/^[A-Z]{2}$/.test(x);
const exactTarget=x=>x&&domains.has(x.area)&&makeup.has(x.makeup)&&wear.has(x.wear);

// Each verified use is one complete claim. Do not compute a Cartesian product
// between regions and waterproof claims or infer permitted contact with eyes.
export function compareRemoverUse(label, request){
 const out=(status,reason)=>({status,reason,score:null,productionEligible:false});
 if(!exactTarget(request)||!market(request.market))return out('held','request_not_mapped');
 if(!label||!['manufacturer','label','regulatory'].includes(label.source?.type)||
   !/^[0-9a-f]{64}$/.test(label.source.digest??'')||
   !market(label.market)||label.market!==request.market||label.exactSaleVersion!==true)
   return out('held','local_sale_label_unverified');
 if(!Array.isArray(label.allowedAreas)||!label.allowedAreas.length||
   !label.allowedAreas.every(x=>domains.has(x))||!Array.isArray(label.explicitUses)||
   !label.explicitUses.every(x=>exactTarget(x)&&label.allowedAreas.includes(x.area)))
   return out('held','invalid_scope_evidence');
 if(!label.allowedAreas.includes(request.area))
   return out('outside_label_scope','area_not_listed');
 if(!label.explicitUses.some(x=>x.area===request.area&&x.makeup===request.makeup&&x.wear===request.wear))
   return out('held','exact_makeup_and_wear_not_confirmed');
 return out('label_use_matches','no_removal_ranking_or_safety_inference');
}

// Distinguish what the manufacturer calls the product from a verified
// product-by-request claim. This audit never binds an observed sale option.
export function auditRemoverLabelDisclosure(label, requestedMarket){
 const out=(status,fields={})=>({status,...fields,score:null,productionEligible:false});
 if(!market(requestedMarket)||!market(label?.market)||label.market!==requestedMarket||
    !['manufacturer','label','regulatory'].includes(label.source?.type)||
    !/^[0-9a-f]{64}$/.test(label.source.digest??''))
   return out('domestic_source_unverified');
 if(!Array.isArray(label.labeledAreas)||label.labeledAreas.length===0||
    !label.labeledAreas.every(a=>domains.has(a))||new Set(label.labeledAreas).size!==label.labeledAreas.length)
   return out('label_areas_unverified');
 return out('declared_label_only',{declaredAreas:[...label.labeledAreas],
  readingForEyeOrMouthIngress:label.avoidIngressExplicit===true?'explicit_avoidance':'unverified',
  sameSaleVersionVerified:false,specificWearVerified:false});
}
