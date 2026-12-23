import Textfield from '@atlaskit/textfield';
import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { Logo } from '../../components/Logo';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';
import { useIsMobile } from '../../shell/use-is-mobile';
import { usePageMeta } from '../../site/meta';
import { BackLink } from '../../ui/BackLink';
import { SearchIcon } from '../../ui/icons';
import { articles, groups, type Article } from './articles';

const t = labels.help;

/** Words between asterisks are buttons and places in ArchCRM, shown in bold as they are on the screen. */
const Rich = ({ text }: { text: string }) => <>{text.split(/\*+/).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))}</>;

const textOf = (a: Article) => [a.title, a.words, a.before, ...a.steps, ...(a.notes ?? [])].join(' ').replaceAll('*', '').toLowerCase();
/** Articles with every word typed, the ones with it in the title first. */
function find(q: string) {
  const words = q.toLowerCase().split(/\s+/).filter((w) => w.length > 1 && !['how', 'to', 'do', 'the', 'an', 'my', 'is', 'in', 'of', 'for'].includes(w));
  if (!words.length) return null;
  const score = (a: Article) => {
    const [title, all] = [`${a.title} ${a.words}`.toLowerCase(), textOf(a)];
    // "invoices" also finds "invoice".
    const has = (where: string, w: string) => where.includes(w) || (w.length > 4 && where.includes(w.replace(/(ing|es|s)$/, '')));
    return words.every((w) => has(all, w)) ? words.filter((w) => has(a.title.toLowerCase(), w)).length * 3 + words.filter((w) => has(title, w)).length + 1 : 0;
  };
  return articles.map((a) => ({ a, n: score(a) })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n).map((x) => x.a);
}

const Item = ({ a, on }: { a: Article; on?: boolean }) => <li><Link to={`/help/${a.key}`} aria-current={on ? 'page' : undefined}>{a.title}</Link></li>;

function Answer({ a }: { a: Article }) {
  const { status } = useSession();
  return (
    <article className="help-article">
      <h1>{a.title}</h1>
      {a.before && <p><Rich text={a.before} /></p>}
      {a.key === 'roles' ? <ul>{a.steps.map((s) => <li key={s}><Rich text={s} /></li>)}</ul> : <ol>{a.steps.map((s) => <li key={s}><Rich text={s} /></li>)}</ol>}
      {a.notes && (
        <div className="help-notes">
          {a.notes.map((n) => <p key={n}><Rich text={n} /></p>)}
        </div>
      )}
      {status === 'ready' && <p><Link className="btn-link btn-link-primary" to={a.open.to}>{t.open(a.open.label)}</Link></p>}
      {a.more && (
        <nav className="help-more" aria-label={t.related}>
          <h2>{t.related}</h2>
          <ul>{a.more.map((k) => articles.find((x) => x.key === k)!).map((x) => <Item key={x.key} a={x} />)}</ul>
        </nav>
      )}
    </article>
  );
}

/**
 * Help: every answer in one list with a search over all of their words. On a computer the list stays beside the answer;
 * on a phone the answer has the screen to itself.
 */
export function HelpPage() {
  const { key } = useParams();
  const navigate = useNavigate();
  const { status } = useSession();
  const isMobile = useIsMobile();
  const [q, setQ] = useState('');
  const found = useMemo(() => find(q), [q]);
  const a = articles.find((x) => x.key === key);
  usePageMeta(a ? a.title : t.title, a ? a.steps.join(' ').replaceAll('*', '').slice(0, 155) : t.about, a ? `/help/${a.key}` : '/help');
  if (key && !a) return <Navigate to="/help" replace />;

  const search = (
    <div className="help-search">
      <Textfield
        aria-label={t.search}
        placeholder={t.search}
        value={q}
        onChange={(e) => setQ(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && found?.[0]) navigate(`/help/${found[0].key}`);
        }}
        elemBeforeInput={<span className="input-icon"><SearchIcon label="" color="currentColor" /></span>}
      />
    </div>
  );
  const list = found ? (
    found.length ? <ul>{found.map((x) => <Item key={x.key} a={x} on={x.key === key} />)}</ul> : <p>{t.none} <Link to="/contact">{t.contact}</Link></p>
  ) : (
    <div className="help-groups">
      {groups.map((g) => (
        <section key={g.key}>
          <h2>{g.title}</h2>
          <ul>{articles.filter((x) => x.group === g.key).map((x) => <Item key={x.key} a={x} on={x.key === key} />)}</ul>
        </section>
      ))}
    </div>
  );
  return (
    <div className="help-page">
      <header className="help-top">
        <Link to={status === 'ready' ? '/app' : '/'} aria-label={labels.appName}><Logo /></Link>
        <span className="help-links">
          {status === 'ready' && <Link className="help-contact" to="/app">{t.backToApp}</Link>}
          <Link className="help-contact" to="/contact">{t.contact}</Link>
        </span>
      </header>
      <main className={a ? 'help-body has-article' : 'help-body'}>
        {isMobile && a ? (
          <>
            <BackLink to="/help">{t.title}</BackLink>
            <Answer key={a.key} a={a} />
          </>
        ) : (
          <>
            <div className="help-list">
              {a ? <Link className="help-home" to="/help">{t.title}</Link> : <h1>{t.title}</h1>}
              {search}
              {list}
            </div>
            {a && <Answer key={a.key} a={a} />}
          </>
        )}
      </main>
    </div>
  );
}
