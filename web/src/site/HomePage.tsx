import CalendarIcon from '@atlaskit/icon/core/calendar';
import CameraIcon from '@atlaskit/icon/core/camera';
import CashIcon from '@atlaskit/icon/core/cash';
import ChatIcon from '@atlaskit/icon/core/chat-widget';
import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import ClipboardIcon from '@atlaskit/icon/core/clipboard';
import BoardIcon from '@atlaskit/icon/core/board';
import EmailIcon from '@atlaskit/icon/core/email';
import FileIcon from '@atlaskit/icon/core/file';
import FolderIcon from '@atlaskit/icon/core/folder-closed';
import ImageIcon from '@atlaskit/icon/core/image';
import LocationIcon from '@atlaskit/icon/core/location';
import PageIcon from '@atlaskit/icon/core/page';
import PenIcon from '@atlaskit/icon/core/pen';
import PersonAddIcon from '@atlaskit/icon/core/person-add';
import PhoneIcon from '@atlaskit/icon/core/phone';
import ProjectIcon from '@atlaskit/icon/core/project';
import TableIcon from '@atlaskit/icon/core/table';
import ToolsIcon from '@atlaskit/icon/core/tools';
import { Link } from 'react-router';
import { home, homeSections, inr, modules, plans, pricing, site, tour } from './content';
import { HomePhone, HomePhoto, ProductTour, Reveal } from './home-media';
import { usePageMeta } from './meta';

const bandIcons = {
  lead: PersonAddIcon,
  visit: LocationIcon,
  pipeline: BoardIcon,
  quotation: PageIcon,
  approval: CheckCircleIcon,
  project: ProjectIcon,
  purchase: ToolsIcon,
  calendar: CalendarIcon,
} as const;

/** Where each band cell goes: its tour slide, or the chapter that covers it. */
const bandTarget = (key: string) => (tour.some((t) => t.key === key) ? `#tour-${key}` : key === 'visits' ? '#site' : '#approvals');

/** The scattered tools a firm runs on before ArchCRM: notebooks, sheets, chats, photos, files. Decorative. */
const scattered = [PhoneIcon, TableIcon, ChatIcon, ImageIcon, EmailIcon, FileIcon, CalendarIcon, FolderIcon, CameraIcon, PenIcon, ClipboardIcon, CashIcon];

/**
 * The homepage tells one project's life, top to bottom: the room it ends in, the problem, the office
 * (a tour of the real app), the site visit, the client's approval, the work on site, where enquiries come
 * from, and plans. Grounds are chosen per chapter, not alternated: paper, ink for the problem, brand blue
 * for the client, paper again for the work.
 */
