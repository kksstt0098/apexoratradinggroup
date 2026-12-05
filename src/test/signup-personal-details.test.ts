import { describe, expect, it } from "vitest";
import { validatePersonalDetails } from "../lib/signup-personal-details";

describe("signup personal details", () => {
  it("keeps the full name in one value without splitting it", () => {
    expect(validatePersonalDetails({ fullName: " Kaung Khant Si Thu ", phoneCountry: "MM", phone: "09 770 123456" }).fullName).toBe("Kaung Khant Si Thu");
  });
  it("combines the selected Myanmar code with the national phone number", () => {
    expect(validatePersonalDetails({ fullName: "Kaung Khant Si Thu", phoneCountry: "MM", phone: "09 770 123456" }).phone).toBe("+959770123456");
  });
  it("uses the selected code rather than always using Myanmar", () => {
    expect(validatePersonalDetails({ fullName: "Alex", phoneCountry: "GB", phone: "020 7946 0018" }).phone).toBe("+442079460018");
  });
  it("rejects invalid numbers", () => {
    expect(() => validatePersonalDetails({ fullName: "Alex", phoneCountry: "MM", phone: "123" })).toThrow();
  });
});