import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { z } from "zod";

export const phoneCountries = getCountries().map((country) => ({
  country,
  callingCode: getCountryCallingCode(country),
}));

const personalDetailsSchema = z.object({
  fullName: z.string().trim().min(1, "Please enter your full name.").max(100),
  phoneCountry: z.string().refine((value) => phoneCountries.some(({ country }) => country === value), "Please select a country code."),
  phone: z.string().trim().min(1, "Please enter your phone number.").max(25).regex(/^[\d\s()-]+$/, "Enter your phone number without a country code."),
});

export function validatePersonalDetails(input: unknown) {
  const details = personalDetailsSchema.parse(input);
  const country = phoneCountries.find(({ country }) => country === details.phoneCountry)?.country;
  if (!country) throw new Error("Please select a country code.");
  const phone = parsePhoneNumberFromString(details.phone, country as CountryCode);
  if (!phone?.isValid() || phone.countryCallingCode !== getCountryCallingCode(country)) {
    throw new Error("Please enter a valid phone number for the selected country code.");
  }
  return { fullName: details.fullName, phone: phone.number };
}