import { useEffect, useRef, useState, type ReactNode } from 'react';
import { homePhones, homePhotos, homeScreens, tour, type HomeScreen } from './content';

const base = '/site/home';

const photoFile = {
  room: 'room',
  measure: 'measure',
  siteTeam: 'site-team',
  sanding: 'sanding',
  carpenter: 'carpenter',
  drawings: 'drawings',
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
      src={`${base}/${f}-${largest}.webp`}
      srcSet={widths.map((w) => `${base}/${f}-${w}.webp ${w}w`).join(', ')}
      sizes={sizes}
      alt={homePhotos[name].alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}

const phoneFile = {
  pipeline: 'pipeline',
  project: 'project',
  visit: 'visit',
  clientQuote: 'client-quote',
  clientDrawing: 'client-drawing',
} as const;

/** A phone screenshot of the real app in a phone frame. `short` is the client's view, cropped to its top. */
export function HomePhone({ name, className, eager, short }: { name: keyof typeof homePhones; className?: string; eager?: boolean; short?: boolean }) {
  const f = phoneFile[name];
  const cls = ['home-phone', short && 'is-short', className].filter(Boolean).join(' ');
  return (
    <figure className={cls}>
      <img
        src={`${base}/phone-${f}-780.webp`}
        srcSet={`${base}/phone-${f}-390.webp 390w, ${base}/phone-${f}-780.webp 780w`}
        sizes="(width >= 64rem) 20rem, 16rem"
        alt={homePhones[name]}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
    </figure>
  );
}

/** A desktop screenshot of the real app. */
function HomeScreenShot({ name, eager }: { name: HomeScreen; eager?: boolean }) {
  return (
    <img
      src={`${base}/screen-${name}-1440.webp`}
      srcSet={`${base}/screen-${name}-1440.webp 1440w, ${base}/screen-${name}-2880.webp 2880w`}
      sizes="(width >= 76rem) 54rem, (width >= 64rem) 70vw, 100vw"
      alt={homeScreens[name]}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fades a block up once, the first time it scrolls into view. Static when the visitor prefers less motion. */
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
      { rootMargin: '0px 0px -10% 0px' },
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
 * The office, in the real app: a launcher of modules beside the screen that is open, walking itself
 * through each one while it is on screen. Hovering, focusing or choosing a module stops the walk.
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
      <div id="home-tour-panel" role="tabpanel" aria-labelledby={`tour-${slide.key}`} className="home-tour-panel">
        <div className="home-tour-screen">
          {tour.map((t, i) => (
            <div key={t.key} className={i === index ? 'home-tour-slide is-on' : 'home-tour-slide'} aria-hidden={i !== index}>
              <HomeScreenShot name={t.screen} eager={i === 0} />
            </div>
          ))}
        </div>
        <div className="home-tour-caption" aria-live="polite">
          {slide.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      </div>
    </div>
  );
}
