import {evaluateEyeCareEvidence} from './eye-care-evidence-experiment.mjs';
// Missing direction counts are not bounded by the displayed seventh topic.
// Each scenario is a stress assumption, not an estimate of hidden review counts.
const weights={dry:{hydration:.65,comfort:.25,lightness:.1},sensitive:{comfort:.5,eye_sting:.25,hydration:.25},oily:{lightness:.65,comfort:.25,hydration:.1},makeup:{application:.4,pilling:.25,lightness:.25,comfort:.1},wrinkle:{wrinkles:.55,elasticity:.2,comfort:.15,hydration:.1}};
const clamp=x=>Math.max(0,Math.min(100,x));
const round=x=>Math.round(x*10)/10;
export function auditCoverage(input){
 const result=evaluateEyeCareEvidence(input), n=input.review_count;
 return Object.fromEntries(Object.entries(weights).map(([name,w])=>{
   const scenarios=[0.01,0.05,0.1,1].map(f=>{
     const assumed=Math.floor(n*f);let low=0,high=0;
     for(const [axis,weight] of Object.entries(w)){
       const {positive_mentions:p,negative_mentions:q}=result.axes[axis];
       low+=weight*clamp(50+100*((p??0)-2*(q??assumed))/(n+100));
       high+=weight*clamp(50+100*((p??assumed)-2*(q??0))/(n+100));
     }
     return {assumed_max_fraction:f,low:round(low),high:round(high)};
   });
   return [name,{...result.profiles[name],scenarios,critical_axis_missing:name==='sensitive'&&result.axes.eye_sting.coverage!=='both_directions'||name==='wrinkle'&&result.axes.wrinkles.coverage!=='both_directions',production_eligible:false}];
 }));
}
