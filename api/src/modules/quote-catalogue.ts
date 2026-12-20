// Starter quotation catalogue for Indian construction, interior and design firms: kinds of work,
// quality tiers with package rates per sq ft, materials with a brand and rate for each tier, and base
// templates. Every firm gets its own copy and changes it in Quotations > Catalogue.
//
// Rates are indicative December 2026 market rates (dealer listings and builder package guides) and
// are meant to be edited: cement ₹355–410 a 50 kg bag, Fe 550D TMT ₹58–72 a kg, construction packages
// ₹1,800–2,900 per sq ft. GST follows GST 2.0 (22 Sep 2025): cement 18%, sand, aggregate and bricks 5%,
// works contracts and design services 18%.

export type TierKey = 'economy' | 'standard' | 'premium';
export type WorkKey = 'construction' | 'interiors' | 'architecture' | 'interior_design' | 'renovation';

export const starterTiers: Array<{ key: TierKey; name: string; description: string }> = [
  { key: 'economy', name: 'Economy', description: 'Good, ISI-marked materials from value brands. Best for rental and budget homes.' },
  { key: 'standard', name: 'Standard', description: 'Well-known brands most families choose. The default for most quotations.' },
  { key: 'premium', name: 'Premium', description: 'Top brands, larger tiles, better fittings and finishes.' },
];

export const starterWorkTypes: Array<{
  key: WorkKey;
  name: string;
  areaBasis: 'built_up' | 'carpet' | 'plot';
  sac: string;
  gstRate: number;
  rates: Record<TierKey, number>;
  inclusions: Record<TierKey, string>;
}> = [
  {
    key: 'construction',
    name: 'Construction',
    areaBasis: 'built_up',
    sac: '995411',
    gstRate: 18,
    rates: { economy: 1800, standard: 2200, premium: 2900 },
    inclusions: {
      economy: 'Birla Shakti cement, Kamdhenu Fe 550D steel, red clay bricks, 600×600 vitrified tiles up to ₹45/sq ft, Tractor emulsion, Parryware sanitaryware, Anchor wiring and switches, Prince CPVC.',
      standard: 'ACC cement, JSW Neosteel Fe 550D, 800×800 Kajaria tiles up to ₹70/sq ft, Apcolite emulsion, Hindware sanitaryware, Cera fittings, Finolex wires, Anchor Roma switches, Ashirvad CPVC, UPVC windows.',
      premium: 'UltraTech cement, Tata Tiscon Fe 550D, large-format tiles up to ₹140/sq ft, Royale emulsion, Kohler sanitaryware, Jaquar fittings, Polycab wires, Legrand switches, Astral CPVC, Fenesta windows, teak main door.',
    },
  },
  {
    key: 'interiors',
    name: 'Interiors (turnkey)',
    areaBasis: 'carpet',
    sac: '995411',
    gstRate: 18,
    rates: { economy: 1200, standard: 1800, premium: 2800 },
    inclusions: {
      economy: 'BWR ply carcass with 0.8 mm laminate, Ebco hinges and channels, granite counter, basic false ceiling in living room.',
      standard: 'Greenply BWP ply, Merino 1 mm laminate, Hettich soft-close hardware, quartz counter, Gyproc false ceiling with cove lights.',
      premium: 'Century Club Prime BWP ply, Greenlam and acrylic finishes, Blum hardware, premium quartz, Gyproc ceiling with profile lights throughout.',
    },
  },
  {
    key: 'architecture',
    name: 'Architecture design',
    areaBasis: 'built_up',
    sac: '998321',
    gstRate: 18,
    rates: { economy: 40, standard: 70, premium: 120 },
    inclusions: {
      economy: 'Floor plans, elevations, working drawings and approval drawings.',
      standard: 'Everything in Economy, plus structural design, 3D exterior views and four site visits.',
      premium: 'Everything in Standard, plus landscape design, interior concept, walkthrough video and monthly site visits.',
    },
  },
  {
    key: 'interior_design',
    name: 'Interior design',
    areaBasis: 'carpet',
    sac: '998391',
    gstRate: 18,
    rates: { economy: 80, standard: 150, premium: 250 },
    inclusions: {
      economy: '2D layouts, furniture plan, electrical and ceiling layouts.',
      standard: '2D layouts, 3D views of every room, material board and working drawings.',
      premium: 'Full 3D, material selection visits with the client, working drawings and weekly site supervision.',
    },
  },
  {
    key: 'renovation',
    name: 'Renovation',
    areaBasis: 'carpet',
    sac: '995411',
    gstRate: 18,
    rates: { economy: 900, standard: 1300, premium: 1900 },
    inclusions: {
      economy: 'Breaking and debris removal, new tiles, plumbing and wiring repairs, painting.',
      standard: 'Everything in Economy, with branded tiles, new bathroom fittings and false ceiling.',
      premium: 'Everything in Standard, with large-format tiles, concealed fittings and full rewiring.',
    },
  },
];

