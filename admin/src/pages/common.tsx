import Heading from '@atlaskit/heading';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import type { ReactNode } from 'react';

export function Page({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="page-head">
        <Heading size="large" as="h1">{title}</Heading>
        {actions}
      </div>
      {children}
    </>
  );
}

export function State({ isPending, error }: { isPending: boolean; error: unknown }) {
  if (isPending) return <div className="center"><Spinner size="large" label="Loading" /></div>;
  if (error) return <SectionMessage appearance="error"><p>{(error as Error).message}</p></SectionMessage>;
  return null;
}
