/**
 * Normalizes a phone number for storage and duplicate checks.
 * Indian numbers are stored as +91 followed by 10 digits; numbers that already carry
 * another country code are kept as + and their digits.
 * Returns null when the input cannot be a phone number.
 */
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('+')) {
    // +91 with 10 digits: mobiles start 6-9, landlines (city code + number) start 1-5.
    if (digits.startsWith('91')) return digits.length === 12 && /^[1-9]/.test(digits.slice(2)) ? `+${digits}` : null;
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }
  // 0XXXXXXXXXX (trunk prefix) or 91XXXXXXXXXX without the plus
  // 0 + 10 digits is the trunk prefix used for landlines (020…) and mobiles alike.
  if (digits.length === 11 && digits.startsWith('0') && /^[1-9]/.test(digits.slice(1))) return `+91${digits.slice(1)}`;
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (local.length === 10 && /^[6-9]/.test(local)) return `+91${local}`;
  return null;
}
