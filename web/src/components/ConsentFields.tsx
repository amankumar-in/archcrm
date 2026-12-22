import Button from '@atlaskit/button/new';
import { Checkbox } from '@atlaskit/checkbox';
import { labels } from '../labels';
import { TextAreaField } from './fields';

const t = labels.consent;

/** On a public form: the firm's privacy note and the offers box, which starts empty. */
export function ConsentFields({ wording, offers, onOffers }: { wording: { consent: string | null; offers: string | null }; offers: boolean; onOffers: (v: boolean) => void }) {
  return (
    <>
      {wording.offers && <Checkbox isChecked={offers} onChange={(e) => onOffers(e.currentTarget.checked)} label={wording.offers} />}
      {wording.consent && <p className="muted">{wording.consent}</p>}
    </>
  );
}

/** Where the firm writes those words. */
export function WordingFields({ id, notice, offers, onNotice, onOffers, hint }: { id: string; notice: string; offers: string; onNotice: (v: string) => void; onOffers: (v: string) => void; hint?: string }) {
  return (
    <>
      <TextAreaField id={`${id}-consent`} label={t.notice} hint={[t.noticeHint, hint].filter(Boolean).join(' ')} value={notice} onChange={onNotice} rows={2} />
      <TextAreaField id={`${id}-offers`} label={t.offers} hint={[t.offersHint, hint].filter(Boolean).join(' ')} value={offers} onChange={onOffers} rows={2} />
      {(!notice || !offers) && (
        <div>
          <Button
            spacing="compact"
            onClick={() => {
              if (!notice) onNotice(t.noticeSuggested);
              if (!offers) onOffers(t.offersSuggested);
            }}
          >
            {t.suggested}
          </Button>
        </div>
      )}
    </>
  );
}
