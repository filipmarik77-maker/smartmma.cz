/* SmartMMA.cz – webová aplikace (vanilla JS + Supabase). */
(() => {
const C = window.APP_CONFIG;
const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY);
const root = document.getElementById('root');
const MARK = `<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="smg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c84bff"/><stop offset="1" stop-color="#8a00ff"/></linearGradient></defs><path fill="#0b0b0c" stroke="url(#smg)" stroke-width="4" d="M21.2 4h21.6L60 21.2v21.6L42.8 60H21.2L4 42.8V21.2z"/><path fill="none" stroke="#b026ff" stroke-opacity=".35" stroke-width="1.5" d="M23.3 9.5h17.4l13.8 13.8v17.4L40.7 54.5H23.3L9.5 40.7V23.3z"/><rect class="b1" x="18" y="36" width="7" height="12" rx="1.5" fill="#fff"/><rect class="b2" x="28.5" y="29" width="7" height="19" rx="1.5" fill="#fff"/><rect class="b3" x="39" y="23" width="7" height="25" rx="1.5" fill="url(#smg)"/><path class="arr" fill="#c84bff" d="M42.5 12l6.5 8.5h-13z"/></svg>`;
const WORDMARK = `<span class="wordmark">${MARK}<span>Smart<b>MMA</b><i>.cz</i></span></span>`;

// ---------- helpers ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ini = n => String(n || '?').trim().split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase();
const DAYL = ['Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota', 'Neděle'];
const MON = ['led', 'úno', 'bře', 'dub', 'kvě', 'čvn', 'čvc', 'srp', 'zář', 'říj', 'lis', 'pro'];
const AGE_CATS = ['Žák', 'Dorost', 'Junior', 'U23', 'Senior', 'Veterán'];
const pad2 = n => String(n).padStart(2, '0');
const isoDate = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const todayISO = () => isoDate(new Date());
function mondayOf(offsetWeeks = 0) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offsetWeeks * 7); return d; }
const fmtDate = s => { const x = new Date(s + 'T12:00'); return { d: x.getDate(), m: MON[x.getMonth()], full: x.toLocaleDateString('cs-CZ', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }; };
const czDate = s => s ? s.split('-').reverse().map(Number).join('. ') : '';
const hhmm = t => t ? String(t).slice(0, 5) : '';
const plural = (n, a, b, c) => n === 1 ? a : n >= 2 && n <= 4 ? b : c;
let tt; function toast(m) { const t = document.getElementById('toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 2800); }
function fail(e) { console.error(e); toast('Chyba: ' + (e?.message || e)); }
async function q(p) { const { data, error } = await p; if (error) throw error; return data; }
const contactLine = () => C.CONTACT_EMAIL
  ? `Napište nám na <a href="mailto:${esc(C.CONTACT_EMAIL)}">${esc(C.CONTACT_EMAIL)}</a>`
  : 'Napište nám e-mail';

// ---------- state ----------
const S = { user: null, profile: null, ownGym: null, memberships: [], mode: null, gymId: null, tab: 'rozvrh', week: 0, openPro: null, openTopic: null, notifs: [], showNotifs: false, data: null };

// ---------- PUBLIC SCREENS ----------
function renderLanding() {
  root.innerHTML = `<div class="landing">
    <div class="lhead"><div class="brand">${WORDMARK}</div><h1>Jsi trenér, nebo zápasník?</h1></div>
    <div class="corners">
      <button class="corner-btn coach" id="pickCoach"><b>TRENÉR</b><span>Spravuj svůj gym, rozvrh, docházku a soutěže svého týmu.</span><em class="go">Registrovat a vyzkoušet demo <i aria-hidden="true">→</i></em></button>
      <button class="corner-btn fighter" id="pickFighter"><b>ZÁPASNÍK</b><span>Přidej se do svého gymu, hlas se na tréninky a zapisuj se na soutěže. Zdarma.</span><em class="go">Registrovat zdarma <i aria-hidden="true">→</i></em></button>
      <div class="vsbadge" aria-hidden="true">VS</div>
    </div>
    <div class="lfoot"><button class="loginlink" id="goLogin">Už máš účet? Přihlásit se</button></div>
  </div>`;
  document.getElementById('pickCoach').onclick = e => { e.currentTarget.classList.add('leaving'); setTimeout(() => go('registrace-trener'), 300); };
  document.getElementById('pickFighter').onclick = e => { e.currentTarget.classList.add('leaving'); setTimeout(() => go('registrace'), 300); };
  document.getElementById('goLogin').onclick = () => go('prihlaseni');
}

// Unapproved coach: show the intro once per browser session, then open the demo.
function toDemo() {
  let seen = false; try { seen = sessionStorage.getItem('smm-intro') === '1'; sessionStorage.setItem('smm-intro', '1'); } catch (e) {}
  if (seen) location.replace('demo.html'); else playIntro();
}

function playIntro() {
  const word = 'DEMO';
  const el = document.createElement('div');
  el.className = 'intro';
  el.innerHTML = `<div class="stripe"></div><div class="txt">
    <div class="l1">TEĎ TĚ POSÍLÁME DO</div>
    <div class="l2">${[...word].map((c, i) => `<i style="animation-delay:${0.75 + i * 0.12}s">${c}</i>`).join('')}</div>
    <div class="l3">Vyzkoušej si celý chod aplikace z pohledu trenéra, ještě než si ji pořídíš.</div>
    <div class="bar"><i></i></div></div>`;
  document.body.appendChild(el);
  const leave = () => { location.href = 'demo.html'; };
  const t = setTimeout(leave, 3400);
  el.onclick = () => { clearTimeout(t); leave(); };
}

function authShell(inner) {
  root.innerHTML = `<div class="auth pad"><div><div class="authbrand">${WORDMARK}</div><div class="authcard">${inner}</div></div></div>`;
  document.getElementById('back')?.addEventListener('click', () => go(''));
}

function renderRegister(asCoach) {
  authShell(`<button class="back" id="back">← Zpět</button>
    <span class="tag" style="background:${asCoach ? 'var(--red)' : 'var(--blue)'}">${asCoach ? 'Trenér' : 'Zápasník'}</span>
    <h1>Registrace</h1>
    <p class="mute" style="margin:6px 0 0">${asCoach ? 'Založ si účet a hned tě pustíme do dema, kde si vyzkoušíš celou aplikaci. Plnou verzi ti pak odemkneme na tenhle e-mail.' : 'Pro zápasníky je aplikace zdarma. Po registraci požádáš o přijetí do svého gymu.'}</p>
    <form id="regForm">
      <label>Celé jméno<input id="rName" required autocomplete="name" minlength="3"></label>
      <label>E-mail<input id="rEmail" type="email" required autocomplete="email"></label>
      <label>Heslo<input id="rPass" type="password" required minlength="8" autocomplete="new-password"><span class="mute" style="font-weight:400">Alespoň 8 znaků.</span></label>
      <div class="err" id="rErr" hidden></div>
      <button class="btn ${asCoach ? 'red' : 'blue'}" id="rBtn">Vytvořit účet</button>
    </form>
    <p class="mute" style="font-size:14px;margin:16px 0 0">Už máš účet? <a href="#prihlaseni">Přihlásit se</a></p>`);
  document.getElementById('regForm').onsubmit = async e => {
    e.preventDefault();
    const btn = document.getElementById('rBtn'), err = document.getElementById('rErr');
    btn.disabled = true; err.hidden = true;
    const { data, error } = await sb.auth.signUp({
      email: document.getElementById('rEmail').value.trim(),
      password: document.getElementById('rPass').value,
      options: { data: { full_name: document.getElementById('rName').value.trim(), wants_coach: !!asCoach }, emailRedirectTo: location.origin + location.pathname }
    });
    btn.disabled = false;
    if (error) { err.textContent = czError(error); err.hidden = false; return; }
    if (!data.session) {
      authShell(`<h1>Zkontroluj e-mail</h1><p>Poslali jsme ti odkaz pro potvrzení účtu. Po kliknutí na odkaz se rovnou přihlásíš.</p><button class="btn" id="back">Zpět na úvod</button>`);
    }
  };
}

function renderLogin() {
  authShell(`<button class="back" id="back">← Zpět</button><h1>Přihlášení</h1>
    <form id="logForm">
      <label>E-mail<input id="lEmail" type="email" required autocomplete="email"></label>
      <label>Heslo<input id="lPass" type="password" required autocomplete="current-password"></label>
      <div class="err" id="lErr" hidden></div>
      <button class="btn" id="lBtn">Přihlásit se</button>
    </form>
    <p class="mute" style="font-size:14px;margin:16px 0 0"><a href="#" id="forgot">Zapomenuté heslo</a> · Nemáš účet? <a href="#registrace">Registrace zápasníka</a> · <a href="#registrace-trener">Registrace trenéra</a></p>`);
  document.getElementById('logForm').onsubmit = async e => {
    e.preventDefault();
    const btn = document.getElementById('lBtn'), err = document.getElementById('lErr');
    btn.disabled = true; err.hidden = true;
    const { error } = await sb.auth.signInWithPassword({ email: document.getElementById('lEmail').value.trim(), password: document.getElementById('lPass').value });
    btn.disabled = false;
    if (error) { err.textContent = czError(error); err.hidden = false; }
  };
  document.getElementById('forgot').onclick = async e => {
    e.preventDefault();
    const email = document.getElementById('lEmail').value.trim();
    const err = document.getElementById('lErr');
    if (!email) { err.textContent = 'Nejdřív vyplň e-mail.'; err.hidden = false; return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + '#nove-heslo' });
    err.hidden = false; err.className = error ? 'err' : 'ok';
    err.textContent = error ? czError(error) : 'Poslali jsme ti odkaz pro nastavení nového hesla.';
  };
}

function renderNewPassword() {
  authShell(`<h1>Nové heslo</h1><form id="npForm"><label>Nové heslo<input id="npPass" type="password" minlength="8" required autocomplete="new-password"></label><div class="err" id="npErr" hidden></div><button class="btn">Uložit heslo</button></form>`);
  document.getElementById('npForm').onsubmit = async e => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: document.getElementById('npPass').value });
    if (error) { const x = document.getElementById('npErr'); x.textContent = czError(error); x.hidden = false; return; }
    toast('Heslo změněno'); location.hash = ''; boot();
  };
}

