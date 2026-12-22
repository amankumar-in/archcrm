import Lozenge from '../../components/Lozenge';
import { labels } from '../../labels';
import { fillBlanks, type CampaignStatus, type LeftOut } from '../../lib/campaigns';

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
