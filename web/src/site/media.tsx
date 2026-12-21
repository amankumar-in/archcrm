import { useState } from 'react';
import { photos, screens, type PhotoKey, type ScreenKey } from './content';

const base = '/site';

/** A licensed photo, served as WebP at two widths. */
export function Photo({ name, className, sizes = '(width >= 64rem) 50vw, 100vw', eager }: { name: PhotoKey; className?: string; sizes?: string; eager?: boolean }) {
  const p = photos[name];
  return (
    <img
      className={className}
      src={`${base}/photos/${p.file}-1600.webp?v=${__SITE_V__}`}
      srcSet={`${base}/photos/${p.file}-800.webp?v=${__SITE_V__} 800w, ${base}/photos/${p.file}-1600.webp?v=${__SITE_V__} 1600w`}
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
        src={`${base}/screens/${s.file}-1440.webp?v=${__SITE_V__}`}
        srcSet={narrow ? `${base}/screens/${s.file}-1440.webp?v=${__SITE_V__} 1x, ${base}/screens/${s.file}-2400.webp?v=${__SITE_V__} 2x` : `${base}/screens/${s.file}-1440.webp?v=${__SITE_V__} 1440w, ${base}/screens/${s.file}-2400.webp?v=${__SITE_V__} 2400w`}
        sizes={narrow ? undefined : '(width >= 75rem) 70rem, 100vw'}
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
        src={`${base}/screens/${s.file}-phone-780.webp?v=${__SITE_V__}`}
        srcSet={`${base}/screens/${s.file}-phone-390.webp?v=${__SITE_V__} 390w, ${base}/screens/${s.file}-phone-780.webp?v=${__SITE_V__} 780w`}
        sizes="16rem"
        alt={`${s.alt}, on a phone`}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
    </figure>
  );
}

/**
 * The narrated product tour, recorded from the real app, with captions burned in and as a track.
 * Loads nothing until the visitor presses play.
 */
export function TourVideo() {
  const [playing, setPlaying] = useState(false);
  if (playing) {
    return (
      <div className="site-video">
        <video controls autoPlay playsInline preload="auto" poster={`${base}/tour-poster.webp?v=${__SITE_V__}`}>
          <source src={`${base}/archcrm-tour.mp4?v=${__SITE_V__}`} type="video/mp4" />
          <track kind="captions" src={`${base}/archcrm-tour.en.vtt?v=${__SITE_V__}`} srcLang="en" label="English" />
        </video>
      </div>
    );
  }
  return (
    <div className="site-video">
      <img src={`${base}/tour-poster.webp?v=${__SITE_V__}`} alt="" loading="lazy" decoding="async" />
      <button type="button" className="site-video-play" aria-label="Play the product tour" onClick={() => setPlaying(true)}>
        <span className="site-video-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      </button>
    </div>
  );
}
