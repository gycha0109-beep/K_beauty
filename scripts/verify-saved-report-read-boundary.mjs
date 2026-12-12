import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n');
const full=read('app/api/full-report/route.js'), session=read('app/api/full-report/session/route.js'), face=read('app/api/premium/face-lab-v2/route.js');
assert.match(full,/if \(!isAccountUser\(user\) \|\| !userSupabase\)[\s\S]*?loadSavedPremiumReport\(\{\s*supabase: createSupabaseAdminClient\(\),\s*userId: user.id/);
assert.match(full,/if \(isAccountUser\(user\)\) \{\s*const finalizedLookup = await loadSavedPremiumReportForSession\(\{\s*supabase: createSupabaseAdminClient\(\),\s*userId: user.id/);
assert.equal((session.match(/supabase: createSupabaseAdminClient\(\),/g)||[]).length,2);
assert.match(session,/if \(!isAccountUser\(routeContext.user\) \|\| !routeContext.supabase\)/);
assert.match(face,/await reportStore\s*\.from\("saved_reports"\)\s*\.update\(\{[\s\S]*?\.eq\("id", savedReportId\)\s*\.eq\("user_id", user.id\)\s*\.eq\("report_type", "premium"\)\s*\.eq\("face_lab_revision", expectedRevision\)/);
assert.equal((face.match(/supabase: reportStore,/g)||[]).length,3);
assert.equal((face.match(/if \(!isAccountUser\(user\) \|\| !supabase\)/g)||[]).length,2);
assert.match(face,/NextResponse.json\(projectCustomerProductData\(body\)/);
function extract(src,name){const start=src.indexOf('async function '+name+'(');assert.ok(start>=0);const end=src.indexOf('\n}',start);return vm.runInNewContext('('+src.slice(start,end+2)+')');}
const fixtures=[{id:'r1',user_id:'owner',report_type:'premium',source_type:'premium_report_session',source_session_id:'s1',premium_report:{score:88},face_lab:{},face_lab_revision:0},{id:'r2',user_id:'other',report_type:'premium',source_type:'premium_report_session',source_session_id:'s2',premium_report:{score:23}}];
function fakeStore(){let rows=[...fixtures];return {from(t){assert.equal(t,'saved_reports');const q={select(){return q},eq(k,v){rows=rows.filter(x=>x[k]===v);return q},not(k,op,v){rows=rows.filter(x=>x[k]!==v);return q},order(){return q},limit(n){rows=rows.slice(0,n);return q},maybeSingle(){return {data:rows[0]||null,error:null}}};return q;}};}
for(const [source,name,selector] of [[full,'loadSavedPremiumReport',{savedReportId:'r1'}],[full,'loadSavedPremiumReportForSession',{sessionId:'s1'}],[session,'findSavedReportForCurrentSession',{sessionId:'s1'}],[face,'resolveOwnedSavedReport',{savedReportId:'r1'}]]){
const f=extract(source,name);
const yes=await f({supabase:fakeStore(),userId:'owner',...selector});
const no=await f({supabase:fakeStore(),userId:'other',...selector});
const missing=await f({supabase:null,userId:'owner',...selector});
if(name==='findSavedReportForCurrentSession'){assert.equal(yes,'r1');assert.equal(no,null);assert.equal(missing,null)}else{assert.equal(yes.data.id,'r1');assert.equal(no.data,null);assert.equal(missing.data,null);assert.ok(missing.error)}
}
console.log('SAVED_REPORT_READ_BOUNDARY=PASS owner/non-owner/server-unavailable, revision authority, sanitized response');
