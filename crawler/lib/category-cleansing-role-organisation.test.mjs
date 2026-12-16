import {organiseRole,roleReview,describeCleansingCue} from './category-cleansing-role-organisation.mjs'
import {computeReviewSignalScore} from '../../lib/review-signals.js'
import test from 'node:test'
import assert from 'node:assert/strict'
const setup=(key,form,role='daily_cleanse',purpose='ordinary',area='face',method='rinse')=>({key,form,role,purpose,area,method,verifiedUse:true,noAdditionalClinicalEvaluationRequired:true})
const foam=setup('foam','foam'),gel=setup('gel','gel'),soap=setup('soap','soap'),peel=setup('peel','peel','exfoliate')
const req={role:'daily_cleanse',purpose:'ordinary',area:'face',method:'rinse'}
const ordered=x=>({rows:x.map((p,i)=>({key:p.key,preferenceTotal:3-i}))})
const tied=x=>({rows:x.map(p=>({key:p.key,preferenceTotal:0}))})
test('daily cleansers compete for one basic role; peel kept out; optional soap condition separate',()=>{
 const r=organiseRole(req,[foam,gel,{...soap,condition:'bar_accepted'},peel],ordered)
 assert.equal(r.primary,'foam');assert.equal(r.alternative,'gel')
 assert.deepEqual(r.conditional,[{key:'soap',condition:'bar_accepted'}])
 assert.equal(organiseRole(req,[foam,gel],tied).primary,null)
})
test('makeup removal filters rinse protocol, eye remover and exfoliation are distinct',()=>{
 const water=setup('water','water','makeup_remove','makeup','face','wipe_no_rinse')
 const balm=setup('balm','balm','makeup_remove','makeup','face','emulsify_rinse')
 const oil={...balm,key:'oil',form:'oil'}
 const eye=setup('eye','lip_eye_remover','local_makeup_remove','makeup','outer_eye','cotton')
 const r=organiseRole({...req,role:'makeup_remove',purpose:'makeup',method:'wipe_no_rinse'},[eye,oil,balm,water],ordered)
 assert.equal(r.primary,'water');assert.equal(r.alternative,null)
 assert.equal(organiseRole({role:'sun'},[],ordered).status,'delegate_existing')
})
test('form context cues do not imply treatment, score, or eye safety',()=>{
 assert.equal(describeCleansingCue({role:'daily_cleanse',form:'foam',observedCue:'tight_finish',preference:'avoid_tightness'}),'conflicts_with_stated_feel_preference')
 assert.equal(describeCleansingCue({role:'makeup_remove',form:'oil',observedCue:'emulsification'}),'follow_the_verified_rinse_method')
 assert.equal(describeCleansingCue({role:'local_makeup_remove',form:'lip_eye_remover',observedCue:'eye_sting'}),'reported_discomfort_not_diagnosis')
})
test('synthetic linked review stays personalized, context passed, duplicate cannot score',()=>{
 const c={...foam,canonicalCategory:'cleanser_foam',reviewLink:true,reviewEvidenceKey:'x',reviewSignals:{source:'hwahae_ai_review',positive:[{label:'산뜻한',mapped:['fresh'],count:90}]}}
 const a=roleReview(c,{preferredTexture:'gel'},computeReviewSignalScore)
 assert(a.total>0&&a.total<=10)
 assert.equal(roleReview(c,{},computeReviewSignalScore).total,0)
 assert.equal(roleReview({...c,usedEvidenceKeys:['x']},{},computeReviewSignalScore),null)
 assert.equal(roleReview({...c,reviewLink:false},{},computeReviewSignalScore),null)
})
