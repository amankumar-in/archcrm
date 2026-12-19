import { useState } from 'react';
import { photos, screens, site, type PhotoKey, type ScreenKey } from './content';

const base = '/site';

/** A licensed photo, served as WebP at two widths. */
export function Photo({ name, className, sizes = '(width >= 64rem) 50vw, 100vw', eager }: { name: PhotoKey; className?: string; sizes?: string; eager?: boolean }) {
  const p = photos[name];
  return (
    <img
      className={className}
      src={`${base}/photos/${p.file}-1600.webp`}
      srcSet={`${base}/photos/${p.file}-800.webp 800w, ${base}/photos/${p.file}-1600.webp 1600w`}
      sizes={sizes}
      alt={p.alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}

/** A desktop screenshot of the real app inside a simple browser frame. */
export function BrowserShot({ name, className, eager, narrow }: { name: ScreenKey; className?: string; eager?: boolean; narrow?: boolean }) {
  const s = screens[name];
  const cls = ['site-browser', narrow && 'is-narrow', className].filter(Boolean).join(' ');
  return (
    <figure className={cls}>
      <div className="site-browser-bar" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <img
        src={`${base}/screens/${s.file}-1440.webp`}
        srcSet={narrow ? `${base}/screens/${s.file}-1440.webp 512w, ${base}/screens/${s.file}-2400.webp 1024w` : `${base}/screens/${s.file}-1440.webp 1440w, ${base}/screens/${s.file}-2400.webp 2400w`}
        sizes={narrow ? '30rem' : '(width >= 75rem) 70rem, 100vw'}
        alt={s.alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
    </figure>
  );
}

/** A phone screenshot of the real app inside a phone frame. */
export function PhoneShot({ name, className, eager }: { name: ScreenKey; className?: string; eager?: boolean }) {
  const s = screens[name];
  return (
    <figure className={className ? `site-phone ${className}` : 'site-phone'}>
      <img
        src={`${base}/screens/${s.file}-phone-780.webp`}
        srcSet={`${base}/screens/${s.file}-phone-390.webp 390w, ${base}/screens/${s.file}-phone-780.webp 780w`}
        sizes="16rem"
        alt={`${s.alt}, on a phone`}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
    </figure>
  );
}

/**
 * The narrated product tour, recorded from the real app.
 * Loads nothing until the visitor presses play, so the page stays fast on mobile data.
 */
export function TourVideo() {
  const [playing, setPlaying] = useState(false);
  if (playing) {
    return (
      <div className="site-video">
        <video controls autoPlay playsInline preload="auto" poster={`${base}/tour-poster.webp`}>
          <source src={`${base}/archcrm-tour.mp4`} type="video/mp4" />
          <track kind="captions" src={`${base}/archcrm-tour.en.vtt`} srcLang="en" label="English" default />
        </video>
      </div>
    );
  }
  return (
    <div className="site-video">
      <img src={`${base}/tour-poster.webp`} alt="" loading="lazy" decoding="async" />
      <button type="button" className="site-video-play" onClick={() => setPlaying(true)}>
        <span className="site-video-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
        <span>{site.watchTour}</span>
      </button>
    </div>
  );
}
