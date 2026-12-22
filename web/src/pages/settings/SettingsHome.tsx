import { Link } from 'react-router';
import { PageHeader } from '../../components/common';
import { labels } from '../../labels';
import { BackToSettings as Back, useSettingsPages } from '../../shell/SettingsLayout';
import { useIsMobile } from '../../shell/use-is-mobile';

/** All of Settings on one page, by what you came to change; each line says what is behind it. */
export function SettingsHome() {
  return (
    <>
      <PageHeader title={labels.settings.title} />
      <div className="settings-index">
        {useSettingsPages().map((g) => (
          <section key={g.title}>
            <h2 className="card-title">{g.title}</h2>
            <ul>
              {g.items.map((i) => (
                <li key={i.to}>
                  <Link to={i.to} className="settings-line">
                    <span className="settings-line-title">{i.label}</span>
                    {g.title !== labels.settings.groups.advanced && <span className="t-detail">{i.about}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

/** Beside the page on a computer already; on a phone there is no side list, so it sits above the title. */
export function BackToSettings() {
  return useIsMobile() ? <Back /> : null;
}
