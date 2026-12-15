// 'Use overnight' is a timing descriptor, not a shared format or instruction.
const format={
  cream:['evening_absorb','overnight_morning_wash'],
  formed_film:['overnight_peel','overnight_rinse'],
  preformed_sheet:['overnight_remove_sheet','timed_remove_sheet']
}
const planSet=new Set(Object.values(format).flat())
const market=m=>typeof m==='string'&&/^[A-Z]{2}$/.test(m)&&m!=='ZZ'
const checked=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&
  Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x

export function compareOvernightApplication(label,request){
  const result=(status,reason)=>({status,reason,score:null,productionEligible:false})
  if(!market(request?.market)||!planSet.has(request.plan))return result('held','overnight_request_unmapped')
  if(!['label','manufacturer','regulatory'].includes(label?.source?.type)||
     typeof label.source.digest!=='string'||!/^[0-9a-f]{64}$/.test(label.source.digest)||
     !checked(label.source.checkedOn)||label.market!==request.market||label.exactPublicLabelVersion!==true)
     return result('held','local_exact_label_unverified')
  if(!Object.hasOwn(format,label.format)||!Array.isArray(label.plans)||!label.plans.length||
     label.plans.some(x=>!format[label.format].includes(x))||new Set(label.plans).size!==label.plans.length)
    return result('held','application_and_removal_unverified')
  if(label.plans.includes(request.plan))return result('label_use_matches','timing_and_removal_only_not_efficacy_or_tolerance')
  if(!format[label.format].includes(request.plan))return result('outside_labeled_protocol','application_requires_different_physical_format')
  return result('held','requested_duration_or_end_step_unverified')
}
