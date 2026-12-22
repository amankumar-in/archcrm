import type { KeyboardEvent } from 'react';

/** Enter goes to the next box of the form, and saves only from the last one, so numbers can be called out and typed in a row. */
export function walkOnEnter(e: KeyboardEvent<HTMLFormElement>) {
  if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement) || e.target.type === 'checkbox') return;
  const boxes = [...e.currentTarget.querySelectorAll<HTMLInputElement>('input:not([type=checkbox]):not([type=hidden])')];
  const next = boxes[boxes.indexOf(e.target) + 1];
  if (!next) return;
  e.preventDefault();
  next.focus();
}
