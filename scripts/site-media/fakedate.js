// Website capture only: the page's clock reads as FAKE_NOW (moving forward normally), to match the demo API.
(() => {
  const target = Date.parse('__FAKE_NOW__'); if (Number.isNaN(target)) return;
  const RealDate = Date; const shift = target - RealDate.now();
  function FakeDate(...a) {
    if (!new.target) return new RealDate(RealDate.now() + shift).toString();
    return a.length ? new RealDate(...a) : new RealDate(RealDate.now() + shift);
  }
  FakeDate.prototype = RealDate.prototype;
  FakeDate.now = () => RealDate.now() + shift;
  FakeDate.parse = RealDate.parse; FakeDate.UTC = RealDate.UTC;
  window.Date = FakeDate;
})();
