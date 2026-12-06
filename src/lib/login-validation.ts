import { z } from "zod";

export const usernameSchema = z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{2,29}$/, "Username must start with a letter and contain 3–30 letters, numbers or underscores.");
export const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(255),
  password: z.string().min(1).max(128),
});
export function usernameEmail(username: string) {
  return `${usernameSchema.parse(username)}@accounts.vwmarkets.invalid`;
}
export function generateUsername() {
  return usernameSchema.parse(`vw_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`);
}
export function normalizeLoginIdentifier(value: string) {
  const text = value.trim();
  if (/^[+\d\s()-]+$/.test(text)) {
    const phone = text.replace(/[\s()-]/g, "");
    return z.string().regex(/^\+[1-9]\d{6,14}$/, "Include the country code, for example +95.").parse(phone);
  }
  // Existing email accounts remain usable; new accounts do not collect email.
  if (text.includes("@")) return z.string().email().max(255).parse(text.toLowerCase());
  return usernameSchema.parse(text);
}