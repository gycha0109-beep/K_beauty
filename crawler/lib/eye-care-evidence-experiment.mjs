// Isolated experiment. No database, network or production scorer dependency.
const axes = {
  hydration: [['수분있는','수분감있는','보습잘되는','보습되는','촉촉한'],['건조한','당기는','속건조에효과없는']],
  comfort: [['자극없는','따갑지않은','편안해지는','편안한','순한'],['따가운','가려운','자극적인','화끈거리는','알러지반응오는','알레르기반응오는','발진생기는']],
  eye_sting: [['눈통증없는','눈시림없는'],['눈통증있는','눈시림있는']],
  lightness: [['가벼운','산뜻한','리치하지않은','끈적하지않은'],['유분있는','답답한','리치한','끈적한','산뜻하지않은']],
  application: [['잘발리는','흡수잘되는'],['겉도는','뻑뻑한','잘굳는','흘러내리는']],
  pilling: [['밀림없는','밀리지않는'],['밀림있는','밀리는','때처럼나오는']],
  wrinkles: [['주름없어지는','주름개선되는'],['주름안없어지는']],
  elasticity: [['탄력생기는'],['탄력안생기는']],
  dark_circles: [[],[]], puffiness: [[],[]], milia: [[],[]]
};
const profiles = {
  dry:{hydration:.65,comfort:.25,lightness:.1},
  sensitive:{comfort:.5,eye_sting:.25,hydration:.25},
  oily:{lightness:.65,comfort:.25,hydration:.1},
  makeup:{application:.4,pilling:.25,lightness:.25,comfort:.1},
  wrinkle:{wrinkles:.55,elasticity:.2,comfort:.15,hydration:.1}
};
const round = n => Math.round(n*10)/10;
const norm = s => s.normalize('NFKC').replace(/\s+/g,'').toLowerCase();
function indexTopics(rows,total) {
  if(rows==null)return null;
  if(!Array.isArray(rows)||rows.length>7)throw Error('invalid_topic_list');
  const map=new Map();
  for(const r of rows){
    if(typeof r?.label!=='string'||!r.label.trim()||!Number.isSafeInteger(r.count)||r.count<0||r.count>total)throw Error('invalid_topic');
    const key=norm(r.label);if(map.has(key))throw Error('duplicate_topic');map.set(key,r.count);
  }
  return map;
}
function maxObserved(map,labels){
  if(!map)return null;
  const counts=labels.map(norm).filter(k=>map.has(k)).map(k=>map.get(k));
  return counts.length?Math.max(...counts):null;
}
export function evaluateEyeCareEvidence(input){
  const n=input?.review_count;
  if(!Number.isSafeInteger(n)||n<=0)throw Error('invalid_review_population');
  const pos=indexTopics(input.positive,n),neg=indexTopics(input.negative,n);
  const evidence=Object.fromEntries(Object.entries(axes).map(([axis,[p,nl]])=>{
    const a=maxObserved(pos,p),b=maxObserved(neg,nl);
    // Missing directions remain null. Only observed contributions enter this provisional index.
    // Max avoids summing potentially overlapping mentions; the index is NOT a risk probability.
    const index=a===null&&b===null?null:round(Math.max(0,Math.min(100,50+100*((a??0)-2*(b??0))/(n+100))));
    return [axis,{positive_mentions:a,negative_mentions:b,index,coverage:a===null&&b===null?'unknown':a!==null&&b!==null?'both_directions':'one_direction'}];
  }));
  const results=Object.fromEntries(Object.entries(profiles).map(([name,weights])=>{
    let coverage=0,both=0,sum=0;
    for(const [key,w] of Object.entries(weights)){const a=evidence[key];if(a.index!==null){coverage+=w;sum+=w*a.index;if(a.coverage==='both_directions')both+=w;}}
    const ready=coverage>=.599999;
    return [name,{index:ready?round(sum/coverage):null,coverage_percent:round(coverage*100),both_directions_percent:round(both*100),status:ready?'experimental_partial':'insufficient_evidence'}];
  }));
  return {version:'eye-care-evidence-experiment-v1',axes:evidence,profiles:results,production_eligible:false};
}
