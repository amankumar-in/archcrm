import { useEffect } from 'react';
import { SITE_URL } from '../config';

const ORIGIN = SITE_URL;

function setMeta(selector: string, attr: 'name' | 'property', key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = value;
}

/**
 * Sets the browser tab title, search description and share details for a public page.
 * index.html carries the same tags for link previews, which do not run JavaScript.
 */
export function usePageMeta(title: string, description: string, path: string) {
  useEffect(() => {
    const previous = document.title;
    const full = title.includes('ArchCRM') ? title : `${title} | ArchCRM`;
    document.title = full;
    setMeta('meta[name="description"]', 'name', 'description', description);
    setMeta('meta[property="og:title"]', 'property', 'og:title', full);
    setMeta('meta[property="og:description"]', 'property', 'og:description', description);
    setMeta('meta[property="og:url"]', 'property', 'og:url', ORIGIN + path);
    const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = ORIGIN + path;
    return () => {
      document.title = previous;
    };
  }, [title, description, path]);
}
