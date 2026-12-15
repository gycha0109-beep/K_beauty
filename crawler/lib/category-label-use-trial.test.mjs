import test from 'node:test';
import assert from 'node:assert/strict';
import {compareVerifiedLabelUse as check} from './category-label-use-trial.mjs';

const source={type:'manufacturer',digest:'a'.repeat(64),checkedOn:'2026-12-15'};
const use=(allowedAreas,supportedUses,application)=>({reviewedForExactUse:true,source,allowedAreas,supportedUses,application});

test('an observed source, unknown use or malformed date cannot gain official trust',()=>{
 for(const candidate of [undefined,{allowedAreas:['face']},{...use(['face'],['everyday']),source:{...source,type:'storefront_observation'}},{...use(['face'],['everyday']),source:{...source,checkedOn:'2026-02-30'}}]){
  assert.equal(check(candidate,{area:'face',purpose:'everyday'}).status,'held');
 }
});

test('the same verified label supports only a bounded use and never outputs a rank',()=>{
 const p=use(['face'],['everyday','ordinary_makeup']);
 assert.deepEqual(check(p,{area:'face',purpose:'everyday'}),{status:'label_use_matches',reason:'no_skin_fit_or_rank_inference',score:null,canRecommend:false});
 assert.equal(check(p,{area:'face',purpose:'waterproof_makeup'}).reason,'no_explicit_waterproof_use');
 assert.equal(check(p,{area:'eye_area',purpose:'ordinary_makeup'}).status,'outside_labeled_use');
});

test('body-only and indirect face sprays cannot be passed as direct facial application',()=>{
 const q={area:'face',purpose:'sun_reapplication',directSpray:true};
 assert.equal(check(use(['body'],['sun_reapplication']),q).reason,'area_not_on_verified_instructions');
 assert.equal(check(use(['face'],['sun_reapplication'],'indirect_face'),q).reason,'label_direct_spray_not_indicated');
 assert.equal(check(use(['face'],['sun_reapplication']),q).reason,'spray_method_not_verified');
 assert.equal(check(use(['face'],['sun_reapplication'],'indirect_face'),{...q,directSpray:false}).canRecommend,false);
});
