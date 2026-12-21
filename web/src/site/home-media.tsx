import { useEffect, useRef, useState, type ReactNode } from 'react';
import { homeCrops, homePhotos, homeScreens, tour, type HomeScreen } from './content';

const base = '/site/home';
/** Appended to every image URL so a new build shows new pictures at once. */
const v = `?v=${__SITE_V__}`;

const photoFile = {
  room: 'room',
  measure: 'measure',
  siteTeam: 'site-team',
  sanding: 'sanding',
  carpenter: 'carpenter',
  drawings: 'drawings',
  kitchenPrep: 'kitchen-prep',
  ceilingFraming: 'ceiling-framing',
  ceilingSanding: 'ceiling-sanding',
} as const;

/** A licensed photo for the homepage, as WebP at the widths it was exported in. */
export function HomePhoto({
  name,
  widths,
  sizes,
  className,
  eager,
}: {
  name: keyof typeof homePhotos;
  widths: number[];
  sizes: string;
  className?: string;
  eager?: boolean;
}) {
  const f = photoFile[name];
  const largest = widths[widths.length - 1]!;
  return (
    <img
      className={className}
      src={`${base}/${f}-${largest}.webp${v}`}
      srcSet={widths.map((w) => `${base}/${f}-${w}.webp${v} ${w}w`).join(', ')}
      sizes={sizes}
      alt={homePhotos[name].alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}

/**
 * A cropped piece of the real app, shown at the size it was captured so its text stays readable, on a
 * card with a hairline and a soft shadow, the way HubSpot and Atlassian show product UI. No device frame.
 */
export function UiCard({ name, className, eager }: { name: keyof typeof homeCrops; className?: string; eager?: boolean }) {
  const c: { file: string; w: number; h: number; alt: string; phone?: { w: number; h: number } } = homeCrops[name];
  const img = (
    <img
      src={`${base}/ui-${c.file}-1x.webp${v}`}
      srcSet={`${base}/ui-${c.file}-1x.webp${v} 1x, ${base}/ui-${c.file}-2x.webp${v} 2x`}
      width={c.w}
      height={c.h}
      alt={c.alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
  return (
    <figure className={className ? `home-ui ${className}` : 'home-ui'}>
      {c.phone ? (
        // Phones get the same screen captured on a phone, so it fits without shrinking or cutting off.
        <picture>
          <source media="(width < 48rem)" srcSet={`${base}/ui-${c.file}-phone.webp${v}`} width={c.phone.w} height={c.phone.h} />
          {img}
        </picture>
      ) : (
        img
      )}
    </figure>
  );
}

/** A tour screen: the desktop crop, or on a phone the same module captured on a phone. */
export function HomeScreenShot({ name, eager }: { name: HomeScreen; eager?: boolean }) {
  return (
    <picture>
      <source media="(width < 48rem)" srcSet={`${base}/ui-${name}-phone.webp${v}`} width={780} height={1120} />
      <img
        src={`${base}/ui-${name}-1x.webp${v}`}
        srcSet={`${base}/ui-${name}-1x.webp${v} 1x, ${base}/ui-${name}-2x.webp${v} 2x`}
        width={972}
        height={600}
        alt={homeScreens[name]}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
    </picture>
  );
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Lifts a block into place the first time it scrolls into view. Static when the visitor prefers less motion. */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || !('IntersectionObserver' in window)) {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -5% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={['home-reveal', shown && 'is-shown', className].filter(Boolean).join(' ')}>
      {children}
    </div>
  );
}

const SLIDE_MS = 7000;

/**
 * The office, in the real app: the modules down the left with what the open one does, and its screen on the
 * right, walking itself through each one while it is on screen. Hovering or choosing a module stops the walk.
 * Links of the form #tour-<module> open that slide.
 */
export function ProductTour() {
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [visible, setVisible] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const running = visible && !held && !reducedMotion();

  useEffect(() => {
    const el = root.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((e) => setVisible(e.some((x) => x.isIntersecting)), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!running) return;
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % tour.length), SLIDE_MS);
    return () => window.clearTimeout(t);
  }, [running, index]);

  useEffect(() => {
    const open = () => {
      const key = window.location.hash.replace('#tour-', '');
      const i = tour.findIndex((t) => t.key === key);
      if (i >= 0) {
        setIndex(i);
        setHeld(true);
      }
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);

  const slide = tour[index]!;
  return (
    <div
      ref={root}
      className={['home-tour', running && 'is-running'].filter(Boolean).join(' ')}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
    >
      <div className="home-tour-side">
        <div className="home-tour-tabs" role="tablist" aria-label="Modules">
          {tour.map((t, i) => (
            <button
              key={t.key}
              id={`tour-${t.key}`}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-controls="home-tour-panel"
              className="home-tour-tab"
              onClick={() => {
                setIndex(i);
                setHeld(true);
              }}
            >
              <span>{t.label}</span>
              {i === index && <span key={`${index}-${running}`} className="home-tour-progress" aria-hidden="true" />}
            </button>
          ))}
        </div>
        <div className="home-tour-caption" aria-live="polite">
          {slide.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      </div>
      <div id="home-tour-panel" role="tabpanel" aria-labelledby={`tour-${slide.key}`} className="home-tour-screen">
        {tour.map((t, i) => (
          <div key={t.key} className={i === index ? 'home-tour-slide is-on' : 'home-tour-slide'} aria-hidden={i !== index}>
            <HomeScreenShot name={t.screen} eager={i === 0} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** A module screen on a card, for the product page. */
export function ScreenCard({ name }: { name: HomeScreen }) {
  return (
    <figure className="home-ui">
      <HomeScreenShot name={name} />
    </figure>
  );
}
