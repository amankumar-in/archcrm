/** The places a main button can wait for something to be filled in. */
const HOLDER = '[role="dialog"], [role="form"], form, .form';

const shown = (el: Element) => (el as HTMLElement).getClientRects().length > 0;

/** Whether this box, list or choice has no answer yet. */
function empty(field: Element) {
  if (field.matches('.fpick') || field.querySelector('.fpick')) return Boolean(field.querySelector('.fpick-drop'));
  if (field.querySelector('.day-pick.is-empty')) return true;
  const group = field.matches('[role="radiogroup"]') ? field : field.querySelector('[role="radiogroup"]');
  if (group) return !group.querySelector('[aria-checked="true"]');
  if (field.querySelector('[class*="placeholder"]')) return true;
  const box = field.querySelector<HTMLInputElement>('input:not([role="combobox"]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea');
  if (box) return !box.value.trim();
  return false;
}

/**
 * A greyed-out button that says nothing leaves a person guessing. Pressed too early, a main button takes them to the
 * first thing still missing and marks it: something wrong first, then what must be filled in, then a choice not made.
 */
export function showMissing(button: HTMLElement) {
  // A page that is itself a form keeps its main button in the page header.
  // A note or comment is written straight on a page: the box beside the button is what it waits for.
  const holder = button.closest(HOLDER) ?? button.closest(':is(section, footer, li, .card):has(textarea)') ?? document.querySelector('.page form');
  if (holder) showMissingIn(holder);
}

function showMissingIn(holder: Element) {
  const fields = [...holder.querySelectorAll('.field, .fpick, [role="radiogroup"]')].filter(shown);
  const target =
    fields.find((f) => f.querySelector('[aria-invalid="true"]')) ??
    fields.find((f) => f.querySelector('.required') && empty(f)) ??
    fields.find((f) => (f.matches('[role="radiogroup"]') || f.querySelector('[role="radiogroup"]')) && empty(f)) ??
    fields.find(empty);
  if (!target) {
    // A box with no label beside it, or a tick still to be given: every one of those is marked.
    const box = [...holder.querySelectorAll<HTMLTextAreaElement>('textarea, input:not([type="hidden"]):not([type="checkbox"])')].find((x) => shown(x) && !x.value);
    if (box) return box.focus();
    const ticks = [...holder.querySelectorAll<HTMLInputElement>('input[type="checkbox"]:not(:checked)')];
    for (const x of ticks) x.closest('label')?.classList.add('is-missing');
    ticks[0]?.focus();
    holder.addEventListener('change', () => holder.querySelectorAll('label.is-missing').forEach((x) => x.classList.remove('is-missing')), { once: true });
    return;
  }
  target.classList.add('is-missing');
  const done = () => {
    target.classList.remove('is-missing');
    target.removeEventListener('input', done);
    target.removeEventListener('click', done);
  };
  target.addEventListener('input', done);
  target.addEventListener('click', done);
  target.scrollIntoView({ block: 'nearest' });
  target.querySelector<HTMLElement>('input:not(.visually-hidden), textarea, button, [tabindex]')?.focus();
}

/** Forms the browser itself refuses to send get the same marking, not the browser's own bubble in its own words. */
export function watchRequired() {
  document.addEventListener(
    'invalid',
    (e) => {
      e.preventDefault();
      const field = e.target as HTMLInputElement;
      const form = field.form;
      // One press refuses every empty box in turn; the first of them is the one to show.
      if (form && form.querySelector(':invalid:not(fieldset)') === field) showMissingIn(form);
    },
    true,
  );
}
