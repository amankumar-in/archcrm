// Indian states and union territories with their GST state codes.
export const indianStates = [
  { code: '35', key: 'AN', label: 'Andaman and Nicobar Islands' },
  { code: '37', key: 'AP', label: 'Andhra Pradesh' },
  { code: '12', key: 'AR', label: 'Arunachal Pradesh' },
  { code: '18', key: 'AS', label: 'Assam' },
  { code: '10', key: 'BR', label: 'Bihar' },
  { code: '04', key: 'CH', label: 'Chandigarh' },
  { code: '22', key: 'CG', label: 'Chhattisgarh' },
  { code: '26', key: 'DH', label: 'Dadra and Nagar Haveli and Daman and Diu' },
  { code: '07', key: 'DL', label: 'Delhi' },
  { code: '30', key: 'GA', label: 'Goa' },
  { code: '24', key: 'GJ', label: 'Gujarat' },
  { code: '06', key: 'HR', label: 'Haryana' },
  { code: '02', key: 'HP', label: 'Himachal Pradesh' },
  { code: '01', key: 'JK', label: 'Jammu and Kashmir' },
  { code: '20', key: 'JH', label: 'Jharkhand' },
  { code: '29', key: 'KA', label: 'Karnataka' },
  { code: '32', key: 'KL', label: 'Kerala' },
  { code: '38', key: 'LA', label: 'Ladakh' },
  { code: '31', key: 'LD', label: 'Lakshadweep' },
  { code: '23', key: 'MP', label: 'Madhya Pradesh' },
  { code: '27', key: 'MH', label: 'Maharashtra' },
  { code: '14', key: 'MN', label: 'Manipur' },
  { code: '17', key: 'ML', label: 'Meghalaya' },
  { code: '15', key: 'MZ', label: 'Mizoram' },
  { code: '13', key: 'NL', label: 'Nagaland' },
  { code: '21', key: 'OD', label: 'Odisha' },
  { code: '34', key: 'PY', label: 'Puducherry' },
  { code: '03', key: 'PB', label: 'Punjab' },
  { code: '08', key: 'RJ', label: 'Rajasthan' },
  { code: '11', key: 'SK', label: 'Sikkim' },
  { code: '33', key: 'TN', label: 'Tamil Nadu' },
  { code: '36', key: 'TS', label: 'Telangana' },
  { code: '16', key: 'TR', label: 'Tripura' },
  { code: '09', key: 'UP', label: 'Uttar Pradesh' },
  { code: '05', key: 'UK', label: 'Uttarakhand' },
  { code: '19', key: 'WB', label: 'West Bengal' },
] as const;

export const stateKeys = indianStates.map((s) => s.key) as [string, ...string[]];

/** GSTIN: 2-digit state code, 10-character PAN, entity number, Z, check character. */
export const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const PINCODE_PATTERN = /^[1-9][0-9]{5}$/;

const GST_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** GSTIN check character (15th), per the GST network's mod-36 scheme. */
export function gstinCheckChar(first14: string) {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const value = GST_CHARS.indexOf(first14[i]!);
    const product = value * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return GST_CHARS[(36 - (sum % 36)) % 36]!;
}

export const isValidGstin = (gstin: string) => GSTIN_PATTERN.test(gstin) && gstinCheckChar(gstin.slice(0, 14)) === gstin[14];

export const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const UPI_PATTERN = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;

// First digits of an Indian PIN code and the state they belong to (India Post's postal circles), longest prefix first.
const pinStates: Array<[string, string]> = [
  ['403', 'GA'], ['744', 'AN'], ['682', 'LD'], ['605', 'PY'], ['737', 'SK'], ['194', 'LA'], ['160', 'CH'], ['396', 'DH'],
  ['793', 'ML'], ['794', 'ML'], ['795', 'MN'], ['796', 'MZ'], ['797', 'NL'], ['798', 'NL'], ['799', 'TR'], ['790', 'AR'], ['791', 'AR'], ['792', 'AR'],
  ['11', 'DL'], ['12', 'HR'], ['13', 'HR'], ['14', 'PB'], ['15', 'PB'], ['16', 'PB'], ['17', 'HP'], ['18', 'JK'], ['19', 'JK'],
  ['20', 'UP'], ['21', 'UP'], ['22', 'UP'], ['23', 'UP'], ['24', 'UK'], ['25', 'UP'], ['26', 'UK'], ['27', 'UP'], ['28', 'UP'],
  ['30', 'RJ'], ['31', 'RJ'], ['32', 'RJ'], ['33', 'RJ'], ['34', 'RJ'], ['36', 'GJ'], ['37', 'GJ'], ['38', 'GJ'], ['39', 'GJ'],
  ['40', 'MH'], ['41', 'MH'], ['42', 'MH'], ['43', 'MH'], ['44', 'MH'], ['45', 'MP'], ['46', 'MP'], ['47', 'MP'], ['48', 'MP'], ['49', 'CG'],
  ['50', 'TS'], ['51', 'AP'], ['52', 'AP'], ['53', 'AP'], ['56', 'KA'], ['57', 'KA'], ['58', 'KA'], ['59', 'KA'],
  ['60', 'TN'], ['61', 'TN'], ['62', 'TN'], ['63', 'TN'], ['64', 'TN'], ['67', 'KL'], ['68', 'KL'], ['69', 'KL'],
  ['70', 'WB'], ['71', 'WB'], ['72', 'WB'], ['73', 'WB'], ['74', 'WB'], ['75', 'OD'], ['76', 'OD'], ['77', 'OD'], ['78', 'AS'],
  ['80', 'BR'], ['81', 'BR'], ['82', 'JH'], ['83', 'JH'], ['84', 'BR'], ['85', 'BR'],
];
// Cities a site address often names without its state.
const cityStates: Array<[RegExp, string]> = [
  [/\b(pune|mumbai|thane|navi mumbai|nagpur|nashik|aurangabad|kolhapur)\b/i, 'MH'], [/\b(bengaluru|bangalore|mysuru|mysore|mangaluru)\b/i, 'KA'],
  [/\b(chennai|coimbatore|madurai)\b/i, 'TN'], [/\b(hyderabad|secunderabad)\b/i, 'TS'], [/\b(new delhi|delhi)\b/i, 'DL'], [/\b(gurugram|gurgaon|faridabad)\b/i, 'HR'],
  [/\b(noida|lucknow|ghaziabad)\b/i, 'UP'], [/\b(ahmedabad|surat|vadodara)\b/i, 'GJ'], [/\b(kolkata)\b/i, 'WB'], [/\b(jaipur|udaipur)\b/i, 'RJ'], [/\b(kochi|thiruvananthapuram)\b/i, 'KL'],
];

/** The state an address is in, from its PIN code, a state name or a well-known city; null when it cannot tell. */
export function stateFromAddress(address: string | null | undefined): string | null {
  if (!address) return null;
  const pin = /\b([1-8]\d{2})\s?\d{3}\b/.exec(address)?.[0]?.replace(/\s/g, '');
  if (pin) for (const [p, s] of pinStates) if (pin.startsWith(p)) return s;
  const named = indianStates.find((s) => new RegExp(`\\b${s.label}\\b`, 'i').test(address));
  if (named) return named.key;
  return cityStates.find(([re]) => re.test(address))?.[1] ?? null;
}

/** The state of a GSTIN, from its first two digits. */
export const stateFromGstin = (gstin: string | null | undefined) => (gstin ? (indianStates.find((s) => s.code === gstin.slice(0, 2))?.key ?? null) : null);
