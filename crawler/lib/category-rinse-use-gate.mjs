// Isolated label protocol check. A form name, INCI, or volume must never
// manufacture a routine. This result is not used by production scoring.
const market = value => typeof value === 'string' && /^[A-Z]{2}$/.test(value)
const areas = new Set(['face', 'body', 'hair', 'eye_area', 'lip'])
const purpose = new Set(['ordinary_cleanse', 'ordinary_makeup', 'waterproof_makeup'])
const plans = new Set([
  'dry_face_massage_lukewarm_emulsify_rinse',
  'no_added_water_massage_wipe_rinse',
  'no_added_water_massage_rinse',
  'wet_lather_rinse',
  'wet_massage_rinse',
  'wipe_without_rinse',
])
const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
function uniqueList(value, allowed) {
  return Array.isArray(value) && value.length > 0 && value.every(v => allowed.has(v)) &&
    new Set(value).size === value.length
}
export function compareRinseUse(label, request) {
  const result = (status, reason) => ({status, reason, score:null, productionEligible:false})
  if (!market(request?.market) || !areas.has(request.area) || !purpose.has(request.purpose) || !plans.has(request.plan)) {
    return result('held', 'rinse_request_unmapped')
  }
  if (!['manufacturer', 'label', 'regulatory'].includes(label?.source?.type) ||
    typeof label.source.digest !== 'string' || !/^[0-9a-f]{64}$/.test(label.source.digest) ||
    !date(label.source.checkedOn) || request.market !== label.market || label.exactPublicLabelVersion !== true) {
    return result('held', 'local_label_version_unverified')
  }
  if (!Array.isArray(label.routines) || !label.routines.length ||
    label.routines.some(r => !r || !areas.has(r.area) || !uniqueList(r.purposes, purpose) || !plans.has(r.plan))) {
    return result('held', 'no_complete_verified_routine')
  }
  const scoped = label.routines.filter(r => r.area === request.area && r.purposes.includes(request.purpose))
  if (!scoped.length) return result('held', 'area_and_purpose_not_jointly_verified')
  if (scoped.some(r => r.plan === request.plan)) return result('label_use_matches', 'application_only_not_efficacy_or_tolerance')
  if (request.plan === 'wipe_without_rinse' && scoped.every(r => r.plan !== 'wipe_without_rinse') &&
    scoped.every(r => r.rinseExplicitlyRequired === true)) {
    return result('outside_labeled_protocol', 'label_requires_final_rinse')
  }
  if (request.plan === 'wet_lather_rinse' &&
    scoped.every(r => (r.plan.startsWith('no_added_water_') || r.plan === 'dry_face_massage_lukewarm_emulsify_rinse') && r.noAddedWaterExplicit === true)) {
    return result('outside_labeled_protocol', 'label_starts_without_added_water')
  }
  return result('held', 'different_sequence_not_verified')
}
