
addEventListener('DOMContentLoaded', () => {
  const c = document.createElement('div');
  c.id='__cur';
  c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l16 10-7 1.5L9.5 21z" fill="#172B4D" stroke="#fff" stroke-width="1.5"/></svg>';
  Object.assign(c.style,{position:'fixed',left:'0',top:'0',zIndex:2147483647,pointerEvents:'none',transform:'translate(-3px,-2px)',transition:'none'});
  document.body.appendChild(c);
  const r = document.createElement('div'); r.id='__ring';
  Object.assign(r.style,{position:'fixed',width:'36px',height:'36px',borderRadius:'50%',border:'3px solid #0C66E4',zIndex:2147483646,pointerEvents:'none',opacity:0,transform:'translate(-18px,-18px)',transition:'opacity .35s'});
  document.body.appendChild(r);
  const zf = () => parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
  addEventListener('mousemove', e => { const z = zf(); c.style.left=(e.clientX/z)+'px'; c.style.top=(e.clientY/z)+'px'; }, true);
  addEventListener('mousedown', e => { const z = zf(); r.style.left=(e.clientX/z)+'px'; r.style.top=(e.clientY/z)+'px'; r.style.opacity=1; setTimeout(()=>r.style.opacity=0,350); }, true);
});