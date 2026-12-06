/**
 * Generator kode kelas 6 karakter unik tanpa karakter ambigu (0, O, 1, I).
 */
export const JOIN_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const JOIN_CODE_LENGTH = 6;

const AMBIGUOUS_CHAR_REGEX = /[0O1I]/;

export function generateJoinCode(length = JOIN_CODE_LENGTH): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);

  let code = "";
  for (let i = 0; i < length; i++) {
    code += JOIN_CODE_ALPHABET[bytes[i] % JOIN_CODE_ALPHABET.length];
  }
  return code;
}

export function normalizeJoinCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isValidJoinCodeFormat(input: string): boolean {
  const normalized = normalizeJoinCode(input);
  if (normalized.length !== JOIN_CODE_LENGTH) return false;
  if (AMBIGUOUS_CHAR_REGEX.test(normalized)) return false;
  return Array.from(normalized).every((ch) => JOIN_CODE_ALPHABET.includes(ch));
}
