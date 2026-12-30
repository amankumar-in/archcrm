// The words a client confirms, one for each thing they can approve, all here so they can be changed in one place. The
// words agreed to are written on the record, so a later change here never changes what anyone already confirmed.
// Contracts have their own terms and take none of these.
export const confirmations = {
  quotation: 'I confirm that the information provided above represents my current requirements and preferences, and I approve the design, material specifications, scope and price in this quotation.',
  design: 'I confirm that the design shown above represents my current requirements and preferences, and I approve it for the next stage of work.',
  document: 'I confirm that the document shown above represents my current requirements and preferences, and I approve it for the next stage of work.',
  changeOrder: 'I confirm that the change described above represents my current requirements, and I approve the change to the scope, price and schedule of my project.',
  selection: 'I confirm that this choice represents my current preference, and I approve it to be ordered and used in my project.',
  // The sponsor's own words, as written for the design questionnaire.
  questionnaire: 'I confirm that the information provided above represents my current requirements and preferences. I understand that the final design, material specifications, scope and quotation will be developed after site verification and design discussions.',
} as const;

const designs = ['design_brief', 'concept', 'moodboard', 'drawing', '3d_view', 'render', 'approval'];
export const documentConfirmation = (category: string) => (category === 'agreement' ? null : designs.includes(category) ? confirmations.design : confirmations.document);
