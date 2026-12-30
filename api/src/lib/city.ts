/** A place name as written on an envelope: "navi mumbai" is kept as "Navi Mumbai"; capitals already there stay. */
export const placeName = (v: string | null | undefined) => (v ? v.replace(/(^|[\s-])(\p{Ll})/gu, (_m, gap: string, c: string) => gap + c.toUpperCase()) : v);
