// The designer's material list on a draft quotation: brought in once, and later changes shown to take or leave.
import { useState } from 'react';
import { Link } from 'react-router';
import SectionMessage from '@atlaskit/section-message';
import { labels } from '../../labels';
import { designChanges, designTarget, lineQuantity, useDesignList, type DesignLine, type DesignList } from '../../lib/design-list';
import Button from '../../ui/Button';
import { Modal } from '../leads/MaterialModal';

const t = labels.materialList;

const words = (l: DesignLine) => [l.material, l.brand, l.product, l.finish, `${lineQuantity(l)} ${l.unit}`].filter(Boolean).join(' · ');

export function QuoteDesignList({ leadId, dealId, snapshot, onTake }: { leadId?: string | null; dealId?: string | null; /** The list as last brought into this quotation. */ snapshot: DesignLine[] | null; onTake: (list: DesignList) => void }) {
  const list = useDesignList(designTarget(leadId, dealId), Boolean(leadId || dealId)).data;
  const [seeing, setSeeing] = useState(false);
  if (!list?.version || !list.lines.length) return null;
  const changes = snapshot ? designChanges(snapshot, list.lines) : null;
  if (changes && !changes.added.length && !changes.changed.length && !changes.removed.length) return null;
  return (
    <SectionMessage appearance="information">
      <p>{changes ? t.changed(changes.added.length, changes.changed.length, changes.removed.length) : t.chosenHere}</p>
      <div className="quick-actions">
        {changes ? <Button spacing="compact" appearance="primary" onClick={() => setSeeing(true)}>{t.see}</Button> : <Button spacing="compact" appearance="primary" onClick={() => onTake(list)}>{t.bring}</Button>}
        <Link to={dealId ? `/app/deals/${dealId}?tab=design` : `/app/leads/${leadId}?tab=design`}>{t.open}</Link>
      </div>
      {seeing && changes && (
        <Modal title={t.changesTitle} confirm={t.take} onClose={() => setSeeing(false)} onConfirm={() => { onTake(list); setSeeing(false); }}>
          {(
            [
              [t.added, changes.added],
              [t.altered, changes.changed],
              [t.removed, changes.removed],
            ] as Array<[string, DesignLine[]]>
          ).filter(([, lines]) => lines.length).map(([title, lines]) => (
            <section key={title}>
              <h3>{title}</h3>
              <ul className="plain-list">
                {lines.map((l) => (
                  <li key={l.id}>
                    <span className="strong">{[l.room, l.item].filter(Boolean).join(', ')}</span>
                    <span className="cell-sub">{words(l)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </Modal>
      )}
    </SectionMessage>
  );
}
