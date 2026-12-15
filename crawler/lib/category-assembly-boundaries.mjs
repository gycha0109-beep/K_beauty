// Observation only: labels identify things to verify, not a sold formulation.
const targets=new Set(['nose_pack','peel_off_pack']);
const canonical=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,'');
const currentLabels=new Set(['소프트닝시트','클리어링시트','릴랙싱시트','앰플','파우더','솔루션샷']);
function part(label){
 const l=canonical(label);
 const step=/^(?:\[?step0?([1-9])\]?|([1-9])제)$/.exec(l);
 if(step)return {kind:'numbered',name:Number(step[1]??step[2])};
 // Do not pick up ingredient names containing these words. Only whole short
 // packaging-role labels, or the collection's exact branded component pattern.
 if(currentLabels.has(l))return {kind:'named',name:l};
 const m=/^리더스3x부스팅(솔루션샷|앰플티트리|모델링파우더티트리)$/.exec(l);
 if(m)return {kind:'named',name:m[1]};
 return null;
}
function base(v){return v.sub_product_id==null;}
function listPresent(v){return v.list_status==='ok'&&Array.isArray(v.items)&&v.items.length>0;}
export function classifyObservedAssembly(category, tables){
 if(!targets.has(category)||!Array.isArray(tables)||tables.some(v=>!v||typeof v!=='object'))throw Error('unsupported_assembly_observation');
 const filled=tables.filter(listPresent), basics=filled.filter(base), variants=filled.filter(v=>!base(v));
 const renewal=variants.filter(v=>canonical(v.sub_product_name).startsWith('리뉴얼전'));
 const available=variants.filter(v=>!renewal.includes(v));
 const components=available.map(v=>part(v.sub_product_name)).filter(Boolean);
 const seen=new Set(components.map(x=>x.kind+':'+x.name));
 const numbers=components.filter(x=>x.kind==='numbered').map(x=>x.name).sort((a,b)=>a-b);
 const missingNumberedSteps=[];
 if(numbers.length)for(let i=1;i<numbers.at(-1);i++)if(!numbers.includes(i))missingNumberedSteps.push(i);
 let classification='unresolved_variants';
 if(basics.length===1&&variants.length===0)classification='single_list_observed';
 else if(basics.length===0&&renewal.length&&available.length===1&&components.length===0)classification='renewal_candidates';
 else if(basics.length===0&&!renewal.length&&components.length>=2&&components.length===available.length&&seen.size===components.length){
   classification=missingNumberedSteps.length?'component_labels_with_step_gap':'multiple_component_candidates';
 }
 // A numbered gap may be a tool or non-cosmetic step; method/coverage unknown.
 return {classification,missingNumberedSteps,baseTables:basics.length,componentTables:components.length,
   historicalTables:renewal.length,requiresExactMarketInstructions:true,
   mergeIngredientTables:false,canAffectRank:false,score:null,productionEligible:false};
}

// Resolve observed missing table numbers only as a protocol fact. A tool-only
// step is not a missing cosmetic formula and must not be scored as one.
export function resolveNumberedTableGaps(observation, label){
 const gaps=observation?.missingNumberedSteps;
 const held=(reason)=>({status:'held',reason,score:null,canAffectRank:false,productionEligible:false});
 if (!Array.isArray(gaps)||gaps.length===0||!gaps.every(g=>Number.isSafeInteger(g)&&g>0)||
     label?.exactSaleVersion!==true||!['manufacturer','label','regulatory'].includes(label?.source?.type)||
     !/^[0-9a-f]{64}$/.test(label.source.digest??'')||!Array.isArray(label.steps))
   return held('exact_protocol_unverified');
 const indexed=new Map();
 for(const step of label.steps){
   if(!step||!Number.isSafeInteger(step.number)||step.number<1||indexed.has(step.number)||
      !['cosmetic','tool_only'].includes(step.role))return held('invalid_protocol_step');
   indexed.set(step.number,step.role);
 }
 if(gaps.some(number=>!indexed.has(number)))return held('unclassified_step_gap');
 if(gaps.some(number=>indexed.get(number)!=='tool_only'))return held('cosmetic_step_table_missing');
 return {status:'tool_step_not_ingredient_table',reason:'usage_only',score:null,canAffectRank:false,productionEligible:false};
}
