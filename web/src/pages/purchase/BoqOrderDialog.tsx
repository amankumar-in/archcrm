import { formatPhone } from '../../lib/leads';
// Create PO from BOQ (Procore's commitment from budget, Buildertrend's PO from estimate): pick lines of the
// accepted quotation and the quantity still to order; the PO opens with them, at catalogue purchase rates
// (or the quoted rate less 25%, flagged in the PO's notes).
import Button from '../../ui/Button';
import { Checkbox } from '@atlaskit/checkbox';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '../../ui/Window';
import Textfield from '@atlaskit/textfield';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorNotice, Loading } from '../../components/common';
import { api } from '../../lib/api';
import { units } from '../../lib/quote-math';
import { labels } from '../../labels';
import { SelectField, TextField } from '../../components/fields';

const t = labels.purchase;
const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;

interface BoqLine {
  id: string;
  section: string;
  description: string;
  brand: string | null;
  unit: string;
  quantity: number;
  ordered: number;
  costHead: string;
  purchaseRate: number | null;
  vendorId: string | null;
  vendorName: string | null;
}

export function BoqOrderDialog({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ['boq', projectId], queryFn: () => api<{ lines: BoqLine[] }>(`/api/projects/${projectId}/boq`) });
  const [pick, setPick] = useState<Record<string, string>>({});
  const vendors = useQuery({ queryKey: ['contacts', 'vendors'], queryFn: () => api<{ contacts: Array<{ id: string; name: string; company: string | null; phone: string | null }> }>('/api/contacts?type=vendor&pageSize=200') }).data?.contacts ?? [];
  const [pickedVendor, setVendorId] = useState<string | null>(null);
  const [newVendor, setNewVendor] = useState<{ name: string; phone: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const lines = q.data?.lines ?? [];
  const heads = [...new Set(lines.map((l) => l.costHead))];
  const remaining = (l: BoqLine) => Math.max(0, Math.round((l.quantity - l.ordered) * 1000) / 1000);
  const chosen = Object.entries(pick).filter(([, v]) => Number(v) > 0);
  // Until a vendor is chosen, the one the catalogue has for every ticked line.
  const usual = [...new Set(chosen.map(([id]) => lines.find((l) => l.id === id)?.vendorId ?? ''))];
  const vendorId = pickedVendor ?? (usual.length === 1 && vendors.some((v) => v.id === usual[0]) ? usual[0]! : '');
  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ order: { id: string } }>('/api/purchase-orders', {
        method: 'POST',
        json: { projectId, ...(newVendor ? { newVendor: { name: newVendor.name, phone: newVendor.phone || null } } : { vendorId }), fromQuote: chosen.map(([quotationItemId, v]) => ({ quotationItemId, quantity: Number(v) })) },
      });
      navigate(`/app/purchase/${res.order.id}`);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalDialog onClose={onClose} width="x-large" shouldScrollInViewport shouldCloseOnEscapePress={false} shouldCloseOnOverlayClick={false}>
      <ModalHeader>
        <ModalTitle>{t.fromBoq}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <div className="stack">
          <p className="muted">{t.fromBoqHint}</p>
          <div className="form-grid form-grid-pair">
            <SelectField
              id="boq-vendor"
              label={t.vendor}
              required
              options={[...vendors.map((v) => ({ key: v.id, label: [v.company ?? v.name, formatPhone(v.phone)].filter(Boolean).join(' · ') })), { key: '__new', label: t.addVendor }]}
              value={newVendor ? '__new' : vendorId || null}
              onChange={(v) => {
                if (v === '__new') setNewVendor({ name: '', phone: '' });
                else {
                  setNewVendor(null);
                  setVendorId(v ?? '');
                }
              }}
            />
            {newVendor && (
              <>
                <TextField id="boq-vname" label={t.vendorName} required value={newVendor.name} onChange={(name) => setNewVendor({ ...newVendor, name })} />
                <TextField id="boq-vphone" label={t.vendorPhone} type="tel" inputMode="tel" value={newVendor.phone} onChange={(phone) => setNewVendor({ ...newVendor, phone })} />
              </>
            )}
          </div>
          <ErrorNotice error={error ?? q.error} />
          {q.isPending ? (
            <Loading />
          ) : lines.length === 0 ? (
            <EmptyState header={t.noBoq} description={t.noBoqBody} />
          ) : (
            heads.map((head) => (
              <section key={head} className="boq-group" aria-label={head}>
                <h3 className="boq-head">
                  <Checkbox
                    label={head}
                    isChecked={lines.filter((l) => l.costHead === head && remaining(l) > 0).every((l) => Number(pick[l.id]) > 0)}
                    onChange={(e) => {
                      const next = { ...pick };
                      for (const l of lines.filter((x) => x.costHead === head)) next[l.id] = e.currentTarget.checked && remaining(l) > 0 ? String(remaining(l)) : '';
                      setPick(next);
                    }}
                  />
                </h3>
                <ul className="tool-list">
                  {lines
                    .filter((l) => l.costHead === head)
                    .map((l) => (
                      <li key={l.id} className="tool-row">
                        <Checkbox
                          label=""
                          aria-label={l.description}
                          isChecked={Number(pick[l.id]) > 0}
                          isDisabled={remaining(l) === 0}
                          onChange={(e) => setPick({ ...pick, [l.id]: e.currentTarget.checked ? String(remaining(l)) : '' })}
                        />
                        <span className="tool-main">
                          <span className="strong">{l.description}</span>
                          <span className="muted">{[l.section, t.boqQty(l.quantity.toLocaleString('en-IN'), unitLabel(l.unit), l.ordered.toLocaleString('en-IN')), l.vendorName].filter(Boolean).join(' · ')}</span>
                        </span>
                        <span className="boq-qty">
                          <Textfield aria-label={t.toOrder} inputMode="decimal" value={pick[l.id] ?? ''} placeholder={String(remaining(l))} onChange={(e) => setPick({ ...pick, [l.id]: e.currentTarget.value })} elemAfterInput={<span className="input-affix">{unitLabel(l.unit)}</span>} />
                        </span>
                      </li>
                    ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button appearance="primary" isLoading={busy} isDisabled={!chosen.length || (newVendor ? !newVendor.name.trim() : !vendorId)} onClick={() => void create()}>
          {t.fromBoqCreate(chosen.length)}
        </Button>
      </ModalFooter>
    </ModalDialog>
  );
}
