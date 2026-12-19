import { photos, screens, type PhotoKey, type ScreenKey } from './content';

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
        srcSet={narrow ? `${base}/screens/${s.file}-1440.webp 1x, ${base}/screens/${s.file}-2400.webp 2x` : `${base}/screens/${s.file}-1440.webp 1440w, ${base}/screens/${s.file}-2400.webp 2400w`}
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
