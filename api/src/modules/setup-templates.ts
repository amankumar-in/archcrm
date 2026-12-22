import type { SetupTemplate } from '../lib/setup.js';
import { defaultPipelines, defaultStages } from './deal-options.js';

/**
 * Industry setups (HubSpot's and Zoho's industry templates): a ready set of pipeline, fields, site checklist and
 * messages for each kind of firm. A new firm gets its own at sign-up; Settings adds another on top of what is there.
 * "Site visit" and "Quotation sent" keep those names: booking a visit and sending a quotation move a lead into them.
 */
const sel = (labels: string[]) => labels.map((label) => ({ key: label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, ''), label }));

/** What a building job starts from, asked beside the property on a new lead. */
const plotFields: NonNullable<SetupTemplate['fields']> = [
  { object: 'lead', key: 'plot_area', label: 'Plot area (sq ft)', type: 'number', options: [], groupName: 'Plot', required: false, showOnCreate: true },
  { object: 'lead', key: 'built_up_area', label: 'Built-up area (sq ft)', type: 'number', options: [], groupName: 'Plot', required: false, showOnCreate: true },
  { object: 'lead', key: 'floors_planned', label: 'Floors', type: 'number', options: [], groupName: 'Plot', required: false, showOnCreate: true },
];

export const setupTemplates: Record<string, { name: string; about: string; file: SetupTemplate }> = {
  architecture: {
    name: 'Architecture practice',
    about: 'A pipeline from first meeting to booking, plot and approval fields on leads and projects, a plot survey checklist and a quotation message.',
    file: {
      version: 1,
      pipelines: [
        {
          name: 'Architecture',
          stages: [
            { name: 'First meeting', probability: 10, kind: 'open', requiredFields: [] },
            { name: 'Site visit', probability: 25, kind: 'open', requiredFields: [] },
            { name: 'Quotation sent', probability: 55, kind: 'open', requiredFields: [] },
            { name: 'Negotiation', probability: 75, kind: 'open', requiredFields: [] },
            { name: 'Booked', probability: 100, kind: 'won', requiredFields: [] },
            { name: 'Lost', probability: 0, kind: 'lost', requiredFields: [] },
          ],
        },
      ],
      fields: [
        ...plotFields,
        { object: 'lead', key: 'plot_facing', label: 'Plot facing', type: 'select', options: sel(['North', 'East', 'South', 'West', 'North-east', 'North-west', 'South-east', 'South-west']), groupName: 'Plot', required: false, showOnCreate: false },
        { object: 'project', key: 'approval_authority', label: 'Approval authority', type: 'text', options: [], groupName: 'Approvals', description: 'Municipal body or development authority that approves the drawings.', required: false, showOnCreate: false },
        { object: 'project', key: 'plan_sanction_date', label: 'Plan sanctioned on', type: 'date', options: [], groupName: 'Approvals', required: false, showOnCreate: false },
      ],
      checklists: [
        {
          name: 'Plot survey',
          purposes: ['measurement'],
          items: [
            { id: 'p1', label: 'Plot boundaries and dimensions match the documents', type: 'check', required: true },
            { id: 'p2', label: 'Road width in front of the plot', type: 'number', unit: 'ft', required: false },
            { id: 'p3', label: 'Level difference from the road', type: 'number', unit: 'ft', required: false },
            { id: 'p4', label: 'Trees, poles or drains on the plot', type: 'text', required: false },
            { id: 'p5', label: 'Photos of all four sides', type: 'photo', required: true },
          ],
        },
      ],
      messages: [{ name: 'Design fee quotation', channel: 'email', subject: 'Quotation from {{firm}}', body: 'Hi {{first_name}},\n\nPlease find our quotation for the design of your project. It covers the stages of work, what we hand over at each, and the fee for each stage.\n\nI am happy to go through it on a call.\n\nRegards,\n{{me}}\n{{firm}}' }],
      sequences: [],
    },
  },
  design_build: {
    name: 'Design and build (turnkey)',
    about: 'A turnkey pipeline with a BOQ stage, plot, scope and site condition fields, a pre-execution site checklist and a quotation follow-up sequence.',
    file: {
      version: 1,
      pipelines: [
        {
          name: 'Turnkey',
          stages: [
            { name: 'Site visit', probability: 10, kind: 'open', requiredFields: [] },
            { name: 'Design brief', probability: 25, kind: 'open', requiredFields: [] },
            { name: 'BOQ and estimate', probability: 40, kind: 'open', requiredFields: [] },
            { name: 'Quotation sent', probability: 55, kind: 'open', requiredFields: [] },
            { name: 'Negotiation', probability: 70, kind: 'open', requiredFields: [] },
            { name: 'Booked', probability: 100, kind: 'won', requiredFields: [] },
            { name: 'Lost', probability: 0, kind: 'lost', requiredFields: [] },
          ],
        },
      ],
      fields: [
        ...plotFields,
        { object: 'lead', key: 'scope', label: 'Scope', type: 'multi_select', options: sel(['Civil', 'Electrical', 'Plumbing', 'False ceiling', 'Flooring', 'Woodwork', 'Painting']), groupName: 'Scope', required: false, showOnCreate: true },
        { object: 'project', key: 'water_source', label: 'Water on site', type: 'select', options: sel(['Available', 'Tanker', 'Not yet']), groupName: 'Site', required: false, showOnCreate: false },
        { object: 'project', key: 'power_on_site', label: 'Power on site', type: 'select', options: sel(['Permanent', 'Temporary', 'Not yet']), groupName: 'Site', required: false, showOnCreate: false },
      ],
      checklists: [
        {
          name: 'Before work starts',
          purposes: ['measurement', 'execution'],
          items: [
            { id: 'b1', label: 'Society or builder permission letter', type: 'check', required: true },
            { id: 'b2', label: 'Existing cracks and damage photographed', type: 'photo', required: true },
            { id: 'b3', label: 'Electrical load sanctioned', type: 'number', unit: 'kW', required: false },
            { id: 'b4', label: 'Material storage space agreed', type: 'check', required: false },
          ],
        },
      ],
      messages: [{ name: 'Estimate follow-up', channel: 'whatsapp', subject: null, body: 'Hi {{first_name}}, did you get a chance to look at the BOQ and estimate? I can walk you through any line on a call. {{me}}, {{firm}}' }],
      sequences: [
        {
          name: 'Estimate follow-up',
          steps: [
            { day: 2, kind: 'whatsapp', message: 'Estimate follow-up' },
            { day: 5, kind: 'call', body: 'Call about the estimate: questions, changes, timeline' },
          ],
        },
      ],
    },
  },
  modular: {
    name: 'Modular kitchens and wardrobes',
    about: 'A showroom-to-installation pipeline, kitchen and wardrobe fields with shapes and finishes, and a kitchen measurement checklist.',
    file: {
      version: 1,
      pipelines: [
        {
          name: 'Modular',
          stages: [
            { name: 'Showroom visit', probability: 15, kind: 'open', requiredFields: [] },
            { name: 'Site visit', probability: 30, kind: 'open', requiredFields: [] },
            { name: '3D design', probability: 45, kind: 'open', requiredFields: [] },
            { name: 'Quotation sent', probability: 55, kind: 'open', requiredFields: [] },
            { name: 'Negotiation', probability: 75, kind: 'open', requiredFields: [] },
            { name: 'Booked', probability: 100, kind: 'won', requiredFields: [] },
            { name: 'Lost', probability: 0, kind: 'lost', requiredFields: [] },
          ],
        },
      ],
      fields: [
        { object: 'lead', key: 'kitchen_shape', label: 'Kitchen shape', type: 'select', options: sel(['Straight', 'L-shape', 'U-shape', 'Parallel', 'Island']), groupName: 'Kitchen', required: false, showOnCreate: true },
        { object: 'lead', key: 'carcass_material', label: 'Carcass', type: 'select', options: sel(['BWP plywood', 'BWR plywood', 'HDHMR', 'MDF']), groupName: 'Kitchen', required: false, showOnCreate: false },
        { object: 'lead', key: 'shutter_finish', label: 'Shutter finish', type: 'select', options: sel(['Laminate', 'Acrylic', 'PU paint', 'Membrane', 'Veneer', 'Glass']), groupName: 'Kitchen', required: false, showOnCreate: false },
        { object: 'lead', key: 'wardrobes', label: 'Wardrobes', type: 'number', options: [], groupName: 'Wardrobes', required: false, showOnCreate: false },
      ],
      checklists: [
        {
          name: 'Kitchen measurement',
          purposes: ['measurement'],
          items: [
            { id: 'k1', label: 'Wall lengths', type: 'text', required: true },
            { id: 'k2', label: 'Ceiling height', type: 'number', unit: 'ft', required: true },
            { id: 'k3', label: 'Sink, hob and chimney points marked', type: 'check', required: true },
            { id: 'k4', label: 'Window and door positions', type: 'text', required: false },
            { id: 'k5', label: 'Photos of each wall', type: 'photo', required: true },
          ],
        },
      ],
      messages: [{ name: 'Measurement confirmation', channel: 'whatsapp', subject: null, body: 'Hi {{first_name}}, confirming the kitchen measurement visit. Please keep the hob and chimney model handy if you have chosen them. {{me}}, {{firm}}' }],
      sequences: [],
    },
  },
  interior_design: {
    name: 'Interior design studio',
    about: 'A measurement survey checklist, design brief fields and a first-reply sequence for new enquiries, on top of the Residential and Commercial pipelines.',
    file: {
      version: 1,
      pipelines: [],
      fields: [
        { object: 'lead', key: 'style_preference', label: 'Style preference', type: 'multi_select', options: sel(['Modern', 'Contemporary', 'Minimal', 'Traditional Indian', 'Industrial', 'Scandinavian']), groupName: 'Design brief', required: false, showOnCreate: false },
        { object: 'lead', key: 'family_members', label: 'Family members', type: 'number', options: [], groupName: 'Design brief', required: false, showOnCreate: false },
        { object: 'lead', key: 'vastu', label: 'Follows Vastu', type: 'checkbox', options: [], groupName: 'Design brief', required: false, showOnCreate: false },
      ],
      checklists: [
        {
          name: 'Measurement survey',
          purposes: ['measurement'],
          items: [
            { id: 'm1', label: 'Every room measured, including ceiling height', type: 'check', required: true },
            { id: 'm2', label: 'Electrical points and DB location', type: 'text', required: false },
            { id: 'm3', label: 'Plumbing points in kitchen and baths', type: 'text', required: false },
            { id: 'm4', label: 'Beam and column positions', type: 'text', required: false },
            { id: 'm5', label: 'Photos of each room', type: 'photo', required: true },
          ],
        },
      ],
      messages: [],
      sequences: [
        {
          name: 'New enquiry: first week',
          steps: [
            { day: 0, kind: 'whatsapp', message: 'First reply to an enquiry' },
            { day: 2, kind: 'call', body: 'Call to fix the site visit' },
            { day: 5, kind: 'email', subject: 'Your home with {{firm}}', body: 'Hi {{first_name}},\n\nThank you for your interest. As a next step we would like to visit the site, take measurements and understand how you live, so the design fits you.\n\nPlease reply with a day and time that suits you.\n\nRegards,\n{{me}}\n{{firm}}' },
          ],
        },
      ],
    },
  },
};

/** The pipelines a firm starts with: its kind of work's own, else one for homes and one for offices and shops. */
export const startingPipelines = (firmType: string | null | undefined) => {
  const own = setupTemplates[firmType ?? '']?.file.pipelines ?? [];
  return own.length ? own : defaultPipelines.map((name) => ({ name, stages: defaultStages }));
};