function czError(e) {
  const m = (e?.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'Špatný e-mail nebo heslo.';
  if (m.includes('email not confirmed')) return 'Nejdřív potvrď e-mail přes odkaz, který jsme ti poslali.';
  if (m.includes('already registered')) return 'Tento e-mail už má účet. Zkus se přihlásit.';
  if (m.includes('password')) return 'Heslo musí mít alespoň 8 znaků.';
  if (m.includes('is invalid')) return 'Tenhle e-mail nevypadá platně. Zkontroluj ho.';
  if (m.includes('error sending') || m.includes('not authorized')) return 'Nepodařilo se odeslat potvrzovací e-mail. Zkus to prosím později.';
  if (m.includes('rate limit')) return 'Moc pokusů za krátkou dobu. Zkus to za chvíli.';
  return e?.message || 'Něco se pokazilo.';
}

// ---------- ROUTING ----------
function go(h) { if (location.hash.slice(1) === h) route(); else location.hash = h; }
function route() {
  const h = location.hash.slice(1);
  if (h === 'nove-heslo' && S.user) return renderNewPassword();
  if (S.user) return renderApp();
  if (h === 'registrace') return renderRegister(false);
  if (h === 'registrace-trener') return renderRegister(true);
  if (h === 'prihlaseni') return renderLogin();
  renderLanding();
}
window.addEventListener('hashchange', route);

// ---------- APP DATA ----------
async function loadMe() {
  const uid = S.user.id;
  S.profile = await q(sb.from('profiles').select('*').eq('id', uid).single());
  const active = S.profile.coach_approved && (!S.profile.plan_until || new Date(S.profile.plan_until) > new Date());
  S.ownGym = active ? await q(sb.from('gyms').select('*').eq('owner_id', uid).maybeSingle()) : null;
  S.memberships = await q(sb.from('memberships').select('gym_id,status,gyms(*)').eq('user_id', uid));
  S.mode = active ? 'coach' : (S.profile.wants_coach ? 'waiting' : 'fighter');
  if (S.mode === 'coach') S.gymId = S.ownGym?.id || null;
  else {
    const acc = S.memberships.filter(m => m.status === 'accepted').map(m => m.gym_id);
    if (!acc.includes(S.gymId)) S.gymId = acc[0] || null;
  }
  await loadNotifs();
}
async function loadNotifs() { S.notifs = await q(sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(30)); }

async function loadGymData() {
  const g = S.gymId; if (!g) { S.data = null; return; }
  const week = isoDate(mondayOf(S.week));
  const [sessions, members, amateur, pro] = await Promise.all([
    q(sb.from('sessions').select('*').eq('gym_id', g).order('start_time')),
    q(sb.from('memberships').select('user_id,status,created_at,profiles(full_name,email,birth_date,weight_class,age_category,record)').eq('gym_id', g)),
    q(sb.from('amateur_events').select('*,amateur_entries(*)').eq('gym_id', g).order('event_date')),
    q(sb.from('pro_events').select('*,pro_bouts(*)').eq('gym_id', g).order('event_date'))
  ]);
  const ids = sessions.map(s => s.id);
  const attendance = ids.length ? await q(sb.from('attendance').select('session_id,user_id,profiles(full_name)').eq('week_start', week).in('session_id', ids)) : [];
  let forum = [];
  try { forum = await q(sb.from('forum_topics').select('*,profiles(full_name),forum_posts(id,body,created_at,author_id,profiles(full_name))').eq('gym_id', g).order('last_activity', { ascending: false })); } catch (e) { console.warn('forum', e); }
  S.data = { week, sessions, members, amateur, pro, attendance, forum };
}
const currentGym = () => S.mode === 'coach' ? S.ownGym : S.memberships.find(m => m.gym_id === S.gymId)?.gyms;

// ---------- APP SHELL ----------
let lastViewKey = '', enterT;
function logoHTML(G) { return G?.logo_url ? `<img src="${esc(G.logo_url)}" alt="">` : G ? esc(ini(G.name)) : MARK; }
function tabsFor() {
  if (S.mode === 'coach') {
    if (!S.ownGym) return [];
    const pend = (S.data?.members || []).filter(m => m.status === 'pending').length;
    return [['rozvrh', 'Rozvrh'], ['souteze', 'Soutěže'], ['forum', 'Fórum'], ['tym', 'Tým' + (pend ? `<span class="badge">${pend}</span>` : '')], ['gym', 'Můj gym']];
  }
  if (S.mode === 'waiting') return [];
  const t = S.gymId ? [['rozvrh', 'Rozvrh'], ['souteze', 'Soutěže'], ['forum', 'Fórum']] : [];
  return [...t, ['gymy', 'Gymy'], ['profil', 'Profil']];
}

async function renderApp(reload = true) {
  try {
    if (reload) { await loadMe(); if (S.mode !== 'waiting') await loadGymData(); }
  } catch (e) { fail(e); }
  if (S.mode === 'waiting') { root.innerHTML = ''; return toDemo(); }
  const tabs = tabsFor();
  if (tabs.length && !tabs.some(t => t[0] === S.tab)) S.tab = tabs[0][0];
  const G = currentGym();
  const unread = S.notifs.filter(n => !n.read).length;
  const accepted = S.memberships.filter(m => m.status === 'accepted');
  const sub = S.mode === 'coach' ? `Trenér · ${esc(S.profile.full_name)}`
    : S.mode === 'waiting' ? esc(S.profile.full_name)
    : accepted.length > 1 ? `<select class="gympick" id="gymPick" aria-label="Vybrat gym">${accepted.map(m => `<option value="${m.gym_id}"${m.gym_id === S.gymId ? ' selected' : ''}>${esc(m.gyms.name)}</option>`).join('')}</select>`
    : `Zápasník · ${esc(S.profile.full_name)}`;
  root.innerHTML = `<header class="top pad"><div class="wrap">
      <div class="toprow">
        <div class="logo" style="background:${esc(G?.color || '#3a3d44')}">${logoHTML(G)}</div>
        <div class="grow"><div class="gname">${esc(G?.name || C.APP_NAME)}</div><div class="gsub">${sub}</div></div>
        <button class="iconbtn" id="bell" aria-label="Upozornění">🔔<span class="lbl">Upozornění</span>${unread ? `<span class="dot">${unread}</span>` : ''}</button>
        <button class="iconbtn" id="logout"><span class="lbl">Odhlásit</span><span aria-hidden="true">⎋</span></button>
      </div>
      ${tabs.length ? `<nav class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${S.tab === k ? 'on' : ''}">${l}</button>`).join('')}</nav>` : ''}
    </div>${S.showNotifs ? renderNotifs() : ''}</header>
    <main class="pad"><div class="wrap" id="view">${renderView()}</div></main>`;
  const key = [S.mode, S.tab, S.gymId, S.openPro, S.openTopic, S.week].join('|');
  if (key !== lastViewKey) { lastViewKey = key; const v = document.getElementById('view'); v.classList.add('enter'); clearTimeout(enterT); enterT = setTimeout(() => document.getElementById('view')?.classList.remove('enter'), 1500); }
  bindShell();
}

function renderNotifs() {
  return `<div class="npanel" role="dialog" aria-label="Upozornění">${S.notifs.length ? S.notifs.map(n => `<div class="ni${n.read ? '' : ' new'}">${esc(n.body)}<small>${new Date(n.created_at).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}</small></div>`).join('') : '<div class="ni mute">Zatím žádná upozornění.</div>'}</div>`;
}

function renderView() {
  if (S.mode === 'coach' && !S.ownGym) return renderCreateGym();
  switch (S.tab) {
    case 'rozvrh': return renderSchedule();
    case 'souteze': return S.openPro ? renderPro() : renderComps();
    case 'tym': return renderTeam();
    case 'gym': return renderGymSettings();
    case 'gymy': return renderGymList();
    case 'profil': return renderProfile();
    case 'forum': return S.openTopic ? renderTopic() : renderForum();
  }
  return '';
}

// ---------- WAITING / CREATE GYM ----------
function renderCreateGym() {
  return `<div style="max-width:720px;margin:10px auto"><h2>Vytvoř svůj gym</h2>
    <p class="mute">Přístup trenéra je odemčený. Jako trenér máš jeden gym, který spravuješ. Zápasníci ho najdou podle názvu a města a požádají o přijetí.</p>
    ${gymForm({ name: '', city: '', sports: '', color: '#d7261e' }, 'Vytvořit gym')}</div>`;
}
function gymForm(G, label) {
  return `<form class="card" id="gymForm"><div class="fgrid">
    <label>Název gymu<input id="gName" required minlength="2" maxlength="80" value="${esc(G.name)}"></label>
    <label>Město<input id="gCity" value="${esc(G.city || '')}" placeholder="např. Praha 5"></label>
    <label>Sporty<input id="gSport" value="${esc(G.sports || '')}" placeholder="MMA, Kickbox, BJJ"></label>
    <label>Barva gymu<input id="gColor" type="color" value="${esc(G.color || '#d7261e')}"></label>
    <label>Logo (PNG, JPG, max 2 MB)<input id="gLogo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml"></label></div>
    <div class="frow"><button class="btn red" id="gSave">${label}</button>${G.logo_url ? '<button type="button" class="btn ghost" id="rmLogo">Odstranit logo</button>' : ''}</div></form>`;
}

// ---------- SCHEDULE ----------
function renderSchedule() {
  const D = S.data, coach = S.mode === 'coach';
  const members = D.members.filter(m => m.status === 'accepted').length;
  const mon = mondayOf(S.week), sun = new Date(mon); sun.setDate(mon.getDate() + 6);
  const tIdx = S.week === 0 ? (new Date().getDay() + 6) % 7 : -1;
  let h = `<div class="head"><div><h2>Týdenní rozvrh</h2><div class="mute">${mon.getDate()}. ${mon.getMonth() + 1}. – ${sun.getDate()}. ${sun.getMonth() + 1}. · ${coach ? `V týmu ${members} ${plural(members, 'zápasník', 'zápasníci', 'zápasníků')}.` : 'Klikni na „Dorazím“, ať trenér ví, s kým má počítat.'}</div></div>
    <div class="frow" style="margin:0"><div class="weekpick"><button data-week="0" class="${S.week === 0 ? 'on' : ''}">Tento týden</button><button data-week="1" class="${S.week === 1 ? 'on' : ''}">Příští týden</button></div>${coach ? '<button class="btn red" id="addSes">+ Přidat trénink</button>' : ''}</div></div>`;
  if (coach) h += `<form class="card" id="sesForm" hidden><div class="fgrid">
    <label>Den<select id="sDay">${DAYL.map((d, i) => `<option value="${i}">${d}</option>`).join('')}</select></label>
    <label>Čas<input id="sTime" type="time" value="18:00" required></label>
    <label>Název tréninku<input id="sTitle" required maxlength="60" placeholder="např. MMA sparring"></label></div>
    <div class="frow"><button class="btn red">Uložit trénink</button><button type="button" class="btn ghost" data-hide="sesForm">Zrušit</button></div>
    <p class="mute" style="font-size:13px;margin:8px 0 0">Trénink se opakuje každý týden, dokud ho nesmažeš.</p></form>`;
  h += `<div class="week" style="margin-top:14px">${DAYL.map((dn, i) => {
    const list = D.sessions.filter(s => s.weekday === i);
    return `<div class="day${i === tIdx ? ' today' : ''}"><div class="dname">${dn}<small>${i === tIdx ? 'dnes' : ''}</small></div>${list.length ? list.map(s => {
      const a = D.attendance.filter(x => x.session_id === s.id); const n = a.length; const pct = members ? Math.min(100, Math.round(n / members * 100)) : 0;
      const me = a.some(x => x.user_id === S.user.id);
      return `<div class="ses"><div class="t">${esc(hhmm(s.start_time))}</div><div class="n">${esc(s.title)}</div>
        <div class="meter"><i style="width:${pct}%"></i></div><div class="cnt"><span>dorazí</span><b>${n} / ${members}</b></div>
        <div class="who">${a.map(x => esc(x.profiles?.full_name || '')).join(', ') || 'zatím nikdo'}</div>
        ${coach ? `<button class="btn ghost sm chk" data-delses="${s.id}">Smazat</button>` : `<button class="btn sm chk ${me ? 'on' : 'ghost'}" data-att="${s.id}" data-me="${me ? 1 : 0}">${me ? '✓ Dorazím' : 'Dorazím'}</button>`}</div>`;
    }).join('') : '<div class="empty">Volno</div>'}</div>`;
  }).join('')}</div>`;
  return h;
}

// ---------- COMPETITIONS ----------
function renderComps() {
  const D = S.data, coach = S.mode === 'coach', t = todayISO();
  const amUp = D.amateur.filter(e => e.event_date >= t), amPast = D.amateur.filter(e => e.event_date < t).reverse();
  const prUp = D.pro.filter(e => e.event_date >= t), prPast = D.pro.filter(e => e.event_date < t).reverse();
  let h = `<div class="head"><div><h2>Soutěže</h2><div class="mute">${coach ? 'Vše zadáváš ručně. Akce zůstávají, dokud je nesmažeš.' : 'Na amatérské akce se zapisuješ sám, na profi turnaje tě zapisuje trenér.'}</div></div></div><div class="cols">`;
  h += `<section class="board"><div class="bhead a"><h3>Amatérské</h3>${coach ? '<button class="btn sm" id="addAm">+ Akce</button>' : ''}</div>`;
  if (coach) h += `<form class="card" id="amForm" hidden><div class="fgrid">
    <label>Název ligy<input id="aLeague" required placeholder="např. Amatérská MMA liga"></label>
    <label>Místo<input id="aPlace" required placeholder="Hala, město"></label>
    <label>Datum<input id="aDate" type="date" required min="${t}"></label><label>Čas<input id="aTime" type="time" value="10:00"></label></div>
    <div class="frow"><button class="btn blue">Přidat akci</button><button type="button" class="btn ghost" data-hide="amForm">Zrušit</button></div></form>`;
  h += amUp.length ? amUp.map(amEvent).join('') : '<div class="ev empty">Žádné nadcházející amatérské akce.</div>';
  if (amPast.length) h += `<details class="ev"><summary class="mute">Proběhlé (${amPast.length})</summary>${amPast.map(amEvent).join('')}</details>`;
  h += `</section><section class="board"><div class="bhead p"><h3>Profesionální</h3>${coach ? '<button class="btn sm" id="addPro">+ Turnaj</button>' : ''}</div>`;
  if (coach) h += `<form class="card" id="proForm" hidden><div class="fgrid">
    <label>Název turnaje<input id="pName" required placeholder="např. Oktagon 70"></label>
    <label>Místo<input id="pPlace" placeholder="Hala, město"></label><label>Datum<input id="pDate" type="date" required></label></div>
    <div class="frow"><button class="btn red">Přidat turnaj</button><button type="button" class="btn ghost" data-hide="proForm">Zrušit</button></div></form>`;
  h += prUp.length ? prUp.map(proRow).join('') : '<div class="ev empty">Žádné nadcházející profi turnaje.</div>';
  if (prPast.length) h += `<details class="ev"><summary class="mute">Proběhlé (${prPast.length})</summary>${prPast.map(proRow).join('')}</details>`;
  return h + '</section></div>';
}
function amEvent(e) {
  const coach = S.mode === 'coach', D = fmtDate(e.event_date), P = S.profile;
  const entries = (e.amateur_entries || []).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const mine = entries.find(x => x.user_id === S.user.id);
  return `<div class="ev"><div class="evtop"><div class="date"><b>${D.d}</b><span>${D.m}</span></div><div class="grow"><div class="evname">${esc(e.league)}</div><div class="evmeta">${esc(e.place)}${e.event_time ? ' · ' + esc(hhmm(e.event_time)) : ''} · ${esc(D.full)}</div></div>${coach ? `<button class="linkbtn" data-delam="${e.id}">Smazat</button>` : ''}</div>
    <div class="scroll"><table><thead><tr><th>Jméno</th><th>Váha</th><th>Věk. kat.</th><th>Narozen</th><th>Skóre</th>${coach ? '<th></th>' : ''}</tr></thead><tbody>
    ${entries.length ? entries.map(x => `<tr><td>${esc(x.full_name)}</td><td class="num">${esc(x.weight_class)}</td><td>${esc(x.age_category)}</td><td class="num">${esc(czDate(x.birth_date))}</td><td class="rec">${esc(x.record)}</td>${coach ? `<td><button class="linkbtn danger" data-kickentry="${x.id}">Vyhodit</button></td>` : ''}</tr>`).join('') : `<tr><td colspan="6" class="mute">Zatím nikdo nominován.</td></tr>`}
    </tbody></table></div>
    ${coach ? '' : mine ? `<div class="frow"><span class="pill ok">Jsi zapsaný</span><button class="btn ghost sm" data-delentry="${mine.id}">Odhlásit se</button></div>` : `
      <div class="frow"><button class="btn sm" data-sign="${e.id}">Zapsat se na akci</button></div>
      <form class="card" data-signform="${e.id}" hidden><div class="fgrid">
        <label>Celé jméno<input name="full_name" required value="${esc(P.full_name)}"></label>
        <label>Datum narození<input name="birth_date" type="date" required value="${esc(P.birth_date || '')}"></label>
        <label>Váhová kategorie<input name="weight_class" required placeholder="např. -77 kg" value="${esc(P.weight_class || '')}"></label>
        <label>Věková kategorie<select name="age_category" required>${AGE_CATS.map(a => `<option${a === P.age_category ? ' selected' : ''}>${a}</option>`).join('')}</select></label>
        <label>Fight record (V-P-R)<input name="record" required pattern="\\d+-\\d+(-\\d+)?" placeholder="např. 5-1-0" value="${esc(P.record || '')}"></label></div>
        <div class="frow"><button class="btn blue">Potvrdit nominaci</button><button type="button" class="btn ghost" data-hide-sign="${e.id}">Zrušit</button></div></form>`}
  </div>`;
}
function proRow(e) {
  const D = fmtDate(e.event_date), n = (e.pro_bouts || []).length;
  return `<div class="ev clickev" data-openpro="${e.id}" tabindex="0" role="button"><div class="evtop"><div class="date"><b>${D.d}</b><span>${D.m}</span></div><div class="grow"><div class="evname">${esc(e.name)}</div><div class="evmeta">${e.place ? esc(e.place) + ' · ' : ''}${esc(D.full)}</div><div style="margin-top:6px"><span class="pill">${n} ${plural(n, 'zápas', 'zápasy', 'zápasů')}</span> <span class="mute" style="font-size:13px">Otevřít fight card →</span></div></div></div></div>`;
}
function renderPro() {
  const e = S.data.pro.find(p => p.id === S.openPro); if (!e) { S.openPro = null; return renderComps(); }
  const coach = S.mode === 'coach', D = fmtDate(e.event_date);
  const team = S.data.members.filter(m => m.status === 'accepted').map(m => ({ id: m.user_id, ...m.profiles })).sort((a, b) => (a.full_name || '').localeCompare(b.full_name || '', 'cs'));
  const bouts = (e.pro_bouts || []).sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
  let h = `<button class="back" id="backPro">← Zpět na soutěže</button><div class="head"><div><h2>${esc(e.name)}</h2><div class="mute">${e.place ? esc(e.place) + ' · ' : ''}${esc(D.full)}</div></div>${coach ? `<div class="frow" style="margin:0"><button class="btn ghost" data-delpro="${e.id}">Smazat turnaj</button><button class="btn red" id="addBout">+ Přidat zápas</button></div>` : ''}</div>`;
  if (coach) h += `<form class="card" id="boutForm" hidden><div class="fgrid">
    <label>Náš zápasník<select id="bFighter" required><option value="">Vyber ze svého týmu…</option>${team.map(p => `<option value="${p.id}">${esc(p.full_name)}</option>`).join('')}</select></label>
    <label>Skóre našeho zápasníka<input id="bRedRec" placeholder="0-0-0"></label>
    <label>Jméno soupeře<input id="bBlue" required maxlength="80" placeholder="Jméno a příjmení soupeře"></label>
    <label>Skóre soupeře<input id="bBlueRec" placeholder="0-0-0"></label>
    <label>Váhová kategorie<input id="bW" placeholder="např. Lehká -70 kg"></label>
    <label>Pravidla / kola<input id="bRules" value="3 × 5 min, MMA"></label></div>
    <div class="frow"><button class="btn red">Uložit zápas</button><button type="button" class="btn ghost" data-hide="boutForm">Zrušit</button></div></form>`;
  if (coach && !team.length) h += `<div class="card empty">Nejdřív přijmi zápasníky do týmu, pak jim tu můžeš přidat zápas.</div>`;
  h += bouts.length ? bouts.map(b => `<div class="bout${b.fighter_id && b.fighter_id === S.user.id ? ' mine' : ''}"><div class="corner r"><div class="lbl">Náš zápasník</div><div class="nm">${esc(b.red_name)}</div><div class="sm">${esc(b.red_record || '')}</div></div><div class="vs">VS</div><div class="corner b"><div class="lbl">Soupeř</div><div class="nm">${esc(b.blue_name)}</div><div class="sm">${esc(b.blue_record || '')}</div></div>
    <div class="boutinfo"><span>${esc(b.weight_class || '')}</span><span>${esc(b.rules || '')}</span>${coach ? `<button class="linkbtn" data-delbout="${b.id}">Odebrat</button>` : ''}</div></div>`).join('')
    : `<div class="card empty">${coach ? 'Zatím žádné zápasy. Přidej první tlačítkem nahoře.' : 'Trenér zatím nepřidal žádné zápasy.'}</div>`;
  return h;
}

// ---------- FORUM ----------
const ago = d => { const m = Math.round((Date.now() - new Date(d)) / 60000); if (m < 1) return 'teď'; if (m < 60) return `před ${m} min`; const h = Math.round(m / 60); if (h < 24) return `před ${h} h`; return new Date(d).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' }); };
const isCoach = authorId => authorId && authorId === currentGym()?.owner_id;
const coachTag = id => isCoach(id) ? '<span class="ctag">Trenér</span>' : '';
const canDel = authorId => authorId === S.user.id || S.mode === 'coach';
const textHtml = t => esc(t).replace(/\n/g, '<br>');
function renderForum() {
  const T = S.data.forum || [];
  let h = `<div class="head"><div><h2>Fórum týmu</h2><div class="mute">Píšou sem jen trenér a přijatí členové gymu. Nikdo jiný to nevidí.</div></div><button class="btn red" id="addTopic">+ Nové téma</button></div>
  <form class="card" id="topicForm" hidden><label>Nadpis<input id="tTitle" required maxlength="120" placeholder="např. Sobotní sparring, kdo jde?"></label>
    <label>Zpráva<textarea id="tBody" rows="4" maxlength="4000" placeholder="Napiš, o co jde…"></textarea></label>
    <div class="frow"><button class="btn red">Zveřejnit</button><button type="button" class="btn ghost" data-hide="topicForm">Zrušit</button></div></form><div class="list">`;
  h += T.length ? T.map(t => { const n = (t.forum_posts || []).length; return `<div class="topic${isCoach(t.author_id) ? ' bycoach' : ''}" data-opentopic="${t.id}" tabindex="0" role="button"><div class="av">${esc(ini(t.profiles?.full_name))}</div><div class="pinfo"><b>${esc(t.title)}</b><span class="mute">${esc(t.profiles?.full_name || '')} ${coachTag(t.author_id)} · ${ago(t.last_activity)}</span></div><span class="pill">${n} ${plural(n, 'odpověď', 'odpovědi', 'odpovědí')}</span></div>`; }).join('')
    : '<div class="card empty" style="margin:0">Zatím tu nic není. Založ první téma.</div>';
  return h + '</div>';
}
function renderTopic() {
  const t = (S.data.forum || []).find(x => x.id === S.openTopic); if (!t) { S.openTopic = null; return renderForum(); }
  const posts = (t.forum_posts || []).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const msg = (who, at, body, del, aid) => `<div class="post${isCoach(aid) ? ' bycoach' : ''}"><div class="av">${esc(ini(who))}</div><div class="pbody"><div class="pmeta"><b>${esc(who || '')}</b>${coachTag(aid)}<span class="mute">${ago(at)}</span>${del || ''}</div><div class="ptext">${textHtml(body)}</div></div></div>`;
  let h = `<button class="back" id="backTopic">← Zpět na fórum</button><div class="head"><h2>${esc(t.title)}</h2>${canDel(t.author_id) ? `<button class="btn ghost" data-deltopic="${t.id}">Smazat téma</button>` : ''}</div><div class="thread">`;
  if (t.body) h += msg(t.profiles?.full_name, t.created_at, t.body, '', t.author_id);
  h += posts.map(p => msg(p.profiles?.full_name, p.created_at, p.body, canDel(p.author_id) ? `<button class="linkbtn" data-delpost="${p.id}">Smazat</button>` : '', p.author_id)).join('');
  h += `</div><form class="card" id="postForm"><label>Odpověď<textarea id="pBody" rows="3" required maxlength="4000" placeholder="Napiš odpověď…"></textarea></label><div class="frow"><button class="btn red">Odeslat</button></div></form>`;
  return h;
}

// ---------- TEAM (coach) ----------
function renderTeam() {
  const M = S.data.members, pend = M.filter(m => m.status === 'pending'), acc = M.filter(m => m.status === 'accepted');
  const weekCount = uid => S.data.attendance.filter(a => a.user_id === uid).length;
  const info = p => [p?.weight_class, p?.age_category, p?.record ? 'skóre ' + p.record : '', p?.birth_date ? 'nar. ' + czDate(p.birth_date) : ''].filter(Boolean).map(esc).join(' · ') || esc(p?.email || '');
  let h = `<div class="head"><div><h2>Žádosti o přijetí</h2><div class="mute">Do gymu se nikdo nedostane bez tvého schválení.</div></div></div><div class="list">`;
  h += pend.length ? pend.map(m => `<div class="person"><div class="av" style="background:var(--red);color:#fff">${esc(ini(m.profiles?.full_name))}</div><div class="pinfo"><b>${esc(m.profiles?.full_name)}</b><span class="mute">${info(m.profiles)}</span></div><button class="btn red sm" data-acc="${m.user_id}">Přijmout</button><button class="btn ghost sm" data-rej="${m.user_id}">Odmítnout</button></div>`).join('') : '<div class="card empty" style="margin:0">Žádné nové žádosti.</div>';
  h += `</div><div class="head" style="margin-top:28px"><h2>Tým (${acc.length})</h2></div><div class="list">`;
  h += acc.length ? acc.map(m => `<div class="person"><div class="av">${esc(ini(m.profiles?.full_name))}</div><div class="pinfo"><b>${esc(m.profiles?.full_name)}</b><span class="mute">${info(m.profiles)}</span></div><span class="pill">${weekCount(m.user_id)}× tento týden</span><button class="btn ghost sm" data-kick="${m.user_id}">Vyhodit z gymu</button></div>`).join('') : '<div class="card empty" style="margin:0">Zatím nikdo. Řekni svým zápasníkům, ať si stáhnou aplikaci a najdou tvůj gym v záložce Gymy.</div>';
  return h + '</div>';
}
function renderGymSettings() {
  return `<div class="head"><div><h2>Můj gym</h2><div class="mute">Název, město a logo vidí všichni přihlášení, aby tě zápasníci našli. Dovnitř vidí jen přijatí členové.</div></div></div>${gymForm(S.ownGym, 'Uložit změny')}`;
}

// ---------- GYMS + PROFILE (fighter) ----------
let allGyms = null, gymSearch = '';
function renderGymList() {
  if (!allGyms) { sb.from('gyms').select('id,name,city,sports,color,logo_url').order('name').then(({ data, error }) => { if (error) return fail(error); allGyms = data; if (S.tab === 'gymy') document.getElementById('view').innerHTML = renderGymList(); bindView(); }); return '<div class="center"><div class="spinner"></div></div>'; }
  const st = Object.fromEntries(S.memberships.map(m => [m.gym_id, m.status]));
  const qy = gymSearch.toLowerCase();
  const list = allGyms.filter(g => !qy || (g.name + ' ' + (g.city || '') + ' ' + (g.sports || '')).toLowerCase().includes(qy));
  return `<div class="head"><div><h2>Gymy</h2><div class="mute">Můžeš být ve více gymech. Dovnitř uvidíš až po přijetí trenérem.</div></div><input id="gymSearch" placeholder="Hledat gym nebo město" value="${esc(gymSearch)}" style="max-width:280px"></div>
  <div class="gyms">${list.length ? list.map(g => {
    const s = st[g.id];
    return `<div class="gym"><div class="row"><div class="logo" style="background:${esc(g.color || '#3a3d44')}">${logoHTML(g)}</div><div><div class="evname">${esc(g.name)}</div><div class="evmeta">${esc([g.city, g.sports].filter(Boolean).join(' · '))}</div></div></div>
    ${s === 'accepted' ? `<span class="pill ok">Jsi členem</span><div class="frow" style="margin:0"><button class="btn sm" data-enter="${g.id}">Otevřít gym</button><button class="btn ghost sm" data-leave="${g.id}">Opustit</button></div>`
      : `<div class="lock">🔒 Rozvrh, tým a soutěže uvidíš po přijetí.</div>${s === 'pending' ? '<span class="pill wait">Žádost čeká na trenéra</span>' : `${s === 'rejected' ? '<span class="pill no">Žádost byla odmítnuta</span>' : ''}<button class="btn blue sm" data-join="${g.id}">${s === 'rejected' ? 'Požádat znovu' : 'Požádat o přijetí'}</button>`}`}</div>`;
  }).join('') : '<div class="card empty">Žádný gym neodpovídá hledání.</div>'}</div>`;
}
function renderProfile() {
  const P = S.profile;
  return `<div class="head"><div><h2>Můj profil</h2><div class="mute">Tyto údaje se ti předvyplní při zápisu na soutěž a uvidí je trenéři tvých gymů.</div></div></div>
  <form class="card" id="profForm" style="max-width:760px"><div class="fgrid">
    <label>Celé jméno<input name="full_name" required value="${esc(P.full_name)}"></label>
    <label>Datum narození<input name="birth_date" type="date" value="${esc(P.birth_date || '')}"></label>
    <label>Váhová kategorie<input name="weight_class" placeholder="např. -77 kg" value="${esc(P.weight_class || '')}"></label>
    <label>Věková kategorie<select name="age_category"><option value="">–</option>${AGE_CATS.map(a => `<option${a === P.age_category ? ' selected' : ''}>${a}</option>`).join('')}</select></label>
    <label>Fight record (V-P-R)<input name="record" pattern="\\d+-\\d+(-\\d+)?" placeholder="např. 5-1-0" value="${esc(P.record || '')}"></label></div>
    <div class="frow"><button class="btn blue">Uložit profil</button><span class="mute" style="font-size:13px">${esc(P.email)}</span></div></form>`;
}

// ---------- EVENTS ----------
function bindShell() {
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.tab = b.dataset.tab; S.openPro = null; S.openTopic = null; S.showNotifs = false; renderApp(false); });
  document.getElementById('logout').onclick = async () => { await sb.auth.signOut(); };
  document.getElementById('bell').onclick = async () => {
    S.showNotifs = !S.showNotifs; renderApp(false);
    if (S.showNotifs && S.notifs.some(n => !n.read)) { await sb.from('notifications').update({ read: true }).eq('user_id', S.user.id).eq('read', false); S.notifs.forEach(n => n.read = true); }
  };
  const gp = document.getElementById('gymPick'); if (gp) gp.onchange = async () => { S.gymId = gp.value; S.openPro = null; S.openTopic = null; await loadGymData(); renderApp(false); };
  bindView();
}
const refresh = async () => { await loadGymData(); renderApp(false); };
const act = fn => async ev => { const b = ev?.currentTarget; if (b) b.disabled = true; try { await fn(ev); } catch (e) { fail(e); } finally { if (b && b.isConnected) b.disabled = false; } };
const $ = id => document.getElementById(id);
const on = (sel, fn) => document.querySelectorAll(sel).forEach(el => el.onclick = act(fn));
const show = id => { const f = $(id); if (f) { f.hidden = false; f.querySelector('input')?.focus(); } };

function bindView() {
  const G = () => S.gymId;
  document.querySelectorAll('[data-hide]').forEach(b => b.onclick = () => $(b.dataset.hide).hidden = true);
  document.querySelectorAll('[data-week]').forEach(b => b.onclick = act(async () => { S.week = +b.dataset.week; await refresh(); }));
  $('addSes') && ($('addSes').onclick = () => show('sesForm'));
  $('addAm') && ($('addAm').onclick = () => show('amForm'));
  $('addPro') && ($('addPro').onclick = () => show('proForm'));
  $('addBout') && ($('addBout').onclick = () => show('boutForm'));
  $('backPro') && ($('backPro').onclick = () => { S.openPro = null; renderApp(false); });
  $('addTopic') && ($('addTopic').onclick = () => { show('topicForm'); $('tTitle').focus(); });
  $('backTopic') && ($('backTopic').onclick = () => { S.openTopic = null; renderApp(false); });
  document.querySelectorAll('[data-opentopic]').forEach(el => { const open = () => { S.openTopic = el.dataset.opentopic; renderApp(false); }; el.onclick = open; el.onkeydown = e => { if (e.key === 'Enter') open(); }; });

  const submit = (id, fn) => { const f = $(id); if (f) f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('button:not([type=button])'); b.disabled = true; try { await fn(f); } catch (er) { fail(er); } finally { if (b.isConnected) b.disabled = false; } }; };
  submit('topicForm', async () => { const r = await q(sb.from('forum_topics').insert({ gym_id: G(), title: $('tTitle').value.trim(), body: $('tBody').value.trim() }).select('id').single()); S.openTopic = r.id; toast('Téma založeno'); await refresh(); });
  submit('postForm', async () => { await q(sb.from('forum_posts').insert({ topic_id: S.openTopic, body: $('pBody').value.trim() })); await refresh(); });
  submit('sesForm', async () => { await q(sb.from('sessions').insert({ gym_id: G(), weekday: +$('sDay').value, start_time: $('sTime').value, title: $('sTitle').value.trim() })); toast('Trénink přidán'); await refresh(); });
  submit('amForm', async () => { await q(sb.from('amateur_events').insert({ gym_id: G(), league: $('aLeague').value.trim(), place: $('aPlace').value.trim(), event_date: $('aDate').value, event_time: $('aTime').value || null })); toast('Akce přidána'); await refresh(); });
  submit('proForm', async () => { await q(sb.from('pro_events').insert({ gym_id: G(), name: $('pName').value.trim(), place: $('pPlace').value.trim() || null, event_date: $('pDate').value })); toast('Turnaj přidán'); await refresh(); });
  submit('boutForm', async () => {
    const e = S.data.pro.find(p => p.id === S.openPro);
    await q(sb.from('pro_bouts').insert({ event_id: S.openPro, fighter_id: $('bFighter').value, red_name: $('bFighter').selectedOptions[0].textContent, red_record: $('bRedRec').value.trim() || null, blue_name: $('bBlue').value.trim(), blue_record: $('bBlueRec').value.trim() || null, weight_class: $('bW').value.trim() || null, rules: $('bRules').value.trim() || null, position: (e?.pro_bouts || []).length }));
    toast('Zápas přidán'); await refresh();
  });
  // pre-fill our fighter's record from their profile
  $('bFighter') && ($('bFighter').onchange = () => { const m = S.data.members.find(m => m.user_id === $('bFighter').value); $('bRedRec').value = m?.profiles?.record || ''; });
  submit('gymForm', async () => {
    const vals = { name: $('gName').value.trim(), city: $('gCity').value.trim() || null, sports: $('gSport').value.trim() || null, color: $('gColor').value };
    const file = $('gLogo').files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) throw new Error('Logo je větší než 2 MB.');
      const path = `${S.user.id}/logo-${Date.now()}.${(file.name.split('.').pop() || 'png').toLowerCase()}`;
      const { error } = await sb.storage.from('logos').upload(path, file, { upsert: true, contentType: file.type });
      if (error) throw error;
      vals.logo_url = sb.storage.from('logos').getPublicUrl(path).data.publicUrl;
    }
    if (S.ownGym) await q(sb.from('gyms').update(vals).eq('id', S.ownGym.id));
    else { await q(sb.from('gyms').insert({ ...vals, owner_id: S.user.id })); S.tab = 'rozvrh'; }
    toast(S.ownGym ? 'Gym uložen' : 'Gym vytvořen'); await renderApp();
  });
  on('#rmLogo', async () => { await q(sb.from('gyms').update({ logo_url: null }).eq('id', S.ownGym.id)); await renderApp(); });
  submit('profForm', async f => {
    const v = Object.fromEntries(new FormData(f)); Object.keys(v).forEach(k => { v[k] = v[k].trim() || null; });
    if (!v.full_name) throw new Error('Vyplň jméno.');
    await q(sb.from('profiles').update(v).eq('id', S.user.id)); toast('Profil uložen'); await renderApp();
  });
  document.querySelectorAll('[data-signform]').forEach(f => f.onsubmit = async e => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(f)); Object.keys(v).forEach(k => v[k] = v[k].trim());
    try {
      await q(sb.from('amateur_entries').insert({ event_id: f.dataset.signform, user_id: S.user.id, ...v }));
      // keep profile in sync so next sign-up is prefilled
      await sb.from('profiles').update({ birth_date: v.birth_date, weight_class: v.weight_class, age_category: v.age_category, record: v.record }).eq('id', S.user.id);
      S.profile = { ...S.profile, ...v, full_name: S.profile.full_name };
      toast('Jsi zapsaný na akci'); await refresh();
    } catch (er) { fail(er); }
  });
  document.querySelectorAll('[data-sign]').forEach(b => b.onclick = () => { b.hidden = true; document.querySelector(`[data-signform="${b.dataset.sign}"]`).hidden = false; });
  document.querySelectorAll('[data-hide-sign]').forEach(b => b.onclick = () => { document.querySelector(`[data-signform="${b.dataset.hideSign}"]`).hidden = true; document.querySelector(`[data-sign="${b.dataset.hideSign}"]`).hidden = false; });

  on('[data-att]', async ev => {
    const id = ev.currentTarget.dataset.att, me = ev.currentTarget.dataset.me === '1';
    if (me) await q(sb.from('attendance').delete().eq('session_id', id).eq('user_id', S.user.id).eq('week_start', S.data.week));
    else await q(sb.from('attendance').insert({ session_id: id, user_id: S.user.id, week_start: S.data.week }));
    toast(me ? 'Zrušeno' : 'Trenér uvidí, že dorazíš'); await refresh();
  });
  const confirmClick = (el, text) => { if (el.dataset.armed) return true; el.dataset.armed = '1'; const o = el.textContent; el.textContent = text; setTimeout(() => { if (el.isConnected) { el.textContent = o; delete el.dataset.armed; } }, 3000); return false; };
  on('[data-delses]', async ev => { if (!confirmClick(ev.currentTarget, 'Opravdu smazat?')) return; await q(sb.from('sessions').delete().eq('id', ev.currentTarget.dataset.delses)); await refresh(); });
  on('[data-delam]', async ev => { if (!confirmClick(ev.currentTarget, 'Opravdu?')) return; await q(sb.from('amateur_events').delete().eq('id', ev.currentTarget.dataset.delam)); await refresh(); });
  on('[data-deltopic]', async ev => { if (!confirmClick(ev.currentTarget, 'Opravdu smazat celé téma?')) return; await q(sb.from('forum_topics').delete().eq('id', ev.currentTarget.dataset.deltopic)); S.openTopic = null; toast('Téma smazáno'); await refresh(); });
  on('[data-delpost]', async ev => { if (!confirmClick(ev.currentTarget, 'Smazat?')) return; await q(sb.from('forum_posts').delete().eq('id', ev.currentTarget.dataset.delpost)); await refresh(); });
  on('[data-kickentry]', async ev => { if (!confirmClick(ev.currentTarget, 'Opravdu vyhodit?')) return; await q(sb.from('amateur_entries').delete().eq('id', ev.currentTarget.dataset.kickentry)); toast('Vyhozen z akce'); await refresh(); });
  on('[data-delentry]', async ev => { await q(sb.from('amateur_entries').delete().eq('id', ev.currentTarget.dataset.delentry)); await refresh(); });
  on('[data-delpro]', async ev => { if (!confirmClick(ev.currentTarget, 'Opravdu smazat turnaj?')) return; await q(sb.from('pro_events').delete().eq('id', ev.currentTarget.dataset.delpro)); S.openPro = null; await refresh(); });
  on('[data-delbout]', async ev => { await q(sb.from('pro_bouts').delete().eq('id', ev.currentTarget.dataset.delbout)); await refresh(); });
  document.querySelectorAll('[data-openpro]').forEach(el => { const open = () => { S.openPro = el.dataset.openpro; renderApp(false); }; el.onclick = open; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }; });
  on('[data-acc]', async ev => { await q(sb.from('memberships').update({ status: 'accepted', decided_at: new Date().toISOString() }).eq('gym_id', G()).eq('user_id', ev.currentTarget.dataset.acc)); toast('Přijato do týmu'); await refresh(); });
  on('[data-rej]', async ev => { await q(sb.from('memberships').update({ status: 'rejected', decided_at: new Date().toISOString() }).eq('gym_id', G()).eq('user_id', ev.currentTarget.dataset.rej)); toast('Žádost odmítnuta'); await refresh(); });
  on('[data-kick]', async ev => { if (!confirmClick(ev.currentTarget, 'Opravdu vyhodit z gymu?')) return; await q(sb.from('memberships').delete().eq('gym_id', G()).eq('user_id', ev.currentTarget.dataset.kick)); toast('Vyhozen z gymu'); await refresh(); });
  on('[data-join]', async ev => { const { error } = await sb.rpc('request_join', { g: ev.currentTarget.dataset.join }); if (error) throw error; toast('Žádost odeslána, trenér dostane upozornění'); await renderApp(); });
  on('[data-leave]', async ev => { if (!confirmClick(ev.currentTarget, 'Opravdu opustit?')) return; await q(sb.from('memberships').delete().eq('gym_id', ev.currentTarget.dataset.leave).eq('user_id', S.user.id)); toast('Opustil jsi gym'); await renderApp(); });
  on('[data-enter]', async ev => { S.gymId = ev.currentTarget.dataset.enter; S.tab = 'rozvrh'; await renderApp(); });
  const gs = $('gymSearch'); if (gs) gs.oninput = () => { gymSearch = gs.value; const pos = gs.selectionStart; $('view').innerHTML = renderGymList(); bindView(); const n = $('gymSearch'); n.focus(); n.setSelectionRange(pos, pos); };
}

// close notifications when clicking outside
document.addEventListener('click', e => { if (S.showNotifs && !e.target.closest('.npanel,#bell')) { S.showNotifs = false; renderApp(false); } });

// ---------- BOOT ----------
let booted = false;
async function boot() {
  const { data } = await sb.auth.getSession();
  S.user = data.session?.user || null;
  route(); booted = true;
}
sb.auth.onAuthStateChange((evt, session) => {
  const was = S.user?.id; S.user = session?.user || null;
  if (evt === 'PASSWORD_RECOVERY') { location.hash = 'nove-heslo'; return; }
  if (!booted) return;
  if ((S.user?.id) !== was) { allGyms = null; if (!S.user) { Object.assign(S, { profile: null, ownGym: null, memberships: [], gymId: null, tab: 'rozvrh', openPro: null, openTopic: null }); history.replaceState(null, '', location.pathname); } route(); }
});
// refresh notifications every minute
setInterval(async () => { if (S.user && S.profile && !document.hidden) { try { const before = S.notifs.filter(n => !n.read).length; await loadNotifs(); if (S.notifs.filter(n => !n.read).length !== before) renderApp(false); } catch (e) { } } }, 60000);
boot();
})();