export function HomePage() {
  usePageMeta(site.heroTitle, site.heroBody, '/');
  const visit = homeSections[2]!;
  const approvals = homeSections[4]!;
  const reports = modules[5]!;
  return (
    <>
      <section className="home-hero">
        <div className="home-hero-stage">
          <HomePhoto name="room" widths={[1280, 1920, 2800]} sizes="100vw" className="home-hero-photo" eager />
          <div className="home-hero-wash" aria-hidden="true" />
          <div className="site-container home-hero-inner">
            <div className="home-hero-text">
              <h1 className="home-hero-title">{site.heroTitle}</h1>
              <p className="home-hero-lead">{site.heroBody}</p>
              <div className="site-cta-row">
                <Link to="/signup" className="site-btn site-btn-primary site-btn-lg">{site.startTrial}</Link>
                <Link to="/demo" className="site-btn site-btn-lg home-btn-on-photo">{site.requestDemo}</Link>
              </div>
            </div>
            <HomePhone name="pipeline" className="home-hero-phone" eager />
          </div>
        </div>
        <ul className="home-band" aria-label="What ArchCRM covers">
          {home.band.map((b) => {
            const Icon = bandIcons[b.icon as keyof typeof bandIcons];
            return (
              <li key={b.key} className="home-band-cell">
                <a href={bandTarget(b.key)} className="home-band-link">
                  <Icon label="" color="currentColor" />
                  <span>{b.label}</span>
                </a>
              </li>
            );
          })}
        </ul>
        <div className="home-plate">
          <p className="site-container">{home.plate}</p>
        </div>
      </section>

      <section className="home-ink">
        <ul className="home-drift" aria-hidden="true">
          {scattered.map((Icon, i) => (
            <li key={i} className={`home-drift-mark home-drift-${i}`}>
              <Icon label="" color="currentColor" />
            </li>
          ))}
        </ul>
        <Reveal className="site-container home-ink-inner">
          <h2 className="home-h2 home-ink-title">{home.hardTitle}</h2>
          <p className="home-ink-body">{home.hardBody}</p>
        </Reveal>
      </section>

      <section className="home-chapter home-rule-accent" id="tour">
        <div className="site-container">
          <Reveal className="home-head">
            <h2 className="home-h2">{home.tourTitle}</h2>
            <Link to="/features" className="site-btn site-btn-lg">{site.nav.product}</Link>
          </Reveal>
          <ProductTour />
        </div>
      </section>

      <section className="home-chapter home-ground-surface" id="site">
        <div className="site-container home-site">
          <Reveal className="home-site-media">
            <HomePhoto name="measure" widths={[800, 1400]} sizes="(width >= 64rem) 32rem, 100vw" className="home-site-photo" />
            <HomePhone name="visit" className="home-site-phone" />
          </Reveal>
          <Reveal className="home-site-text">
            <h2 className="home-h2">{visit.title}</h2>
            <p className="home-lede">{visit.body}</p>
          </Reveal>
        </div>
      </section>

      <section className="home-chapter home-ground-brand" id="approvals">
        <div className="site-container home-approvals">
          <Reveal className="home-approvals-text">
            <h2 className="home-h2">{approvals.title}</h2>
            <p className="home-lede">{approvals.body}</p>
          </Reveal>
          <Reveal className="home-approvals-phones">
            <HomePhone name="clientDrawing" className="home-client-phone" short />
            <HomePhone name="clientQuote" className="home-client-phone" short />
          </Reveal>
        </div>
      </section>

      <section className="home-chapter" id="work">
        <div className="site-container">
          <Reveal className="home-head home-head-stack">
            <h2 className="home-h2">{reports.lines[1]}</h2>
            <p className="home-lede">{reports.lines[2]}</p>
          </Reveal>
          <ul className="home-bento">
            <li className="home-bento-main">
              <HomePhoto name="siteTeam" widths={[800, 1600, 2400]} sizes="(width >= 48rem) 50vw, 100vw" className="home-bento-photo" />
              <HomePhone name="project" className="home-bento-phone" />
            </li>
            <li>
              <HomePhoto name="sanding" widths={[800, 1400]} sizes="(width >= 48rem) 25vw, 50vw" className="home-bento-photo" />
            </li>
            <li>
              <HomePhoto name="drawings" widths={[800, 1600]} sizes="(width >= 48rem) 25vw, 50vw" className="home-bento-photo" />
            </li>
            <li className="home-bento-wide">
              <HomePhoto name="carpenter" widths={[800, 1400]} sizes="(width >= 48rem) 50vw, 100vw" className="home-bento-photo home-bento-photo-top" />
            </li>
          </ul>
        </div>
      </section>

      <section className="home-chapter home-rule-hairline">
        <div className="site-container home-sources">
          <Reveal>
            <h2 className="home-h2">{home.sourcesTitle}</h2>
          </Reveal>
          <ul className="home-sources-grid">
            {home.sources.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="home-chapter home-ground-surface">
        <div className="site-container">
          <Reveal className="home-head">
            <h2 className="home-h2">{pricing.title}</h2>
            <Link to="/pricing" className="site-text-link home-head-link">{pricing.intro}</Link>
          </Reveal>
          <ul className="home-plans">
            {plans.map((p) => (
              <li key={p.key}>
                <Link to={`/pricing#${p.key}`} className="home-plan">
                  <span className="home-plan-name">{p.name}</span>
                  <span className="home-plan-line">{p.line}</span>
                  <span className="home-plan-price">{`${inr(p.yearly)}*`}</span>
                  <span className="home-plan-unit">{pricing.priceUnit}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="home-plans-foot">
            <span>{pricing.trial}</span>
            <span>{pricing.tax}</span>
          </p>
        </div>
      </section>

      <section className="home-close">
        <div className="site-container home-close-inner">
          <h2 className="home-h2 home-close-title">{site.ready}</h2>
          <div className="site-cta-row">
            <Link to="/signup" className="site-btn site-btn-inverse site-btn-lg">{site.startTrial}</Link>
            <Link to="/demo" className="site-btn site-btn-outline-inverse site-btn-lg">{site.requestDemo}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
