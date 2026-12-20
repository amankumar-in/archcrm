import type { ReactNode } from 'react';

type Appearance = 'default' | 'success' | 'removed' | 'inprogress' | 'new' | 'moved';

/** Status tag as drawn in the approved design: 20px, 11px bold capitals, square corners, tinted by meaning. */
export default function Lozenge({ appearance = 'default', children }: { appearance?: Appearance; children: ReactNode; isBold?: boolean; maxWidth?: number | string }) {
  return <span className={`loz loz-${appearance}`}>{children}</span>;
}
