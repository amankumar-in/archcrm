import { z } from 'zod';

/** A webhook may only go to a public https address, never to this server or a private network. */
export const publicUrl = z
  .string()
  .trim()
  .url('Enter the web address.')
  .refine((u) => {
    try {
      const h = new URL(u);
      if (h.protocol !== 'https:') return false;
      const host = h.hostname.toLowerCase();
      return !(host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal') || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(host) || host === '[::1]' || /^\[?(fc|fd|fe80)/i.test(host));
    } catch {
      return false;
    }
  }, 'Use a public https address.');
