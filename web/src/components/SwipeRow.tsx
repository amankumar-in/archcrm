import type { ComponentType, ReactNode } from 'react';
import { useRef, useState } from 'react';
import type { NewCoreIconProps } from '@atlaskit/icon';

export interface SwipeAction {
  key: string;
  label: string;
  icon: ComponentType<NewCoreIconProps>;
  href?: string;
  external?: boolean;
  onClick?: () => void;
  tone?: 'brand' | 'success' | 'neutral' | 'warning';
}

const OPEN_AT = 48; // px dragged before the row snaps open
const ACTION_W = 64; // px per round action, matches .swipe-actions in phone.css

/**
 * Salesforce mobile's swipe actions (leads-contacts.md LDC-215): drag a list row to the left to reveal round
 * actions (Call, WhatsApp, Log call, Task) without opening the record. Tapping elsewhere or dragging back closes it.
 * Vertical scrolling is left to the page: the row only follows the finger once the drag is clearly sideways.
 */
export function SwipeRow({ actions, children, className = '' }: { actions: SwipeAction[]; children: ReactNode; className?: string }) {
  const row = useRef<HTMLLIElement>(null);
  const start = useRef<{ x: number; y: number; open: boolean; sideways: boolean | null } | null>(null);
  const [open, setOpen] = useState(false);
  const width = actions.length * ACTION_W;
  const setDx = (px: number | null) => {
    if (px === null) row.current?.style.removeProperty('--swipe-dx');
    else row.current?.style.setProperty('--swipe-dx', `${px}px`);
  };
  if (!actions.length) return <li className={className}>{children}</li>;
  return (
    <li
      ref={row}
      className={`swipe-row has-${actions.length} ${open ? 'is-open' : ''} ${className}`}
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse') return;
        start.current = { x: e.clientX, y: e.clientY, open, sideways: null };
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s) return;
        const dx = e.clientX - s.x;
        const dy = e.clientY - s.y;
        if (s.sideways === null && Math.abs(dx) + Math.abs(dy) > 8) s.sideways = Math.abs(dx) > Math.abs(dy);
        if (!s.sideways) return;
        row.current?.classList.add('is-dragging');
        setDx(Math.max(-width, Math.min(0, (s.open ? -width : 0) + dx)));
      }}
      onPointerUp={(e) => {
        const s = start.current;
        start.current = null;
        row.current?.classList.remove('is-dragging');
        if (!s?.sideways) return;
        const dx = e.clientX - s.x;
        setDx(null);
        setOpen(s.open ? dx < OPEN_AT : dx < -OPEN_AT);
      }}
      onPointerCancel={() => {
        start.current = null;
        row.current?.classList.remove('is-dragging');
        setDx(null);
      }}
      onClickCapture={(e) => {
        // A tap on an open row closes it instead of opening the record.
        if (open && !(e.target as HTMLElement).closest('.swipe-actions')) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <div className="swipe-actions" aria-hidden={!open}>
        {actions.map((a) => {
          const body = (
            <>
              <span className={`swipe-dot is-${a.tone ?? 'neutral'}`}>
                <a.icon label="" color="currentColor" />
              </span>
              <span className="swipe-label">{a.label}</span>
            </>
          );
          return a.href ? (
            <a key={a.key} className="swipe-action" href={a.href} target={a.external ? '_blank' : undefined} rel={a.external ? 'noreferrer' : undefined} tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>
              {body}
            </a>
          ) : (
            <button key={a.key} type="button" className="swipe-action" tabIndex={open ? 0 : -1} onClick={() => { setOpen(false); a.onClick?.(); }}>
              {body}
            </button>
          );
        })}
      </div>
      <div className="swipe-front">{children}</div>
    </li>
  );
}
