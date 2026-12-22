/** 11.17 → 11′ 2″, as sizes are said on site and printed for the client (to the nearest quarter inch). */
export function feetInches(feet: number) {
  let whole = Math.floor(feet);
  let inches = Math.round((feet - whole) * 48) / 4;
  if (inches >= 12) {
    whole += 1;
    inches = 0;
  }
  return !inches ? `${whole}′` : whole ? `${whole}′ ${inches}″` : `${inches}″`;
}
