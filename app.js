{
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const KEY = 'ricettario';
const APP = 11; /* uguale a VERSIONE in sw.js */

/* ---------- dati ---------- */
let S, saveOk = true, salvati = false, undoState = null;
const load = () => {
  for (const k of [KEY, KEY + '-prima']) {
    try { const t = localStorage.getItem(k); if (t) { const d = sistema(JSON.parse(t)); salvati = true; return d; } } catch (e) { /* prova la copia precedente */ }
  }
  return nuovo();
};
const save = () => {
  try {
    const old = localStorage.getItem(KEY), now = JSON.stringify(S);
    localStorage.setItem(KEY, now);
    if (!saveOk) saveOk = true;
    if (old && old !== now) try { localStorage.setItem(KEY + '-prima', old); } catch (e) { /* la copia di riserva è facoltativa */ }
  } catch (e) {
    if (saveOk) setTimeout(() => toast('Il telefono non riesce a salvare. Salva una copia dalle impostazioni del ricettario.'), 50);
    saveOk = false;
  }
};
/* cambia i dati, salva, ridisegna; con un messaggio offre anche l'annulla */
const act = (fn, msg) => {
  const before = JSON.stringify(S);
  fn(); save(); draw();
  if (msg) { undoState = before; toast(msg, true); }
};
const rec = id => S.ricette.find(r => r.id === id);
const entry = id => { for (const [d, g] of Object.entries(S.piano)) for (const [m, l] of Object.entries(g)) { const e = l.find(x => x.id === id); if (e) return { d, m, e, l }; } };
const put = (d, m, e) => (((S.piano[d] ||= {})[m]) ||= []).push(e);
const pull = id => { const x = entry(id); if (!x) return; x.l.splice(x.l.indexOf(x.e), 1); if (!x.l.length) delete S.piano[x.d][x.m]; if (!Object.keys(S.piano[x.d]).length) delete S.piano[x.d]; return x; };
const pastiDi = d => PASTI.filter(m => S.opz.pasti.includes(m) || S.piano[d]?.[m]);
const reparti = () => [...REPARTI.slice(0, -1), ...S.reparti, 'Altro'];

/* piatti nella spesa: quelli del calendario restano collegati ai giorni scelti */
const piatti = () => [
  ...S.spesa.giorni.slice().sort().flatMap(d => PASTI.flatMap(m => (S.piano[d]?.[m] || []).filter(e => !e.av && rec(e.rid)).map(e => ({ r: rec(e.rid), p: e.p, eid: e.id, quando: cap(dfmt(d, { weekday: 'long' })) + ', ' + m.toLowerCase() })))),
  ...S.spesa.extra.filter(e => rec(e.rid)).map(e => ({ r: rec(e.rid), p: e.p, xid: e.id }))];
const voci = () => {
  const sp = S.spesa, out = [];
  for (const o of somma(piatti(), S.scelte)) {
    if (o.q <= (sp.via[o.k] ?? -1) + .001) continue;
    const preso = sp.fatti[o.k], ok = preso != null && o.q <= preso + .001;
    out.push({ ...o, ok, t: sp.q[o.k] || compra(o), manca: preso > 0 && !ok ? 'Ne servono altri ' + compra({ ...o, q: o.q - preso }) : '' });
  }
  for (const l of sp.libere) out.push({ k: 'x:' + l.id, n: l.n, t: '', da: [], cat: l.cat || reparto(l.n, S.scelte), ok: l.ok, libera: l });
  return out;
};

/* ---------- disegni: piastrelle di maiolica ---------- */
const DIS = {
  'Antipasti': '<path class="b" d="M22 74C40 66 60 48 76 24" fill="none" stroke-width="3"/><path class="v" d="M44 60c-16-2-22-12-24-20 14 0 22 8 24 20zM58 46c-14-6-16-16-14-26 12 4 18 14 14 26zM52 56c8 10 20 10 28 6-6-12-18-14-28-6zM66 38c8 6 16 4 22-2-8-8-18-6-22 2z"/><circle class="b" cx="34" cy="76" r="8"/><circle class="g" cx="64" cy="72" r="8"/>',
  'Primi': '<path class="g" d="M24 50c0-14 12-24 26-24s26 10 26 24z"/><path class="l" d="M32 50c0-10 8-16 18-16s18 6 18 16M40 50c0-6 4-9 10-9s10 3 10 9M30 40c10-10 30-10 40 0"/><path class="b" d="M16 50h68c0 18-14 30-34 30S16 68 16 50z"/><path class="w" d="M26 60c6 6 12-4 18 2s12-4 18 2 8 0 12-2" fill="none" stroke-width="3"/><path class="v" d="M50 26c-8-2-10-10-6-16 8 2 10 10 6 16zM51 26c2-8 10-10 15-6-2 7-9 10-15 6z"/>',
  'Secondi': '<path class="b" d="M14 50c12-20 38-24 56-4l16-14c-2 12-2 24 0 36L70 54c-18 20-44 16-56-4z"/><circle class="wf" cx="29" cy="46" r="4"/><path class="w" d="M40 38c5 8 5 16 0 24M50 38c5 8 5 16 0 24M60 42c3 6 3 12 0 16" fill="none" stroke-width="3"/><path class="g" d="M40 32c6-10 14-10 20-6l-4 9c-5-3-11-4-16-3zM42 68c4 8 10 8 16 4l-4-6c-4 2-8 2-12 2z"/>',
  'Contorni': '<path class="v" d="M50 86C28 80 22 58 30 40c12 6 18 18 20 46zM50 86c22-6 28-28 20-46-12 6-18 18-20 46z"/><path class="b" d="M50 80C36 62 36 36 50 16c14 20 14 46 0 64z"/><path class="w" d="M50 30v42M50 44l-7-6M50 44l7-6M50 58l-7-6M50 58l7-6" fill="none" stroke-width="3"/>',
  'Zuppe': '<path class="b" d="M14 50h72c0 16-10 26-20 30v5H34v-5C24 76 14 66 14 50z"/><path class="g" d="M10 44h80v8H10z"/><path class="w" d="M30 64c8 6 12-4 20 0s12 4 20 0" fill="none" stroke-width="3"/><path class="b" d="M36 34c-6-8 6-10 0-20M50 34c-6-8 6-10 0-20M64 34c-6-8 6-10 0-20" fill="none" stroke-width="4"/>',
  'Piatti unici': '<circle class="r" cx="50" cy="56" r="29"/><path class="v" d="M50 32c-6-8-16-8-22-3 5 8 14 10 22 3zM50 32c6-8 16-8 22-3-5 8-14 10-22 3zM47 32l2-16h5l-1 16z"/><path class="w" d="M32 56c0-8 4-13 9-15" fill="none" stroke-width="4"/>',
  'Dolci': '<circle class="b" cx="50" cy="50" r="34"/><circle class="wf" cx="50" cy="50" r="28"/><path class="g" d="M50 46 41 27a22 22 0 0 1 18 0zM54 47l12-18a22 22 0 0 1 9 15zM54 53l21 3a22 22 0 0 1-9 15zM50 54l9 19a22 22 0 0 1-18 0zM46 53 34 71a22 22 0 0 1-9-15zM46 47l-21-3a22 22 0 0 1 9-15z"/>'
};
const PESCE = /\b(pesce|orat[ae]|branzin|salmone|merluzz|baccal|tonno|gamber|calamar|polp[oi]\b|seppi|cozze|vongol|alici|acciugh|sgombr|trot[ae]|spada|platessa|sogliol)/;
const POLLO = '<path class="b" d="M36 66C18 50 26 22 50 18c26-4 40 20 26 38-10 13-24 8-32 16z"/><path class="wf" d="m38 64 8 8-14 13c1 7-8 10-11 4-6-2-4-11 3-11z"/><path class="b" d="m38 64 8 8-14 13c1 7-8 10-11 4-6-2-4-11 3-11z" fill="none" stroke-width="3"/><path class="w" d="M42 40c3-7 9-11 16-11" fill="none" stroke-width="4"/>';
const disegno = r => r.c === 'Secondi' && !PESCE.test(clean([r.n, ...r.ing.map(i => i.n)].join(' '))) ? POLLO : DIS[r.c];
const tile = r => FOTO.mini.has(r.foto) ? `<img class="tile" src="${esc(FOTO.mini.get(r.foto))}" alt="">` : `<svg class="tile t${PORTATE.indexOf(r.c)}" viewBox="0 0 100 100" aria-hidden="true"><path class="an" d="M0 0h20A20 20 0 0 1 0 20zM100 0v20A20 20 0 0 1 80 0zM100 100H80a20 20 0 0 1 20-20zM0 100V80a20 20 0 0 1 20 20z"/><path class="an2" d="M0 0h9A9 9 0 0 1 0 9zM100 0v9a9 9 0 0 1-9-9zM100 100h-9a9 9 0 0 1 9-9zM0 100v-9a9 9 0 0 1 9 9z"/><g transform="translate(12 12) scale(.76)">${disegno(r)}</g></svg>`;
const I = {
  timer: 'M12 6a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM12 10v4M9.5 2.500h5', foto: 'M3 7.500h4.500L9 5h6l1.500 2.500H21V19H3zM12 9.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z', gira: 'M20 12a8 8 0 1 1-2.500-5.800M20 3v4h-4',
  aiuto: 'M9 9.5a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18.2v.1M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19z', invia: 'M4 5h16v11H11l-5 4v-4H4z',
  piu: 'M12 5v14M5 12h14', meno: 'M5 12h14', chiudi: 'M6 6l12 12M18 6 6 18', cerca: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21', ingr: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 14.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  libro: 'M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14', cal: 'M4 6h16v14H4zM4 11h16M8 3v5M16 3v5', borsa: 'M5 8h14l1 12H4zM8.5 10V7a3.5 3.5 0 0 1 7 0v3', cuore: 'M12 20C5 15 3 11.5 3 8.500A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.500c0 3-2 6.5-9 11.500z', ok: 'M5 12.500l5 5L20 7', cond: 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8', orol: 'M4 12a8 8 0 1 0 3-6M4 4v4h4M12 8v5l3 2', cest: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const dosi = r => r.c === 'Dolci' ? r.p : S.opz.p;
const step = (p, a, x = '') => `<span class="step"><button data-a="${a}" ${x} data-d="-1" aria-label="Una persona in meno" ${p < 2 ? 'disabled' : ''}>${ic('meno')}</button><b aria-live="polite">${p} ${p === 1 ? 'persona' : 'persone'}</b><button data-a="${a}" ${x} data-d="1" aria-label="Una persona in più">${ic('piu')}</button></span>`;

/* ---------- schermate ---------- */
const U = { tab: 'ricette', q: '', f: '', week: 0, no: {} };
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent), inApp = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
let hideTip = false;

const head = (t, sub, btns) => `<header><div class="wall" aria-hidden="true"></div><div class="hrow"><h1>${t}</h1>${btns}</div>${sub}</header>`;
const voto = (n, w) => { const s = clean(n); return w.every(x => s.includes(x)) ? s.startsWith(w[0]) ? 3 : (' ' + s).includes(' ' + w[0]) ? 2 : 1 : 0; };
const trova = (q, f) => {
  const w = clean(q).split(' ').filter(Boolean);
  return S.ricette.filter(r => (!f || (f === '♥' ? r.fav : r.c === f || r.tag.includes(f))) &&
    w.every(x => clean([r.n, r.c, ...r.tag, ...r.ing.map(i => i.n)].join(' ')).includes(x)))
    .sort((a, b) => w.length ? voto(b.n, w) - voto(a.n, w) || a.n.localeCompare(b.n, 'it') : a.n.localeCompare(b.n, 'it'));
};
const card = r => `<button class="card" data-a="ricetta" data-id="${esc(r.id)}">${tile(r)}<b>${esc(r.n)}</b><small>${r.t ? r.t + ' min' : r.c}${r.fav ? ' <i class="fav" aria-label="preferita">' + ic('cuore') + '</i>' : ''}</small></button>`;
const griglia = () => {
  const l = trova(U.q, U.f);
  const rc = U.q || U.f || l.length < 7 ? [] : S.ricette.filter(r => r.ult).sort((a, b) => b.ult - a.ult).slice(0, 3);
  if (U.q && l.length) return `<div class="found">${l.map(r => `<button class="dish" data-a="ricetta" data-id="${esc(r.id)}">${tile(r)}<span><b>${esc(r.n)}</b><small>${r.c}${r.t ? ', ' + r.t + ' min' : ''}</small></span></button>`).join('')}</div>`;
  if (l.length) return (rc.length ? `<h2 class="lh">Aperte di recente</h2><div class="found">${rc.map(r => `<button class="dish" data-a="ricetta" data-id="${esc(r.id)}">${tile(r)}<span><b>${esc(r.n)}</b></span></button>`).join('')}</div><h2 class="lh">Tutte le ricette</h2>` : '') + `<div class="grid">${l.map(card).join('')}</div>`;
  if (!S.ricette.length) return `<div class="empty"><h2>Il ricettario è vuoto</h2><p>Scrivi la prima ricetta: bastano il nome e gli ingredienti.</p><button class="main" data-a="nuova">Scrivi una ricetta</button></div>`;
  return `<div class="empty"><h2>Nessuna ricetta trovata</h2><p>Prova con un ingrediente, oppure aggiungila tu.</p><button class="main" data-a="nuova">${U.q ? 'Crea "' + esc(U.q) + '"' : 'Scrivi una ricetta'}</button></div>`;
};
/* ---------- promemoria della copia: al massimo uno al mese e solo se c'è qualcosa da perdere ---------- */
const MESE = 30 * 864e5, PARTENZA = impronte(nuovo().ricette);
const novita = () => { const c = nota('copiate', {}); return S.ricette.filter(r => { const i = impronta(r); return i !== c[r.id] && i !== PARTENZA[r.id]; }).length; };
const nuoveO = n => n === 1 ? '1 ricetta nuova o cambiata' : n + ' ricette nuove o cambiate';
const copiaFatta = () => { segna('copiate', impronte(S.ricette)); segna('promemoria', { dal: Date.now() }); };
const promemoria = () => {
  const n = Date.now() - Math.max(S.copia, nota('promemoria', {}).dal || Date.now()) > MESE ? novita() : 0;
  if (!n) return '';
  F.prepara();
  return `<div class="tip" id="pc"><b>Metti al sicuro le tue ricette</b><p>Hai ${nuoveO(n)}${S.copia ? ' dall\'ultima copia' : ' e nessuna copia'}. Le ricette stanno solo su questo telefono: se lo perdi, lo cambi o cancelli l'app, spariscono.</p><p>La copia è un file con ricette, foto e diario. Tienilo in iCloud Drive o mandalo a una persona di fiducia: se serve, lo ricarichi dalle impostazioni del ricettario e ritrovi tutto.</p><div class="tipb"><button class="sec" data-a="esporta">Salva una copia</button><button data-a="rinvia">Ricordamelo tra un mese</button></div></div>`;
};
const proposta = (x, d, m) => x ? `<div class="idea"><button class="dish" data-a="accetta" data-d="${d}" data-m="${m}" data-id="${esc(x.r.id)}" aria-label="Metti ${esc(x.r.n)} a ${m.toLowerCase()}, ${dfmt(d, { weekday: 'long' })}">${tile(x.r)}<span><small>Idea</small><b>${esc(x.r.n)}</b><small>${esc(x.perche)}</small></span>${ic('piu')}</button>${x.altre ? `<button class="gira" data-a="altra" data-d="${d}" data-m="${m}" data-id="${esc(x.r.id)}" aria-label="Un'altra idea per ${m.toLowerCase()}, ${dfmt(d, { weekday: 'long' })}">${ic('gira')}</button>` : ''}</div>` : '';
const CONB = `<button class="rowb" data-a="con"><span><b>Cosa faccio con…</b><small>Scrivi i prodotti da usare, vedi i piatti</small></span><span class="lnk">Prova</span></button>`;
/* dove finirebbero i piatti: i primi pasti vuoti; i dolci si aggiungono alla prima cena senza dolce */
const posti = l => {
  const now = today(), h = new Date().getHours(), pasti = ['Pranzo', 'Cena'].filter(m => S.opz.pasti.includes(m)), ms = pasti.length ? pasti : S.opz.pasti, presi = new Set();
  const tutti = weekOf(monday(now)).concat(weekOf(addDays(monday(now), 7))).filter(d => d >= now).flatMap(d => PASTI.filter(m => ms.includes(m)).map(m => [d, m])).filter(([d, m]) => d > now || h < (m === 'Cena' ? 22 : 15));
  return l.map(r => {
    const dolce = r.c === 'Dolci', x = tutti.find(([d, m]) => !presi.has((dolce ? 'd' : '') + d + m) && (dolce ? m === ms[ms.length - 1] && !(S.piano[d]?.[m] || []).some(e => rec(e.rid)?.c === 'Dolci') : !S.piano[d]?.[m]));
    if (x) presi.add((dolce ? 'd' : '') + x[0] + x[1]);
    return x ? { r, d: x[0], m: x[1] } : { r };
  });
};
const V = {
  ricette() {
    const tags = [...new Set(S.ricette.flatMap(r => r.tag))].sort(), cs = PORTATE.filter(c => S.ricette.some(r => r.c === c));
    if (U.f && U.f !== '♥' && !cs.includes(U.f) && !tags.includes(U.f)) U.f = '';
    return head('Ricette', `<label class="search">${ic('cerca')}<input id="q" type="search" placeholder="Cerca una ricetta" aria-label="Cerca una ricetta" value="${esc(U.q)}" autocomplete="off" enterkeyhint="search"></label>`,
      `<button class="hb" data-a="aiuto" aria-label="Aiuto e richieste">${ic('aiuto')}</button><button class="hb" data-a="opzioni" aria-label="Impostazioni">${ic('ingr')}</button><button class="hb yel" data-a="nuova" aria-label="Scrivi una ricetta">${ic('piu')}</button>`) +
      (isIOS && !inApp && !hideTip ? `<div class="tip"><b>Prima installa l'app</b><p>In Safari tocca Condividi, poi "Aggiungi alla schermata Home". Le ricette scritte qui nel browser non passano all'app installata.</p><button data-a="tip">Ho capito</button></div>` : promemoria()) +
      `<div class="chips" role="group" aria-label="Filtra">${[['', 'Tutte'], ['♥', 'Preferite'], ...cs.map(c => [c, c]), ...tags.map(t => [t, cap(t)])].map(([v, t]) => `<button data-a="filtro" data-v="${esc(v)}" aria-pressed="${U.f === v}">${esc(t)}</button>`).join('')}</div>${S.ricette.length ? CONB : ''}<div id="list">${griglia()}</div>`;
  },
  settimana() {
    const now = today(), start = addDays(monday(now), U.week * 7), days = weekOf(start);
    const idea = S.opz.idee ? idee(S, days, voci().map(v => v.n), U.no) : {};
    const lab = dfmt(days[0], { day: 'numeric', month: 'short' }) + ' - ' + dfmt(days[6], { day: 'numeric', month: 'short' });
    return head('Settimana', `<div class="seg" role="group" aria-label="Settimana">${['Questa', 'Prossima'].map((t, i) => `<button data-a="week" data-v="${i}" aria-pressed="${U.week === i}">${t}</button>`).join('')}</div>`,
      `<button class="hb" data-a="storico" aria-label="Settimane passate">${ic('orol')}</button>`) +
      `<div class="wbar"><span>${lab}</span><button class="main sm" data-a="giorni">${ic('borsa')}Crea la spesa</button></div>${S.ricette.length ? CONB : ''}` +
      days.map(d => {
        const past = d < now;
        return `<section class="day${d === now ? ' now' : ''}${past ? ' past' : ''}" id="d${d}"><h2><span>${cap(dfmt(d, { weekday: 'short' }))}</span><b>${kdate(d).getDate()}</b>${d === now ? '<em>oggi</em>' : ''}</h2><div>${pastiDi(d).map(m => {
          const l = S.piano[d]?.[m] || [];
          return `<div class="meal"><h3>${m}</h3>${l.map(e => { const r = rec(e.rid); return `<button class="dish" data-a="pasto" data-id="${esc(e.id)}">${r ? tile(r) : '<span class="tile txt"></span>'}<span><b>${esc(e.n)}</b><small>${e.av ? 'Avanzi, niente spesa' : r ? e.p + (e.p === 1 ? ' persona' : ' persone') : 'Senza ricetta'}</small></span></button>`; }).join('')}${proposta(idea[d + '|' + m], d, m)}<button class="add${l.length || idea[d + '|' + m] ? ' mini' : ''}" data-a="scegli" data-d="${d}" data-m="${m}" aria-label="Aggiungi a ${m.toLowerCase()}, ${dfmt(d, { weekday: 'long' })}">${ic('piu')}${l.length ? 'Altro piatto' : idea[d + '|' + m] ? 'Scegli tu' : 'Scegli'}</button></div>`;
        }).join('')}</div></section>`;
      }).join('');
  },
  spesa() {
    const vs = voci(), ps = piatti(), done = vs.filter(v => v.ok).length;
    return head('Spesa', `<form class="search" id="free">${ic('piu')}<input id="fx" placeholder="Aggiungi una voce" aria-label="Aggiungi una voce alla spesa" autocomplete="off" enterkeyhint="done"><button>Aggiungi</button></form>`,
      `<button class="hb" data-a="condividi" aria-label="Condividi la lista">${ic('cond')}</button><button class="hb" data-a="svuota" aria-label="Svuota la spesa">${ic('cest')}</button>`) +
      `<button class="rowb" data-a="piatti"><span><b>${ps.length ? ps.length + (ps.length === 1 ? ' piatto in lista' : ' piatti in lista') : 'Nessun piatto in lista'}</b><small>${ps.length ? 'Vedi quali e per quante persone' : 'Scegli le ricette da cucinare'}</small></span><span class="lnk">${ps.length ? 'Modifica' : 'Scegli'}</span></button>` +
      (vs.length ? `<div class="prog"><i style="width:${done / vs.length * 100}%"></i></div><p class="count" aria-live="polite">${done === vs.length ? 'Hai preso tutto' : `${done} di ${vs.length} nel carrello`}</p>` +
        [...new Set([...reparti(), ...vs.map(v => v.cat)])].map(c => {
          const l = vs.filter(v => v.cat === c).sort((a, b) => a.ok - b.ok || a.n.localeCompare(b.n, 'it'));
          return l.length ? `<section class="aisle"><h2>${esc(c)}</h2>${l.map(v => `<div class="item${v.ok ? ' ok' : ''}"><button class="ck" role="checkbox" aria-checked="${v.ok}" aria-label="${esc(v.n)}" data-a="spunta" data-k="${esc(v.k)}">${ic('ok')}</button><button class="it" data-a="voce" data-k="${esc(v.k)}"><span><b>${esc(cap(v.n))}</b>${v.manca ? `<small class="warn">${v.manca}</small>` : v.da.length ? `<small>${esc(v.da.join(', '))}</small>` : ''}</span><strong>${esc(v.t)}</strong></button></div>`).join('')}</section>` : '';
        }).join('') : `<div class="empty"><h2>La lista è vuota</h2><p>Crea la spesa dai pasti in calendario, oppure scegli tu le ricette.</p><button class="main" data-a="giorni">Usa il calendario</button></div>`);
  }
};
const TABS = [['ricette', 'Ricette', 'libro'], ['settimana', 'Settimana', 'cal'], ['spesa', 'Spesa', 'borsa']];
const draw = () => {
  $('#app').innerHTML = `<main>${V[U.tab]()}</main>`;
  $('#tabs').hidden = false;
  $('#tabs').innerHTML = TABS.map(([k, t, i]) => `<button data-a="tab" data-v="${k}" ${U.tab === k ? 'aria-current="page"' : ''}>${ic(i)}${t}</button>`).join('');
};
const go = t => {
  U.tab = t; draw(); scrollTo(0, 0);
  if (t === 'settimana' && !U.week) { const n = $('#d' + today()); if (n && n.previousElementSibling?.classList.contains('day')) scrollTo(0, n.offsetTop - $('header').offsetHeight - 8); }
};

/* ---------- in cucina: schermo acceso e ritorno all'ultima ricetta ---------- */
const APERTA = KEY + '-aperta';
let cuoce = null, blocco = null;
const veglia = async () => {
  if (!cuoce || blocco || document.hidden || !navigator.wakeLock) return;
  try {
    const l = await navigator.wakeLock.request('screen');
    if (!cuoce || blocco) return l.release();
    blocco = l; l.addEventListener('release', () => { if (blocco === l) { blocco = null; segnala(); } }); segnala();
  } catch (e) { /* il telefono può rifiutare, per esempio con poca batteria */ }
};
const segnala = () => { const e = $('#sveglio'); if (e) e.style.visibility = blocco ? '' : 'hidden'; };
const ricorda = () => { try { if (cuoce) localStorage.setItem(APERTA, JSON.stringify({ ...cuoce, y: Math.round($('.sb', sheet)?.scrollTop || 0), t: Date.now() })); else localStorage.removeItem(APERTA); } catch (e) { /* facoltativo */ } };
const inCucina = (id, p) => { cuoce = { id, p }; ricorda(); segnala(); veglia(); };
const fuoriCucina = () => { if (!cuoce) return; cuoce = null; ricorda(); blocco?.release().catch(() => {}); blocco = null; };
const riprendi = () => {
  let x; try { x = JSON.parse(localStorage.getItem(APERTA)); } catch (e) { return; }
  if (!x || !rec(x.id) || !(Date.now() - x.t < 12 * 36e5)) return;
  F.ricetta(x.id, persone(+x.p || 1, 0)); const su = () => { $('.sb', sheet).scrollTop = +x.y || 0; };
  su();
  /* i caratteri, arrivando dopo, cambiano l'altezza: riposiziona, salvo che si stia già scorrendo */
  let tocco = false; sheet.addEventListener('pointerdown', () => { tocco = true; }, { once: true });
  document.fonts?.ready.then(() => { if (!tocco && cuoce?.id === x.id) su(); });
};
let ts;
document.addEventListener('scroll', e => { if (cuoce && e.target.className === 'sb') { clearTimeout(ts); ts = setTimeout(ricorda, 200); } }, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (cuoce) ricorda(); } else veglia(); });

