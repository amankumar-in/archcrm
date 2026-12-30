// The client questionnaire before design work starts, from the sponsor's "Interior Design Brief". The client fills it in
// on a link, or the team fills it in with them; both write the same record. An organization adds its own questions.

import { confirmations } from './confirmations.js';

export type QType = 'text' | 'long' | 'number' | 'date' | 'yesno' | 'one' | 'many' | 'rows' | 'files';
export interface Question {
  id: string;
  label: string;
  type: QType;
  options?: string[];
  columns?: string[];
  /** Asked only once another answer says so. */
  showIf?: { id: string; is: unknown };
  /** Asked only when the home has one of these rooms. */
  rooms?: string[];
}
export interface Section {
  key: string;
  title: string;
  /** A sub-heading within a section, such as a room. */
  group?: string;
  questions: Question[];
}

const q = (id: string, label: string, type: QType = 'text', extra: Partial<Question> = {}): Question => ({ id, label, type, ...extra });
const one = (id: string, label: string, options: string[]) => q(id, label, 'one', { options });
const many = (id: string, label: string, options: string[]) => q(id, label, 'many', { options });
const yes = (id: string, label: string) => q(id, label, 'yesno');
const when = (x: Question, id: string, is: unknown): Question => ({ ...x, showIf: { id, is } });
const inRooms = (x: Question, rooms: string[]): Question => ({ ...x, rooms });

/** The rooms the brief asks about, by the headings their questions sit under. */
export const briefRooms = ['Living room', 'Dining area', 'Kitchen', 'Master bedroom', 'Children’s bedroom', 'Guest bedroom', 'Other areas'];
const bedrooms = ['Master bedroom', 'Children’s bedroom', 'Guest bedroom'];

