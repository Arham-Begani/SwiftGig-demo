export const demoMode = (env) => env.NODE_ENV === "development" && env.SAARTHI_DEMO === "1";
export function invalidSettings(env) {
  const rules = {
    PUBLIC_ORIGIN: (v) => new URL(v).origin === v && v.startsWith("https://"),
    DATABASE_URL: (v) => {
      const u = new URL(v);
      return (
        ["postgres:", "postgresql:"].includes(u.protocol) &&
        !!u.hostname &&
        !!u.password &&
        u.pathname.length > 1 &&
        (!u.searchParams.has("sslmode") || u.searchParams.get("sslmode") === "verify-full") &&
        !["ssl", "sslcert", "sslkey", "sslrootcert", "uselibpqcompat"].some((k) =>
          u.searchParams.has(k),
        )
      );
    },
    ADMIN_TOKEN: (v) => /^[!-~]{32,256}$/.test(v) && new Set(v).size >= 12,
    ADMIN_TOTP_SECRET: (v) => /^[A-Z2-7]{32}$/.test(v),
    WA_TOKEN: (v) => v.length >= 32,
    WA_APP_SECRET: (v) => v.length >= 24,
    WA_VERIFY_TOKEN: (v) => v.length >= 24,
    WA_PHONE_ID: (v) => /^\d{6,24}$/.test(v),
    WA_NUMBER: (v) => /^[1-9]\d{7,14}$/.test(v),
    WA_VERSION: (v) => /^v\d+\.\d+$/.test(v),
    GEMINI_API_KEY: (v) => v.length >= 24,
    GEMINI_MODEL: (v) => /^[a-z0-9.-]{3,80}$/.test(v),
    ...Object.fromEntries(
      ["RESUME", "WEEKLY", "TOP"].map((t) => ["WA_TEMPLATE_" + t, (v) => /^[a-z0-9_]{1,128}$/.test(v)]),
    ),
  };
  const invalid = Object.keys(rules).filter((key) => {
    try {
      return !env[key] || !rules[key](env[key]);
    } catch {
      return true;
    }
  });
  if (env.SAARTHI_DEMO === "1") invalid.push("SAARTHI_DEMO");
  if (
    env.ADMIN_TOKEN &&
    [env.WA_VERIFY_TOKEN, env.WA_APP_SECRET, env.WA_TOKEN, env.GEMINI_API_KEY].includes(env.ADMIN_TOKEN)
  )
    invalid.push("ADMIN_TOKEN");
  return [...new Set(invalid)];
}
export function checkLive(env = process.env) {
  const bad = invalidSettings(env);
  if (bad.length) throw new Error("Missing or invalid live settings: " + bad.join(", "));
}
