// Only the trusted server may resolve product catalog credentials.
// A decoded legacy role is a format check, not JWT authentication; Supabase
// verifies the actual signature and privileges on every request.
export function resolveProductSourceServerConfig(env = process.env) {
  if (typeof window !== "undefined") return null;
  const rawUrl = String(env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  if (!rawUrl) return null;
  let url;
  try {
    url = new URL(rawUrl.includes("://") ? rawUrl : "https://" + rawUrl);
  } catch { return null; }
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && isLocal)) ||
      url.username || url.password || url.search || url.hash || url.pathname !== "/") return null;
  const secret = String(env.SUPABASE_SECRET_KEY || "").trim();
  const legacy = String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const publicKeys = [env.SUPABASE_ANON_KEY, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY];
  const isSecret = key => /^sb_secret_[A-Za-z0-9_-]+$/.test(key) && !publicKeys.includes(key);
  let key = isSecret(secret) ? secret : isSecret(legacy) ? legacy : "";
  if (!key && legacy && !publicKeys.includes(legacy)) {
    try {
      const parts = legacy.split(".");
      if (parts.length === 3 && parts.every(part => /^[A-Za-z0-9_-]+$/.test(part))) {
        const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
        if (claims?.role === "service_role") key = legacy;
      }
    } catch { /* invalid legacy credential */ }
  }
  return key ? { supabaseUrl: url.origin, supabaseServerKey: key } : null;
}
