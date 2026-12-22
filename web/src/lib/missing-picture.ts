/** A picture whose file cannot be read shows a plain "no picture" tile, never the browser's broken-image mark. */
const TILE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="#808a99" stroke-width="2"><rect x="10" y="12" width="28" height="24" rx="3"/><path d="M14 31l7-7 5 5 3-3 5 5M9 9l30 30"/></svg>')}`;

export function watchMissingPictures() {
  // Image errors do not bubble, so this listens on the way down.
  window.addEventListener(
    'error',
    (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || img.src === TILE) return;
      img.src = TILE;
      img.classList.add('is-missing');
    },
    true,
  );
}
