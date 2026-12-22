import type { ReactNode } from 'react';

/** A block of a page: its name and what you can do with it on one line, then its content. */
export function Card({ title, count, actions, className, children }: { title: string; count?: number; actions?: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <section className={className ? `card next-card ${className}` : 'card next-card'}>
      <header className="hstack card-head">
        <h2 className="card-title fill">
          {title}
          {count ? <span className="card-count">{` ${count}`}</span> : null}
        </h2>
        {actions}
      </header>
      {children}
    </section>
  );
}
