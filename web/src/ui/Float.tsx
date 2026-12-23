import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';

/**
 * What opens from something pressed: a list of choices, a calendar. It lies above everything, windows included, stays
 * beside what opened it, turns upwards near the bottom of the screen, and closes on a press elsewhere or Esc.
 */
export function Float({ anchor, onClose, className, children }: { anchor: RefObject<HTMLElement>; onClose: () => void; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useLayoutEffect(() => {
    const el = box.current!;
    el.setAttribute('popover', 'manual');
    el.showPopover();
    const place = () => {
      const at = anchor.current;
      if (!at) return;
      const from = at.getBoundingClientRect();
      const gap = 4;
      const edge = 8;
      const below = innerHeight - from.bottom - gap - edge;
      const above = from.top - gap - edge;
      const up = el.scrollHeight > below && above > below;
      el.style.maxBlockSize = `${Math.min(384, up ? above : below)}px`;
      el.style.minInlineSize = `${from.width}px`;
      el.style.insetInlineStart = `${Math.max(edge, Math.min(from.left - 8, innerWidth - el.offsetWidth - edge))}px`;
      el.style.insetBlockStart = `${up ? from.top - gap - el.offsetHeight : from.bottom + gap}px`;
    };
    place();
    const size = new ResizeObserver(place);
    size.observe(el);
    const outside = (e: PointerEvent) => {
      const at = e.target as Node;
      if (!el.contains(at) && !anchor.current?.contains(at)) close.current();
    };
    const scrolled = (e: Event) => !el.contains(e.target as Node) && place();
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('scroll', scrolled, true);
    addEventListener('resize', place);
    const from = anchor.current;
    return () => {
      // The keyboard goes back to what opened it.
      if (el.contains(document.activeElement)) from?.focus();
      size.disconnect();
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('scroll', scrolled, true);
      removeEventListener('resize', place);
    };
  }, [anchor]);
  return (
    // It sits inside rows and labels that are pressable themselves; a press in it is not a press on them.
    <div
      ref={box}
      className={`float ${className ?? ''}`}
      role="presentation"
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        onClose();
        anchor.current?.focus();
      }}
    >
      {children}
    </div>
  );
}
