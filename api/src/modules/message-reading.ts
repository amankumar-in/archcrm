// What a person says they want, read from their first message where it is clear: the home's size, the budget and the
// city. Anything said twice in two ways is left for the team to ask.
import { budgetBands, configurations } from './lead-options.js';

const cities = ['Mumbai', 'Navi Mumbai', 'Thane', 'Pune', 'Delhi', 'New Delhi', 'Gurugram', 'Gurgaon', 'Noida', 'Ghaziabad', 'Faridabad', 'Bengaluru', 'Bangalore', 'Hyderabad', 'Chennai', 'Kolkata', 'Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Jaipur', 'Lucknow', 'Kanpur', 'Indore', 'Bhopal', 'Nagpur', 'Nashik', 'Aurangabad', 'Chandigarh', 'Mohali', 'Ludhiana', 'Amritsar', 'Dehradun', 'Patna', 'Ranchi', 'Raipur', 'Bhubaneswar', 'Guwahati', 'Visakhapatnam', 'Vijayawada', 'Coimbatore', 'Madurai', 'Kochi', 'Thrissur', 'Kozhikode', 'Thiruvananthapuram', 'Mysuru', 'Mysore', 'Mangaluru', 'Goa'];
const sameCity: Record<string, string> = { Gurgaon: 'Gurugram', Bangalore: 'Bengaluru', Mysore: 'Mysuru', 'New Delhi': 'Delhi' };
/** Upper edge of each band in lakh, in order. */
const bands: Array<[number, string]> = [[5, 'u5l'], [10, '5_10l'], [20, '10_20l'], [35, '20_35l'], [50, '35_50l'], [100, '50l_1cr'], [200, '1_2cr'], [500, '2_5cr'], [Infinity, 'a5cr']];

const only = <T>(found: T[]) => (new Set(found).size === 1 ? found[0]! : null);

export function readMessage(text: string) {
  const sizes = [...text.matchAll(/\b([1-9])\s*-?\s*(bhk|rk)\b/gi)].map((m) => (m[2]!.toLowerCase() === 'rk' ? '1rk' : `${Math.min(Number(m[1]), 5)}bhk`));
  // "10-15 lakh" means up to 15: the figure next to the unit is the one read.
  const amounts = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(lakhs?|lacs?|crores?|cr\b)/gi)].map((m) => Number(m[1]) * (m[2]!.toLowerCase().startsWith('c') ? 100 : 1));
  const lakh = only(amounts);
  // "Navi Mumbai" is read before "Mumbai" is looked for inside it.
  let rest = text;
  const places: string[] = [];
  for (const c of [...cities].sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`\\b${c}\\b`, 'gi');
    if (!re.test(rest)) continue;
    places.push(sameCity[c] ?? c);
    rest = rest.replace(re, ' ');
  }
  const size = only(sizes);
  return {
    configuration: configurations.find((c) => c.key === size)?.key ?? null,
    budget: lakh === null ? null : budgetBands.find((b) => b.key === bands.find(([top]) => lakh <= top)![1])!.key,
    city: only(places),
  };
}
