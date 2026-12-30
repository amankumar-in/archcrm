// The designer's material list on a draft quotation: brought in once, and later changes shown to take or leave.
// Where a line may already be on the quotation, both are shown and the salesperson says which to keep.
import { useState } from 'react';
import { Link } from 'react-router';
import SectionMessage from '@atlaskit/section-message';
import { labels } from '../../labels';
import { planImport, type Choice, type QuoteLineSeen } from '../../lib/design-import';
import { units } from '../../lib/quote-math';
import { inrFull } from '../../lib/quotations';
import { designChanges, designTarget, lineQuantity, useDesignList, type DesignLine, type DesignList } from '../../lib/design-list';
import Button from '../../ui/Button';
import { Picks } from '../../ui/Picks';
import { Modal } from '../leads/MaterialModal';

const t = labels.materialList;

const unitName = (key: string) => units.find((u) => u.key === key)?.label ?? key;
const words = (l: DesignLine) => [l.material, l.brand, l.product, l.finish, `${lineQuantity(l)} ${unitName(l.unit)}`].filter(Boolean).join(' · ');

export function QuoteDesignList({ leadId, dealId, snapshot, lines, onTake }: { leadId?: string | null; dealId?: string | null; /** The list as last brought into this quotation. */ snapshot: DesignLine[] | null; /** The quotation's lines now. */ lines: () => QuoteLineSeen[]; onTake: (list: DesignList, choices: Record<string, Choice>) => void }) {
  const list = useDesignList(designTarget(leadId, dealId), Boolean(leadId || dealId)).data;
  const [seeing, setSeeing] = useState(false);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  if (!list?.version || !list.lines.length) return null;
  const changes = snapshot ? designChanges(snapshot, list.lines) : null;
  if (changes && !changes.added.length && !changes.changed.length && !changes.removed.length) return null;
  const onQuote = lines();
  const asks = seeing ? planImport(onQuote, list.lines, snapshot, list.visit).asks : [];
  const close = () => {
    setSeeing(false);
    setChoices({});
  };
  const take = () => {
    onTake(list, choices);
    close();
  };
  const bring = () => (planImport(onQuote, list.lines, snapshot, list.visit).asks.length ? setSeeing(true) : onTake(list, {}));
  const price = (q: QuoteLineSeen) => [`${q.quantity} ${unitName(q.unit)}`, q.rate ? t.atRate(inrFull(q.rate)) : t.needsRate].join(' · ');
  return (
    <SectionMessage appearance="information">
      <p>{changes ? t.changed(changes.added.length, changes.changed.length, changes.removed.length) : t.chosenHere}</p>
      <div className="quick-actions">
        {changes ? <Button spacing="compact" appearance="primary" onClick={() => setSeeing(true)}>{t.see}</Button> : <Button spacing="compact" appearance="primary" onClick={bring}>{t.bring}</Button>}
        <Link to={dealId ? `/app/deals/${dealId}?tab=design` : `/app/leads/${leadId}?tab=design`}>{t.open}</Link>
      </div>
      {seeing && (
        <Modal title={changes ? t.changesTitle : t.bring} confirm={changes ? t.take : t.bring} ready={asks.every((x) => choices[x.line.id])} onClose={close} onConfirm={take}>
          {changes &&
            (
              [
                [t.added, changes.added],
                [t.altered, changes.changed],
                [t.removed, changes.removed],
              ] as Array<[string, DesignLine[]]>
            ).filter(([, group]) => group.length).map(([title, group]) => (
              <section key={title}>
                <h3>{title}</h3>
                <ul className="plain-list">
                  {group.map((l) => (
                    <li key={l.id}>
                      <span className="strong">{[l.room, l.item].filter(Boolean).join(', ')}</span>
                      <span className="cell-sub">{words(l)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          {asks.length > 0 && (
            <section>
              <h3>{t.pairs(asks.length)}</h3>
              <p>{t.pairsHint}</p>
              <ul className="pair-list">
                {asks.map((x) => {
                  const mine = onQuote.find((q) => q.key === x.match!.key)!;
                  return (
                    <li key={x.line.id}>
                      <span className="strong">{[x.line.room, x.line.item].filter(Boolean).join(', ')}</span>
                      <span className="cell-sub">{t.onQuote}: {mine.description} · {price(mine)}</span>
                      <span className="cell-sub">{t.fromDesigner}: {words(x.line)}</span>
                      <Picks<Choice> label={t.keepWhich(x.line.item)} value={choices[x.line.id]} onChange={(k) => setChoices((c) => ({ ...c, [x.line.id]: k }))} options={[{ key: 'designer', label: t.keepDesigner }, { key: 'mine', label: t.keepMine }, { key: 'both', label: t.keepBoth }]} />
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </Modal>
      )}
    </SectionMessage>
  );
}
