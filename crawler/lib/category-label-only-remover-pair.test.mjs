import test from 'node:test'
import assert from 'node:assert/strict'
const products=[{market:'KR',waterproof:'not_established',ml:250},{market:'KR',waterproof:'declared_purpose',ml:300}]
function match(p,r){
 if(p.market!==r.market||!['eye_area','lip_area'].includes(r.area))return 'held'
 if(r.mixed===false)return 'outside_labeled_protocol'
 if(r.mixed!==true||r.action!=='cotton_wipe')return 'held'
 if(r.waterproof===true&&p.waterproof!=='declared_purpose')return 'held'
 return 'label_use_matches'
}
for(const [change,expected] of [
 [{},['label_use_matches','label_use_matches']],
 [{area:'lip_area'},['label_use_matches','label_use_matches']],
 [{waterproof:true},['held','label_use_matches']],
 [{mixed:false},['outside_labeled_protocol','outside_labeled_protocol']],
 [{mixed:undefined},['held','held']],
 [{area:'whole_face'},['held','held']]
])test(JSON.stringify(change),()=>assert.deepEqual(products.map(p=>match(p,{market:'KR',area:'eye_area',mixed:true,action:'cotton_wipe',...change})),expected))
