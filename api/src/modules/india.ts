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

// First digits of an Indian PIN code and the state they belong to (India Post's postal circles), the longest prefix first.
// A prefix two states share is left as null, so nobody is given the wrong one.
const pinStates: Array<[string, string | null]> = (
  [
    ['11', 'DL'], ['12', 'HR'], ['13', 'HR'], ['14', 'PB'], ['15', 'PB'], ['16', 'PB'], ['160', 'CH'], ['16005', 'PB'], ['16006', null], ['16007', 'PB'], ['17', 'HP'], ['18', 'JK'], ['19', 'JK'], ['194', 'LA'],
    ['20', 'UP'], ['21', 'UP'], ['22', 'UP'], ['23', 'UP'], ['24', 'UP'], ['25', 'UP'], ['26', 'UP'], ['27', 'UP'], ['28', 'UP'],
    ['24471', 'UK'], ['246', 'UK'], ['2467', 'UP'], ['24766', 'UK'], ['24767', 'UK'], ['248', 'UK'], ['249', 'UK'], ['2623', 'UK'], ['2624', 'UK'], ['2625', 'UK'], ['263', 'UK'],
    ['30', 'RJ'], ['31', 'RJ'], ['32', 'RJ'], ['33', 'RJ'], ['34', 'RJ'], ['36', 'GJ'], ['37', 'GJ'], ['38', 'GJ'], ['39', 'GJ'], ['362520', 'DH'], ['362540', 'DH'], ['39619', null], ['3962', 'DH'],
    ['40', 'MH'], ['41', 'MH'], ['42', 'MH'], ['43', 'MH'], ['44', 'MH'], ['403', 'GA'], ['45', 'MP'], ['46', 'MP'], ['47', 'MP'], ['48', 'MP'], ['49', 'CG'],
    ['50', 'TS'], ['51', 'AP'], ['52', 'AP'], ['53', 'AP'], ['56', 'KA'], ['57', 'KA'], ['58', 'KA'], ['59', 'KA'],
    ['60', 'TN'], ['61', 'TN'], ['62', 'TN'], ['63', 'TN'], ['64', 'TN'], ['605', null], ['60500', 'PY'], ['60501', 'PY'], ['67', 'KL'], ['68', 'KL'], ['69', 'KL'], ['673310', 'PY'], ['68255', 'LD'],
    ['70', 'WB'], ['71', 'WB'], ['72', 'WB'], ['73', 'WB'], ['74', 'WB'], ['737', 'SK'], ['744', 'AN'], ['75', 'OD'], ['76', 'OD'], ['77', 'OD'], ['78', 'AS'],
    ['790', 'AR'], ['791', 'AR'], ['792', 'AR'], ['793', 'ML'], ['794', 'ML'], ['795', 'MN'], ['796', 'MZ'], ['797', 'NL'], ['798', 'NL'], ['799', 'TR'],
    ['80', 'BR'], ['81', 'BR'], ['82', 'BR'], ['84', 'BR'], ['85', 'BR'], ['83', 'JH'], ['814', 'JH'], ['815', 'JH'], ['816', 'JH'], ['822', 'JH'], ['825', 'JH'], ['826', 'JH'], ['827', 'JH'], ['828', 'JH'], ['829', 'JH'],
  ] as Array<[string, string | null]>
).sort((a, b) => b[0].length - a[0].length);
// Cities a site address often names without its state. A name two states share is not here.
const cityStates: Array<[string, string]> = [
  ['pune|mumbai|thane|nagpur|nashik|nasik|kolhapur|solapur|sangli|satara|amravati|pimpri|chinchwad|kalyan|dombivli|vasai|virar|panvel|navi mumbai|lonavala|alibaug|chhatrapati sambhajinagar|akola|jalgaon|nanded|latur|ratnagiri', 'MH'],
  ['bengaluru|bangalore|mysuru|mysore|mangaluru|mangalore|hubballi|hubli|dharwad|belagavi|belgaum|udupi|manipal|tumakuru|kalaburagi|shivamogga', 'KA'],
  ['chennai|coimbatore|madurai|tiruchirappalli|trichy|salem|tiruppur|vellore|hosur|erode|tirunelveli|thoothukudi', 'TN'],
  ['hyderabad|secunderabad|warangal|karimnagar|nizamabad|khammam', 'TS'], ['visakhapatnam|vizag|vijayawada|guntur|tirupati|nellore|rajahmundry|kakinada|kurnool', 'AP'],
  ['new delhi|delhi', 'DL'], ['gurugram|gurgaon|faridabad|panipat|ambala|panchkula|karnal|sonipat|rohtak|hisar', 'HR'], ['mohali|ludhiana|amritsar|jalandhar|patiala|bathinda|zirakpur', 'PB'],
  ['noida|greater noida|lucknow|ghaziabad|kanpur|varanasi|agra|meerut|prayagraj|allahabad|bareilly|gorakhpur|jhansi|aligarh|moradabad', 'UP'], ['dehradun|haridwar|rishikesh|haldwani|nainital|roorkee', 'UK'],
  ['ahmedabad|surat|vadodara|baroda|rajkot|gandhinagar|bhavnagar|jamnagar|vapi|navsari|bharuch', 'GJ'], ['jaipur|udaipur|jodhpur|kota|ajmer|bikaner|alwar|bhilwara', 'RJ'],
  ['kolkata|howrah|siliguri|durgapur|asansol|darjeeling', 'WB'], ['kochi|cochin|ernakulam|thiruvananthapuram|trivandrum|kozhikode|calicut|thrissur|kannur|kottayam|kollam', 'KL'],
  ['indore|bhopal|gwalior|jabalpur|ujjain', 'MP'], ['raipur|bhilai|durg', 'CG'], ['patna|gaya|muzaffarpur|bhagalpur|darbhanga', 'BR'], ['ranchi|jamshedpur|dhanbad|bokaro', 'JH'],
  ['bhubaneswar|cuttack|rourkela', 'OD'], ['guwahati|dibrugarh|silchar', 'AS'], ['panaji|panjim|margao|mapusa|vasco da gama', 'GA'], ['shimla|manali|dharamshala|solan', 'HP'], ['srinagar|jammu', 'JK'], ['shillong', 'ML'], ['gangtok', 'SK'], ['agartala', 'TR'], ['imphal', 'MN'], ['aizawl', 'MZ'], ['kohima|dimapur', 'NL'], ['itanagar', 'AR'], ['silvassa', 'DH'],
];
// "Delhi Road, Meerut" is in Meerut.
const named = (names: string) => new RegExp(`\\b(?:${names})\\b(?!\\s+(?:road|rd|marg|highway|nagar|colony|street|society)\\b)`, 'i');
const places = [...indianStates.map((s): [RegExp, string] => [named(s.label), s.key]), ...cityStates.map(([names, key]): [RegExp, string] => [named(names), key])];

/** The state an address is in, from its PIN code, else the state or city it names; null when it does not say, or names two. */
export function stateFromAddress(address: string | null | undefined): string | null {
  if (!address) return null;
  const pin = [...address.matchAll(/(?<![\d.+-])([1-8]\d{2})\s?(\d{3})(?![\d.])/g)].pop();
  const at = pin && pinStates.find(([p]) => `${pin[1]}${pin[2]}`.startsWith(p));
  if (at?.[1]) return at[1];
  const found = new Set(places.filter(([re]) => re.test(address)).map(([, key]) => key));
  return found.size === 1 ? [...found][0]! : null;
}

/** The state of a GSTIN, from its first two digits. */
export const stateFromGstin = (gstin: string | null | undefined): string | null => (gstin ? (indianStates.find((s) => s.code === gstin.slice(0, 2))?.key ?? null) : null);

export const stateLabel = (key: string | null | undefined) => indianStates.find((s) => s.key === key)?.label ?? '';
