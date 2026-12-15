// Shadow only: protocol evidence never becomes protection, skin fit, or rank.
const purposes=new Set(['full_face_primary','face_touchup','local_cover','body_application']);
const forms=new Set(['spray','mist','foam','serum','powder','patch','cream','stick','cushion']);
const methods=new Set(['direct','indirect','standard']);
const markets=x=>typeof x==='string'&&/^[A-Z]{2}$/.test(x);
const result=(status,reason,lane=null)=>({status,reason,lane,score:null,canRecommend:false});
export function evaluateSunProtocol(label, request) {
  if(!purposes.has(request?.purpose)||!methods.has(request?.method)||!markets(request?.market))
    return result('held','request_not_mapped');
  if(!['manufacturer','label','regulatory'].includes(label?.source?.type)||
    !/^[0-9a-f]{64}$/.test(label.source.digest??'')||!forms.has(label.form))
    return result('held','no_verified_form');
  const lane=label.form==='patch'?'physical_patch':label.form==='powder'?'powder':
    ['spray','mist','foam'].includes(label.form)?label.form:'topical_'+label.form;
  if(!markets(label.market)||label.market!==request.market||label.exactVersion!==true)
    return result('held','unverified_market_or_version',lane);
  if(label.form==='patch'&&request.purpose!=='local_cover')
    return result('incompatible','patch_covers_local_area_only',lane);
  if(label.form==='powder'&&request.purpose==='full_face_primary'&&label.touchupOnly===true)
    return result('incompatible','label_supports_touchup_only',lane);
  if(['spray','mist'].includes(label.form)&&['face_touchup','full_face_primary'].includes(request.purpose)) {
    if(request.method==='direct'&&label.faceDelivery==='indirect_only')
      return result('incompatible','label_excludes_direct_face_spray',lane);
    if(!['direct','indirect'].includes(request.method)||
      !['indirect_only','direct_only','both'].includes(label.faceDelivery)||
      (request.method==='indirect'&&label.faceDelivery==='direct_only'))
      return result('held','face_delivery_not_verified',lane);
  }
  if(!Array.isArray(label.explicitPurposes)||!label.explicitPurposes.every(p=>purposes.has(p))||
     !label.explicitPurposes.includes(request.purpose))
    return result('held','requested_purpose_unverified',lane);
  // SPF and PA can remain source metadata; no cross-form score or claim
  // equality. UPF and fabric transmission cannot substitute for either.
  const spa=/^SPF(?:[1-9][0-9]?)(?:\+)?$/.test(label.spf??'')&&/^PA\+{1,4}$/.test(label.pa??'');
  if(label.form!=='patch'&&request.purpose==='full_face_primary'&&!spa)
    return result('held','spf_and_pa_labels_unverified',lane);
  return result('protocol_matches','not_protection_or_rank_validation',lane);
}
