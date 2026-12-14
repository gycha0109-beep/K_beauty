import { evaluateEyeCareEvidence } from './eye-care-evidence-experiment.mjs';
import { computeReviewSignalScore } from '../../lib/review-signals.js';

// Research registry. Risk axes are things to check, not inferred product defects.
const rows = "eye_care|아이케어|eye|new|eye|hydration,makeup,comfort|eye_sting,pilling,skin_discomfort\ncleanser_gel|클렌징 젤|cleanser|extend|face|daily_cleanse|drying,skin_discomfort\ncleanser_soap|클렌징 비누|cleanser|extend|face|daily_cleanse|drying,skin_discomfort\ncleanser_powder|클렌징 파우더|cleanser|extend|face|daily_cleanse|abrasion,drying\ncleanser_oil|클렌징 오일|cleanser|adapt|face|makeup_removal|residue,eye_sting\ncleanser_balm|클렌징 밤|cleanser|adapt|face|makeup_removal|residue,eye_sting\ncleanser_water|클렌징 워터|cleanser|adapt|face|makeup_removal|friction,eye_sting\ncleanser_milk|클렌징 로션/크림|cleanser|adapt|face|daily_cleanse,makeup_removal|residue,skin_discomfort\ncleanser_wipe|클렌징 티슈/패드|cleanser|adapt|face|makeup_removal|friction,skin_discomfort\nlip_eye_remover|립/아이 리무버|eye|new|lip_eye|makeup_removal|eye_sting,friction\nsheet_mask|시트마스크|mask|new|face|hydration|skin_discomfort,fit\npartial_mask|부분마스크/팩|mask|new|local|hydration|skin_discomfort,fit\nwash_off_mask|워시오프 팩|mask|new|face|hydration,oil_control|drying,skin_discomfort\npeel_off_mask|필오프 팩|mask|new|face|film_removal|removal_friction,skin_discomfort\nsleeping_mask|슬리핑팩|mask|adapt|face|hydration|residue,skin_discomfort\npartial_mask_pad|부분마스크 패드|mask|new|local|hydration|skin_discomfort,fit\nscrub_peel|스크럽/필링|exfoliation|new|face|exfoliation|abrasion,skin_discomfort\npeeling_pad|스크럽/필링 패드|exfoliation|new|face|exfoliation|abrasion,skin_discomfort\nface_oil|페이스오일|leave_on|adapt|face|hydration|residue,skin_discomfort\nsun_stick|선스틱|sun|extend|face|sun_reapplication|coverage,friction\nsun_spray|선스프레이|sun|extend|face|sun_reapplication|inhalation,coverage\nsun_cushion|선쿠션/팩트|sun|extend|face|sun_reapplication|coverage,pilling\nsun_other|선케어 기타|sun|classify|face|sun_reapplication|unverified_form,coverage\npatch|패치|local|new|local|spot_cover|adhesive,irritation\nnose_strip|코팩|local|new|nose|film_removal|removal_friction,skin_discomfort\nmist|미스트|leave_on|adapt|face|hydration|eye_sting,skin_discomfort";
export const CATEGORY_EVALUATION_V1 = Object.freeze(Object.fromEntries(rows.split('\n').map(line => {
  const [key, label, family, mode, area, intents, cautionAxes] = line.split('|');
  return [key, Object.freeze({ label, family, mode, area, intents: Object.freeze(intents.split(',')), cautionAxes: Object.freeze(cautionAxes.split(',')) })];
})));