/* ---------- fogli dal basso ---------- */
const sheet = $('#sheet'), T = $('#toast'), CT = $('#conta');
let reopen = null, dirty = false;
const open = (title, body, cls = '') => {
  const same = sheet.open && sheet.dataset.t === title, y = same ? $('.sb', sheet)?.scrollTop : 0;
  if (!same) { T.hidden = true; fuoriCucina(); }
  sheet.className = cls; sheet.dataset.t = title;
  sheet.innerHTML = `<div class="sh"><h2 id="sheet-title" tabindex="-1">${esc(title)}</h2><button class="x" data-a="chiudi" aria-label="Chiudi">${ic('chiudi')}</button></div><div class="sb">${body}</div>`;
  if (!sheet.open) { sheet.showModal(); $('#sheet-title').focus(); }
  $('.sb', sheet).scrollTop = y || 0; posa();
};
const close = () => { reopen = null; fuoriCucina(); dirty = false; if (sheet.open) sheet.close(); };
const chiudi = () => { if (dirty && $('.leave', sheet)) { const b = $('.leave', sheet); b.hidden = false; b.scrollIntoView({ block: 'center' }); } else close(); };
sheet.addEventListener('cancel', e => { e.preventDefault(); chiudi(); });
sheet.addEventListener('click', e => { if (e.target === sheet) chiudi(); });

