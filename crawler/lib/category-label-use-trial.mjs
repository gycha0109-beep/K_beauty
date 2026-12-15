// Isolated suitability-of-use check. A label can exclude a use without proving
// skin tolerability, therapeutic benefit, a matched sale formula, or rank.
const areas=new Set(['face','eye_area','lip','nose','local','body']);
const acts=new Set(['everyday','second_cleanse','ordinary_makeup','waterproof_makeup','hydration','sun_reapplication','exfoliation','oil_control','spot_cover','film_removal']);
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const official=s=>s&&['label','manufacturer','regulatory'].includes(s.type)&&typeof s.digest==='string'&&/^[a-f0-9]{64}$/.test(s.digest)&&date(s.checkedOn);
const list=(v,set)=>Array.isArray(v)&&v.length>0&&v.every(x=>set.has(x))&&new Set(v).size===v.length;
export function compareVerifiedLabelUse(verified, request) {
  const result=(status,reason)=>({status,reason,score:null,canRecommend:false});
  if(!verified?.reviewedForExactUse||!official(verified.source)||!list(verified.allowedAreas,areas)||!list(verified.supportedUses,acts)) return result('held','source_or_use_not_verified');
  if(!areas.has(request?.area)||!acts.has(request?.purpose)) return result('held','requested_use_unmapped');
  if(!verified.allowedAreas.includes(request.area))return result('outside_labeled_use','area_not_on_verified_instructions');
  if(request.purpose==='waterproof_makeup'&&!verified.supportedUses.includes('waterproof_makeup')) return result('held','no_explicit_waterproof_use');
  if(request.purpose==='sun_reapplication'&&request.area==='face'&&request.directSpray===true) {
    if(verified.application==='indirect_face') return result('outside_labeled_use','label_direct_spray_not_indicated');
    if(verified.application!=='direct_face_per_label') return result('held','spray_method_not_verified');
  }
  if(request.purpose==='exfoliation'&&request.skinCurrentlyDamaged===true)return result('outside_labeled_use','exfoliation_on_damaged_skin');
  if(!verified.supportedUses.includes(request.purpose))return result('held','purpose_not_on_verified_instructions');
  return result('label_use_matches','no_skin_fit_or_rank_inference');
}

// A combined label instruction is an order of steps, not permission to pick
// either step as a standalone use. Absence of an instruction is not a ban.
const padOps=new Set(['wipe','lay_on','lay_on_then_wipe','wipe_then_lay_on']);
export function comparePadInstructions(label, request) {
  const result=(status,reason)=>({status,reason,score:null,canRecommend:false});
  if(!label?.reviewedForExactUse||!official(label.source)||!list(label.supportedProtocols,padOps)) return result('held','pad_label_use_not_verified');
  if(!padOps.has(request?.protocol))return result('held','pad_protocol_not_mapped');
  if(!label.supportedProtocols.includes(request.protocol)){
    if(['wipe','lay_on'].includes(request.protocol)&&label.supportedProtocols.some(x=>x.endsWith('_then_wipe')||x.endsWith('_then_lay_on')))return result('held','combined_steps_do_not_validate_standalone_use');
    return result('held','pad_protocol_not_confirmed_by_label');
  }
  if(request.intent==='exfoliation'&&request.skinCurrentlyDamaged===true)return result('outside_labeled_use','exfoliation_on_damaged_skin');
  if(request.intent==='exfoliation'&&label.exfoliationExplicit!==true)return result('held','wipe_protocol_is_not_exfoliation_evidence');
  return result('label_use_matches','no_skin_fit_or_rank_inference');
}
