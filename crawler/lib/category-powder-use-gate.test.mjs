import test from 'node:test';
import assert from 'node:assert/strict';
import {comparePowderUse as gate} from './category-powder-use-gate.mjs';
const label={market:'KR',exactSaleVersion:true,source:{type:'manufacturer',digest:'a'.repeat(64)},explicitProtocols:['wet_lather_rinse']};
const clean={market:'KR',goal:'rinse_off_cleanse',protocol:'wet_lather_rinse'};
test('wet lather offers only a labeled rinse-off use, not daily tolerance',()=>{
 const r=gate(label,clean);
 assert.equal(r.status,'label_use_matches');
 assert.equal(r.score,null);
 assert.equal(gate(label,{...clean,frequency:'daily'}).status,'held');
});
test('an enzyme claim must never grant an abrasive scrub or leave-on use',()=>{
 assert.equal(gate({...label,containsEnzyme:true},{...clean,goal:'dry_particle_exfoliation',protocol:'dry_rub_rinse'}).status,'outside_labeled_protocol');
 assert.equal(gate(label,{...clean,goal:'leave_on',protocol:'leave_on'}).status,'outside_labeled_protocol');
 assert.equal(gate({...label,containsEnzyme:true,explicitProtocols:['wet_rub_rinse']},{...clean,goal:'wet_particle_exfoliation',protocol:'wet_rub_rinse'}).reason,'powder_or_enzyme_not_exfoliation_evidence');
});
test('matching listed ingredients across sizes does not establish local option binding',()=>{
 const r=gate({...label,exactSaleVersion:false,listedFormulaMatches:true},clean);
 assert.equal(r.reason,'local_exact_version_protocol_unverified');
 assert.equal(r.productionEligible,false);
});