const posa = () => (sheet.open ? sheet : document.body).append(CT, T);
sheet.addEventListener('close', () => { posa(); if (!sheet.open) fuoriCucina(); });
let tt;
const toast = (m, undo) => {
  const t = T; posa();
  t.innerHTML = `<span>${esc(m)}</span>${undo ? '<button data-a="annulla">Annulla</button>' : ''}`;
  t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, undo ? 6000 : 4000);
};

/* appunti che non fanno parte delle ricette: bozza della richiesta e passaggi fatti */
const nota = (k, v) => { try { const x = JSON.parse(localStorage.getItem(KEY + '-' + k)); return x && Array.isArray(x) === Array.isArray(v) ? x : v; } catch (e) { return v; } };
const segna = (k, v) => { try { localStorage.setItem(KEY + '-' + k, JSON.stringify(v)); } catch (e) { /* facoltativo */ } };
const TIPI = ['Qualcosa non va', 'Vorrei una novità', 'Ho una domanda'];
const PASSI = [
  ['Consenti gli script', 'Apri le Impostazioni dell\'iPhone, scorri fino in fondo e tocca App, poi Comandi, poi Avanzate. Attiva "Consenti esecuzione di script". Se non vedi la voce App, cerca Comandi direttamente nell\'elenco. Le voci sotto Accessibilità sono un\'altra cosa.'],
  ['Crea il comando', 'Apri l\'app Comandi e tocca +. Cerca l\'azione "Esegui JavaScript sulla pagina web" e aggiungila.'],
  ['Incolla il codice', 'Copia il codice da qui. In Comandi cancella il testo di esempio dentro l\'azione e incolla.'],
  ['Aggiungi la copia', 'Sotto, aggiungi una seconda azione: "Copia negli appunti".'],
  ['Mostralo in Safari', 'Apri i dettagli del comando e attiva "Mostra in Condivisione". Tra i tipi lascia solo "Pagine web Safari".'],
  ['Dagli un nome', 'Chiamalo "Copia ricetta" e tocca Fine.'],
  ['Provalo', 'Apri una ricetta in Safari, tocca Condividi e poi "Copia ricetta". Se chiede il permesso di leggere la pagina, consenti.']
];
const TIMER = 'Timer ricetta';
const PASSI_T = [
  ['Crea il comando', 'Apri l\'app Comandi e tocca +. Cerca l\'azione "Avvia timer", quella di Orologio, e aggiungila.'],
  ['Fagli usare i minuti della ricetta', 'Nell\'azione tocca il numero della durata, cancellalo e scegli la variabile "Input comando rapido". L\'unità deve restare "minuti".'],
  ['Dagli un nome', `Chiamalo "${TIMER}", scritto proprio così, e tocca Fine.`],
  ['Provalo', 'Tocca il pulsante qui sotto: deve partire un timer di 1 minuto. Se l\'iPhone chiede il permesso, consenti.']
];
const TROVA = `<div class="leave"><b>Prima trova l'app Comandi</b><p>È l'app gratuita di Apple, chiamata anche Comandi Rapidi. Dalla schermata Home scorri verso il basso e cerca "Comandi". Se non c'è, scaricala dall'App Store: lo sviluppatore deve essere Apple.</p><a class="sec" href="https://apps.apple.com/it/app/comandi/id1462947752" target="_blank" rel="noopener noreferrer">Apri Comandi nell'App Store</a></div>`;
const guida = (k, passi, extra) => {
  const f = nota(k, []), n = passi.filter((x, i) => f.includes(i)).length;
  return `<p class="count in" aria-live="polite">${n === passi.length ? 'Preparazione completata' : `${n} di ${passi.length} fatti`}</p>` +
    passi.map(([t, d], i) => `<div class="pg${f.includes(i) ? ' ok' : ''}"><button class="ck" role="checkbox" aria-checked="${f.includes(i)}" aria-label="${esc(t)}" data-a="passo" data-k="${k}" data-i="${i}">${ic('ok')}</button><div><b>${i + 1}. ${esc(t)}</b><p>${esc(d)}</p>${extra[i] || ''}</div></div>`).join('');
};
const timerPronto = () => nota('guida-timer', []).length === PASSI_T.length;
/* suona con l'app chiusa perché il timer è quello di Orologio: qui si passano solo i minuti */
const timerIphone = t => {
  if (!isIOS) return toast('Il timer dell\'iPhone parte solo da un iPhone.');
  const a = document.createElement('a'); a.href = `shortcuts://run-shortcut?name=${encodeURIComponent(TIMER)}&input=text&text=${t}`; document.body.append(a); a.click(); a.remove();
};

