import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveProductSourceServerConfig as resolve } from "../lib/product-source-server-config.js";

const url = "https://example.supabase.co";
const token = role => "header." + Buffer.from(JSON.stringify({ role })).toString("base64url") + ".signature";
const base = { SUPABASE_URL: url };
assert.equal(resolve(base), null);
assert.equal(resolve({ ...base, SUPABASE_ANON_KEY: token("anon"), NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_mock" }), null);
assert.equal(resolve({ ...base, SUPABASE_SECRET_KEY: "sb_publishable_mock", SUPABASE_SERVICE_ROLE_KEY: token("anon") }), null);
assert.deepEqual(resolve({ ...base, SUPABASE_SERVICE_ROLE_KEY: token("service_role") }), { supabaseUrl: url, serverKey: token("service_role") });
assert.deepEqual(resolve({ ...base, SUPABASE_SECRET_KEY: "sb_secret_mock", SUPABASE_SERVICE_ROLE_KEY: token("service_role") }), { supabaseUrl: url, serverKey: "sb_secret_mock" });
assert.deepEqual(resolve({ NEXT_PUBLIC_SUPABASE_URL: "example.supabase.co", SUPABASE_SECRET_KEY: "sb_secret_mock" }), { supabaseUrl: url, serverKey: "sb_secret_mock" });
assert.equal(resolve({ SUPABASE_SECRET_KEY: "sb_secret_mock" }), null);
globalThis.window = {};
try { assert.equal(resolve({ ...base, SUPABASE_SECRET_KEY: "sb_secret_mock" }), null); }
finally { delete globalThis.window; }
const source = readFileSync(new URL("../lib/product-source.js", import.meta.url), "utf8");
assert.equal((source.match(/supabaseConfig\.serverKey/g) || []).length, 3);
assert.doesNotMatch(source, /SUPABASE_ANON_KEY|supabaseAnonKey/);
console.log("verify-private-product-source-config passed");