export const sections: Section[] = [
  {
    key: 'family',
    title: 'Family and lifestyle',
    questions: [
      q('family.people', 'How many people will live in the house?', 'number'),
      q('family.ages', 'Age groups of family members'),
      yes('family.seniors', 'Do senior citizens live in the house?'),
      yes('family.children', 'Are there children?'),
      when(q('family.childAges', 'What are their age groups?'), 'family.children', true),
      yes('family.pets', 'Do you have pets?'),
      yes('family.wfh', 'Do you work from home?'),
      q('family.goals', 'The three most important things you want your home to achieve', 'long'),
    ],
  },
  {
    key: 'design',
    title: 'Design preferences',
    questions: [
      many('design.styles', 'Which interior styles do you prefer?', ['Modern', 'Contemporary', 'Minimalist', 'Luxury', 'Scandinavian', 'Traditional / classic', 'Industrial', 'Indian / ethnic', 'Japandi', 'Not sure, need guidance']),
      many('design.colours', 'Which colour palettes do you prefer?', ['Warm neutrals', 'White / beige', 'Grey / monochrome', 'Natural wood tones', 'Dark / bold colours', 'Pastel shades', 'Mixed colours']),
      many('design.finishes', 'Which finishes do you like?', ['Matte', 'Glossy', 'Wood texture', 'Stone / marble', 'Metallic accents', 'Textured']),
      q('design.dislikes', 'Are there any colours or materials you dislike?', 'long'),
      q('design.refs', 'Reference images, Pinterest boards or Instagram inspiration (links)', 'long'),
      q('design.notWanted', 'Any designs you definitely do not want?', 'long'),
      one('design.trend', 'Timeless or trend-led design?', ['Timeless', 'Trend-led', 'Not sure']),
    ],
  },
  {
    key: 'rooms',
    title: 'Rooms in the home',
    questions: [many('home.rooms', 'Which rooms does your home have?', briefRooms)],
  },
  {
    key: 'living', title: 'Room by room', group: 'Living room',
    questions: [
      many('living.seating', 'Seating required', ['Sofa', 'L-shape', 'Recliner', 'Lounge chairs']),
      yes('living.tv', 'TV unit required?'),
      when(q('living.tvSize', 'TV size'), 'living.tv', true),
      yes('living.shelves', 'Display shelves required?'),
      yes('living.bar', 'Crockery or bar unit required?'),
      yes('living.pooja', 'Pooja unit required in the living area?'),
      q('living.storage', 'Bookshelves or storage required?'),
      q('living.guests', 'Number of guests usually accommodated', 'number'),
      q('living.other', 'Any special requirements?', 'long'),
    ],
  },
  {
    key: 'dining', title: 'Room by room', group: 'Dining area',
    questions: [
      one('dining.seats', 'Dining table size', ['2 seater', '4 seater', '6 seater', '8 seater']),
      one('dining.shape', 'Preferred shape', ['Rectangular', 'Round', 'Square']),
      yes('dining.crockery', 'Crockery unit required?'),
      yes('dining.bar', 'Bar unit required?'),
      q('dining.storage', 'Storage for cutlery and serving items?'),
      q('dining.other', 'Any special requirements?', 'long'),
    ],
  },
  {
    key: 'kitchen', title: 'Room by room', group: 'Kitchen',
    questions: [
      one('kitchen.layout', 'Layout preference', ['L-shaped', 'U-shaped', 'Parallel', 'Island', 'Open kitchen']),
      one('kitchen.type', 'Kitchen type', ['Open', 'Closed', 'Semi-open']),
      one('kitchen.finish', 'Preferred finish', ['Laminate', 'Acrylic', 'PU', 'Membrane', 'Veneer', 'Other']),
      q('kitchen.counter', 'Preferred countertop'),
      yes('kitchen.pantry', 'Tall pantry required?'),
      yes('kitchen.island', 'Breakfast counter or island required?'),
      yes('kitchen.garage', 'Appliance garage required?'),
      many('kitchen.appliances', 'Built-in appliances required', ['Hob', 'Chimney', 'Oven', 'Microwave', 'Dishwasher', 'Refrigerator', 'Coffee machine']),
      many('kitchen.storage', 'Storage requirements', ['Pantry', 'Bottle pull-out', 'Cutlery organiser', 'Plate / thali basket', 'Tandem drawers', 'Corner solutions', 'Under-sink organiser', 'Waste segregation bins']),
      q('kitchen.other', 'Any special cooking, storage or ventilation requirements?', 'long'),
    ],
  },
  {
    key: 'master', title: 'Room by room', group: 'Master bedroom',
    questions: [
      one('master.bed', 'Bed size', ['Queen', 'King', 'Other']),
      q('master.headboard', 'Headboard design preference'),
      one('master.wardrobe', 'Wardrobe type', ['Sliding', 'Hinged']),
      q('master.finish', 'Wardrobe finish preference'),
      many('master.inside', 'Inside the wardrobe', ['Hanging space', 'Drawers', 'Shoe storage', 'Saree storage', 'Jewellery organiser', 'Trouser pull-out', 'Accessory trays', 'Locker']),
      yes('master.dresser', 'Dresser required?'),
      yes('master.desk', 'Study or work desk required?'),
      yes('master.tv', 'TV unit required?'),
      yes('master.tables', 'Bedside tables required?'),
      q('master.other', 'Additional storage requirements', 'long'),
    ],
  },
  {
    key: 'kids', title: 'Room by room', group: 'Children’s bedroom',
    questions: [
      q('kids.number', 'Number of children using the room', 'number'),
      one('kids.bed', 'Bed type', ['Single', 'Bunk', 'Queen', 'Other']),
      yes('kids.table', 'Study table required?'),
      yes('kids.shelf', 'Bookshelf required?'),
      yes('kids.toys', 'Toy storage required?'),
      q('kids.wardrobe', 'Wardrobe requirements'),
      yes('kids.grow', 'Future flexibility required as children grow?'),
      q('kids.safety', 'Any safety requirements?', 'long'),
    ],
  },
  {
    key: 'guest', title: 'Room by room', group: 'Guest bedroom',
    questions: [
      one('guest.bed', 'Bed size', ['Single', 'Queen', 'King', 'Other']),
      yes('guest.wardrobe', 'Wardrobe required?'),
      yes('guest.table', 'Study table required?'),
      yes('guest.tv', 'TV unit required?'),
      q('guest.other', 'Additional requirements', 'long'),
    ],
  },
  {
    key: 'areas', title: 'Room by room', group: 'Other areas',
    questions: [
      many('areas.needed', 'Where do you need something?', ['Pooja room / unit', 'Entrance foyer', 'Shoe rack', 'Balcony', 'Utility area', 'Home office', 'Passage storage', 'Linen storage', 'Store room']),
      q('areas.details', 'What is needed there, and anything else', 'long'),
    ],
  },
  {
    key: 'materials',
    title: 'Materials, hardware and finishes',
    questions: [
      q('materials.ply', 'Ply and laminate by room', 'rows', { columns: ['Room', 'Placement', 'Brand', 'Ply', 'Laminate'] }),
      many('materials.hardware', 'Preferred hardware brands', ['Ebco', 'Hettich', 'Häfele', 'Blum', 'Other']),
      inRooms(q('materials.accessories', 'Kitchen accessories you want', 'long'), ['Kitchen']),
      one('materials.hinges', 'Preferred hinges', ['Regular', 'Soft close']),
      one('materials.channels', 'Preferred drawer channels', ['Regular', 'Soft close', 'Under-mount']),
      inRooms(q('materials.wardrobe', 'Preferred wardrobe accessories'), bedrooms),
      one('materials.handles', 'Preferred handles', ['Profile', 'Gola', 'Handleless', 'External handles']),
      one('materials.light', 'Preferred lighting', ['Warm', 'Neutral', 'Cool']),
      yes('materials.alternatives', 'Are you open to designer-recommended alternatives to suit the budget?'),
    ],
  },
  {
    key: 'electrical',
    title: 'Lighting and electrical',
    questions: [
      one('electrical.tone', 'Warm, neutral or cool lighting?', ['Warm', 'Neutral', 'Cool']),
      yes('electrical.cove', 'Cove lighting?'),
      yes('electrical.profile', 'Profile or strip lighting?'),
      yes('electrical.sensor', 'Wardrobe sensor lights?'),
      yes('electrical.smart', 'Smart lighting or automation?'),
      yes('electrical.points', 'Additional electrical points?'),
      q('electrical.other', 'Special requirements for TV, internet, workstations or appliances', 'long'),
    ],
  },
  {
    key: 'budget',
    title: 'Budget',
    questions: [
      q('budget.total', 'Expected overall interior budget'),
      many('budget.includes', 'The budget includes', ['Appliances', 'Loose furniture', 'Lighting', 'Civil work']),
      q('budget.priority', 'Which areas are the highest priority?'),
      q('budget.invest', 'Where would you prefer to invest more?'),
      q('budget.save', 'Where are you comfortable choosing economical alternatives?'),
      one('budget.package', 'Which package do you prefer?', ['Essential / value', 'Premium', 'Luxury', 'Customised recommendation']),
      one('budget.flex', 'Is the budget fixed or flexible?', ['Fixed', 'Flexible']),
    ],
  },
  {
    key: 'scope',
    title: 'Scope and site conditions',
    questions: [
      one('scope.extent', 'Complete home interior or selected rooms?', ['Complete home', 'Selected rooms']),
      yes('scope.civil', 'Is civil work required?'),
      yes('scope.plumbing', 'Is plumbing modification required?'),
      yes('scope.electrical', 'Is electrical modification required?'),
      yes('scope.ceiling', 'Is false ceiling work required?'),
      yes('scope.flooring', 'Is flooring or wall treatment required?'),
      q('scope.retain', 'Existing furniture to keep'),
      q('scope.rules', 'Society or builder restrictions'),
      yes('scope.plans', 'Are architectural plans available?'),
      q('scope.constraints', 'Known site constraints', 'long'),
    ],
  },
  {
    key: 'timeline',
    title: 'Timeline and decisions',
    questions: [
      q('timeline.design', 'When would you like design work to begin?', 'date'),
      q('timeline.install', 'When do you expect installation to start?', 'date'),
      q('timeline.handover', 'Target handover date', 'date'),
      q('timeline.approvers', 'Who will be involved in design approvals?'),
      q('timeline.contact', 'Primary point of contact'),
      many('timeline.review', 'How would you like to review designs?', ['In person', 'Online', 'WhatsApp']),
      q('timeline.rounds', 'How many design revision rounds do you expect?', 'number'),
    ],
  },
  {
    key: 'inspiration',
    title: 'Inspiration and references',
    questions: [
      q('files.inspiration', 'Inspiration images', 'files'),
      q('files.plan', 'Floor plan or builder drawing', 'files'),
      q('files.kitchen', 'Kitchen references', 'files'),
      q('files.wardrobe', 'Wardrobe references', 'files'),
      q('files.living', 'Living room references', 'files'),
      q('files.colour', 'Colour and material references', 'files'),
      q('files.admire', 'A designer, home or project you admire', 'long'),
    ],
  },
  {
    key: 'final',
    title: 'Final expectations',
    questions: [
      q('final.success', 'What would make this project successful for you?', 'long'),
      q('final.concern', 'What is your biggest concern about doing your interiors?', 'long'),
      q('final.experience', 'Previous interior design experience: what did you like or dislike?', 'long'),
      q('final.anything', 'Anything else we should know before starting the design?', 'long'),
    ],
  },
];