/* ---------- conto alla rovescia dentro l'app: vale solo finché l'app è aperta ---------- */
let conti = nota('conti', []).filter(x => x && +x.fine && Date.now() - x.fine < 36e5), audio = null, tic = null;
const mmss = s => (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60);
const suona = () => {
  if (!audio) return;
  try { navigator.vibrate?.(400); } catch (e) { /* facoltativo */ }
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    audio.resume();
    for (const [i, f] of [880, 1175, 880].entries()) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .22; o.frequency.value = f; g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .21); }
  } catch (e) { /* resta l'avviso scritto */ }
};
const disegnaConti = () => {
  CT.hidden = !conti.length; document.body.classList.toggle('conta', !!conti.length);
  CT.innerHTML = conti.map(x => { const s = Math.ceil((x.fine - Date.now()) / 1000); return `<div class="${s > 0 ? '' : 'fine'}"${s > 0 ? '' : ' role="alert"'}><b>${s > 0 ? mmss(s) : 'Tempo scaduto'}</b><span>${esc(x.n)}</span><button data-a="fermaconto" data-id="${esc(x.id)}">${s > 0 ? 'Annulla' : 'Ferma'}</button></div>`; }).join('');
  if (!conti.length) { clearInterval(tic); tic = null; try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) { /* facoltativo */ } }
};
const batti = () => { if (conti.some(x => x.fine <= Date.now() && Date.now() - x.fine < 12e4)) suona(); disegnaConti(); };
const conta = () => { segna('conti', conti); disegnaConti(); if (conti.length && !tic) tic = setInterval(batti, 1000); };
const minutiT = (t, d) => Math.min(1439, Math.max(1, t + d * (t > 20 || t === 20 && d > 0 ? 5 : 1)));
const pannello = t => `<div class="tp" data-t="${t}"><span class="step"><button data-a="tpiu" data-d="-1" aria-label="Meno tempo">${ic('meno')}</button><b aria-live="polite">${durata(t)}</b><button data-a="tpiu" data-d="1" aria-label="Più tempo">${ic('piu')}</button></span><button class="main" data-a="tiphone">${ic('timer')}Avvia sull'iPhone</button><small>${timerPronto() ? 'Suona anche con l\'app chiusa.' : 'Suona anche con l\'app chiusa. La prima volta va preparato.'}</small><button class="sec" data-a="tqui">Conta nell'app</button><small>Suona solo se l'app resta aperta.</small></div>`;
const passo = s => tempi(s).map(x => x.t ? `<button class="tm" data-a="tempo" data-t="${x.t}" aria-expanded="false">${ic('timer')}${esc(x.s)}</button>` : esc(x.s)).join('');

