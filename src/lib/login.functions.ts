import { createServerFn } from "@tanstack/react-start";
import { loginSchema, normalizeLoginIdentifier } from "./login-validation";

export const signInByIdentifier = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => loginSchema.parse(input))
  .handler(async ({ data }) => {
    const { getRequestHeader, setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "no-store");
    const identifier = normalizeLoginIdentifier(data.identifier);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const hash = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))).map((byte) => byte.toString(16).padStart(2, "0")).join("");
    const ip = getRequestHeader("cf-connecting-ip");
    const keys = [await hash(`identifier:${identifier}`)];
    if (ip) keys.push(await hash(`ip:${ip}`));
    for (const key of keys) {
      const { data: allowed, error } = await supabaseAdmin.rpc("consume_login_attempt", { _key: key });
      if (error || !allowed) return { error: "Too many sign-in attempts. Please try again in 15 minutes." };
    }
    const invalid = { error: "Incorrect username, phone number or password." };
    let email = identifier.includes("@") ? identifier : "unknown@accounts.vwmarkets.invalid";
    if (!identifier.includes("@")) {
      const column = identifier.startsWith("+") ? "phone" : "username";
      const { data: identity, error } = await supabaseAdmin.from("login_identifiers").select("user_id").eq(column, identifier).maybeSingle();
      if (error) return invalid;
      if (identity) {
        const { data: account, error } = await supabaseAdmin.auth.admin.getUserById(identity.user_id);
        if (error || !account.user.email) return invalid;
        email = account.user.email;
      }
    }
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) return { error: "Sign-in is temporarily unavailable." };
    // A separate public Auth request never changes the privileged client's identity.
    const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: data.password }),
    });
    if (!response.ok) return invalid;
    const session = await response.json() as { access_token?: string; refresh_token?: string };
    if (!session.access_token || !session.refresh_token) return invalid;
    return { session: { access_token: session.access_token, refresh_token: session.refresh_token } };
  });