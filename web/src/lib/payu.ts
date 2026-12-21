/** PayU's hosted checkout takes a signed form post: build it and send the browser there. */
export type PayuForm = { action: string; fields: Record<string, string> };

export function goToPayu(form: PayuForm) {
  const el = document.createElement('form');
  el.method = 'POST';
  el.action = form.action;
  for (const [name, value] of Object.entries(form.fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    el.appendChild(input);
  }
  document.body.appendChild(el);
  el.submit();
}
