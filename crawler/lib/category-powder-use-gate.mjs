const market=x=>typeof x==='string'&&/^[A-Z]{2}$/.test(x);
const goals=new Set(['rinse_off_cleanse','wet_particle_exfoliation','dry_particle_exfoliation','leave_on']);
const protocols=new Set(['wet_lather_rinse','wet_rub_rinse','dry_rub_rinse','leave_on']);
const frequency=new Set(['unspecified','daily','intermittent']);

// A powdered format or presence of enzymes is not a scrub protocol.
export function comparePowderUse(label, request){
 const out=(status,reason)=>({status,reason,score:null,productionEligible:false});
 if(!market(request?.market)||!goals.has(request?.goal)||!protocols.has(request?.protocol)||
    !frequency.has(request?.frequency??'unspecified'))return out('held','application_unmapped');
 if(!['label','manufacturer','regulatory'].includes(label?.source?.type)||
    !/^[0-9a-f]{64}$/.test(label.source.digest??'')||label.market!==request.market||
    label.exactSaleVersion!==true||!Array.isArray(label.explicitProtocols)||
    !label.explicitProtocols.every(x=>protocols.has(x)))return out('held','local_exact_version_protocol_unverified');
 const expected={rinse_off_cleanse:['wet_lather_rinse','wet_rub_rinse'],
    wet_particle_exfoliation:['wet_rub_rinse'],dry_particle_exfoliation:['dry_rub_rinse'],leave_on:['leave_on']};
 if(!expected[request.goal].includes(request.protocol))return out('held','goal_and_protocol_disagree');
 if(!label.explicitProtocols.includes(request.protocol)){
    if(label.explicitProtocols.length===1&&label.explicitProtocols[0]==='wet_lather_rinse'&&
      ['dry_rub_rinse','leave_on'].includes(request.protocol))return out('outside_labeled_protocol','label_requires_wet_lather_and_rinse');
    return out('held','requested_protocol_unverified');
 }
 if(request.goal.includes('exfoliation')&&label.particleExfoliationExplicit!==true)
    return out('held','powder_or_enzyme_not_exfoliation_evidence');
 if(request.frequency==='daily'&&label.dailyExplicit!==true)
    return out('held','daily_use_unverified');
 return out('label_use_matches','application_only_not_efficacy_or_tolerance');
}
