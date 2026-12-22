import Toggle from '@atlaskit/toggle';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ErrorNotice } from '../../components/common';
import { HsCard } from '../../components/HsRecord';
import Lozenge from '../../components/Lozenge';
import { labels } from '../../labels';
import { api } from '../../lib/api';
import { fillBlanks, type CampaignStatus, type LeftOut, type MarketingChoice } from '../../lib/campaigns';
import { formatDateTime } from '../../lib/leads';
import { useState } from 'react';

const t = labels.campaigns;
const appearance = { draft: 'default', scheduled: 'inprogress', sending: 'moved', sent: 'success', cancelled: 'removed' } as const;

export const CampaignStatusTag = ({ status }: { status: CampaignStatus }) => <Lozenge appearance={appearance[status]}>{t.status[status]}</Lozenge>;

/** The message as it looks on the person's phone. */
export function MessagePreview({ body, values, blankName, headerText, footer, buttons = [], image }: { body: string; values: string[]; blankName: (i: number) => string; headerText?: string | null; footer?: string | null; buttons?: string[]; image?: string | null }) {
  return (
    <div className="cmp-phone" role="img" aria-label={`${t.preview}: ${fillBlanks(body, values, blankName)}`}>
      <div className="cmp-bubble">
        {image && <img className="cmp-image" src={image} alt="" />}
        {headerText && <strong>{headerText}</strong>}
        <span className="pre-wrap">{fillBlanks(body, values, blankName)}</span>
        {footer && <span className="cmp-footer">{footer}</span>}
      </div>
      {buttons.map((b) => (
        <span key={b} className="cmp-button">
          {b}
        </span>
      ))}
    </div>
  );
}

/** Who is not getting it, and why. */
export function LeftOutList({ leftOut }: { leftOut: LeftOut }) {
  const rows = (Object.keys(t.leftOut) as Array<keyof typeof t.leftOut>).filter((k) => leftOut[k]);
  if (!rows.length) return null;
  return (
    <div className="stack-sm">
      <span className="muted">{t.leftOutTitle}</span>
      <dl className="details hs-props">
        {rows.map((k) => (
          <div key={k}>
            <dt>{t.leftOut[k]}</dt>
            <dd>{leftOut[k]!.toLocaleString('en-IN')}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** On a lead or contact: whether they get offers on each channel, who changed it, and a switch to change it. */
export function MarketingChoiceCard({ kind, id, canEdit }: { kind: 'lead' | 'contact'; id: string; canEdit: boolean }) {
  const key = ['marketing-choices', kind, id];
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: key, queryFn: () => api<{ choices: MarketingChoice[] }>(`/api/marketing-choices/${kind}/${id}`) });
  const [error, setError] = useState<unknown>(null);
  if (!q.data?.choices.length) return null;
  const set = async (channel: MarketingChoice['channel'], optedOut: boolean) => {
    setError(null);
    try {
      queryClient.setQueryData(key, await api(`/api/marketing-choices/${kind}/${id}`, { method: 'PUT', json: { channel, optedOut } }));
      await queryClient.invalidateQueries({ queryKey: [kind, id] });
    } catch (e) {
      setError(e);
    }
  };
  return (
    <HsCard title={t.choice.title}>
      <ErrorNotice error={error} />
      <ul className="row-list">
        {q.data.choices.map((c) => (
          <li key={c.channel} className="cmp-choice">
            <label className="cmp-choice-text" htmlFor={`choice-${c.channel}`}>
              {t.channel[c.channel]}
              <span className="muted">{c.at ? `${c.optedOut ? t.choice.out : t.choice.in}, ${c.source === 'person' && c.by ? t.choice.by(c.by) : t.choice.source[c.source ?? 'person']}, ${formatDateTime(c.at)}` : t.choice.never}</span>
            </label>
            <Toggle id={`choice-${c.channel}`} isChecked={!c.optedOut} isDisabled={!canEdit} onChange={() => void set(c.channel, !c.optedOut)} />
          </li>
        ))}
      </ul>
    </HsCard>
  );
}
