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
