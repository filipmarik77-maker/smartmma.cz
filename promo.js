/* SmartMMA.cz – full-screen "glove punch" offer for coaches (used by app and demo). */
(() => {
  const GLOVE = `<svg class="gl-svg" viewBox="0 0 1000 420" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
    <defs>
      <linearGradient id="glFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d36bff"/><stop offset=".55" stop-color="#9b1cff"/><stop offset="1" stop-color="#5a00a8"/></linearGradient>
      <linearGradient id="glArm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9b896"/><stop offset="1" stop-color="#b9805e"/></linearGradient>
      <radialGradient id="glShine" cx=".35" cy=".3" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    </defs>
    <!-- forearm running off the right edge -->
    <path d="M610 170 Q800 150 1000 158 L1000 300 Q800 292 610 282 Z" fill="url(#glArm)"/>
    <path d="M610 250 Q800 262 1000 268 L1000 300 Q800 292 610 282 Z" fill="#000" opacity=".12"/>
    <!-- cuff -->
    <rect x="520" y="138" width="120" height="176" rx="26" fill="#111"/>
    <rect x="520" y="200" width="120" height="22" fill="#b026ff"/>
    <rect x="520" y="232" width="120" height="8" fill="#fff" opacity=".9"/>
    <!-- glove body -->
    <path d="M540 120 C540 70 490 40 420 40 L250 40 C130 40 60 110 60 205 C60 300 130 370 250 370 L430 370 C500 370 540 340 540 300 Z" fill="url(#glFill)"/>
    <!-- thumb -->
    <path d="M420 258 C470 250 520 270 520 310 C520 350 480 366 430 362 L330 356 C300 354 296 318 326 312 Z" fill="#8a12e6"/>
    <path d="M330 330 C380 326 440 330 500 318" stroke="#5a00a8" stroke-width="6" fill="none" stroke-linecap="round" opacity=".6"/>
    <!-- finger seams -->
    <path d="M120 140 C200 128 300 128 380 140 M110 205 C200 196 300 196 380 206" stroke="#5a00a8" stroke-width="6" fill="none" stroke-linecap="round" opacity=".45"/>
    <ellipse cx="230" cy="130" rx="170" ry="80" fill="url(#glShine)"/>
    <!-- logo patch -->
    <g transform="translate(395 92)"><path d="M14 0h22l14 14v22l-14 14H14L0 36V14z" fill="#0b0b0c" stroke="#fff" stroke-width="3"/><rect x="13" y="28" width="6" height="10" fill="#fff"/><rect x="22" y="22" width="6" height="16" fill="#fff"/><rect x="31" y="16" width="6" height="22" fill="#d36bff"/></g>
  </svg>`;

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  window.showGlovePromo = function (opts = {}) {
    if (document.querySelector('.glp')) return;
    const C = window.APP_CONFIG || {};
    const o = el('div', 'glp'); o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Nabídka pro trenéry');
    const close = el('button', 'glp-x', opts.closeLabel || 'Zavřít');
    const flash = el('div', 'glp-flash');
    const burst = el('div', 'glp-burst');
    const glove = el('div', 'glp-glove'); glove.innerHTML = GLOVE;
    const box = el('div', 'glp-box');
    box.append(el('div', 'glp-k', opts.kicker || 'Registrace hotová'));
    box.append(el('h2', 'glp-h', 'Máš zájem o založení vlastního gymu?'));
    box.append(el('div', 'glp-t', 'Kontaktuj nás na:'));
    const row = el('div', 'glp-contacts');
    if (C.CONTACT_EMAIL) { const a = el('a', 'glp-c', C.CONTACT_EMAIL); a.href = 'mailto:' + C.CONTACT_EMAIL + '?subject=' + encodeURIComponent('SmartMMA – plná verze pro trenéra') + (opts.email ? '&body=' + encodeURIComponent('Dobrý den, mám zájem o plnou verzi. E-mail mého účtu: ' + opts.email) : ''); row.append(a); }
    if (C.CONTACT_PHONE) { const a = el('a', 'glp-c', C.CONTACT_PHONE); a.href = 'tel:' + C.CONTACT_PHONE.replace(/\s+/g, ''); row.append(a); }
    box.append(row);
    const prices = C.PRICES || (C.PRICE ? [['Cena', C.PRICE]] : []);
    if (prices.length) {
      const wrap = el('div', 'glp-prices');
      prices.forEach(([label, value], i) => { const p = el('div', 'glp-price'); p.style.animationDelay = (1.45 + i * 0.15) + 's'; p.append(el('span', null, label)); p.append(el('b', null, value)); wrap.append(p); if (i < prices.length - 1) wrap.append(el('span', 'glp-or', 'nebo')); });
      box.append(wrap);
    }
    if (opts.email) { const n = el('div', 'glp-t small', 'Do zprávy napiš e-mail svého účtu: '); n.append(el('b', null, opts.email)); box.append(n); }
    box.append(el('div', 'glp-t small', 'Po domluvě ti na tenhle e-mail odemkneme plnou verzi a založíš si svůj gym.'));
    o.append(flash, burst, glove, box, close);
    const shut = () => { o.classList.add('out'); setTimeout(() => o.remove(), 300); opts.onClose && opts.onClose(); };
    close.onclick = shut;
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { document.removeEventListener('keydown', esc); shut(); } });
    document.body.append(o);
    close.focus({ preventScroll: true });
  };
})();
