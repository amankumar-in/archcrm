// What is usually made in each room, and what it is made of at four levels, from the sponsor's site visit sheet. They are
// offered while typing: anything else can be typed, so an organization's own items and materials work the same way.

const bedroom = ['Wardrobe', 'Loft', 'Dressing unit', 'Bed and headboard', 'Side tables', 'Study / work desk', 'TV unit', 'False ceiling and lighting', 'Wall finishes', 'Curtains and furnishings'];
const byRoom: Array<[RegExp, string[]]> = [
  [/kitchen/i, ['Base cabinets', 'Wall cabinets', 'Tall unit / pantry', 'Loft', 'Countertop and dado', 'Appliances and fittings', 'Lighting']],
  [/toilet|bath|powder|washroom/i, ['Vanity cabinet', 'Mirror cabinet', 'Shower partition', 'Wall and floor tiles', 'Sanitaryware and CP fittings', 'False ceiling and lighting']],
  [/utility|balcony|terrace/i, ['Utility cabinets', 'Countertop and sink', 'Seating / planters', 'Flooring and cladding']],
  [/bed|kid|guest|study|master/i, bedroom],
  [/living|hall|drawing/i, ['TV unit', 'Sofa and seating', 'Coffee table', 'Shoe rack', 'Crockery / display unit', 'Partition / jaali', 'False ceiling and lighting', 'Wall finishes', 'Curtains and furnishings']],
  [/dining/i, ['Dining table and chairs', 'Crockery unit', 'Handwash counter', 'Lighting']],
  [/foyer|entrance|passage/i, ['Shoe cabinet', 'Partition / jaali', 'Wall panel']],
  [/pooja|puja|mandir/i, ['Pooja unit', 'Partition / jaali', 'Wall panel']],
];
export const itemsFor = (room: string): string[] => byRoom.find(([re]) => re.test(room))?.[1] ?? [...bedroom.slice(0, 3), 'TV unit', 'Partition / jaali', 'Wall panel', 'False ceiling and lighting', 'Wall finishes'];

export const levels = ['Basic', 'Standard', 'Premium', 'Luxury'] as const;
export type Level = (typeof levels)[number];
type Spec = Record<Level, string>;
const wardrobe: Spec = {
  Basic: 'Local MR ply 18mm carcass, 8mm MR ply shelves, MR blockboard shutters, 1mm matt or gloss laminate, hard-close hinges, standard handles',
  Standard: 'Standard MR ply 18mm carcass, 8mm MR ply shelves, MR blockboard shutters, 1mm matt or gloss laminate, soft-close hinges, standard handles',
  Premium: 'Premium MR ply 18mm carcass, 8mm MR ply shelves, HDHMR blockboard shutters, 1mm matt or gloss laminate, soft-close hinges, standard handles',
  Luxury: 'Premium MR ply 18mm carcass, 8mm MR ply shelves, HDHMR blockboard shutters, 1mm acrylic laminate, soft-close hinges, luxury handles',
};
const kitchenBase: Spec = {
  Basic: 'Local BWP ply 19mm carcass, 9mm BWP ply shelves, MR blockboard shutters, 1mm matt or gloss laminate, hard-close hinges, standard handles',
  Standard: 'Standard BWP ply 19mm carcass, 8mm BWP ply shelves, BWP blockboard shutters, 1mm matt or gloss laminate, soft-close hinges, standard handles',
  Premium: 'Premium BWP ply 19mm carcass, 8mm BWP ply shelves, BWP blockboard shutters, 1mm matt or gloss laminate, soft-close hinges, standard handles',
  Luxury: 'Premium BWP ply 19mm carcass, 8mm BWP ply shelves, BWP blockboard shutters, 1mm acrylic laminate, soft-close hinges, standard handles',
};
const kitchenWall: Spec = {
  Basic: 'Local MR ply 18mm carcass, 8mm MR ply shelves, BWP blockboard shutters, 1mm matt or gloss laminate, hard-close hinges, standard handles',
  Standard: 'Standard MR ply 18mm carcass, 8mm BWR ply shelves, BWP blockboard shutters, 1mm matt or gloss laminate, soft-close hinges, standard handles',
  Premium: 'Premium BWR ply 18mm carcass, 8mm BWP ply shelves, BWP blockboard shutters, 1mm matt or gloss laminate, soft-close hinges, G or C profile',
  Luxury: 'Premium BWP ply 19mm carcass, 8mm BWP ply shelves, BWP blockboard shutters, 1mm acrylic laminate, soft-close hinges, luxury handles',
};
const loft: Spec = {
  Basic: 'MR blockboard shutters, 1mm matt or gloss laminate, hard-close hinges, standard handles',
  Standard: 'MR blockboard shutters, 1mm matt or gloss laminate, soft-close hinges, standard handles',
  Premium: 'MR blockboard shutters, 1mm matt or gloss laminate, soft-close hinges, standard handles',
  Luxury: 'MR blockboard shutters, 1mm acrylic laminate, hydraulic lift-ups, standard handles',
};
/** The four ready materials for an item, when the sheet has them. */
export function specsFor(room: string, item: string): Spec | null {
  if (/loft/i.test(item)) return loft;
  if (/wardrobe/i.test(item)) return wardrobe;
  if (/kitchen/i.test(room) && /base|tall/i.test(item)) return kitchenBase;
  if (/kitchen/i.test(room) && /wall|upper|overhead/i.test(item)) return kitchenWall;
  return null;
}

export interface SiteItem {
  id: string;
  roomId: string;
  name: string;
  material: string | null;
  brand: string | null;
  heightFt: number | null;
  widthFt: number | null;
  count: number;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
}

/** What the item comes to: a planner's own quantity, else height by width in square feet, else a number of pieces. */
export function itemTotal(x: Pick<SiteItem, 'heightFt' | 'widthFt' | 'count' | 'quantity' | 'unit'>): { quantity: number; unit: string } {
  if (x.quantity && x.unit) return { quantity: x.quantity, unit: x.unit };
  if (x.heightFt && x.widthFt) return { quantity: Math.round(x.heightFt * x.widthFt * x.count * 100) / 100, unit: 'sqft' };
  return { quantity: x.count, unit: 'nos' };
}