export const confirmationText = confirmations.questionnaire;

/** An organization's own questions, added under one of the sections. */
export interface ExtraQuestion {
  id: string;
  section: string;
  label: string;
  type: Exclude<QType, 'rows' | 'files'>;
  options?: string[];
}

export function sectionsFor(extra: ExtraQuestion[]): Section[] {
  return sections.map((s) => ({ ...s, questions: [...s.questions, ...extra.filter((x) => x.section === s.key).map(({ section: _s, ...x }) => x)] }));
}

/** The rooms to ask about, from the names measured on site, else from the lead's configuration ("3 BHK"). */
export function roomsOfHome(measured: string[], configuration: string | null | undefined): string[] {
  const has = new Set<string>();
  for (const n of measured.map((x) => x.toLowerCase())) {
    if (/living|hall|drawing|lounge/.test(n)) has.add('Living room');
    else if (/dining/.test(n)) has.add('Dining area');
    else if (/kitchen|pantry/.test(n)) has.add('Kitchen');
    else if (/master/.test(n)) has.add('Master bedroom');
    else if (/kid|child/.test(n)) has.add('Children’s bedroom');
    else if (/bed|guest/.test(n)) has.add(has.has('Master bedroom') ? 'Guest bedroom' : 'Master bedroom');
    else has.add('Other areas');
  }
  if (!has.size) {
    const beds = Number(/(\d)\s*(?:bhk|rk|bed)/i.exec(configuration ?? '')?.[1] ?? 1);
    for (const r of ['Living room', 'Kitchen', 'Master bedroom']) has.add(r);
    if (beds >= 2) has.add('Dining area').add('Children’s bedroom');
    if (beds >= 3) has.add('Guest bedroom');
  }
  return briefRooms.filter((r) => has.has(r));
}
