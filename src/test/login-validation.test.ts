import { describe, expect, it } from "vitest";
import { generateUsername, normalizeLoginIdentifier, usernameEmail, usernameSchema } from "../lib/login-validation";

describe("phone or username credentials", () => {
  it("automatically generates distinct usable usernames without personal input", () => {
    const first = generateUsername();
    const second = generateUsername();
    expect(first).toMatch(/^vw_[a-f0-9]{24}$/);
    expect(second).not.toBe(first);
    expect(normalizeLoginIdentifier(first)).toBe(first);
    expect(usernameEmail(first)).toBe(`${first}@accounts.vwmarkets.invalid`);
  });
  it("normalizes username case", () => expect(normalizeLoginIdentifier(" Kaung_123 ")).toBe("kaung_123"));
  it("normalizes international phone input", () => expect(normalizeLoginIdentifier("+95 9770 123456")).toBe("+959770123456"));
  it("does not guess a missing dialing code", () => expect(() => normalizeLoginIdentifier("09770123456")).toThrow());
  it("uses the same synthetic credential for a username", () => expect(usernameEmail("Kaung_123")).toBe("kaung_123@accounts.vwmarkets.invalid"));
  it("rejects unsafe or ambiguous usernames", () => { for (const username of ["12name", "a", "user@name", "a b"]) expect(usernameSchema.safeParse(username).success).toBe(false); });
});