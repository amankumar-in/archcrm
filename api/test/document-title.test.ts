import { describe, expect, it } from 'vitest';
import { documentTitle } from '../src/modules/document-title.js';

const at = new Date('2026-12-30T08:00:00Z');

describe('the name a file gets', () => {
  it('replaces names no one chose with what the file is', () => {
    for (const n of ['9673cab3a39e69e6cee7777e1f3154f2', 'IMG_2041.jpg', 'WhatsApp Image 2026-12-30 at 11.02', '20261230_110200', '3f2b8c1e-9a4d-4f6b-8c2a-1d5e7f9a0b3c']) {
      expect(documentTitle(n, 'site_photo', at)).toBe('Site photo, 30 Dec');
    }
  });
  it('keeps names someone chose', () => {
    for (const n of ['Kitchen elevation R1', 'Plan 2', 'photo wall ideas', 'TV unit 3BHK']) expect(documentTitle(n, 'drawing', at)).toBe(n);
  });
});