type Brand = { brand: string | null; tier: TierKey | null; rate: number; purchaseRate?: number; preferred?: boolean };
export interface StarterMaterial {
  category: string;
  material: string;
  description: string;
  unit: string;
  hsnSac: string;
  gstRate: number;
  workType: WorkKey | null;
  brands: Brand[];
}

const b = (brand: string | null, tier: TierKey | null, rate: number, preferred = true): Brand => ({ brand, tier, rate, preferred });

export const starterMaterials: StarterMaterial[] = [
  // Construction: structure
  { category: 'Structure', material: 'Cement, OPC 53 grade', description: 'OPC 53 grade cement, 50 kg bag', unit: 'bag', hsnSac: '2523', gstRate: 18, workType: 'construction',
    brands: [b('Birla Shakti', 'economy', 355), b('Shree Cement', 'economy', 360, false), b('ACC', 'standard', 385), b('Ambuja', 'standard', 390, false), b('UltraTech', 'premium', 405), b('Dalmia DSP', 'premium', 395, false)] },
  { category: 'Structure', material: 'Steel, TMT Fe 550D', description: 'TMT bars Fe 550D, all diameters', unit: 'kg', hsnSac: '7214', gstRate: 18, workType: 'construction',
    brands: [b('Kamdhenu', 'economy', 58), b('SAIL', 'standard', 62, false), b('JSW Neosteel', 'standard', 64), b('Tata Tiscon', 'premium', 71), b('Jindal Panther', 'premium', 66, false)] },
  { category: 'Structure', material: 'Sand, M-sand', description: 'Manufactured sand (M-sand) for concrete and plaster', unit: 'cft', hsnSac: '2505', gstRate: 5, workType: 'construction',
    brands: [b(null, null, 60)] },
  { category: 'Structure', material: 'Aggregate, 20 mm', description: 'Crushed stone aggregate, 20 mm', unit: 'cft', hsnSac: '2517', gstRate: 5, workType: 'construction',
    brands: [b(null, null, 48)] },
  { category: 'Structure', material: 'Ready-mix concrete, M25', description: 'Ready-mix concrete M25, pumped', unit: 'cum', hsnSac: '3824', gstRate: 18, workType: 'construction',
    brands: [b('Local RMC plant', 'economy', 5600), b('ACC RMC', 'standard', 6100), b('UltraTech RMC', 'premium', 6400)] },
  { category: 'Masonry', material: 'Walling, bricks or blocks', description: 'Walling units for 9" and 4.5" walls', unit: 'nos', hsnSac: '6901', gstRate: 5, workType: 'construction',
    brands: [b('Red clay bricks', 'economy', 9), b('Fly ash bricks', 'standard', 8), b('Wienerberger Porotherm', 'premium', 14)] },
  { category: 'Labour', material: 'Labour, civil works', description: 'Civil labour: excavation, RCC, masonry and plaster', unit: 'sqft', hsnSac: '995411', gstRate: 18, workType: 'construction',
    brands: [b(null, 'economy', 380), b(null, 'standard', 450), b(null, 'premium', 540)] },
  { category: 'Waterproofing', material: 'Waterproofing, terrace and toilets', description: 'Waterproofing with material, terrace and wet areas', unit: 'sqft', hsnSac: '995411', gstRate: 18, workType: 'construction',
    brands: [b('Asian SmartCare', 'economy', 38), b('Fosroc', 'standard', 55), b('Dr. Fixit', 'premium', 75)] },
  // Construction: services
  { category: 'Electrical', material: 'Electrical point, wiring', description: 'Electrical point with concealed conduit, FR wire and modular switch', unit: 'point', hsnSac: '995461', gstRate: 18, workType: 'construction',
    brands: [b('Anchor wires, Anchor Penta switches', 'economy', 650), b('Finolex wires, Anchor Roma switches', 'standard', 850), b('Polycab wires, Legrand Myrius switches', 'premium', 1250), b('Havells wires, Schneider Livia switches', 'premium', 1200, false)] },
  { category: 'Electrical', material: 'Wire, 1.5 sq mm FR', description: '1.5 sq mm FR copper wire, 90 m coil', unit: 'coil', hsnSac: '8544', gstRate: 18, workType: 'construction',
    brands: [b('Anchor', 'economy', 1450), b('Finolex', 'standard', 1750), b('Polycab', 'premium', 1850), b('Havells', 'premium', 1900, false)] },
  { category: 'Plumbing', material: 'Pipe, CPVC 1 inch', description: 'CPVC pipe 1", SDR 11, with fittings', unit: 'rmt', hsnSac: '3917', gstRate: 18, workType: 'construction',
    brands: [b('Prince', 'economy', 175), b('Ashirvad', 'standard', 205), b('Astral', 'premium', 235), b('Supreme', 'standard', 195, false)] },
  { category: 'Plumbing', material: 'Sanitaryware, wall-hung WC', description: 'Wall-hung WC with concealed cistern and soft-close seat', unit: 'nos', hsnSac: '6910', gstRate: 18, workType: 'construction',
    brands: [b('Parryware', 'economy', 9500), b('Hindware', 'standard', 14500), b('Kohler', 'premium', 28000), b('Jaquar', 'premium', 24000, false)] },
  { category: 'Plumbing', material: 'Bath fittings, one bathroom', description: 'CP fittings for one bathroom: diverter, shower, basin mixer, health faucet', unit: 'set', hsnSac: '8481', gstRate: 18, workType: 'construction',
    brands: [b('Parryware', 'economy', 8500), b('Cera', 'standard', 14500), b('Jaquar', 'premium', 29000), b('Grohe', 'premium', 38000, false)] },
  // Construction: finishes
  { category: 'Flooring', material: 'Floor tiles, vitrified', description: 'Vitrified floor tiles with laying, skirting and grout', unit: 'sqft', hsnSac: '6907', gstRate: 18, workType: 'construction',
    brands: [b('Somany 600×600', 'economy', 95), b('Kajaria 800×800', 'standard', 130), b('Kajaria Eternity 800×1600', 'premium', 220), b('Simpolo 1200×1800', 'premium', 260, false)] },
  { category: 'Painting', material: 'Paint, interior emulsion', description: 'Interior painting: putty, primer and two coats of emulsion', unit: 'sqft', hsnSac: '995473', gstRate: 18, workType: null,
    brands: [b('Asian Paints Tractor Emulsion', 'economy', 18), b('Asian Paints Apcolite Premium', 'standard', 26), b('Asian Paints Royale', 'premium', 38), b('Berger Silk Glamor', 'premium', 36, false), b('Nerolac Impressions', 'standard', 25, false)] },
  { category: 'Painting', material: 'Paint, exterior', description: 'Exterior painting: primer and two coats of weatherproof paint', unit: 'sqft', hsnSac: '995473', gstRate: 18, workType: 'construction',
    brands: [b('Asian Paints Ace', 'economy', 22), b('Asian Paints Apex', 'standard', 30), b('Asian Paints Apex Ultima', 'premium', 44), b('Berger WeatherCoat', 'standard', 29, false)] },
  { category: 'Doors and windows', material: 'Door, internal', description: 'Internal flush door with frame, hardware and polish', unit: 'nos', hsnSac: '4418', gstRate: 18, workType: 'construction',
    brands: [b('Commercial flush door, sal frame', 'economy', 9000), b('Greenply flush door, hardwood frame', 'standard', 14000), b('Century veneer door, teak frame', 'premium', 23000)] },
  { category: 'Doors and windows', material: 'Windows', description: 'Windows with glass, mosquito mesh and grills', unit: 'sqft', hsnSac: '3925', gstRate: 18, workType: 'construction',
    brands: [b('Aluminium sliding', 'economy', 480), b('UPVC sliding, local fabricator', 'standard', 780), b('Fenesta UPVC', 'premium', 1150)] },
  // Interiors
  { category: 'Interiors: boards', material: 'Plywood, 18 mm', description: '18 mm plywood for carcass and shutters', unit: 'sqft', hsnSac: '4412', gstRate: 18, workType: 'interiors',
    brands: [b('BWR ply, ISI', 'economy', 78), b('Greenply BWP', 'standard', 108), b('Century Club Prime BWP', 'premium', 145)] },
  { category: 'Interiors: boards', material: 'Laminate, 1 mm', description: 'Decorative laminate sheet, 8×4 ft', unit: 'sheet', hsnSac: '4823', gstRate: 18, workType: 'interiors',
    brands: [b('Royal Touch 0.8 mm', 'economy', 1250), b('Merino 1 mm', 'standard', 1850), b('Greenlam 1 mm', 'premium', 2600)] },
  { category: 'Interiors: hardware', material: 'Hinges, soft-close', description: 'Soft-close concealed hinges', unit: 'pair', hsnSac: '8302', gstRate: 18, workType: 'interiors',
    brands: [b('Ebco', 'economy', 160), b('Hettich', 'standard', 290), b('Blum', 'premium', 680), b('Hafele', 'standard', 300, false)] },
  { category: 'Interiors: hardware', material: 'Drawer channels, tandem', description: 'Tandem drawer system, full extension, soft close', unit: 'set', hsnSac: '8302', gstRate: 18, workType: 'interiors',
    brands: [b('Ebco', 'economy', 1250), b('Hettich InnoTech', 'standard', 2300), b('Blum Legrabox', 'premium', 5200)] },
  { category: 'Interiors: furniture', material: 'Kitchen base units', description: 'Modular kitchen base units with shutters and hardware', unit: 'rft', hsnSac: '9403', gstRate: 18, workType: 'interiors',
    brands: [b('Laminate finish', 'economy', 9000), b('Laminate finish, soft-close', 'standard', 13000), b('Acrylic finish, Blum fittings', 'premium', 21000)] },
  { category: 'Interiors: furniture', material: 'Kitchen wall units', description: 'Modular kitchen wall units with shutters', unit: 'rft', hsnSac: '9403', gstRate: 18, workType: 'interiors',
    brands: [b('Laminate finish', 'economy', 6000), b('Laminate finish, soft-close', 'standard', 9000), b('Acrylic finish, lift-up shutters', 'premium', 15000)] },
  { category: 'Interiors: furniture', material: 'Kitchen countertop', description: 'Kitchen countertop with edge polish and sink cut-out', unit: 'sqft', hsnSac: '6802', gstRate: 18, workType: 'interiors',
    brands: [b('Black granite', 'economy', 190), b('Quartz, Indian', 'standard', 360), b('Quartz, imported', 'premium', 680)] },
  { category: 'Interiors: furniture', material: 'Wardrobe', description: 'Wardrobe with lofts, shutters and hardware (front area)', unit: 'sqft', hsnSac: '9403', gstRate: 18, workType: 'interiors',
    brands: [b('Hinged, laminate', 'economy', 1200), b('Sliding, laminate', 'standard', 1700), b('Sliding, lacquered glass', 'premium', 2600)] },
  { category: 'Interiors: furniture', material: 'TV unit', description: 'TV unit with back panel and storage', unit: 'sqft', hsnSac: '9403', gstRate: 18, workType: 'interiors',
    brands: [b('Laminate', 'economy', 1100), b('Laminate with fluted panel', 'standard', 1500), b('Veneer with stone panel', 'premium', 2400)] },
  { category: 'Interiors: furniture', material: 'Bed with storage', description: 'Queen bed with hydraulic storage and headboard', unit: 'nos', hsnSac: '9403', gstRate: 18, workType: 'interiors',
    brands: [b('Laminate', 'economy', 32000), b('Laminate, upholstered headboard', 'standard', 45000), b('Veneer, upholstered headboard', 'premium', 72000)] },
  { category: 'Interiors: ceiling and lights', material: 'False ceiling', description: 'Gypsum false ceiling with framing and finish', unit: 'sqft', hsnSac: '995472', gstRate: 18, workType: 'interiors',
    brands: [b('Local gypsum board', 'economy', 85), b('Saint-Gobain Gyproc', 'standard', 110), b('Gyproc with cove and pelmet', 'premium', 155)] },
  { category: 'Interiors: ceiling and lights', material: 'Profile light', description: 'Aluminium profile light with diffuser and driver', unit: 'rft', hsnSac: '9405', gstRate: 18, workType: 'interiors',
    brands: [b('Local profile', 'economy', 350), b('Philips', 'standard', 550), b('Wipro Garnet', 'premium', 900)] },
  // Services, every tier
  { category: 'Services', material: 'Interior design fee', description: 'Interior design: layouts, 3D views and working drawings', unit: 'sqft', hsnSac: '998391', gstRate: 18, workType: 'interior_design',
    brands: [b(null, 'economy', 80), b(null, 'standard', 150), b(null, 'premium', 250)] },
  { category: 'Services', material: 'Architecture design fee', description: 'Architectural design: plans, elevations, sections and working drawings', unit: 'sqft', hsnSac: '998321', gstRate: 18, workType: 'architecture',
    brands: [b(null, 'economy', 40), b(null, 'standard', 70), b(null, 'premium', 120)] },
  { category: 'Services', material: 'Structural design', description: 'Structural design and drawings by a structural engineer', unit: 'sqft', hsnSac: '998323', gstRate: 18, workType: 'architecture', brands: [b(null, null, 15)] },
  { category: 'Services', material: 'Approval drawings', description: 'Municipal approval drawings and liaison (fees paid at actuals)', unit: 'lumpsum', hsnSac: '998321', gstRate: 18, workType: 'architecture', brands: [b(null, null, 45000)] },
  { category: 'Services', material: '3D exterior views', description: '3D exterior views, two angles', unit: 'lumpsum', hsnSac: '998391', gstRate: 18, workType: 'architecture', brands: [b(null, null, 18000)] },
  { category: 'Services', material: 'Site supervision', description: 'Site supervision by engineer, per month', unit: 'month', hsnSac: '998321', gstRate: 18, workType: null, brands: [b(null, null, 25000)] },
  { category: 'Services', material: 'Deep cleaning', description: 'Deep cleaning before handover', unit: 'sqft', hsnSac: '998533', gstRate: 18, workType: null, brands: [b(null, null, 6)] },
  { category: 'Services', material: 'Debris removal', description: 'Breaking, debris removal and disposal', unit: 'lot', hsnSac: '995411', gstRate: 18, workType: 'renovation', brands: [b(null, null, 18000)] },
];

