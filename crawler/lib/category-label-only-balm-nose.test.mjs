import test from 'node:test'
import assert from 'node:assert/strict'
const match=(l,r)=>{
 if(r.market!=='KR'||!l.areas.includes(r.area))return 'held'
 if(l.wet&&r.wet===false||l.rinse&&r.finish==='no_rinse'||l.stages===3&&r.stages===1||l.dry&&r.completeDrying===false)return 'outside_labeled_protocol'
 return Object.entries(l.required).every(([k,v])=>r[k]===v)?'label_use_matches':'held'
}
const one={areas:['nose','glabella'],wet:true,dry:true,stages:1,required:{wet:true,stages:1,completeDrying:true}}
const three={areas:['nose'],wet:true,dry:true,stages:3,required:{wet:true,stages:3,completeDrying:true,finishThird:true}}
for(const [r,expected] of [
 [{wet:true,stages:1,completeDrying:true},['label_use_matches','outside_labeled_protocol']],
 [{wet:false,stages:1,completeDrying:true},['outside_labeled_protocol','outside_labeled_protocol']],
 [{wet:true,stages:1,completeDrying:null},['held','outside_labeled_protocol']],
])test('nose-pack pair '+JSON.stringify(r),()=>assert.deepEqual([one,three].map(l=>match(l,{market:'KR',area:'nose',...r})),expected))
test('three-step pack complete local instructions',()=>assert.equal(match(three,{market:'KR',area:'nose',wet:true,stages:3,completeDrying:true,finishThird:true}),'label_use_matches'))
const balm={areas:['face'],rinse:true,required:{start:'dry_face',emulsify:true,finish:'lukewarm_rinse'}}
for(const [delta,expected] of [
 [{},'label_use_matches'],
 [{finish:'no_rinse'},'outside_labeled_protocol'],
 [{area:'eye_area'},'held'],
 [{emulsify:undefined},'held'],
])test('balm '+JSON.stringify(delta),()=>assert.equal(match(balm,{market:'KR',area:'face',start:'dry_face',emulsify:true,finish:'lukewarm_rinse',...delta}),expected))
