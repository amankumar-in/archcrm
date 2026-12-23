// What every purchase screen shares: one header with the same tabs in the same place, the rows a phone shows instead of
// a table, the day something happened, and a line of figures.
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { DayPick } from '../../components/DayPick';
import { PageHeader } from '../../components/common';
import { MoreActions } from '../../components/Record';
import { ViewPicker } from '../../components/ViewPicker';
import { Picks } from '../../ui/Picks';
import { Tabs } from '../../ui/Tabs';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { addDays, nowIst } from './pickers';

const t = labels.pay;

export type PurchaseArea = keyof typeof t.tabs;
const areaPath: Record<PurchaseArea, string> = { orders: '/app/purchase', bills: '/app/purchase/bills', payments: '/app/purchase/payments', expenses: '/app/purchase/expenses', vendors: '/app/purchase/vendors', rates: '/app/purchase/rates', stock: '/app/purchase/stock' };
const subPath = { bills: '/app/purchase/bills', ageing: '/app/purchase/ageing', commissions: '/app/purchase/commissions', payments: '/app/purchase/payments', credits: '/app/purchase/credits' };

/** The Payments tab holds two lists; one dropdown in the list's toolbar says which. */
export function PaymentsViews({ active }: { active: 'payments' | 'credits' }) {
  const navigate = useNavigate();
  return <ViewPicker label={t.tabs.payments} views={(['payments', 'credits'] as const).map((key) => ({ key, label: t.sub[key] }))} active={active} onChange={(k) => navigate(subPath[k as 'payments' | 'credits'])} />;
}

/** The header of every purchase list: the title, this screen's buttons and the tabs. */
export function PurchaseHead({ area, view, actions, extra = [] }: { area: PurchaseArea; /** A view reached from another tab's list (by vendor, advances) or from More (commission). */ view?: keyof typeof subPath; actions?: ReactNode; /** More of this screen's buttons, kept in the menu where a phone has no room. */ extra?: Array<{ label: string; onClick: () => void }> }) {
  const { can } = useSession();
  const navigate = useNavigate();
  // What is used every day has a tab. Rates, warehouse and commission are under More, and show as a tab while open.
  // Site staff see orders, their own expenses and the warehouse.
  const office = can('costs.view');
  const keys: PurchaseArea[] = office ? ['orders', 'bills', 'payments', 'expenses', 'vendors'] : ['orders', 'expenses', 'stock'];
  if (!keys.includes(area)) keys.push(area);
  // Commission is its own place, so it is the tab that is underlined, not Bills.
  const current = view === 'commissions' ? 'commissions' : area;
  const tabs: Array<{ key: string; label: string }> = keys.map((key) => ({ key, label: t.tabs[key] }));
  if (view === 'commissions') tabs.push({ key: 'commissions', label: t.sub.commissions });
  const more = office
    ? (['rates', 'stock', 'commissions'] as const).map((key) => ({ label: key === 'commissions' ? t.sub.commissions : t.tabs[key], onClick: () => navigate(key === 'commissions' ? subPath.commissions : areaPath[key]) }))
    : [];
  return (
    <>
      <PageHeader title={labels.purchase.module} actions={<>{actions}{more.length + extra.length > 0 && <MoreActions label={t.moreAreas} items={[...extra, ...more]} />}</>} />
      <Tabs label={labels.purchase.module} value={current} onChange={(k) => navigate(k === 'commissions' ? subPath.commissions : areaPath[k as PurchaseArea])} tabs={tabs} />
    </>
  );
}

export interface PhoneRow {
  key: string;
  to?: string;
  onClick?: () => void;
  title: ReactNode;
  meta: Array<string | null | undefined | false>;
  amount?: ReactNode;
  tag?: ReactNode;
}

/** A list on a phone: a name, a quiet line under it, the amount and the state at the end. The whole row opens. */
export function PhoneRows({ rows }: { rows: PhoneRow[] }) {
  return (
    <ul className="doc-list phone-rows">
      {rows.map((r) => {
        const inner = (
          <>
            <span className="doc-main">
              <span className="doc-title">{r.title}</span>
              <span className="doc-meta">{r.meta.filter(Boolean).join(' · ')}</span>
            </span>
            {(r.amount || r.tag) && (
              <span className="phone-row-end">
                {r.amount && <span className="strong">{r.amount}</span>}
                {r.tag}
              </span>
            )}
          </>
        );
        return (
          <li key={r.key}>
            {r.to ? <Link to={r.to} className="doc-row">{inner}</Link> : r.onClick ? <button type="button" className="doc-row phone-row-press" onClick={r.onClick}>{inner}</button> : <div className="doc-row">{inner}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/** When money or material moved: today or yesterday in one press, any other day from the calendar. */
export function DayChoice({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (day: string) => void }) {
  const today = nowIst();
  const yesterday = addDays(today, -1);
  return (
    <div className="field">
      <span className="field-legend">{label}</span>
      <span className="line-picks">
        <Picks label={label} value={value} onChange={onChange} options={[{ key: today, label: t.today }, { key: yesterday, label: t.yesterday }]} />
        <DayPick id={id} label={label} empty={t.pickDate} value={value === today || value === yesterday ? '' : value} onChange={onChange} />
      </span>
    </div>
  );
}

/** A line of totals above a list. One that can be pressed shows what it is made of. A nil total is left out. */
export function Figures({ items }: { items: Array<{ label: string; value: string; late?: boolean; hide?: boolean; onClick?: () => void }> }) {
  return (
    <p className="purchase-figures">
      {items
        .filter((x) => !x.hide)
        .map((x) => {
          const value = <strong className={x.late ? 'text-danger' : undefined}>{x.value}</strong>;
          return x.onClick ? (
            <button key={x.label} type="button" className="purchase-figure" onClick={x.onClick}>
              <span className="lk">{x.label}</span> {value}
            </button>
          ) : (
            <span key={x.label}>
              <span className="muted">{x.label}</span> {value}
            </span>
          );
        })}
    </p>
  );
}
