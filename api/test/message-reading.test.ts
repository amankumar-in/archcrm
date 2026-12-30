import { describe, expect, it } from 'vitest';
import { readMessage } from '../src/modules/message-reading.js';

describe('what is read from a first message', () => {
  it('takes size, budget and city where they are clear', () => {
    expect(readMessage('Hi, need interiors for my 3 BHK in Pune, budget around 10-15 lakh')).toEqual({ configuration: '3bhk', budget: '10_20l', city: 'Pune' });
    expect(readMessage('2bhk at Navi Mumbai. 1.2 Cr villa? no, flat')).toEqual({ configuration: '2bhk', budget: '1_2cr', city: 'Navi Mumbai' });
    expect(readMessage('Bangalore, 1 RK')).toEqual({ configuration: '1rk', budget: null, city: 'Bengaluru' });
  });
  it('leaves what is unsaid or said two ways', () => {
    expect(readMessage('Please call me')).toEqual({ configuration: null, budget: null, city: null });
    expect(readMessage('2BHK or 3BHK, Pune or Mumbai, 8 lakh or 20 lakh')).toEqual({ configuration: null, budget: null, city: null });
  });
});
