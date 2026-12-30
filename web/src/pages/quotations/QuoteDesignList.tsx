// The designer's material list on a draft quotation: brought in once, and later changes shown to take or leave.
// Where a line may already be on the quotation, both are shown and the salesperson says which to keep.
import { useState } from 'react';
import { Link } from 'react-router';
import SectionMessage from '@atlaskit/section-message';
import { labels } from '../../labels';
import { planImport, type Choice, type QuoteLineSeen } from '../../lib/design-import';
import { formatFeetInches } from '../../lib/measure';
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
  /** Each pair as it stands, and what the designer's line would come to. */
  const pairs = asks.map((x) => {
    const mine = onQuote.find((q) => q.key === x.match!.key)!;
    // As takeDesign does it: the catalogue's rate, else the quotation line's where both are measured alike.
    const rate = list.rates?.[x.line.id]?.rate || (mine.unit === x.line.unit ? mine.rate : 0);
    // Chosen beforehand only for the same measured item, and only when no price somebody has would be lost.
    const safe = x.match!.linked && (rate > 0 || !mine.rate);
    return { x, mine, rate, safe };
  });
  const chosen: Record<string, Choice> = { ...Object.fromEntries(pairs.filter((p) => p.safe).map((p) => [p.x.line.id, 'designer' as const])), ...choices };
  const close = () => {
    setSeeing(false);
    setChoices({});
  };
  const take = () => {
    onTake(list, chosen);
    close();
  };
  const bring = () => (planImport(onQuote, list.lines, snapshot, list.visit).asks.length ? setSeeing(true) : onTake(list, {}));
  const row = (title: string, name: string, size: string, quantity: number, unit: string, rate: number) => (
    <>
      <tr>
        <th colSpan={4} scope="rowgroup">
          <span className="cell-sub">{title}</span>
          {name}
        </th>
      </tr>
      <tr>
        <td>{size}</td>
        <td>{quantity} {unitName(unit)}</td>
        <td>{rate ? inrFull(rate) : t.needsRate}</td>
        <td>{inrFull(Math.round(quantity * rate * 100) / 100)}</td>
      </tr>
    </>
  );
  return (
    <SectionMessage appearance="information">
      <p>{changes ? t.changed(changes.added.length, changes.changed.length, changes.removed.length) : t.chosenHere}</p>
      <div className="quick-actions">
        {changes ? <Button spacing="compact" appearance="primary" onClick={() => setSeeing(true)}>{t.see}</Button> : <Button spacing="compact" appearance="primary" onClick={bring}>{t.bring}</Button>}
        <Link to={dealId ? `/app/deals/${dealId}?tab=design` : `/app/leads/${leadId}?tab=design`}>{t.open}</Link>
      </div>
      {seeing && (
        <Modal title={changes ? t.changesTitle : t.bring} confirm={changes ? t.take : t.bring} ready={asks.every((x) => chosen[x.line.id])} onClose={close} onConfirm={take}>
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
                {pairs.map(({ x, mine, rate }) => (
                  <li key={x.line.id}>
                    <span className="strong">{[x.line.room, x.line.item].filter(Boolean).join(', ')}</span>
                    <table className="pair-table">
                      <thead>
                        <tr>
                          <th scope="col">{t.size}</th>
                          <th scope="col">{t.qty}</th>
                          <th scope="col">{t.rate}</th>
                          <th scope="col">{t.amount}</th>
                        </tr>
                      </thead>
                      <tbody>{row(t.onQuote, mine.description, mine.size ?? '', mine.quantity, mine.unit, mine.rate)}</tbody>
                      <tbody>{row(t.fromDesigner, [x.line.item, x.line.material, x.line.finish && `${t.finishIs} ${x.line.finish}`].filter(Boolean).join(', '), x.line.heightFt && x.line.widthFt ? `${formatFeetInches(x.line.heightFt)} × ${formatFeetInches(x.line.widthFt)}` : '', lineQuantity(x.line), x.line.unit, rate)}</tbody>
                    </table>
                    {!rate && <p className="text-warning">{mine.rate && mine.unit !== x.line.unit ? t.unitsDiffer(unitName(mine.unit), unitName(x.line.unit)) : t.willNeedRate}</p>}
                    <Picks<Choice> label={t.keepWhich(x.line.item)} value={chosen[x.line.id]} onChange={(k) => setChoices((c) => ({ ...c, [x.line.id]: k }))} options={[{ key: 'designer', label: t.keepDesigner }, { key: 'mine', label: t.keepMine }, { key: 'both', label: t.keepBoth }]} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </Modal>
      )}
    </SectionMessage>
  );
}
