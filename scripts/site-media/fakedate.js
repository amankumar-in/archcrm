// Website capture only: the page's clock reads as FAKE_NOW (moving forward normally), to match the demo API.
(() => {
  const target = Date.parse('__FAKE_NOW__'); if (Number.isNaN(target)) return;
  const RealDate = Date; const shift = target - RealDate.now();
  class FakeDate extends RealDate { constructor(...a) { if (a.length === 0) super(RealDate.now() + shift); else super(...a); } static now() { return RealDate.now() + shift; } }
  window.Date = FakeDate;
})();