// Exact-label research mappings for the four additional cohorts with private samples.
// A label can be useful evidence of experience without establishing efficacy.
const TOPIC_AXES = {
  cleanser_gel: { cleanse: [['세정잘되는','노폐물제거되는'],['세정안되는','노폐물제거안되는']], moisture: [['보습잘되는','수분있는'],['당기는','건조한']], finish: [['산뜻한'],['미끌거리는']], foam: [['거품나는'],['거품안나는','거품이풍성하지않은']] },
  wash_off_mask: { moisture: [['보습잘되는','수분있는'],['건조한','당기는']], oil_finish: [['피지없어지는'],[]], comfort: [['자극없는'],['따가운','알러지반응오는','가려운']], eye_sting: [[],['눈통증있는','눈시림있는']] },
  partial_mask_pad: { adherence: [['밀착잘되는'],['밀착안되는','흘러내리는']], moisture: [['보습잘되는','수분있는'],['건조한','당기는']], comfort: [['자극없는'],['따가운','알러지반응오는','가려운']] },
  peeling_pad: { exfoliation_impression: [['각질제거잘되는','피부결좋아지는'],['각질제거안되는']], adherence: [['밀착잘되는'],['밀착안되는','흘러내리는']], comfort: [['자극없는'],['따가운','알러지반응오는','가려운']] }
};
const normalizedLabel = value => typeof value === 'string' ? value.normalize('NFKC').replace(/\s+/g,'') : '';
function observedAxes(category, topics) {
  if (!Object.hasOwn(TOPIC_AXES, category) || !topics) return null;
  const sets = ['positive','negative'].map(k => new Set((Array.isArray(topics[k]) ? topics[k] : [])
    .map(r => normalizedLabel(r?.label)).filter(Boolean)));
  return Object.fromEntries(Object.entries(TOPIC_AXES[category]).map(([axis, sides]) => {
    const present = sides.map((labels,i) => labels.some(label => sets[i].has(label)));
    return [axis, present.every(Boolean) ? 'both_directions' : present.some(Boolean) ? 'one_direction' : 'unknown'];
  }));
}

export function evaluateCategoryShadow({ category, intent, product, profile = {}, evidence = {} } = {}) {
  const policy = Object.hasOwn(CATEGORY_EVALUATION_V1, category) ? CATEGORY_EVALUATION_V1[category] : null;
  const answer = (status, reasons, extra = {}) => ({ status, reasons, score: null, productionEligible: false, ...extra });
  if (!policy) return answer('not_in_scope', ['no_category_policy']);
  if (policy.mode === 'classify') return answer('needs_classification', ['confirm_exact_form_first']);
  if (!policy.intents.includes(intent)) return answer('unsupported_intent', ['no_validated_basis_for_intent']);
  if (evidence.verifiedAllergenConflict === true) return answer('excluded', ['verified_user_allergen']);
  if (policy.family === 'exfoliation' && (profile.skinCurrentlyDamaged === true || profile.sunburn === true)) return answer('excluded', ['exfoliation_on_damaged_skin']);
  const blockers = [];
  for (const key of ['identityVerified','marketVerified','formulaVerified','intendedAreaVerified','admissionVerified']) {
    if (evidence[key] !== true) blockers.push(key);
  }
  if (policy.family === 'sun' && evidence.verifiedSunLabel !== true) blockers.push('verifiedSunLabel');
  if (category === 'sun_spray' && evidence.verifiedApplicationInstructions !== true) blockers.push('verifiedApplicationInstructions');
  if (policy.family === 'exfoliation' && !['mechanical','chemical','combined'].includes(evidence.exfoliationMethod)) blockers.push('exfoliationMethod');
  const warnings = [];
  if (policy.family === 'exfoliation' && profile.alreadyUsingIrritatingActives === true) warnings.push('concurrent_exfoliation_risk');
  if (policy.family === 'exfoliation' && evidence.exfoliationMethod !== 'chemical' && (profile.skinType === 'sensitive' || profile.sensitivity === 'high')) warnings.push('mechanical_exfoliation_sensitivity');
  let axisCoverage = observedAxes(category, evidence.observedTopics);
  if (category === 'eye_care' && evidence.eyeTopics && evidence.reviewPopulationVerified === true) {
    try {
      const { axes } = evaluateEyeCareEvidence(evidence.eyeTopics);
      axisCoverage = Object.fromEntries(Object.entries(axes).map(([key, a]) => [key, a.coverage]));
      if (axes.eye_sting.negative_mentions > 0) warnings.push('reported_eye_sting');
    } catch { blockers.push('validEyeTopics'); }
  }
  if (axisCoverage?.eye_sting !== 'unknown' && axisCoverage?.eye_sting && category === 'wash_off_mask') warnings.push('reported_eye_sting');
  if (blockers.length) return answer('held', blockers, { axisCoverage, warnings });
  // Review metrics must come from one already-adjudicated population. Raw source score
  // and experimentally weighted eye-care indices never enter the engine.
  const review = evidence.reviewPopulationVerified === true && evidence.reviewMappingVerified === true &&
    evidence.reviewSignalsApproved === true && product && evidence.reviewSignals
    ? computeReviewSignalScore(evidence.reviewSignals, profile, product) : null;
  const reviewAdjustment = review && (review.positive.length || review.negative.length) ? review.total : null;
  return answer('research_only', ['category_calibration_not_approved'], { axisCoverage, warnings, reviewAdjustment });
}
