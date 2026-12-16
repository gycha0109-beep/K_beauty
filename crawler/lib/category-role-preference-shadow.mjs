// Dependencies are the unchanged production scoring functions, injected by
// the offline harness. Only their explicit, evidence-backed components are used.
export function adjustPassedRole({roleResult,preference,candidates,score,review}){
 const passes=new Set(roleResult.matched??[])
 const chosen=candidates.filter(p=>passes.has(p.key)&&candidates.filter(x=>x.key===p.key).length===1)
 const output=chosen.map(p=>{
  const product={...p.canonical,texture:p.verifiedTexture??null,finish:p.verifiedFinish??null}
  const explicit={preferredTexture:preference.texture??null,preferredFinish:preference.finish??null}
  const b=score(product,explicit).score_breakdown
  const texture=p.verifiedTexture&&explicit.preferredTexture?b.texture_match:0
  // One label fact must not trigger both texture and finish boosts.
  const finish=p.verifiedFinish&&explicit.preferredFinish&&p.finishEvidenceKey&&
    p.finishEvidenceKey!==p.textureEvidenceKey?b.finish_match:0
  const rv=p.lane==='acquired'&&p.reviewLink===true&&p.reviewEvidenceKey&&
    ![p.finishEvidenceKey,p.textureEvidenceKey].includes(p.reviewEvidenceKey)
    ? review(p.reviewSignals,{...preference.reviewAnswers,...explicit},product).total : null
  return {key:p.key,texture,finish,review:rv,preferenceTotal:texture+finish+(rv??0)}
 }).sort((a,b)=>b.preferenceTotal-a.preferenceTotal)
 return {rows:output,decision:output.length===0?'held':output[1]?.preferenceTotal===output[0].preferenceTotal?'tied':'preference_order_only',productionEligible:false}
}
