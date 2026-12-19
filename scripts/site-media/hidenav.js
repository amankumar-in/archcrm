// Website capture only: hide menu links to modules that are not built yet, so screenshots show only what works.
(() => {
  const unbuilt = ['/app/contacts', '/app/quotations', '/app/projects', '/app/calendar', '/app/documents', '/app/purchase', '/app/invoices', '/app/reports'];
  const run = () => {
    document.querySelectorAll('a[href]').forEach((a) => { const h = a.getAttribute('href'); if (unbuilt.some((u) => h === u || h.startsWith(u + '/'))) { const item = (a.parentElement && a.parentElement.parentElement) || a; item.style.display = 'none'; } });
    document.querySelectorAll('nav *').forEach((el) => { if (el.children.length === 0 && el.textContent.trim() === 'Finance') { (el.closest('[role=group]') || el.parentElement).style.display = 'none'; el.style.display = 'none'; } });
  };
  new MutationObserver(run).observe(document, { childList: true, subtree: true });
  addEventListener('DOMContentLoaded', run);
})();
