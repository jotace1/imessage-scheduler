import { parsePhoneNumberFromString } from "libphonenumber-js";

const DEFAULT_REGION = "US";

export function normalizePhoneNumber(input: string): string | null {
  const parsed = parsePhoneNumberFromString(input.trim(), DEFAULT_REGION);
  if (!parsed || !parsed.isPossible()) return null;
  return parsed.number;
}

export function formatPhoneNumber(e164: string): string {
  const parsed = parsePhoneNumberFromString(e164);
  if (!parsed) return e164;
  return parsed.formatInternational();
}

export function isValidPhoneNumber(input: string): boolean {
  return normalizePhoneNumber(input) !== null;
}
