import EmailIcon from '@atlaskit/icon/core/email';
import GlobeIcon from '@atlaskit/icon/core/globe';
import LinkIcon from '@atlaskit/icon/core/link';
import { brandIcons } from './brand-icons';
import { leadSources, metaNote } from './content';

const glyphs = { web: GlobeIcon, api: LinkIcon, email: EmailIcon } as const;

/** The lead sources as an integrations grid: each source's mark, its name and how it connects. */
export function LeadSourceGrid() {
  return (
    <>
      <ul className="home-sources">
        {leadSources.map((s) => {
          const Glyph = s.glyph ? glyphs[s.glyph] : null;
          const brand = s.icon ? brandIcons[s.icon] : null;
          return (
            <li key={s.name} className="home-source">
              <span className={s.logo?.wordmark ? 'home-source-mark is-wordmark' : 'home-source-mark'} aria-hidden="true">
                {brand ? (
                  <svg viewBox="0 0 24 24" focusable="false">
                    <path d={brand.path} fill={brand.hex} />
                  </svg>
                ) : Glyph ? (
                  <Glyph label="" color="currentColor" />
                ) : (
                  s.logo && <img src={`/site/home/logos/${s.logo.file}?v=${__SITE_V__}`} width={s.logo.w} height={s.logo.h} alt="" loading="lazy" decoding="async" />
                )}
              </span>
              {/* A wordmark already says the name; the name is kept for screen readers only. */}
              <span className={s.logo?.wordmark ? 'visually-hidden' : 'home-source-name'}>
                {s.name}
                {s.meta && '*'}
              </span>
              <span className="home-source-how">{s.how}</span>
            </li>
          );
        })}
      </ul>
      <p className="home-sources-note">{metaNote}</p>
    </>
  );
}
