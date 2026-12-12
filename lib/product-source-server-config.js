// Product catalog reads require a privileged credential on the server.
export function resolveProductSourceServerConfig(env = process.env) {
  if (typeof window !== "undefined") return null;
  const url = String(env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const secret = String(env.SUPABASE_SECRET_KEY || "").trim();
  const legacy = String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  let serverKey = secret.startsWith("sb_secret_") ? secret : "";
  if (!serverKey && legacy) {
    try {
      const parts = legacy.split(".");
      const claims = parts.length === 3
        ? JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"))
        : null;
      if (claims?.role === "service_role") serverKey = legacy;
    } catch {
      // Invalid or public credentials must never be used as a fallback.
    }
  }

  if (!url || !serverKey) return null;
  return {
    supabaseUrl: url.startsWith("http") ? url : `https://${url}`,
    serverKey
  };
}
