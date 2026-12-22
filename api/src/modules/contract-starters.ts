// Ready-made agreements for design and building firms. They are starting points to edit; the screen says to have a
// lawyer check them before use.
export const contractStarters = [
  {
    id: 'starter-interior',
    name: 'Interior design and execution agreement',
    category: 'agreement',
    body: `# Agreement for interior work

This agreement is made on {{today}} between **{{firm_name}}**, {{firm_address}} (the "Organization") and **{{client_name}}**, {{client_address}} (the "Client").

## 1. Work
The Organization will carry out the interior work for {{project_name}} at {{site_address}}, as listed in quotation {{quotation_number}} dated {{quotation_date}}. That quotation is part of this agreement.

{{scope}}

## 2. Price
The price is **{{contract_value}}** ({{contract_value_words}}), including GST. Work that is not in the quotation is extra and starts only after the Client approves its price in writing.

## 3. Payment
{{payment_schedule}}

Payments are made to {{firm_bank}}. Work may pause while a payment that is due is unpaid, and the finish date moves by the same number of days.

## 4. Dates
Work starts on {{start_date}} and is planned to finish by {{finish_date}}, once the advance is received, the site is handed over and drawings are approved. The dates move for changes the Client asks for, late approvals, late payments, society restrictions, and events neither side controls.

## 5. The Client will
- give access to the site, water and electricity
- get society or building permissions
- approve drawings, materials and finishes within 5 working days of being asked

## 6. Changes
A change to the approved design or materials is recorded as a change order with its cost and extra days, and starts after the Client approves it.

## 7. Handover and warranty
At handover both sides walk the site and list what is left to correct. The Organization corrects it before final handover. The warranty for each item is given in the warranty list and does not cover misuse, water leakage from the building, or changes made by others.

## 8. Ending the agreement
Either side may end this agreement with 15 days' written notice. The Client pays for work done and materials ordered up to that date.

## 9. Design rights
Drawings and designs belong to the Organization until paid for in full, and are for use at this site only.

## 10. Disputes
Both sides will first try to settle a dispute by talking. If that fails, it goes to arbitration under the Arbitration and Conciliation Act, 1996.`,
  },
  {
    id: 'starter-architect',
    name: 'Architect appointment letter',
    category: 'agreement',
    body: `# Letter of appointment

{{today}}

To **{{firm_name}}**, {{firm_address}}

I, **{{client_name}}**, appoint you as the architect for {{project_name}} at {{site_address}}.

## 1. Services
- Concept design and preliminary drawings
- Drawings for approval by the local authority
- Working drawings, specifications and estimates
- Help in choosing contractors
- Site visits at each main stage of work

## 2. Fee
The professional fee is **{{contract_value}}** ({{contract_value_words}}), including GST.

{{payment_schedule}}

## 3. Not included
Fees paid to authorities, soil tests, structural and services consultants, models and prints beyond three sets are paid by me separately.

## 4. Changes after approval
Redesign after I have approved a stage is charged for the extra work.

## 5. Copyright
The drawings remain your copyright. I may use them for this site only.

## 6. Ending the appointment
Either of us may end this appointment with 30 days' written notice. I will pay for the stages completed and the part of the current stage already done.`,
  },
  {
    id: 'starter-work-order',
    name: 'Contractor work order',
    category: 'agreement',
    body: `# Work order

Date: {{today}}

**{{firm_name}}**, {{firm_address}}, GSTIN {{firm_gstin}} gives this work order for {{project_name}} at {{site_address}}.

## 1. Work
Describe the work, drawings and quantities here.

## 2. Rate and payment
- Rates are as agreed and include labour, tools and scaffolding
- Bills are paid on measured work, after a check on site
- 5% is held until snags are cleared
- TDS is deducted as per law

## 3. Quality and safety
- Work follows the approved drawings only
- Workers use helmets, shoes and safety belts where needed
- The contractor insures the workers and pays their dues
- Damage caused by the workers is made good by the contractor

## 4. Dates
Work starts on {{start_date}} and finishes by {{finish_date}}.`,
  },
] as const;
