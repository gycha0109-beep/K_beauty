import test from 'node:test'
import assert from 'node:assert/strict'
// Isolated fixture reviewer; only exactly stated actions or explicit omissions.
const match=(label,r)=>{
 if(r.market!==label.market)return 'held'
 if(label.excluded?.includes(r.area))return 'outside_labeled_protocol'
 if(r.area!==label.area||r.purpose!==label.purpose)return 'held'
 if(label.requiredRinse&&r.action==='apply_leave_on')return 'outside_labeled_protocol'
 if(label.action===r.action&&r.extra==null)return 'label_use_matches'
 return 'held'
}
const peel={market:'KR',area:'face',purpose:'exfoliate',action:'dry_massage_rinse',requiredRinse:true,excluded:['eye_area','lip']}
const liquid={market:'KR',area:'face',purpose:'exfoliate',action:'apply_leave_on'}
const mist={market:'KR',area:'face',purpose:'makeup_touchup_hydration',action:'spray'}
for(const [request,a,b] of [
 [{market:'KR',area:'face',purpose:'exfoliate',action:'apply_leave_on'},'outside_labeled_protocol','label_use_matches'],
 [{market:'KR',area:'face',purpose:'exfoliate',action:'dry_massage_rinse'},'label_use_matches','held'],
 [{market:'KR',area:'eye_area',purpose:'exfoliate',action:'apply_leave_on'},'outside_labeled_protocol','held'],
])test('peel versus exfoliating liquid '+JSON.stringify(request),()=>{
 assert.deepEqual([match(peel,request),match(liquid,request)],[a,b])
})
for(const [delta,expected] of [
 [{},'label_use_matches'],
 [{area:'eye_area'},'held'],
 [{extra:{fixedSprayDistanceCm:12}},'held'],
 [{purpose:'exfoliate'},'held'],
])test('single mist indication '+JSON.stringify(delta),()=>{
 assert.equal(match(mist,{market:'KR',area:'face',purpose:'makeup_touchup_hydration',action:'spray',...delta}),expected)
})
