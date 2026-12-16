import {compareOfficialProducts} from './category-official-role-shadow.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
const ref=(key,url,role,area,purpose,method)=>({key,url,market:'KR',sourceReviewed:true,uses:[{role,area,purpose,method}]})
const cream=ref('hanyul-morning-wash','https://www.aritaum.com/shop/pr/productView/P0000000000000042980.do','mask','face','overnight','morning_rinse_cream')
const film=ref('medicube-film','https://themedicube.co.kr/product/detail.html?product_no=922','mask','face','overnight','dry_peel_and_wash')
const sheet=ref('biodance-sheet','https://biodance.co.kr/product/detail.html?product_no=250','mask','face','sheet_removal','remove_at_transparency')
const powder=ref('innisfree-powder','https://m.innisfree.com/kr/ko/dp/product/103679','sun','face','touchup','powder_topical')
const patch=ref('franz-patch','https://www.franzskincare.com/product/detail.html?product_no=829','sun','local','cover','physical_patch')
for(const [r,opts,winner] of [
 [{role:'mask',area:'face',purpose:'overnight',method:'morning_rinse_cream'},[cream,film],cream.key],
 [{role:'mask',area:'face',purpose:'overnight',method:'dry_peel_and_wash'},[cream,film],film.key],
 [{role:'mask',area:'face',purpose:'sheet_removal',method:'remove_at_transparency'},[film,sheet],sheet.key],
 [{role:'sun',area:'face',purpose:'touchup',method:'powder_topical'},[powder,patch],powder.key],
 [{role:'sun',area:'local',purpose:'cover',method:'physical_patch'},[powder,patch],patch.key],
 [{role:'sun',area:'face',purpose:'initial_full_coverage',method:'powder_topical'},[powder,patch],null],
 [{role:'eye',area:'eye_area',purpose:'hydration',method:'leave_on'},[cream,patch],null],
])test(JSON.stringify(r),()=>{
 const x=compareOfficialProducts({market:'KR',...r},opts)
 assert.deepEqual(x.matched,winner?[winner]:[])
 assert.equal(x.score,null)
 assert.equal(x.productionEligible,false)
 assert.equal(x.cases.filter(y=>y.status==='use_unverified').length,winner?1:2)
})
