import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveProductSourceServerConfig as resolve } from "../lib/product-source-server-config.js";
const url = "https://example.invalid";
const base = { SUPABASE_URL: url };
const token = role => "header." + Buffer.from(JSON.stringify({role})).toString("base64url") + ".signature";
assert.equal(resolve(base), null);
assert.equal(resolve({...base,NEXT_PUBLIC_SUPABASE_ANON_KEY:"sb_publishable_test"}),null);
assert.equal(resolve({...base,SUPABASE_SERVICE_ROLE_KEY:"sb_publishable_test"}),null);
assert.equal(resolve({...base,SUPABASE_SERVICE_ROLE_KEY:token("anon")}),null);
assert.equal(resolve({...base,SUPABASE_SERVICE_ROLE_KEY:token("authenticated")}),null);
assert.equal(resolve({...base,SUPABASE_SERVICE_ROLE_KEY:"malformed"}),null);
assert.equal(resolve({...base,SUPABASE_SECRET_KEY:"sb_secret_test",SUPABASE_ANON_KEY:"sb_secret_test"}),null);
assert.equal(resolve({...base,SUPABASE_SECRET_KEY:"sb_secret_test"}).supabaseServerKey,"sb_secret_test");
assert.equal(resolve({...base,SUPABASE_SERVICE_ROLE_KEY:token("service_role")}).supabaseServerKey,token("service_role"));
assert.equal(resolve({...base,SUPABASE_SECRET_KEY:"sb_secret_test",SUPABASE_SERVICE_ROLE_KEY:token("service_role")}).supabaseServerKey,"sb_secret_test");
assert.equal(resolve({SUPABASE_URL:"http://example.invalid",SUPABASE_SECRET_KEY:"sb_secret_test"}),null);
assert.equal(resolve({SUPABASE_URL:"https://example.invalid/path",SUPABASE_SECRET_KEY:"sb_secret_test"}),null);
assert.equal(resolve({SUPABASE_URL:"https://user:pass@example.invalid",SUPABASE_SECRET_KEY:"sb_secret_test"}),null);
assert.equal(resolve({SUPABASE_URL:"http://127.0.0.1:54321",SUPABASE_SECRET_KEY:"sb_secret_test"}).supabaseUrl,"http://127.0.0.1:54321");
globalThis.window = {};
try { assert.equal(resolve({...base,SUPABASE_SECRET_KEY:"sb_secret_test"}),null); }
finally { delete globalThis.window; }
const source = readFileSync(new URL("../lib/product-source.js", import.meta.url), "utf8");
assert.equal((source.match(/supabaseConfig\.supabaseServerKey/g)||[]).length,3);
assert(!source.includes("supabaseConfig.supabaseAnonKey"));
console.log("server product credential boundary passed");
