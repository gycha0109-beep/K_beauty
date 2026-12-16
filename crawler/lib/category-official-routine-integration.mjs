import {buildShadowRoles} from './category-routine-role-shadow.mjs'
import {compareOfficialProducts} from './category-official-role-shadow.mjs'
import {adjustPassedRole} from './category-role-preference-shadow.mjs'
import {assembleEvidenceDecision} from './category-role-evidence-retrieval.mjs'
// Offline composite only; public response never contains numerical scoring.
export function trialOfficialRoutine({profile,request,products,preference,score,review}){
 const plan=buildShadowRoles(profile)
 if(request.role==='sun')return {status:'delegate_existing_sunscreen',choices:[],productionEligible:false}
 const role=request.role==='eye_hydration'?'eye':request.role==='makeup_remove'||request.role==='daily_cleanse'?'cleanser':request.role
 const planned=plan.roles.find(p=>p.role===role)
 if(!planned)return {status:'not_planned',choices:[],productionEligible:false}
 const gate=compareOfficialProducts(request,products)
 const facts=assembleEvidenceDecision(request,products,gate)
 const proof=new Map(facts.choices.map(c=>[c.key,c.cites]))
 const ranking=adjustPassedRole({roleResult:{matched:gate.matched.filter(k=>proof.has(k))},
  preference,candidates:products,score,review})
 if(!ranking.rows.length)return {status:'held',choices:[],productionEligible:false}
 const index=ranking.rows[0].preferenceTotal
 const tied=ranking.rows.filter(x=>x.preferenceTotal===index)
 return {status:tied.length>1?'tied':'matched',need:planned.need,
   choices:tied.map(({key})=>({key,evidence:proof.get(key),source:products.find(p=>p.key===key)?.url})),
   photoSurveyAgreement:plan.agreement,productionEligible:false}
}
