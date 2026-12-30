// A file from a phone or a download carries a name no one chose ("IMG_2041", "9673cab3a39e…"). The document takes the
// kind of thing it is instead, since its name is said on tasks, notifications and history.
const words: Record<string, string> = { design_brief: 'Design brief', moodboard: 'Moodboard', concept: 'Concept', drawing: 'Drawing', '3d_view': '3D view', render: 'Render', agreement: 'Agreement', quotation: 'Quotation', invoice: 'Invoice', site_photo: 'Site photo', approval: 'Approval', purchase_order: 'Purchase order', other: 'File' };

const machine = (name: string) =>
  /[0-9a-f]{24,}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(name) ||
  /^(img|dsc|dscn|dcim|pxl|mvimg|vid|screenshot|screen shot|whatsapp (image|video)|photo)[ _-]*\d/i.test(name) ||
  /^[\d _.()-]+$/.test(name);

export const documentTitle = (name: string, category: string, at: Date) =>
  machine(name.replace(/\.[a-z0-9]{2,5}$/i, '')) ? `${words[category] ?? 'File'}, ${at.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}` : name;
