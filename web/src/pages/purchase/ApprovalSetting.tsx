// Firm setting: purchase orders above a limit go to an owner for approval before they can be sent (Zoho's Simple
// Approval with a "Total >= amount" criterion, in lakh terms).
import Button from '@atlaskit/button/new';
import { useState } from 'react';
import { ErrorNotice, Panel } from '../../components/common';
import { TextField } from '../../components/fields';
import { api } from '../../lib/api';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { num } from './pickers';

const t = labels.pay;

export function PurchaseApprovalSetting() {
  const { workspace, role, refresh } = useSession();
  const [value, setValue] = useState(workspace?.poApprovalLimit ? String(workspace.poApprovalLimit) : '');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  if (role?.key !== 'owner') return null;
  return (
    <Panel title={t.approvalSetting}>
      <div className="form">
        <ErrorNotice error={error} />
        <TextField id="po-limit" label={t.approvalLimit} inputMode="numeric" value={value} onChange={(v) => { setValue(v); setDone(false); }} hint={t.approvalHint} />
        <span className="quick-actions">
          <Button
            isLoading={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await api('/api/purchase-settings', { method: 'PUT', json: { poApprovalLimit: value.trim() ? Math.round(num(value)) : null } });
                await refresh();
                setDone(true);
              } catch (e) {
                setError(e as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            {labels.common.save}
          </Button>
          {done && <span className="muted">{t.saved}</span>}
        </span>
      </div>
    </Panel>
  );
}
