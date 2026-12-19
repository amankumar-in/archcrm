import Button from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import ModalDialog, { ModalBody, ModalFooter, ModalHeader, ModalTitle } from '@atlaskit/modal-dialog';
import Textfield from '@atlaskit/textfield';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNotice, Loading, PageHeader, Panel } from '../../components/common';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { api, ApiError } from '../../lib/api';
import { units } from '../../lib/quote-math';
import { inr2, useQuoteLibrary, useQuoteOptions, type LibraryItem } from '../../lib/quotations';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.quotes;

export function ItemLibrary() {
  const { can } = useSession();
  const query = useQuoteLibrary();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<LibraryItem | 'new' | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const items = query.data?.items ?? [];
  const needle = search.trim().toLowerCase();
  const shown = needle ? items.filter((i) => `${i.description} ${i.category} ${i.hsnSac ?? ''}`.toLowerCase().includes(needle)) : items;
  const categories = [...new Set(shown.map((i) => i.category))];
  const unitLabel = (key: string) => units.find((u) => u.key === key)?.label ?? key;

  const addStarter = async () => {
    setBusy(true);
    setError(null);
    try {
      await api('/api/quote-items/starter', { method: 'POST' });
      await queryClient.invalidateQueries({ queryKey: ['quote-items'] });
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Link to="/app/quotations" className="back-link">{t.title}</Link>
      <PageHeader title={t.library} actions={can('quotations.create') && <Button appearance="primary" onClick={() => setEditing('new')}>{t.libraryAdd}</Button>} />
      <ErrorNotice error={error ?? query.error} />
      {query.isPending ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState
          header={t.libraryEmpty}
          description={t.libraryEmptyBody}
          primaryAction={can('quotations.create') ? <Button appearance="primary" isLoading={busy} onClick={() => void addStarter()}>{t.libraryStarter}</Button> : undefined}
        />
      ) : (
        <div className="stack">
          <div className="filters">
            <Textfield aria-label={labels.top.search} placeholder={labels.top.search} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
          </div>
          {categories.map((category) => (
            <Panel key={category || '_'} title={category || t.unsectioned}>
              <ul className="followups">
                {shown
                  .filter((i) => i.category === category)
                  .map((i) => (
                    <li key={i.id} className="followup">
                      <button type="button" className="followup-main library-row" onClick={() => setEditing(i)} disabled={!can('quotations.edit')}>
                        <span className="followup-name">{i.description}</span>
                        <span className="followup-when">
                          {[i.rate ? `${inr2(i.rate)} / ${unitLabel(i.unit)}` : unitLabel(i.unit), `GST ${Number(i.gstRate)}%`, i.hsnSac ? `HSN/SAC ${i.hsnSac}` : null].filter(Boolean).join(' · ')}
                        </span>
                      </button>
                    </li>
                  ))}
              </ul>
            </Panel>
          ))}
        </div>
      )}
      {editing && <LibraryItemModal item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function LibraryItemModal({ item, onClose }: { item: LibraryItem | null; onClose: () => void }) {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const options = useQuoteOptions().data;
  const rates = options?.gstRates ?? [0, 5, 18, 40];
  const [v, setV] = useState({
    category: item?.category ?? '',
    description: item?.description ?? '',
    hsnSac: item?.hsnSac ?? '',
    unit: item?.unit ?? 'nos',
    rate: item?.rate ? String(item.rate) : '',
    gstRate: String(item ? Number(item.gstRate) : rates.includes(18) ? 18 : rates[0]),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);
  const rateOptions = [...new Set([...rates, Number(v.gstRate)])].sort((a, b) => a - b).map((r) => ({ key: String(r), label: `${r}%` }));

  const save = async () => {
    setErrors({});
    setError(null);
    try {
      const json = { ...v, hsnSac: v.hsnSac || null, rate: Number(v.rate.replace(/,/g, '')) || 0, gstRate: Number(v.gstRate) };
      if (item) await api(`/api/quote-items/${item.id}`, { method: 'PATCH', json });
      else await api('/api/quote-items', { method: 'POST', json });
      await queryClient.invalidateQueries({ queryKey: ['quote-items'] });
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) setErrors(Object.fromEntries(e.fields.map((x) => [x.path, x.message])));
      setError(e as Error);
    }
  };

  return (
    <ModalDialog onClose={onClose}>
      <ModalHeader>
        <ModalTitle>{item ? t.libraryEdit : t.libraryAdd}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <form
          id="library-form"
          className="form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <ErrorNotice error={error} />
          <TextAreaField id="li-desc" label={t.description} required value={v.description} onChange={(description) => setV({ ...v, description })} error={errors.description} />
          <TextField id="li-cat" label={t.category} value={v.category} onChange={(category) => setV({ ...v, category })} />
          <div className="form-grid form-grid-pair">
            <SelectField id="li-unit" label={t.unit} options={options?.units ?? []} value={v.unit} onChange={(unit) => setV({ ...v, unit: unit ?? 'nos' })} />
            <TextField id="li-rate" label={t.rate} inputMode="decimal" value={v.rate} onChange={(rate) => setV({ ...v, rate })} error={errors.rate} />
            <SelectField id="li-gst" label={t.gst} options={rateOptions} value={v.gstRate} onChange={(gstRate) => setV({ ...v, gstRate: gstRate ?? '18' })} />
            <TextField id="li-hsn" label={t.hsn} value={v.hsnSac} onChange={(hsnSac) => setV({ ...v, hsnSac })} />
          </div>
        </form>
      </ModalBody>
      <ModalFooter>
        {item && can('quotations.delete') && (
          <Button
            appearance="subtle"
            onClick={async () => {
              await api(`/api/quote-items/${item.id}`, { method: 'DELETE' });
              await queryClient.invalidateQueries({ queryKey: ['quote-items'] });
              onClose();
            }}
          >
            {labels.common.delete}
          </Button>
        )}
        <Button appearance="subtle" onClick={onClose}>{labels.common.cancel}</Button>
        <Button type="submit" form="library-form" appearance="primary">{labels.common.save}</Button>
      </ModalFooter>
    </ModalDialog>
  );
}
