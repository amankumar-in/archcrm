// Local demo only: run the API as if it were FAKE_NOW (ISO), so demo data can use daytime times.
const target = Date.parse(process.env.FAKE_NOW);
if (!Number.isNaN(target)) {
  const RealDate = Date; const shift = target - RealDate.now();
  class FakeDate extends RealDate { constructor(...a) { if (a.length === 0) super(RealDate.now() + shift); else super(...a); } static now() { return RealDate.now() + shift; } }
  globalThis.Date = FakeDate;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (url, ...rest) => (String(url).includes('cloudflare.com/cdn-cgi/trace') ? Promise.reject(new Error('clock sync off in demo')) : realFetch(url, ...rest));
}