const fotoDi = r => FOTO.mini.has(r.foto) ? r.foto : '';
const mostraFoto = async id => {
  const x = await FOTO.intera(id).catch(() => null), i = $('#foto');
  if (x && i && i.dataset.f === id) i.src = x;
};
const GIORNO = { day: 'numeric', month: 'long', year: 'numeric' };
const prova = id => { const b = nota('prova', {}); return b.id === id ? b : { id, t: '', e: '' }; };
const richiesta = () => {
  const t = $('#rq').value.trim();
  if (!t) { const e = $('#rq-err'); e.textContent = 'Scrivi prima la tua richiesta.'; e.hidden = false; $('#rq').focus(); return ''; }
  return `Ricettario: ${TIPI[nota('richiesta', { k: 0 }).k] || TIPI[0]}\n\n${t}\n\n(versione ${APP})`;
};
/* due tocchi in due punti diversi: il primo apre la domanda, il secondo elimina */
const cestina = r => `<button type="button" class="danger" data-a="chiedi">${ic('cest')}Elimina ricetta</button><div class="leave" id="del" role="alertdialog" aria-label="Conferma eliminazione" hidden><p>Vuoi eliminare <b>${esc(r.n)}</b>? Spariscono anche foto e diario. Se è in calendario, resta solo il nome.</p><button type="button" class="sec" data-a="tieni">No, tienila</button><button type="button" class="danger fill" data-a="elimina" data-id="${esc(r.id)}">Sì, elimina la ricetta</button></div>`;
const F = {
  ricetta(id, p) {
    const r = rec(id); if (!r) return close();
    F.p = p || F.p; reopen = () => F.ricetta(id);
    if (cuoce?.id !== id) { r.ult = Date.now(); save(); if (U.tab === 'ricette') $('#list').innerHTML = griglia(); }
    const ft = fotoDi(r), dia = r.diario.slice().sort((a, b) => b.d.localeCompare(a.d) || r.diario.indexOf(b) - r.diario.indexOf(a)), bz = prova(id);
    open(r.n, `${ft ? `<figure><img id="foto" data-f="${esc(ft)}" src="${esc(FOTO.mini.get(ft))}" alt="Foto di ${esc(r.n)}">${ft === 'esempio' ? '<figcaption>Foto di esempio: puoi cambiarla con la tua</figcaption>' : ''}</figure>` : ''}<div class="rh${ft ? ' solo' : ''}">${ft ? '' : tile(r)}<div><p>${r.c}${r.t ? ', ' + r.t + ' minuti' : ''}</p>${r.tag.length ? `<p class="tags">${r.tag.map(t => `<span>${esc(t)}</span>`).join('')}</p>` : ''}<div class="acts"><button data-a="fav" data-id="${esc(id)}" aria-pressed="${r.fav}">${ic('cuore')}Preferita</button><button data-a="modifica" data-id="${esc(id)}">Modifica</button><label class="file">${ic('foto')}${ft ? 'Cambia foto' : 'Aggiungi foto'}<input type="file" id="ff" accept="image/*" data-id="${esc(id)}" aria-label="${ft ? 'Cambia foto' : 'Aggiungi foto'}"></label>${ft ? `<button data-a="viafoto" data-id="${esc(id)}">Togli foto</button>` : ''}</div></div></div>
      ${dia.length ? `<p class="ultima"><b>Dall'ultima prova</b>${esc(dia[0].t)}</p>` : ''}
      <p class="sveglio" id="sveglio" style="visibility:hidden">Lo schermo resta acceso</p><div class="bar">${step(F.p, 'pers')}</div><div class="two"><button class="main" data-a="metti" data-id="${esc(id)}">${ic('cal')}Metti in calendario</button><button class="sec" data-a="inspesa" data-id="${esc(id)}">${ic('borsa')}Metti nella spesa</button></div>
      <h3>Ingredienti</h3><ul class="ings">${r.ing.map(i => `<li><span>${esc(cap(i.n))}</span><b>${esc(qty(i.q * F.p / r.p, i.u))}</b></li>`).join('') || '<li>Nessun ingrediente</li>'}</ul>
      ${r.passi.length ? `<h3>Preparazione</h3><ol class="steps">${r.passi.map(s => `<li>${passo(s)}</li>`).join('')}</ol>` : ''}${r.nota ? `<h3>Note</h3><p class="note">${esc(r.nota)}</p>` : ''}
      <h3>Diario delle prove</h3><form id="dp"><label>${bz.e ? 'Correggi la nota' : 'Com\'è venuta? Cosa cambieresti?'}<textarea id="dt" rows="2" placeholder="La prossima volta meno zucchero">${esc(bz.t)}</textarea></label><button class="sec">${bz.e ? 'Salva la correzione' : 'Aggiungi al diario'}</button></form>
      ${dia.map(x => `<div class="dia"><button data-a="correggi" data-id="${esc(id)}" data-x="${esc(x.id)}" aria-label="Correggi la nota del ${dfmt(x.d, GIORNO)}"><small>${dfmt(x.d, GIORNO)}</small>${esc(x.t)}</button><button data-a="viaprova" data-id="${esc(id)}" data-x="${esc(x.id)}" aria-label="Togli la nota del ${dfmt(x.d, GIORNO)}">${ic('chiudi')}</button></div>`).join('')}${cestina(r)}`);
    inCucina(id, F.p); if (ft) mostraFoto(ft);
  },
  nuova() {
    reopen = null;
    open('Aggiungi ricetta', `<button class="opt" data-a="scrivi">${ic('piu')}<span><b>Scrivila tu</b><small>Nome, ingredienti e preparazione</small></span></button><button class="opt" data-a="importa">${ic('libro')}<span><b>Importa da un sito</b><small>GialloZafferano e altri: l'app compila la ricetta</small></span></button><button class="opt" data-a="carica">${ic('borsa')}<span><b>Carica un file di ricette</b><small>Un file ricevuto, per esempio su WhatsApp</small></span></button>`);
  },
  importa(msg) {
    reopen = null;
    open('Importa da un sito', `<button class="main" data-a="incollaric">Incolla la ricetta copiata</button><p class="err" id="im-err" role="alert" ${msg ? '' : 'hidden'}>${esc(msg)}</p>
      <button class="opt" data-a="comando">${ic('libro')}<span><b>Prepara la lettura automatica</b><small>Si fa una volta sola. Poi in Safari bastano due tocchi per copiare la ricetta di GialloZafferano e di molti altri siti</small></span></button>
      <h3>Senza lettura automatica</h3><p class="note">Copia dalla pagina il testo dal titolo alla fine della preparazione e incollalo qui.</p><label>Testo della ricetta<textarea id="im" rows="7" placeholder="Pasta alla Norma&#10;Ingredienti per 4 persone&#10;Rigatoni 320 g&#10;Preparazione&#10;Lava le melanzane…"></textarea></label><button class="sec" data-a="leggiric">Compila la ricetta</button>`);
  },
  comando() {
    reopen = F.comando;
    open('Lettura automatica', `<p class="note">Si prepara una volta sola, con l'app Comandi di Apple. Serve solo per copiare le ricette dai siti: per caricare un file ricevuto non occorre.</p><button class="sec" data-a="carica">Devo solo caricare un file</button>${TROVA}<p class="note">Spunta ogni passaggio quando l'hai fatto: se cambi app, qui ritrovi il punto.</p>${guida('guida', PASSI, { 2: `<button class="main" data-a="copiascript">Copia il codice</button><p class="err" id="cs-err" role="alert" hidden></p><textarea id="cs" rows="4" readonly hidden aria-label="Codice da copiare">${esc(SCRIPT)}</textarea>` })}
      <h3>Ogni volta che trovi una ricetta</h3><p>In Safari tocca Condividi e poi "Copia ricetta". Torna qui, tocca + e "Importa da un sito", poi "Incolla la ricetta copiata".</p><button class="sec" data-a="importa">Incolla una ricetta adesso</button><button class="sec" data-a="aiuto">Non riesco, chiedo aiuto</button>
      <p class="note">Legge solo la pagina che hai aperto tu. Usala per il tuo ricettario personale: i testi restano dei siti che li pubblicano.</p>`);
  },
  timer() {
    reopen = F.timer;
    open('Timer dell\'iPhone', `<p class="note">Si prepara una volta sola, con l'app Comandi di Apple. Poi dai passaggi di una ricetta parte il timer di Orologio, già impostato: suona anche se chiudi il Ricettario.</p>${TROVA}${guida('guida-timer', PASSI_T, { 3: '<button class="main" data-a="provatimer">Prova con 1 minuto</button>' })}
      <h3>Mentre cucini</h3><p>Nella preparazione tocca un tempo, per esempio "35 minuti", poi "Avvia sull'iPhone". Quando torni nel Ricettario ritrovi la ricetta allo stesso punto.</p>${F.torna && rec(F.torna) ? `<button class="sec" data-a="ricetta" data-id="${esc(F.torna)}" data-p="${F.p}">Torna alla ricetta</button>` : ''}`);
  },
  /* la richiesta parte da WhatsApp o da Condividi: l'app non contiene recapiti e non invia nulla da sola */
  aiuto() {
    reopen = null; const b = nota('richiesta', { t: '', k: 0 });
    open('Aiuto e richieste', `<h3>Manda una richiesta</h3><p class="note">Scrivi cosa non va o cosa vorresti. Poi scegli la chat di chi ti ha dato l'app.</p>
      <div class="chips in" role="group" aria-label="Tipo di richiesta">${TIPI.map((t, i) => `<button data-a="tipo" data-i="${i}" aria-pressed="${b.k === i}">${t}</button>`).join('')}</div>
      <label>La tua richiesta<textarea id="rq" rows="5" placeholder="Per esempio: vorrei ordinare le ricette dalla più nuova">${esc(b.t)}</textarea></label><p class="err" id="rq-err" role="alert" hidden></p>
      <button class="main" data-a="whatsapp">${ic('invia')}Scrivi su WhatsApp</button><button class="sec" data-a="altrimenti">${ic('cond')}Condividi in un altro modo</button>
      <p class="note">Il messaggio parte solo quando premi Invia nella chat. Contiene il testo che hai scritto e la versione dell'app, nient'altro.</p>
      <h3>Guide</h3><button class="opt" data-a="comando">${ic('libro')}<span><b>Leggere le ricette dai siti</b><small>${nota('guida', []).length ? 'Riprendi la preparazione' : 'GialloZafferano e altri, si prepara una volta'}</small></span></button><button class="opt" data-a="timer">${ic('timer')}<span><b>Timer che suona ad app chiusa</b><small>${timerPronto() ? 'Già preparato' : nota('guida-timer', []).length ? 'Riprendi la preparazione' : 'Si prepara una volta, bastano due minuti'}</small></span></button>
      <details><summary>Mettere l'app nella schermata Home</summary><p>In Safari tocca i tre puntini, Condividi e "Aggiungi alla schermata Home". Lascia attivo "Apri come app web", poi usa sempre l'app dalla sua icona.</p></details>
      <details><summary>Caricare un file di ricette</summary><p>Salva in File il file ricevuto. Poi, qui nel ricettario, tocca il pulsante sotto e "Carica un file di ricette", scegli il file e infine "Aggiungi alle mie ricette". Non servono l'app Comandi né le Impostazioni dell'iPhone.</p><button class="sec" data-a="carica">Vai a Carica un file</button></details>
      <details><summary>Non perdere le ricette</summary><p>Le ricette sono solo su questo telefono. Una volta al mese, se ci sono novità, l'app ti ricorda di salvare una copia. Puoi farlo quando vuoi dalle impostazioni del ricettario, con "Salva una copia", e sempre prima di cambiare telefono o rimuovere l'app.</p></details><p class="note">Versione ${APP}</p>`);
  },
  modifica(id, bozza) {
    const r = rec(id) || bozza || { n: U.tab === 'ricette' ? U.q : '', c: 'Primi', p: S.opz.p, t: '', tag: [], ing: [], passi: [] };
    reopen = null; F.id = id;
    open(id ? 'Modifica ricetta' : 'Nuova ricetta', `<form id="ed" novalidate>${bozza ? `<p class="tip in"><b>Controlla prima di salvare</b><br>${bozza.ing.length ? 'Ho trovato ' + bozza.ing.length + ' ingredienti' : 'Non ho trovato gli ingredienti'} e ${bozza.passi.length ? bozza.passi.length + ' passaggi' : 'nessun passaggio'}. Verifica anche portata, persone e quantità.</p>` : ''}
      <label>Nome<input id="e-n" value="${esc(r.n)}" autocomplete="off"></label><p class="err" id="e-err" role="alert" hidden></p>
      <label>Portata<select id="e-c">${PORTATE.map(c => `<option ${c === r.c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <div class="two"><label>Persone<input id="e-p" inputmode="numeric" value="${r.p}"></label><label>Minuti<input id="e-t" inputmode="numeric" value="${r.t || ''}"></label></div>
      <h3>Ingredienti</h3><div id="e-i">${(r.ing.length ? r.ing : [null, null, null]).map(F.riga).join('')}</div>
      <div class="acts"><button type="button" data-a="piuing">${ic('piu')}Aggiungi riga</button><button type="button" data-a="incolla">Incolla un elenco</button></div>
      <div id="e-paste" hidden><label>Un ingrediente per riga<textarea id="e-pt" rows="5" placeholder="200 g di farina&#10;2 uova&#10;sale q.b."></textarea></label><button type="button" class="sec" data-a="leggi">Inserisci gli ingredienti</button></div>
      <h3>Preparazione</h3><label>Un passaggio per riga<textarea id="e-s" rows="7">${esc(r.passi.join('\n'))}</textarea></label>
      <label>Etichette, separate da virgole<input id="e-g" value="${esc(r.tag.join(', '))}" placeholder="veloce, vegetariano" autocapitalize="none"></label>
      <label>Note<textarea id="e-o" rows="2">${esc(r.nota || '')}</textarea></label>
      <div class="leave" hidden><p>Vuoi uscire senza salvare?</p><button type="button" class="danger" data-a="esci">Esci senza salvare</button></div>
      <div class="foot"><button class="main">Salva ricetta</button></div>
      ${id ? cestina(r) : ''}</form>`, 'full');
  },
  riga: i => `<div class="ri"><input class="iq" inputmode="decimal" aria-label="Quantità" placeholder="Q.tà" value="${i && i.q ? esc(it(i.q, 3)) : ''}"><select class="iu" aria-label="Unità">${UNITA.map(u => `<option ${(i ? i.u : 'g') === u ? 'selected' : ''}>${u}</option>`).join('')}</select><input class="in" aria-label="Ingrediente" placeholder="Ingrediente" value="${i ? esc(i.n) : ''}" autocomplete="off"><button type="button" data-a="viaing" aria-label="Togli ingrediente">${ic('chiudi')}</button></div>`,
  salva() {
    const v = i => $('#' + i).value.trim(), n = v('e-n');
    if (!n) { const e = $('#e-err'); e.textContent = 'Scrivi il nome della ricetta per salvarla.'; e.hidden = false; $('#e-n').focus(); return; }
    const ing = [...document.querySelectorAll('.ri')].map(x => ({ q: num($('.iq', x).value), u: $('.iu', x).value, n: $('.in', x).value.trim() })).filter(i => i.n).map(i => i.q || i.u === 'q.b.' ? i : { ...i, u: 'q.b.' });
    const lines = s => s.split('\n').map(x => x.trim()).filter(Boolean), old = rec(F.id);
    const r = { id: F.id || uid(), n, c: v('e-c'), p: Math.min(99, Math.max(1, Math.round(num(v('e-p'))) || 2)), t: Math.round(num(v('e-t'))), tag: [...new Set(v('e-g').split(',').map(x => x.trim().toLowerCase()).filter(Boolean))], ing, passi: lines(v('e-s')), nota: v('e-o'), ult: old?.ult || 0, fav: !!old?.fav, uso: old?.uso || 0, foto: old?.foto || '', diario: old?.diario || [] };
    dirty = false;
    act(() => {
      if (old) { S.ricette[S.ricette.indexOf(old)] = r; for (const [d, g] of Object.entries(S.piano)) if (d >= today()) for (const l of Object.values(g)) for (const e of l) if (e.rid === r.id) e.n = n; }
      else { S.ricette.push(r); U.q = ''; U.f = ''; }
    });
    F.ricetta(r.id, F.p); toast('Ricetta salvata');
  },
  con() {
    reopen = F.con; F.cq = ''; F.ci = 0;
    open('Cosa faccio con…', `<form class="search" id="cf1">${ic('piu')}<input id="cx" placeholder="Zucchine, uova, ricotta" aria-label="Prodotti da usare" autocomplete="off" enterkeyhint="done"><button>Aggiungi</button></form><div id="cr">${F.conEsito()}</div>`);
  },
  conEsito() {
    const pr = nota('prodotti', []), w = clean(F.cq), conta = new Map();
    for (const r of S.ricette) for (const n of new Set(r.ing.filter(i => w || i.u !== 'q.b.' && !BASE.test(clean(i.n))).map(i => nudo(i.n)))) { const k = ikey(n), x = conta.get(k) || { n, q: 0 }; x.q++; conta.set(k, x); }
    const gia = pr.map(ikey), idee = [...conta].filter(([k, x]) => !gia.includes(k) && (!w || (' ' + clean(x.n)).includes(' ' + w))).sort((a, b) => b[1].q - a[1].q).slice(0, w ? 6 : 8).map(x => x[1].n);
    const sceltaP = idee.length ? `<div class="chips in" role="group" aria-label="Ingredienti delle tue ricette">${idee.map(n => `<button data-a="conpiu" data-v="${esc(n)}">${ic('piu')}${esc(cap(n))}</button>`).join('')}</div>` : '';
    const scelti = pr.length ? `<div class="chips in" role="group" aria-label="Prodotti scelti">${pr.map((n, i) => `<button class="on" data-a="conmeno" data-i="${i}" aria-label="Togli ${esc(n)}">${esc(cap(n))}${ic('chiudi')}</button>`).join('')}${pr.length > 1 ? '<button class="txtb" data-a="convia">Togli tutti</button>' : ''}</div>` : '';
    if (!pr.length || w) return scelti + (pr.length ? '' : '<p class="note">Aggiungi quello che hai da consumare. Cerco tra le ricette che hai salvato.</p>') + (idee.length ? `<h3>${w ? 'Forse cerchi' : 'Dalle tue ricette'}</h3>` : '') + sceltaP;
    const e = conProdotti(S.ricette, pr), righe = l => esc(elenco(l.map(x => x.toLowerCase()))), n = pr.length;
    const riga = (x, sotto) => `<button class="dish" data-a="ricetta" data-id="${esc(x.r.id)}">${tile(x.r)}<span><b>${esc(x.r.n)}</b><small>${sotto}</small></span></button>`;
    let out = scelti;
    if (e.mancano.length) out += `<p class="note">${e.mancano.length === n ? 'Nessuna ricetta salvata usa ' : 'Nelle tue ricette non trovo '}${righe(e.mancano)}.</p>`;
    if (e.combo.length) {
      const g = e.combo[F.ci % e.combo.length], ps = posti(g.map(x => x.r)); F.combo = ps;
      out += `<section class="combo"><h3>${e.quanti === n ? 'Insieme li usano tutti' : `Insieme ne usano ${e.quanti} su ${n}`}</h3>${g.map((x, i) => riga(x, 'Usa ' + righe(x.usa) + (ps[i].d ? `<br>${cap(dfmt(ps[i].d, { weekday: 'long', day: 'numeric' }))}, ${ps[i].m.toLowerCase()}` : '<br>Nessun pasto libero'))).join('')}
        ${ps.some(x => x.d) ? `<button class="main" data-a="concal">${ic('cal')}Metti nella settimana</button>` : ''}${e.combo.length > 1 ? `<button class="sec" data-a="conaltra">${ic('gira')}Un'altra combinazione</button>` : ''}</section>`;
    }
    if (e.piatti.length) out += `<h3>${n === 1 ? 'Piatti che lo usano' : e.piatti[0].usa.length === n ? 'Li usano tutti, o quasi' : 'Un piatto alla volta'}</h3>` + e.piatti.slice(0, 20).map(x => riga(x, n === 1 ? (x.r.t ? x.r.t + ' min, ' : '') + x.r.c.toLowerCase() : x.usa.length === n ? 'Li usa tutti' : 'Usa ' + righe(x.usa))).join('') + (e.piatti.length > 20 ? `<p class="note">E altri ${e.piatti.length - 20}. Aggiungi un prodotto per restringere.</p>` : '');
    return out + (idee.length ? '<h3>Aggiungi ancora</h3>' + sceltaP : '');
  },
  conSegna(l) { const v = []; for (const x of l) if (!v.some(y => ikey(y) === ikey(x))) v.push(x.slice(0, 60)); segna('prodotti', v.slice(0, 12)); F.cq = ''; F.ci = 0; const i = $('#cx'); if (i) i.value = ''; $('#cr').innerHTML = F.conEsito(); if (l.length > 12) toast('Al massimo 12 prodotti.'); },
  /* scelta del piatto per un pasto (o per la spesa, se manca il giorno) */
  scegli(d, m) {
    F.d = d; F.m = m; F.p = S.opz.p; F.sq = ''; reopen = null;
    open(d ? `${m}, ${dfmt(d, { weekday: 'long', day: 'numeric' })}` : 'Ricetta per la spesa', `<div class="bar" id="pp">${step(F.p, 'perspick')}</div><label class="search">${ic('cerca')}<input id="sq" type="search" placeholder="${d ? 'Cerca, o scrivi cosa mangi' : 'Cerca una ricetta'}" aria-label="Cerca un piatto" autocomplete="off"></label>${d ? `<div class="acts">${['Avanzi', 'Fuori a cena', 'Pizza d\'asporto'].map(t => `<button data-a="testo" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}<div id="sl">${F.lista()}</div>`);
  },
  lista() {
    let l = trova(F.sq, ''); if (!F.sq) l = l.sort((a, b) => b.fav - a.fav || b.uso - a.uso);
    return (F.sq && F.d ? `<button class="dish" data-a="testo" data-v="${esc(F.sq)}"><span class="tile txt"></span><span><b>${esc(F.sq)}</b><small>Aggiungi senza ricetta</small></span></button>` : '') +
      l.map(r => `<button class="dish" data-a="prendi" data-id="${esc(r.id)}">${tile(r)}<span><b>${esc(r.n)}</b><small>${r.t ? r.t + ' min, ' : ''}${r.c.toLowerCase()}${r.fav ? ', preferita' : ''}</small></span></button>`).join('') || '<p class="note">Nessuna ricetta con questo nome.</p>';
  },
  pasto(id) {
    const x = entry(id); if (!x) return close();
    const r = rec(x.e.rid); reopen = () => F.pasto(id);
    open(x.e.n, `<p class="note">${x.m}, ${dfmt(x.d, { weekday: 'long', day: 'numeric', month: 'long' })}</p>${r ? `<div class="bar">${step(x.e.p, 'persmeal', `data-id="${esc(id)}"`)}</div><label class="sw"><input type="checkbox" id="av" data-id="${esc(id)}" ${x.e.av ? 'checked' : ''}><span><b>Sono avanzi</b><small>Gli ingredienti non vanno nella spesa</small></span></label><button class="sec" data-a="ricetta" data-id="${esc(r.id)}" data-p="${x.e.p}">Apri la ricetta</button>` : ''}
      <div class="two"><button class="sec" data-a="dove" data-id="${esc(id)}" data-v="sposta">Sposta</button><button class="sec" data-a="dove" data-id="${esc(id)}" data-v="copia">Copia</button></div><button class="danger" data-a="viapasto" data-id="${esc(id)}">Togli dal calendario</button>`);
  },
  dove(id, modo) {
    F.modo = modo; F.id = id; reopen = null; const now = today(), s = monday(now);
    open({ sposta: 'Sposta in', copia: 'Copia in', metti: 'Metti in calendario' }[modo], [0, 7].map(w => `<h3>${w ? 'Prossima settimana' : 'Questa settimana'}</h3>` + weekOf(addDays(s, w)).filter(d => d >= now).map(d => `<div class="wh"><b>${cap(dfmt(d, { weekday: 'short', day: 'numeric' }))}</b>${PASTI.filter(m => S.opz.pasti.includes(m)).map(m => `<button data-a="qui" data-d="${d}" data-m="${m}">${m}${S.piano[d]?.[m] ? `<small>${esc(S.piano[d][m][0].n)}</small>` : ''}</button>`).join('')}</div>`).join('')).join(''));
  },
  giorni() {
    const now = today(), s = monday(now), days = [...weekOf(s), ...weekOf(addDays(s, 7))].filter(d => d >= now), n = d => Object.values(S.piano[d] || {}).flat().filter(e => !e.av && rec(e.rid)).length;
    const had = days.some(d => S.spesa.giorni.includes(d)), attiva = voci().length > 0; reopen = null;
    const con = days.filter(n);
    if (!con.length) return open('Crea la spesa', `<p class="note">Il calendario non ha ancora ricette. Mettine almeno una, poi torna qui.</p><button class="main" data-a="tab" data-v="settimana">Vai alla settimana</button>`);
    open('Crea la spesa', `<p class="note">Scegli i giorni per cui comprare.</p>${con.map(d => `<label class="sw"><input type="checkbox" class="gd" value="${d}" ${had ? S.spesa.giorni.includes(d) ? 'checked' : '' : monday(d) === addDays(s, U.week * 7) || !con.some(x => monday(x) === addDays(s, U.week * 7)) ? 'checked' : ''}><span><b>${cap(dfmt(d, { weekday: 'long', day: 'numeric' }))}</b><small>${esc(Object.values(S.piano[d]).flat().filter(e => !e.av && rec(e.rid)).map(e => e.n).join(', '))}</small></span></label>`).join('')}<div class="foot"><button class="main" data-a="faispesa">${attiva ? 'Aggiorna la spesa' : 'Crea la spesa'}</button>${attiva ? '<button class="sec" data-a="faispesa" data-v="1">Comincia una spesa nuova</button><p class="note">Aggiornando restano spunte, voci aggiunte a mano e correzioni.</p>' : ''}</div>`);
  },
  piatti() {
    const l = piatti(); reopen = F.piatti;
    open('Piatti in lista', (l.map(x => `<div class="pl">${tile(x.r)}<span><b>${esc(x.r.n)}</b><small>${x.quando || 'Aggiunto a mano'}</small>${step(x.p, x.eid ? 'persmeal' : 'persextra', `data-id="${esc(x.eid || x.xid)}"`)}</span><button data-a="${x.eid ? 'avanzo' : 'viaextra'}" data-id="${esc(x.eid || x.xid)}" aria-label="Togli ${esc(x.r.n)} dalla spesa">${ic('chiudi')}</button></div>`).join('') || '<p class="note">Nessun piatto. Aggiungi una ricetta o usa il calendario.</p>') + `<div class="two"><button class="main" data-a="scegli">${ic('piu')}Aggiungi ricetta</button><button class="sec" data-a="giorni">${ic('cal')}Dal calendario</button></div>`);
  },
  voce(k) {
    const v = voci().find(x => x.k === k); if (!v) return close(); reopen = null; F.k = k;
    open(cap(v.n), `<form id="vo">${v.libera ? `<label>Voce<input id="v-n" value="${esc(v.n)}"></label>` : `<label>Quantità da comprare<input id="v-q" value="${esc(v.t)}"></label><p class="note">Per ${esc(v.da.join(', '))}</p>`}
      <label>Reparto<select id="v-c">${[...new Set([...reparti(), v.cat])].map(c => `<option ${c === v.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="+">Nuovo reparto…</option></select></label><label id="v-nl" hidden>Nome del reparto<input id="v-nc"></label><p class="note">L'app ricorda il reparto anche per le prossime spese.</p><button class="main">Salva</button></form><button class="danger" data-a="viavoce">${v.libera ? 'Togli dalla lista' : 'Ce l\'ho già, togli dalla lista'}</button>`);
  },
  svuota() { reopen = null; open('Svuota la spesa', `<p class="note">Vengono tolti piatti, spunte e voci aggiunte a mano. Ricette e calendario restano.</p><button class="danger fill" data-a="svuotasi">Svuota la spesa</button>`); },
  storico() {
    const s = monday(today()), ws = [...new Set(Object.keys(S.piano).filter(d => d < s).map(monday))].sort().reverse(); reopen = null;
    open('Settimane passate', ws.map(w => `<h3>${dfmt(w, { day: 'numeric', month: 'long' })} - ${dfmt(addDays(w, 6), { day: 'numeric', month: 'long' })}</h3><ul class="ings">${weekOf(w).flatMap(d => PASTI.flatMap(m => (S.piano[d]?.[m] || []).map(e => `<li><span>${esc(e.n)}</span><small>${dfmt(d, { weekday: 'short' })}, ${m.toLowerCase()}</small></li>`))).join('')}</ul>`).join('') || '<p class="note">Qui troverai i menu delle settimane già passate.</p>');
  },
  /* file scelto: aggiungere è sicuro, sostituire cancella ciò che c'è */
  esito() {
    const t = F.imp.ricette.length, n = F.imp.ricette.filter(r => !rec(r.id)).length;
    return `<div class="leave"><p>Il file contiene ${t} ${t === 1 ? 'ricetta' : 'ricette'}${n === t ? '' : n ? `, di cui ${t - n} già presenti` : ', tutte già presenti'}.</p>${n ? `<button class="main" data-a="unisci">Aggiungi alle mie ricette</button><p class="note">Le tue ricette, il calendario e la spesa restano come sono.</p>` : ''}<button class="danger" data-a="ripristina">Sostituisci tutto con questo file</button><p class="note">Cancella ricette, calendario e spesa di adesso: serve per ripristinare una copia.</p></div>`;
  },
  prepara() {
    const ids = [...new Set(S.ricette.map(fotoDi).filter(x => x && x !== 'esempio'))], k = ids.join();
    if (!F.pronte || F.chiave !== k) { F.chiave = k; F.pronte = FOTO.tutte(ids); }
    return ids;
  },
  async fotoImp(l) {
    const e = $('#impq'); if (e) e.innerHTML = '<p class="note" role="status">Carico le ricette…</p>';
    const perse = await FOTO.daCopia(F.impFoto, l.map(r => r.foto).filter(Boolean)); F.impFoto = null; close();
    if (perse) setTimeout(() => toast(perse === 1 ? 'Una foto non è stata caricata.' : perse + ' foto non sono state caricate.'), 6100);
  },
  opzioni() {
    reopen = F.opzioni;
    /* le foto si leggono adesso: al tocco su "Salva una copia" la condivisione deve partire subito */
    const ids = F.prepara(), nv = novita();
    F.pronte.then(f => { const e = $('#cf'), n = Object.keys(f).length; if (e && n) e.textContent = `${n === 1 ? 'Comprende 1 foto' : `Comprende ${n} foto`}, circa ${it(Math.max(.1, Object.values(f).reduce((s, x) => s + x.length, 0) / 1e6), 1)} MB.`; });
    open('Impostazioni del ricettario', `<h3>Persone abituali</h3><div class="bar">${step(S.opz.p, 'persopz')}</div><h3>Pasti nel calendario</h3>${PASTI.map(m => `<label class="sw"><input type="checkbox" class="om" value="${m}" ${S.opz.pasti.includes(m) ? 'checked' : ''}><span><b>${m}</b></span></label>`).join('')}
      <h3>Settimana</h3><label class="sw"><input type="checkbox" id="oi" ${S.opz.idee ? 'checked' : ''}><span><b>Mostra idee nei pasti vuoti</b><small>Le aggiungi con un tocco, altrimenti non contano</small></span></label>
      <h3>Copia delle ricette</h3><p class="note">Ricette, calendario e spesa sono solo su questo telefono. Se rimuovi l'app o cambi telefono si perdono, quindi salva ogni tanto una copia in File o iCloud Drive. ${S.copia ? 'Ultima copia: ' + new Date(S.copia).toLocaleDateString('it-IT') + '.' : 'Non hai ancora salvato una copia.'}${nv ? ` Da salvare: ${nuoveO(nv)}.` : ''}</p>
      <button class="main" data-a="esporta">Salva una copia</button><p class="note" id="cf"></p>${ids.length ? '<button class="sec" data-a="esporta" data-v="1">Salva una copia senza foto</button>' : ''}<label class="sec file">Carica un file di ricette<input type="file" id="imp" accept=".json,application/json"></label><div id="impq"></div>`);
  }
};

/* ---------- condivisione e copia ---------- */
const invia = async (file, text) => {
  const d = file ? { files: [file] } : { text };
  if (navigator.canShare?.(d)) { try { await navigator.share(d); return 'ok'; } catch (e) { if (e.name === 'AbortError') return ''; } }
  if (file) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return 'giu'; }
  try { await navigator.clipboard.writeText(text); return 'copia'; } catch (e) { return 'no'; }
};
const persone = (n, d) => Math.min(99, Math.max(1, n + d));
const azzera = () => { S.spesa = { giorni: [], extra: [], fatti: {}, via: {}, q: {}, libere: [] }; };
const aggiungi = (d, m, r, p, n) => { put(d, m, { id: uid(), rid: r ? r.id : '', n: r ? r.n : n, p, av: false }); if (r) r.uso++; };

const A = {
  tab: b => { close(); go(b.dataset.v); }, chiudi, esci: close,
  tip() { hideTip = true; draw(); },
  filtro(b) { U.f = b.dataset.v; const x = $('.chips').scrollLeft; draw(); $('.chips').scrollLeft = x; },
  week(b) { U.week = +b.dataset.v; go('settimana'); },
  nuova: () => { F.p = S.opz.p; U.tab === 'ricette' && U.q ? F.modifica('') : F.nuova(); }, scrivi: () => F.modifica(''), importa: () => F.importa(''),
  carica() { F.opzioni(); const e = $('.file:has(#imp)', sheet); e.scrollIntoView({ block: 'center' }); $('#imp').focus({ preventScroll: true }); }, comando: () => F.comando(), aiuto: () => F.aiuto(),
  passo(b) { const { k } = b.dataset, i = +b.dataset.i, f = nota(k, []); segna(k, f.includes(i) ? f.filter(x => x !== i) : [...f, i]); reopen(); },
  con: () => F.con(), conpiu: b => F.conSegna([...nota('prodotti', []), b.dataset.v]),
  conmeno: b => F.conSegna(nota('prodotti', []).filter((x, i) => i !== +b.dataset.i)), convia: () => F.conSegna([]),
  conaltra() { F.ci++; $('#cr').innerHTML = F.conEsito(); },
  concal() {
    const l = F.combo.filter(x => x.d && rec(x.r.id)); if (!l.length) return; close();
    U.week = l[0].d < addDays(monday(today()), 7) ? 0 : 1; go('settimana');
    act(() => l.forEach(x => aggiungi(x.d, x.m, rec(x.r.id), dosi(x.r))), l.length === 1 ? '1 piatto in calendario' : l.length + ' piatti in calendario');
    const e = $('#d' + l[0].d); if (e) scrollTo(0, e.offsetTop - $('header').offsetHeight - 8);
  },
  timer: () => { F.torna = ''; F.timer(); }, provatimer: () => timerIphone(1),
  tempo(b) {
    const li = b.closest('li'), era = b.getAttribute('aria-expanded') === 'true';
    document.querySelectorAll('.tp').forEach(x => x.remove()); document.querySelectorAll('.tm').forEach(x => x.setAttribute('aria-expanded', false));
    if (era) return;
    b.setAttribute('aria-expanded', true); li.insertAdjacentHTML('beforeend', pannello(+b.dataset.t)); li.lastElementChild.scrollIntoView({ block: 'nearest' });
  },
  tpiu(b) { const p = b.closest('.tp'), t = minutiT(+p.dataset.t, +b.dataset.d); p.dataset.t = t; $('.step b', p).textContent = durata(t); },
  tiphone(b) {
    const t = +b.closest('.tp').dataset.t;
    if (isIOS && !timerPronto()) { F.torna = cuoce?.id || ''; return F.timer(); }
    timerIphone(t);
  },
  tqui(b) {
    const t = +b.closest('.tp').dataset.t;
    /* il suono va sbloccato durante un tocco */
    try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { /* senza suono resta l'avviso */ }
    conti.push({ id: uid(), n: rec(cuoce?.id)?.n || 'Timer', fine: Date.now() + t * 6e4 }); conta(); A.tempo($('.tm[aria-expanded=true]'));
  },
  fermaconto(b) { conti = conti.filter(x => x.id !== b.dataset.id); conta(); },
  accetta(b) { const { d, m, id } = b.dataset, r = rec(id); act(() => aggiungi(d, m, r, S.opz.p), r.n + ' in calendario'); },
  altra(b) {
    const { d, m, id } = b.dataset, k = d + '|' + m, l = U.no[k] ||= []; l.push(id); draw();
    const n = $(`.idea [data-a=accetta][data-d="${d}"][data-m="${m}"]`); if (n && l.includes(n.dataset.id)) U.no[k] = [];
    $(`.gira[data-d="${d}"][data-m="${m}"]`)?.focus({ preventScroll: true });
  },
  viafoto(b) { act(() => { rec(b.dataset.id).foto = ''; }, 'Foto tolta'); reopen(); },
  correggi(b) { const x = rec(b.dataset.id).diario.find(y => y.id === b.dataset.x); segna('prova', { id: b.dataset.id, t: x.t, e: x.id }); reopen(); $('#dt').focus(); },
  viaprova(b) { act(() => { const r = rec(b.dataset.id); r.diario = r.diario.filter(x => x.id !== b.dataset.x); }, 'Nota tolta dal diario'); if (prova(b.dataset.id).e === b.dataset.x) segna('prova', {}); reopen(); },
  tipo(b) { segna('richiesta', { t: $('#rq').value, k: +b.dataset.i }); document.querySelectorAll('[data-a=tipo]').forEach(x => x.setAttribute('aria-pressed', x === b)); },
  whatsapp() {
    const t = richiesta(); if (!t) return;
    const a = document.createElement('a'); a.href = 'https://wa.me/?text=' + encodeURIComponent(t); a.target = '_blank'; a.rel = 'noopener noreferrer'; document.body.append(a); a.click(); a.remove();
  },
  async altrimenti() {
    const t = richiesta(); if (!t) return;
    const r = await invia(null, t); if (r === 'copia') toast('Richiesta copiata: incollala in una chat'); if (r === 'no') toast('Questo browser non permette di condividere.');
  },
  leggiric(b, t = $('#im').value) {
    const o = leggiIncollato(t), e = $('#im-err');
    if (!o.ing.length && !o.passi.length) { e.textContent = t.trim() ? 'Nel testo copiato non trovo una ricetta. Copiala di nuovo dalla pagina e riprova.' : 'Non c\'è ancora nulla da leggere: copia prima la ricetta.'; e.hidden = false; e.scrollIntoView({ block: 'center' }); return; }
    o.p = o.p || S.opz.p; F.p = S.opz.p; F.modifica('', o); dirty = true;
  },
  async incollaric() {
    let t; try { t = await navigator.clipboard.readText(); } catch (x) { const e = $('#im-err'); if (e) { e.textContent = 'Non posso leggere gli appunti da solo: tieni premuto nel riquadro qui sotto e scegli Incolla.'; e.hidden = false; $('#im').focus(); } return; }
    if ($('#im')) A.leggiric(null, t);
  },
  async copiascript() {
    try { await navigator.clipboard.writeText(SCRIPT); toast('Codice copiato'); }
    catch (x) { $('#cs').hidden = false; $('#cs').select(); const e = $('#cs-err'); e.textContent = 'Copia il codice dal riquadro qui sotto.'; e.hidden = false; }
  }, modifica: b => F.modifica(b.dataset.id),
  ricetta: b => F.ricetta(b.dataset.id, +b.dataset.p || dosi(rec(b.dataset.id))),
  pers(b) { F.p = persone(F.p, +b.dataset.d); reopen(); },
  perspick(b) { F.p = persone(F.p, +b.dataset.d); $('#pp').innerHTML = step(F.p, 'perspick'); },
  persopz(b) { act(() => { S.opz.p = persone(S.opz.p, +b.dataset.d); }); reopen(); },
  persmeal(b) { act(() => { const { e } = entry(b.dataset.id); e.p = persone(e.p, +b.dataset.d); }); reopen(); },
  persextra(b) { act(() => { const e = S.spesa.extra.find(x => x.id === b.dataset.id); e.p = persone(e.p, +b.dataset.d); }); reopen(); },
  fav(b) { act(() => { const r = rec(b.dataset.id); r.fav = !r.fav; }); reopen(); },
  chiedi(b) { b.hidden = true; const d = $('#del'); d.hidden = false; d.scrollIntoView({ block: 'center' }); $('[data-a=tieni]', d).focus({ preventScroll: true }); },
  tieni() { $('#del').hidden = true; $('[data-a=chiedi]').hidden = false; },
  elimina(b) { const r = rec(b.dataset.id); close(); act(() => { S.ricette.splice(S.ricette.indexOf(r), 1); S.spesa.extra = S.spesa.extra.filter(e => e.rid !== r.id); }, 'Ricetta eliminata'); },
  piuing() { $('#e-i').insertAdjacentHTML('beforeend', F.riga(null)); $('.ri:last-child .iq').focus(); dirty = true; },
  viaing(b) { b.closest('.ri').remove(); dirty = true; },
  incolla() { $('#e-paste').hidden = false; $('#e-pt').focus(); },
  leggi() {
    const l = $('#e-pt').value.split('\n').map(parseIng).filter(Boolean); if (!l.length) return;
    document.querySelectorAll('.ri').forEach(x => { if (!$('.in', x).value.trim()) x.remove(); });
    $('#e-i').insertAdjacentHTML('beforeend', l.map(F.riga).join('')); $('#e-pt').value = ''; $('#e-paste').hidden = true; dirty = true;
  },
  scegli: b => F.scegli(b.dataset.d, b.dataset.m),
  prendi(b) {
    const r = rec(b.dataset.id), { d, m, p } = F; close();
    if (d) act(() => aggiungi(d, m, r, p), r.n + ' in calendario');
    else act(() => S.spesa.extra.push({ id: uid(), rid: r.id, p }), r.n + ' nella spesa');
  },
  testo(b) { const { d, m } = F, n = b.dataset.v; close(); act(() => aggiungi(d, m, null, S.opz.p, cap(n)), cap(n) + ' in calendario'); },
  pasto: b => F.pasto(b.dataset.id),
  viapasto(b) { close(); act(() => pull(b.dataset.id), 'Piatto tolto dal calendario'); },
  metti: b => F.dove(b.dataset.id, 'metti'), dove: b => F.dove(b.dataset.id, b.dataset.v),
  qui(b) {
    const { d, m } = b.dataset, g = dfmt(d, { weekday: 'long' }); close();
    act(() => {
      if (F.modo === 'metti') return aggiungi(d, m, rec(F.id), F.p);
      const e = F.modo === 'sposta' ? pull(F.id).e : { ...entry(F.id).e, id: uid() }; put(d, m, e);
    }, { metti: 'In calendario: ', sposta: 'Spostato a ', copia: 'Copiato a ' }[F.modo] + g);
  },
  inspesa(b) { const p = F.p, r = rec(b.dataset.id); close(); act(() => S.spesa.extra.push({ id: uid(), rid: r.id, p }), r.n + ' nella spesa'); },
  giorni: () => F.giorni(),
  faispesa(b) {
    const g = [...document.querySelectorAll('.gd:checked')].map(x => x.value); close();
    act(() => { if (b.dataset.v) azzera(); S.spesa.giorni = g; }, 'Spesa pronta'); go('spesa');
  },
  piatti: () => F.piatti(),
  viaextra(b) { act(() => { S.spesa.extra = S.spesa.extra.filter(e => e.id !== b.dataset.id); }); reopen(); },
  avanzo(b) { act(() => { entry(b.dataset.id).e.av = true; }); toast('Segnato come avanzi: resta in calendario'); reopen(); },
  spunta(b) {
    const k = b.dataset.k, v = voci().find(x => x.k === k);
    act(() => { if (v.libera) v.libera.ok = !v.ok; else if (v.ok) delete S.spesa.fatti[k]; else S.spesa.fatti[k] = v.q; });
  },
  voce: b => F.voce(b.dataset.k),
  viavoce() { const v = voci().find(x => x.k === F.k); close(); act(() => { if (v.libera) S.spesa.libere = S.spesa.libere.filter(l => l !== v.libera); else S.spesa.via[v.k] = v.q; }, v.n + ' tolto dalla lista'); },
  svuota: () => F.svuota(), svuotasi() { close(); act(azzera, 'Spesa svuotata'); },
  storico: () => F.storico(), opzioni: () => F.opzioni(),
  async condividi() {
    const vs = voci().filter(v => !v.ok); if (!vs.length) return toast('Non c\'è nulla da comprare.');
    const t = [...new Set([...reparti(), ...vs.map(v => v.cat)])].map(c => { const l = vs.filter(v => v.cat === c); return l.length ? c + '\n' + l.map(v => '- ' + v.n + (v.t ? ', ' + v.t : '')).join('\n') : ''; }).filter(Boolean).join('\n\n');
    const r = await invia(null, t); if (r === 'copia') toast('Lista copiata: incollala dove vuoi'); if (r === 'no') toast('Questo browser non permette di condividere la lista.');
  },
  async esporta(b) {
    const foto = b.dataset.v ? {} : await F.pronte;
    const r = await invia(new File([JSON.stringify({ ...S, foto }, null, 1)], `ricettario-${today()}.json`, { type: 'application/json' }));
    if (r) { copiaFatta(); act(() => { S.copia = Date.now(); }); if (sheet.open && reopen) reopen(); toast(r === 'ok' ? 'Copia salvata' : 'Copia scaricata: controlla nei download'); }
  },
  rinvia() { segna('promemoria', { dal: Date.now() }); draw(); toast('Va bene, te lo ricordo tra un mese'); },
  async unisci() {
    const nuove = F.imp.ricette.filter(r => !rec(r.id)); await F.fotoImp(nuove);
    act(() => { S.ricette.push(...nuove); }, nuove.length === 1 ? 'Aggiunta 1 ricetta' : `Aggiunte ${nuove.length} ricette`);
  },
  async ripristina() { const d = F.imp; await F.fotoImp(d.ricette); act(() => { S = d; copiaFatta(); }, 'Copia ripristinata'); },
  annulla() { if (!undoState) return; S = sistema(JSON.parse(undoState)); undoState = null; save(); T.hidden = true; draw(); if (sheet.open) reopen ? reopen() : close(); }
};

document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { U.q = t.value.trim(); $('#list').innerHTML = griglia(); }
  if (t.id === 'rq') { segna('richiesta', { t: t.value, k: nota('richiesta', { k: 0 }).k || 0 }); $('#rq-err').hidden = true; }
  if (t.id === 'dt') segna('prova', { ...prova(cuoce.id), t: t.value });
  if (t.id === 'cx') { F.cq = t.value.trim(); $('#cr').innerHTML = F.conEsito(); }
  if (t.id === 'sq') { F.sq = t.value.trim(); $('#sl').innerHTML = F.lista(); }
  if (t.closest('#ed') || t.id === 'im') dirty = true;
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'av') { act(() => { entry(t.dataset.id).e.av = t.checked; }); }
  if (t.className === 'om') {
    const l = [...document.querySelectorAll('.om:checked')].map(x => x.value);
    if (!l.length) { t.checked = true; return toast('Serve almeno un pasto.'); }
    act(() => { S.opz.pasti = l; });
  }
  if (t.id === 'oi') act(() => { S.opz.idee = t.checked; });
  if (t.id === 'ff' && t.files[0]) {
    const id = t.dataset.id, f = uid(); toast('Preparo la foto…');
    try { await FOTO.daFile(f, t.files[0]); } catch (x) { return toast('Non riesco a salvare questa foto. Prova con un\'altra.'); }
    act(() => { rec(id).foto = f; }); if (cuoce?.id === id) { reopen(); $('.sb', sheet).scrollTop = 0; } toast('Foto salvata');
  }
  if (t.id === 'v-c') $('#v-nl').hidden = t.value !== '+';
  if (t.id === 'imp' && t.files[0]) {
    try { const d = JSON.parse(await t.files[0].text()); F.imp = sistema(d); F.impFoto = d.foto && typeof d.foto === 'object' ? d.foto : null; $('#impq').innerHTML = F.esito(); $('#impq').scrollIntoView(); }
    catch (x) { toast('Questo file non è una copia del ricettario.'); }
    t.value = '';
  }
});
document.addEventListener('keydown', e => {
  if (e.target.id !== 'q' || e.key !== 'Enter') return;
  const l = trova(U.q, U.f); e.target.blur(); if (U.q && l.length === 1) F.ricetta(l[0].id, dosi(l[0]));
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'ed') F.salva();
  if (e.target.id === 'cf1') { const l = spezza($('#cx').value); if (l.length) F.conSegna([...nota('prodotti', []), ...l]); }
  if (e.target.id === 'dp') {
    const t = $('#dt').value.trim(), r = rec(cuoce.id), { e: era } = prova(r.id); if (!t) return $('#dt').focus();
    segna('prova', {}); act(() => { const x = r.diario.find(y => y.id === era); if (x) x.t = t; else r.diario.push({ id: uid(), d: today(), t }); }); document.activeElement.blur(); reopen(); toast('Diario aggiornato');
  }
  if (e.target.id === 'free') { const n = $('#fx').value.trim(); if (!n) return; act(() => S.spesa.libere.push({ id: uid(), n, cat: '', ok: false })); $('#fx').focus(); }
  if (e.target.id === 'vo') {
    const v = voci().find(x => x.k === F.k); let c = $('#v-c').value, q = $('#v-q')?.value.trim(), n = $('#v-n')?.value.trim();
    if (c === '+') { c = cap($('#v-nc').value.trim()); if (!c) return $('#v-nc').focus(); }
    close();
    act(() => {
      if (!reparti().includes(c)) S.reparti.push(c);
      if (c !== v.cat) { S.scelte[ikey(n || v.n)] = c; if (v.libera) v.libera.cat = c; }
      if (v.libera && n) v.libera.n = n;
      if (!v.libera && q !== v.t) { if (q && q !== compra(v)) S.spesa.q[v.k] = q; else delete S.spesa.q[v.k]; }
    });
  }
});
/* a mezzanotte, o riaprendo l'app il giorno dopo, "oggi" deve cambiare */
let shown = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== shown) { shown = today(); if (!sheet.open) draw(); } });

