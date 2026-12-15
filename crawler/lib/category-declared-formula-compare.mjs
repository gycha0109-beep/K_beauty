// Isolated ingredient-declaration comparison. Equivalence of printed names/order
// is not proof of concentration, market, lot, variant, or tolerance.
const norm=s=>typeof s==='string'?s.normalize('NFKC').toLowerCase()
  .replace(/\s*\(구명칭\)\s*$/u,'')
  .replace(/\s*\((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s*(?:ppm|ppb|%)\)\s*$/iu,'')
  .replace(/\s+/gu,''):'';
const tokens=s=>new Set(String(s??'').split(/,\s+(?=\S)/u).map(norm).filter(Boolean));
function officialSource(s){
 return !!s&&['manufacturer','label','regulatory'].includes(s.kind)&&typeof s.documentHash==='string'&&/^[0-9a-f]{64}$/u.test(s.documentHash)&&
  /^\d{4}-\d{2}-\d{2}$/u.test(s.checkedOn??'')&&Number.isFinite(Date.parse(s.checkedOn))&&new Date(s.checkedOn).toISOString().slice(0,10)===s.checkedOn;
}
export function compareDeclaredFormulas(official, observations, binding={}) {
 const result=(status,counts={})=>({status,counts,exactMarketedFormulaVerified:false,score:null,productionEligible:false});
 if(!officialSource(official?.source)||official.complete!==true||!Array.isArray(official.ingredients)||official.ingredients.length<1||official.ingredients.length>500||
  official.ingredients.some(s=>typeof s!=='string'||!norm(s)||s.length>250)) return result('official_declaration_unverified');
 if(!Array.isArray(observations)||observations.length>100) return result('invalid_observations');
 const listed=official.ingredients.map(norm);
 // A name occurring twice cannot safely stand in for two different entries.
 if(new Set(listed).size!==listed.length)return result('ambiguous_official_declaration');
 let compared=0,baseMissing=true,orderedMatches=0,orderDiffers=0,different=0;
 for(const o of observations){
  if(o?.list_status!=='ok'||!Array.isArray(o.items)||!o.items.length||o.items.length!==o.count||
    o.items.some(i=>typeof i?.korean!=='string'||!norm(i.korean)))continue;
  compared++;if(o.sub_product_id==null)baseMissing=false;
  const observed=o.items.map(i=>tokens(i.korean));
  if(observed.length!==listed.length){different++;continue;}
  if(listed.every((s,i)=>observed[i].has(s))){orderedMatches++;continue;}
  // Count a reordered declaration only for an unambiguous one-to-one mapping.
  const matches=listed.map(s=>observed.map((row,index)=>row.has(s)?index:-1).filter(i=>i!==-1));
  if(matches.every(m=>m.length===1)&&new Set(matches.flat()).size===listed.length)orderDiffers++;
  else different++;
 }
 const counts={compared,baseMissing,orderedMatches,orderDiffers,different};
 if(!compared)return result('observed_declaration_missing',counts);
 if(!orderedMatches)return result(orderDiffers?'order_mismatch_review':'ingredient_mismatch_review',counts);
 if(orderedMatches>1)return result('multiple_compatible_declarations',counts);
 // Even exact printed lists can describe distinct products or batches. The
 // separate authoritative lane retains responsibility for exact formula.
 return result(binding.marketMatch===true&&binding.optionMatch===true&&binding.versionMatch===true
    ?'single_ordered_match_with_binding_evidence':'single_ordered_match_binding_unverified',counts);
}
