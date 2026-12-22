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

/** A stored number as people read it: +91 98765 43210, or 020 2567 1234 for a landline (the app's lib/leads.ts does the same). */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  const mobile = /^\+91([6-9]\d{4})(\d{5})$/.exec(phone);
  if (mobile) return `+91 ${mobile[1]} ${mobile[2]}`;
  const d = /^\+91([1-5]\d{9})$/.exec(phone)?.[1];
  if (!d) return phone;
  return /^(11|20|22|33|40|44|79|80)/.test(d) ? `0${d.slice(0, 2)} ${d.slice(2, 6)} ${d.slice(6)}` : `0${d.slice(0, 3)} ${d.slice(3)}`;
}