/** Template lines: material lines take the tier's brand and rate; qty is per sq ft of area unless fixed. */
type TLine = { section: string; material?: string; description?: string; unit?: string; per: 'sqft' | 'fixed'; qty: number; rate?: number; hsnSac?: string };
export const starterTemplates: Array<{ key: string; name: string; workType: WorkKey; title: string; description: string; paymentTerms: string; lines: TLine[] }> = [
  {
    key: 'house',
    name: 'Independent house, itemised',
    workType: 'construction',
    title: 'House construction',
    description: 'Full civil construction priced item by item. Quantities follow the built-up area.',
    paymentTerms: ['10% on signing', '15% on foundation', '10% on each slab (up to three)', '20% on brickwork and plaster', '15% on flooring and fixtures', '10% on handover'].join('\n'),
    lines: [
      { section: 'Structure', material: 'Cement, OPC 53 grade', per: 'sqft', qty: 0.4 },
      { section: 'Structure', material: 'Steel, TMT Fe 550D', per: 'sqft', qty: 4 },
      { section: 'Structure', material: 'Sand, M-sand', per: 'sqft', qty: 1.8 },
      { section: 'Structure', material: 'Aggregate, 20 mm', per: 'sqft', qty: 1.35 },
      { section: 'Masonry', material: 'Walling, bricks or blocks', per: 'sqft', qty: 8 },
      { section: 'Masonry', material: 'Labour, civil works', per: 'sqft', qty: 1 },
      { section: 'Waterproofing', material: 'Waterproofing, terrace and toilets', per: 'sqft', qty: 0.35 },
      { section: 'Electrical', material: 'Electrical point, wiring', per: 'sqft', qty: 0.04 },
      { section: 'Plumbing', material: 'Pipe, CPVC 1 inch', per: 'sqft', qty: 0.15 },
      { section: 'Plumbing', material: 'Sanitaryware, wall-hung WC', per: 'fixed', qty: 3 },
      { section: 'Plumbing', material: 'Bath fittings, one bathroom', per: 'fixed', qty: 3 },
      { section: 'Flooring', material: 'Floor tiles, vitrified', per: 'sqft', qty: 0.85 },
      { section: 'Doors and windows', material: 'Door, internal', per: 'fixed', qty: 6 },
      { section: 'Doors and windows', material: 'Windows', per: 'sqft', qty: 0.12 },
      { section: 'Painting', material: 'Paint, interior emulsion', per: 'sqft', qty: 3 },
      { section: 'Painting', material: 'Paint, exterior', per: 'sqft', qty: 1.2 },
      { section: 'Handover', material: 'Deep cleaning', per: 'sqft', qty: 1 },
    ],
  },
  {
    key: '2bhk',
    name: '2 BHK interiors',
    workType: 'interiors',
    title: '2 BHK interiors',
    description: 'Kitchen, two bedrooms and living room with ceiling, lights and painting.',
    paymentTerms: ['50% booking advance', '40% when materials reach site', '10% on handover'].join('\n'),
    lines: [
      { section: 'Kitchen', material: 'Kitchen base units', per: 'fixed', qty: 10 },
      { section: 'Kitchen', material: 'Kitchen wall units', per: 'fixed', qty: 8 },
      { section: 'Kitchen', material: 'Kitchen countertop', per: 'fixed', qty: 22 },
      { section: 'Master bedroom', material: 'Wardrobe', per: 'fixed', qty: 56 },
      { section: 'Master bedroom', material: 'Bed with storage', per: 'fixed', qty: 1 },
      { section: 'Bedroom 2', material: 'Wardrobe', per: 'fixed', qty: 42 },
      { section: 'Living room', material: 'TV unit', per: 'fixed', qty: 32 },
      { section: 'Living room', material: 'False ceiling', per: 'fixed', qty: 180 },
      { section: 'Living room', material: 'Profile light', per: 'fixed', qty: 40 },
      { section: 'Whole home', material: 'Paint, interior emulsion', per: 'sqft', qty: 3 },
      { section: 'Whole home', material: 'Electrical point, wiring', per: 'fixed', qty: 12 },
      { section: 'Whole home', material: 'Deep cleaning', per: 'sqft', qty: 1 },
    ],
  },
  {
    key: 'architecture',
    name: 'Architecture design',
    workType: 'architecture',
    title: 'Architectural design',
    description: 'Design fee per sq ft with structural design, approvals and 3D views.',
    paymentTerms: ['25% on signing', '25% on concept approval', '30% on approval drawings', '20% on working drawings'].join('\n'),
    lines: [
      { section: 'Design', material: 'Architecture design fee', per: 'sqft', qty: 1 },
      { section: 'Design', material: 'Structural design', per: 'sqft', qty: 1 },
      { section: 'Design', material: '3D exterior views', per: 'fixed', qty: 1 },
      { section: 'Approvals', material: 'Approval drawings', per: 'fixed', qty: 1 },
      { section: 'Site', material: 'Site supervision', per: 'fixed', qty: 6 },
    ],
  },
  {
    key: 'interior_design',
    name: 'Interior design only',
    workType: 'interior_design',
    title: 'Interior design',
    description: 'Design fee per sq ft of carpet area; execution quoted separately.',
    paymentTerms: ['40% on signing', '40% on 3D approval', '20% on working drawings'].join('\n'),
    lines: [{ section: 'Design', material: 'Interior design fee', per: 'sqft', qty: 1 }],
  },
  {
    key: 'renovation',
    name: 'Bathroom renovation',
    workType: 'renovation',
    title: 'Bathroom renovation',
    description: 'One bathroom: breaking, waterproofing, tiles, fittings and painting.',
    paymentTerms: ['50% advance', '40% after tiling', '10% on handover'].join('\n'),
    lines: [
      { section: 'Bathroom', material: 'Debris removal', per: 'fixed', qty: 1 },
      { section: 'Bathroom', material: 'Waterproofing, terrace and toilets', per: 'fixed', qty: 60 },
      { section: 'Bathroom', material: 'Floor tiles, vitrified', per: 'fixed', qty: 180 },
      { section: 'Bathroom', material: 'Sanitaryware, wall-hung WC', per: 'fixed', qty: 1 },
      { section: 'Bathroom', material: 'Bath fittings, one bathroom', per: 'fixed', qty: 1 },
      { section: 'Bathroom', material: 'Pipe, CPVC 1 inch', per: 'fixed', qty: 15 },
      { section: 'Bathroom', material: 'Electrical point, wiring', per: 'fixed', qty: 4 },
    ],
  },
];

/** Picks the catalogue item for a material at a tier: the tier's preferred brand, else any of the tier, else an any-tier item. */
export function pickForTier<T extends { material: string | null; tierId: string | null; preferred: boolean; active: boolean }>(items: T[], material: string, tierId: string | null): T | undefined {
  const same = items.filter((i) => i.active && i.material === material);
  const inTier = same.filter((i) => i.tierId === tierId);
  return inTier.find((i) => i.preferred) ?? inTier[0] ?? same.find((i) => i.tierId === null) ?? (tierId ? undefined : same[0]);
}
