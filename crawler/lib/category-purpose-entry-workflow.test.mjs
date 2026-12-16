import {auditPurposeRoles,PURPOSE_ROLES} from './category-purpose-entry-workflow.mjs'
import {computeReviewSignalScore} from '../../lib/review-signals.js'
import test from 'node:test'
import assert from 'node:assert/strict'
const req=role=>({role,market:'KR',area:'face',purpose:'specified',method:'documented'})
const candidate=(slug,key,role)=>({...req(role),slug,key,role,lane:'official',labelRef:'public-fact',labelVerified:true})
const run=(requests,candidates)=>auditPurposeRoles(requests,candidates,computeReviewSignalScore)
test('full Pickle category manifest: 22 local entries, 3 delegated sunscreen forms, 1 classify-first',()=>{
 const keys='cleansing_gel cleansing_soap cleansing_powder cleansing_oil cleansing_balm cleansing_water cleansing_lotion_cream cleansing_tissue_pad lip_eye_remover scrub_peeling_pad wash_off_pack eye_care partial_mask_pad face_oil mist sleeping_pack scrub_peeling sheet_mask partial_mask peel_off_pack patch nose_pack sun_stick sun_spray sun_cushion_pact sun_etc'.split(' ')
 assert.deepEqual(Object.keys(PURPOSE_ROLES).sort(),keys.toSorted())
 let counts={}
 for(const k of keys){
   const role=PURPOSE_ROLES[k][0]??'sun'
   const x=run([req(role)],[candidate(k,k,role)])
   const status=x.classification?'classify_first':x.roles[0].candidates[0].status
   counts[status]=(counts[status]??0)+1
 }
 assert.deepEqual(counts,{candidate_only:22,delegate_existing_sunscreen:3,classify_first:1})
})
test('essential fields missing or acquired version mismatched: hold; official nonreview label still admitted',()=>{
 const p=candidate('cleansing_balm','z','makeup_remove')
 for(const x of [{labelRef:null},{labelVerified:false},{area:undefined},{method:'wrong'},{lane:'acquired'}])
   assert.equal(run([req(p.role)],[{...p,...x}]).roles[0].candidates[0].status,'held')
 assert.deepEqual(run([req(p.role)],[p]).roles[0].candidates[0],{key:'z',status:'candidate_only',labelRef:'public-fact',review:null})
})
test('known same key cannot occupy two roles; duplicate same role held',()=>{
 const a=candidate('cleansing_lotion_cream','x','daily_cleanse'),b=candidate('cleansing_lotion_cream','x','makeup_remove')
 const r=run([req(a.role),req(b.role)],[a,b])
 assert.deepEqual(r.roles.map(x=>x.candidates.length),[1,0])
 assert(run([req(a.role)],[a,a]).roles[0].candidates.every(x=>x.status==='held_duplicate'))
})
test('synthetic linked review uses unchanged negative cap and suppresses reused evidence',()=>{
 const q=req('moisture');q.answers={sensitivity:'high'}
 const c={...candidate('face_oil','a','moisture'),lane:'acquired',versionLink:true,reviewLink:true,reviewEvidenceKey:'cohort',category:'moisturizer_cream',
 reviewSignals:{source:'hwahae_ai_review',positive:[],negative:[1,2,3].map(i=>({label:'따가운'+i,count:99999,mapped:['irritation_risk']}))}}
 assert.equal(run([q],[c]).roles[0].candidates[0].review,-10)
 for(const x of [{reviewLink:false},{usedEvidenceKeys:['cohort']},{lane:'official'}])
   assert.equal(run([q],[{...c,...x}]).roles[0].candidates[0].review,null)
})