/* si parte sempre dall'alto, dove compaiono gli avvisi */
history.scrollRestoration = 'manual';
S = load(); save(); if (!nota('promemoria', {}).dal) segna('promemoria', { dal: Date.now() }); draw(); riprendi(); conta();
/* le miniature arrivano subito dopo: la prima schermata non le aspetta */
FOTO.inizia().then(() => {
  if (S.ricette.some(r => fotoDi(r) && r.foto !== 'esempio')) { const y = scrollY; draw(); scrollTo(0, y); if (cuoce && fotoDi(rec(cuoce.id))) reopen(); }
  /* foto non più usate: solo se i dati sono stati letti bene, e tenendo quelle della copia precedente */
  if (!salvati) return;
  const tieni = new Set(S.ricette.map(r => r.foto));
  const prima = localStorage.getItem(KEY + '-prima'); if (prima) sistema(JSON.parse(prima)).ricette.forEach(r => tieni.add(r.foto));
  return FOTO.pulisci(tieni);
}).catch(() => { /* senza foto l'app funziona lo stesso */ });
try { navigator.storage?.persist?.().catch(() => {}); } catch (e) { /* facoltativo */ }

/* ---------- uso senza internet e aggiornamenti ---------- */
try {
  if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker.register('sw.js').then(reg => {
    const ask = w => { $('#update').hidden = false; $('#update-go').onclick = () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('aggiorna'); }; };
    if (reg.waiting && navigator.serviceWorker.controller) ask(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ask(w); }); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
} catch (e) { /* nell'anteprima non è disponibile */ }
}
