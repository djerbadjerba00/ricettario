/* Calcoli senza interfaccia: date, quantità, somma degli ingredienti, controllo dei dati salvati. */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const dkey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const kdate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = kdate(k); d.setDate(d.getDate() + n); return dkey(d); };
const today = () => dkey(new Date());
const monday = k => addDays(k, -((kdate(k).getDay() + 6) % 7));
const weekOf = start => [0, 1, 2, 3, 4, 5, 6].map(i => addDays(start, i));
const dfmt = (k, o) => kdate(k).toLocaleDateString('it-IT', o);

const num = v => {
  const s = String(v ?? '').trim().replace(',', '.');
  const f = s.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  const n = f ? (+(f[1] || 0)) + f[2] / f[3] : parseFloat(s);
  return isFinite(n) && n > 0 ? n : 0;
};
const it = (n, dec) => n.toLocaleString('it-IT', { maximumFractionDigits: dec, useGrouping: false });
const UNO = { cucchiai: 'cucchiaio', cucchiaini: 'cucchiaino', spicchi: 'spicchio', fette: 'fetta', foglie: 'foglia', rametti: 'rametto', pizzichi: 'pizzico', bustine: 'bustina', scatole: 'scatola' };
function qty(q, u) {
  if (u === 'q.b.') return 'q.b.';
  if (!q) return '';
  if (u === 'kg' || u === 'l') { q *= 1000; u = u === 'kg' ? 'g' : 'ml'; }
  if (u === 'g' || u === 'ml') return q >= 1000 ? it(q / 1000, 2) + (u === 'g' ? ' kg' : ' l') : it(q, q < 10 ? 1 : 0) + ' ' + u;
  const w = Math.floor(q + .001), r = q - w;
  const fr = Math.abs(r - .5) < .02 ? '½' : Math.abs(r - .25) < .02 ? '¼' : Math.abs(r - .75) < .02 ? '¾' : '';
  const n = fr ? (w || '') + fr : it(q, 1);
  return u === 'pz' || !u ? n : n + ' ' + (q <= 1 && UNO[u] || u);
}
const clean = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();
/* cipolla/cipolle, limone/limoni, zucca/zucche diventano la stessa voce */
const stem = w => w.length < 4 || w === 'pesce' ? w : w.replace(/[aeiou]+$/, '').replace(/([cg])h$/, '$1');
const ikey = n => clean(n).split(' ').map(stem).join(' ');
/* "burro (base)" e "burro (crema)" nella spesa sono lo stesso burro */
const nudo = n => n.replace(/\s*\([^()]*\)/g, '').trim().replace(/^(burro(?: salato)?) (freddo|morbido|fuso|sciolto|a cubetti)$/i, '$1') || n;
const LESSICO = Object.entries(PAROLE).flatMap(([c, l]) => l.split(',').map(p => [' ' + ikey(p) + ' ', c])).sort((a, b) => b[0].length - a[0].length);
const reparto = (name, scelte) => {
  const k = ikey(nudo(name));
  if (scelte && scelte[k]) return scelte[k];
  const s = ' ' + k + ' ';
  if (/ surgelat /.test(s)) return 'Surgelati';
  const m = LESSICO.find(([p]) => s.includes(p));
  return m ? m[1] : 'Altro';
};

/* "200 g di farina", "2 uova", "sale q.b." -> riga di ingrediente */
const ALIAS = { gr: 'g', lt: 'l', grammi: 'g', grammo: 'g', chili: 'kg', chilo: 'kg', litro: 'l', litri: 'l', cucchiaio: 'cucchiai', cucchiaino: 'cucchiaini', spicchio: 'spicchi', fetta: 'fette', foglia: 'foglie', rametto: 'rametti', pizzico: 'pizzichi', bustina: 'bustine', scatola: 'scatole' };
function parseIng(line) {
  let s = line.replace(/^[\s\-•*–]+/, '').trim();
  if (!s) return null;
  /* "4-5 cucchiai" e "200/250 g" sono intervalli: vale il numero più alto */
  s = s.replace(/^mezz[ao]\s/i, '1/2 ').replace(/\b(\d+)\s*[-–]\s*(\d+)(?=\s|$)/, '$2').replace(/\b\d{2,}\/(\d{2,})\b/, '$1');
  if (/\d\s*(g|gr|kg|ml|l)\b/i.test(s)) s = s.replace(/\s*\+\s*q\.?\s?b\.?/i, '');
  if (/\bq\.?\s?b\.?(?=\W|$)/i.test(s)) return { q: 0, u: 'q.b.', n: s.replace(/\bq\.?\s?b\.?/i, '').replace(/^\W+|\W+$/g, '').replace(/^(di |d')/i, '') };
  s = s.replace(/\s*½/, ' 1/2').replace(/\s*¼/, ' 1/4').replace(/\s*¾/, ' 3/4').trim();
  const m = s.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?|un[oa]?(?=\s))\s*(.*)$/i);
  if (!m) {
    /* quantità in fondo, come in molti siti: "Guanciale 150 g", "Tuorli (medi) 6" */
    const [, corpo, fine] = s.match(/^(.*?)((?:\s*\([^()]*\))?)$/);
    const f = corpo.match(/^(.*?\S):?\s+(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?)\s*([a-zà-ù]+)?\.?$/i);
    /* "Farina 00" e "Farina 0" sono nomi, non quantità */
    if (f && num(f[2])) {
      const x = (f[3] || '').toLowerCase(), u = ALIAS[x] || x, ok = !x || UNITA.includes(u);
      return { q: num(f[2]), u: ok ? u || 'pz' : 'pz', n: f[1].trim() + (ok ? '' : ` (${x})`) + fine };
    }
    /* "panna 750 ml ben fredda" */
    const c = s.match(/^(\D+?)\s+(\d+(?:[.,]\d+)?)\s*(g|gr|kg|ml|l)\b\s*(.+)$/i);
    if (c) return { q: num(c[2]), u: ALIAS[c[3].toLowerCase()] || c[3].toLowerCase(), n: c[1].trim() + ' (' + c[4].replace(/[()]/g, '').trim() + ')' };
    return { q: 0, u: 'q.b.', n: s };
  }
  let q = /^un/i.test(m[1]) ? 1 : num(m[1]), rest = m[2], u = 'pz';
  const w = rest.match(/^([a-zà-ù]+)\.?(?:\s+|$)/i);
  if (w) { const x = w[1].toLowerCase(), y = ALIAS[x] || x; if (UNITA.includes(y) && y !== 'q.b.') { u = y; rest = rest.slice(w[0].length); } }
  return { q, u, n: rest.replace(/^(di |d')/i, '').trim() || s };
}

/* ---------- ricetta letta dai dati che i siti mettono nella pagina (schema.org) ---------- */
/* DOMParser non esegue nulla: serve solo a sciogliere &frac12; e a togliere eventuali tag */
const testo = v => { const d = new DOMParser().parseFromString(String(v ?? '').replace(/<br\s*\/?>|<\/p>|<\/li>/gi, '\n'), 'text/html'); return d.body.textContent.replace(/[^\S\n]+/g, ' ').trim(); };
const minuti = v => { const m = String(v || '').match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/i); return m ? (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
const trovaRicetta = (x, liv = 0) => {
  if (!x || typeof x !== 'object' || liv > 6) return null;
  if (Array.isArray(x)) { for (const y of x) { const r = trovaRicetta(y, liv + 1); if (r) return r; } return null; }
  return [].concat(x['@type'] || []).includes('Recipe') ? x : trovaRicetta(x['@graph'], liv + 1) || trovaRicetta(x.mainEntity, liv + 1);
};
const GENERI = [['Dolci', /dolc|dessert|tort|biscott|crostat|gelat|cioccolat/], ['Antipasti', /antipast|stuzzic|finger|aperitiv/], ['Zuppe', /zupp|minestr|vellutat/], ['Primi', /prim[io]|pasta|risott|lasagn|gnocch/], ['Secondi', /second/], ['Contorni', /contorn|insalat|verdur/]];
/* I numeri che rimandano alle foto ("i semini 1 . Prelevate") crescono in ordine: si tolgono solo quelli */
const senzaFoto = passi => {
  let n = 1;
  return passi.map(p => p.replace(/ (\d{1,2})(?=\s*[.,;:)]|\s+(?:e|ed|poi|quindi|con|fino|per|mentre|ma|a|in)\s)(?!\s+e mezz|[.,]\d)/g, (m, d) => +d === n ? (n++, '') : m).replace(/ +([.,;:])/g, '$1'));
};
function daScheda(testi, url) {
  let r = null;
  for (const t of testi) { try { r = trovaRicetta(JSON.parse(String(t).replace(/[\u0000-\u001f]+/g, ' '))); } catch (e) { /* scheda scritta male: prova la prossima */ } if (r) break; }
  if (!r) return null;
  const passi = [], visita = x => {
    if (Array.isArray(x)) x.forEach(visita);
    else if (x && typeof x === 'object') visita(x.itemListElement || x.text || x.name);
    else if (x) passi.push(...testo(x).split('\n').map(y => y.trim()).filter(y => y.length > 2));
  };
  visita(r.recipeInstructions);
  const resa = [].concat(r.recipeYield ?? []).map(String).join(' '), dose = resa.match(/\d+/), pesata = /\d\s*(g|kg|ml|l|cm)\b/i.test(resa) && !/person|porzion/i.test(resa);
  const cat = testo([].concat(r.recipeCategory || []).join(' ')).toLowerCase(), g = GENERI.find(([, re]) => re.test(cat)) || GENERI.find(([, re]) => re.test(testo(r.name).toLowerCase()));
  return {
    n: testo(r.name), c: /piatt[io] unic/.test(cat) || !g ? 'Piatti unici' : g[0], p: dose && !pesata ? Math.min(99, +dose[0]) : 0,
    t: minuti(r.totalTime) || minuti(r.prepTime) + minuti(r.cookTime), tag: [],
    ing: [].concat(r.recipeIngredient || r.ingredients || []).map(i => parseIng(testo(i).replace(/\s+/g, ' '))).filter(i => i && i.n),
    passi: /giallozafferano/.test(url) ? senzaFoto(passi) : passi, nota: /^https?:\/\/\S+$/.test(url) ? 'Da ' + url : ''
  };
}
const SIGLA = 'RICETTARIO ';
/* Lo script del Comando rapido: prende solo la scheda della ricetta dalla pagina aperta */
const SCRIPT = `var s = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(function (e) { return e.textContent; }).filter(function (t) { return t.indexOf('Recipe') > -1; });
completion('${SIGLA}' + JSON.stringify({ u: location.href, s: s, t: s.length ? '' : document.body.innerText.slice(0, 20000) }));`;
function leggiIncollato(txt) {
  const t = String(txt || '').trim();
  if (t.startsWith(SIGLA)) try {
    const d = JSON.parse(t.slice(SIGLA.length)), u = String(d.u || '');
    return daScheda([].concat(d.s || []), u) || parseRicetta(String(d.t || '') + '\n' + u);
  } catch (e) { /* incollato a metà: si tratta come testo */ }
  return parseRicetta(t);
}

/* Testo copiato da un sito -> bozza di ricetta da controllare prima di salvare */
function parseRicetta(txt) {
  const url = (txt.match(/https?:\/\/\S+/) || [''])[0];
  const L = txt.replace(/https?:\/\/\S+/g, '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const RI = /^(gli )?ingredienti\b/i, RP = /^(la )?(preparazione|procedimento|istruzioni|esecuzione|svolgimento|passaggi|come (si )?(fare|fa|prepara(re)?|cucinare)\b)/i, FINE = /^(conservazione|consigli\w*|commenti|note|valori nutrizionali|curiosit|potrebbe|ricette correlate|leggi anche|condividi)/i;
  let i = L.findIndex(x => RI.test(x)), j = L.findIndex((x, n) => n > i && RP.test(x) && x.length < 80 && !/^preparazione:?\s*\d/i.test(x));
  const o = { n: '', c: 'Primi', p: 0, t: 0, tag: [], ing: [], passi: [], nota: url ? 'Da ' + url : '' };
  const pers = txt.match(/(?:per|dosi(?: per)?:?|porzioni:?)\s*(\d{1,2})\s*(?:persone|porzioni)?/i) || txt.match(/(\d{1,2})\s*(?:persone|porzioni)/i);
  if (pers) o.p = +pers[1];
  const tempo = [...txt.matchAll(/(?:preparazione|cottura):?\s*(?:(\d+)\s*(?:h|or[ae]))?\s*(?:e\s*)?(?:(\d+)\s*min)?/gi)].reduce((s, m) => s + (+m[1] || 0) * 60 + (+m[2] || 0), 0);
  o.t = tempo;
  o.n = (L.slice(0, i < 0 ? 1 : i).find(x => x.length < 90 && !/^(home|ricette|menu|cerca|stampa|difficolt|preparazione|cottura|dosi|costo)\b/i.test(x)) || '').replace(/^ricetta:?\s+/i, '');
  if (i >= 0) o.ing = L.slice(i + 1, j < 0 ? undefined : j).filter(x => x.length < 90 && !/^(per|dosi|calorie|aggiungi|\d+ (persone|porzioni))\b.*:?$/i.test(x)).map(parseIng).filter(Boolean);
  if (j >= 0) {
    const r = L.slice(j + 1), k = r.findIndex(x => FINE.test(x) && x.length < 60);
    o.passi = (k < 0 ? r : r.slice(0, k)).map(x => x.replace(/^(passo\s*)?\d+[.)\s]+(?=[A-ZÀ-Ú])/i, '')).filter(x => x.length > 12 && !(RP.test(x) && x.length < 60 && !/[.:;]$/.test(x)));
  }
  return o;
}

/* Somma gli ingredienti di più piatti. dishes: [{r, p}] */
function somma(dishes, scelte) {
  const map = new Map();
  for (const { r, p } of dishes) for (const i of r.ing) {
    const fam = { kg: 'g', l: 'ml' }[i.u] || i.u, n = nudo(i.n), k = ikey(n) + '|' + fam;
    if (!map.has(k)) map.set(k, { k, n, u: fam, q: 0, da: new Set(), cat: reparto(i.n, scelte) });
    const o = map.get(k);
    o.q += i.q * (i.u !== fam ? 1000 : 1) * p / r.p;
    o.da.add(r.n);
  }
  const all = [...map.values()].map(o => ({ ...o, da: [...o.da] }));
  /* "sale q.b." non serve se il sale c'è già con una quantità */
  return all.filter(o => o.u !== 'q.b.' || !all.some(x => x !== o && x.k.split('|')[0] === o.k.split('|')[0]));
}
const compra = o => qty(o.u === 'pz' ? Math.ceil(o.q - .01) : o.q, o.u);

const nuovo = () => ({
  v: 1, ricette: ESEMPI.map(([n, c, p, t, tag, ing, passi], i) => ({ id: 'es' + i, n, c, p, t, tag: tag.split(', '), ing: ing.map(([q, u, n]) => ({ q, u, n })), passi, fav: false, uso: 0, foto: n === 'Tiramisù' ? 'esempio' : '', diario: [] })),
  piano: {}, spesa: { giorni: [], extra: [], fatti: {}, via: {}, q: {}, libere: [] }, scelte: {}, reparti: [],
  opz: { p: 2, pasti: ['Pranzo', 'Cena'], idee: true }, copia: 0
});
/* Riporta qualunque file o salvataggio alla forma attesa, scartando ciò che non torna. */
function sistema(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.ricette)) throw new Error('Questo file non è una copia del ricettario.');
  const s = v => typeof v === 'string' ? v : v == null || typeof v === 'object' ? '' : String(v), arr = v => Array.isArray(v) ? v : [];
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, int = (v, x) => Math.min(99, Math.max(1, Math.round(+v) || x));
  const sid = v => /^[\w-]{1,40}$/.test(s(v)) ? s(v) : uid(), day = k => /^\d{4}-\d\d-\d\d$/.test(k);
  const o = nuovo(), sp = obj(d.spesa), op = obj(d.opz);
  o.ricette = d.ricette.filter(r => r && s(r.n).trim()).map(r => ({
    id: sid(r.id), n: s(r.n), c: PORTATE.includes(r.c) ? r.c : 'Piatti unici', p: int(r.p, 2), t: Math.max(0, +r.t || 0),
    tag: arr(r.tag).map(s).filter(Boolean), passi: arr(r.passi).map(s).filter(Boolean), fav: !!r.fav, uso: +r.uso || 0, ult: +r.ult || 0, nota: s(r.nota),
    /* chi aveva l'app prima delle foto riceve quella di esempio, una volta sola e solo sulla ricetta di partenza */
    foto: r.foto === undefined ? r.id === 'es7' && r.n === 'Tiramisù' ? 'esempio' : '' : /^[\w-]{1,40}$/.test(s(r.foto)) ? s(r.foto) : '',
    diario: arr(r.diario).filter(x => x && s(x.t).trim()).map(x => ({ id: sid(x.id), d: day(s(x.d)) ? s(x.d) : today(), t: s(x.t) })),
    ing: arr(r.ing).filter(i => i && s(i.n)).map(i => ({ q: num(i.q), u: UNITA.includes(i.u) ? i.u : 'pz', n: s(i.n) }))
  }));
  for (const [k, g] of Object.entries(obj(d.piano))) if (day(k)) {
    const out = {};
    for (const m of PASTI) { const l = arr(obj(g)[m]).filter(e => e && s(e.n)).map(e => ({ id: sid(e.id), rid: s(e.rid), n: s(e.n), p: int(e.p, 2), av: !!e.av })); if (l.length) out[m] = l; }
    if (Object.keys(out).length) o.piano[k] = out;
  }
  const flat = (x, f) => Object.fromEntries(Object.entries(obj(x)).map(([k, v]) => [k, f(v)]));
  o.spesa = { giorni: arr(sp.giorni).filter(day), extra: arr(sp.extra).filter(e => e && s(e.rid)).map(e => ({ id: sid(e.id), rid: s(e.rid), p: int(e.p, 2) })), fatti: flat(sp.fatti, v => +v || 0), via: flat(sp.via, v => +v || 0), q: flat(sp.q, s), libere: arr(sp.libere).filter(l => l && s(l.n)).map(l => ({ id: sid(l.id), n: s(l.n), cat: s(l.cat), ok: !!l.ok })) };
  o.scelte = flat(d.scelte, s); o.reparti = arr(d.reparti).map(s).filter(Boolean);
  const pasti = PASTI.filter(m => arr(op.pasti).includes(m));
  o.opz = { p: int(op.p, 2), pasti: pasti.length ? pasti : ['Pranzo', 'Cena'], idee: op.idee !== false }; o.copia = +d.copia || 0;
  return o;
}
const PASTI = ['Colazione', 'Pranzo', 'Spuntino', 'Cena'];

/* ---------- tempi scritti nei passaggi ---------- */
const PAROLE_N = { un: 1, "un'": 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, dieci: 10, dodici: 12, quindici: 15, venti: 20, trenta: 30, quaranta: 40, cinquanta: 50 };
const RT = (() => {
  const n = "(?:\\d+(?:[.,]\\d+)?|(?:" + Object.keys(PAROLE_N).filter(x => x !== "un'").join('|') + ")(?=\\s)|un['’])", tra = '(?:\\s*(?:-|–|/|o|a|ai)\\s*' + n + ')?';
  return new RegExp(`(?<![\\wà-ù.,])(?:(mezz['’]?\\s?ora)|(un quarto d['’]\\s?ora)|(tre quarti d['’]\\s?ora)|(${n})${tra}\\s*(or[ae]|h)(?![\\wà-ù])(?:\\s+e\\s+(?:(mezz[ao])|(un quarto)|(${n})\\s*(?:minut[oi]|min\\b)))?|(${n})${tra}\\s*(?:minut[oi]|min\\b))`, 'gi');
})();
const nt = x => { const k = x.toLowerCase().replace('’', "'"); return PAROLE_N[k] || num(k); };
/* pezzi di testo e, dove c'è un tempo, i minuti. Di "25-30 minuti" vale il più basso: si controlla prima, non dopo */
const tempi = s => {
  const out = []; let da = 0;
  for (const m of s.matchAll(RT)) {
    const t = Math.round(m[1] ? 30 : m[2] ? 15 : m[3] ? 45 : m[4] ? nt(m[4]) * 60 + (m[6] ? 30 : m[7] ? 15 : m[8] ? nt(m[8]) : 0) : nt(m[9]));
    if (t < 1 || t >= 1440) continue;
    out.push({ s: s.slice(da, m.index) }, { s: m[0], t }); da = m.index + m[0].length;
  }
  return [...out, { s: s.slice(da) }];
};
const durata = t => t < 60 ? t + ' min' : Math.floor(t / 60) + ' h' + (t % 60 ? ' ' + t % 60 + ' min' : '');

/* ---------- prodotti da usare: quali ricette, da sole o insieme, li consumano ---------- */
const GRUPPI = Object.fromEntries(Object.entries({
  uova: 'tuorli,albumi,albume,tuorlo', pasta: 'spaghetti,penne,rigatoni,fusilli,linguine,bucatini,tagliatelle,ditalini,orecchiette,farfalle,paccheri',
  pesce: 'orata,branzino,salmone,merluzzo,gamberi,calamari,polpo,seppia,cozze,vongole,alici,sgombro,trota,platessa,sogliola',
  carne: 'pollo,tacchino,manzo,vitello,maiale,agnello,coniglio,macinato,salsiccia,bistecca,hamburger',
  formaggio: 'mozzarella,parmigiano,grana,pecorino,ricotta,mascarpone,gorgonzola,fontina,scamorza,provola,stracchino,feta,philadelphia'
}).map(([k, v]) => [ikey(k), v.split(',').map(ikey)]));
const usa = (ingr, prod) => {
  const p = ikey(prod), i = ' ' + ikey(nudo(ingr)) + ' '; if (!p) return false;
  if (GRUPPI[p]?.some(x => i.includes(' ' + x + ' '))) return true;
  if (!p.split(' ').every(w => i.includes(' ' + w + ' '))) return false;
  if (p === ikey('noci') && i.includes(' moscat ')) return false;
  /* "latte di cocco" non è latte, "fecola di patate" non sono patate; "succo di limone" invece è limone */
  const m = LESSICO.find(([x]) => i.includes(x));
  return !m || m[0].trim().length <= p.length || !(m[0].includes(' ' + p.split(' ')[0] + ' ')) || m[1] === reparto(prod);
};
const spezza = t => t.split(/[,;\n]+|\s+e\s+/).map(x => x.trim().replace(/^(il|lo|la|i|gli|le|del|dello|della|dei|degli|delle|un|una|uno)\s+/i, '')).filter(x => clean(x));
function conProdotti(ricette, prodotti) {
  const l = ricette.map(r => ({ r, usa: prodotti.filter(p => r.ing.some(i => usa(i.n, p))) })).filter(x => x.usa.length)
    .sort((a, b) => b.usa.length - a.usa.length || b.r.fav - a.r.fav || (a.r.ult || 0) - (b.r.ult || 0) || a.r.n.localeCompare(b.r.n, 'it'));
  const coperti = prodotti.filter(p => l.some(x => x.usa.includes(p))), solo = l[0]?.usa.length || 0;
  let combo = [], max = solo;
  if (solo < coperti.length) {
    /* bastano poche ricette per ogni gruppo di prodotti: le altre sarebbero doppioni */
    const visti = {}, c = l.filter(x => { const k = x.usa.join('|'); return (visti[k] = (visti[k] || 0) + 1) <= 4; }).slice(0, 60), quanti = g => new Set(g.flatMap(x => x.usa)).size;
    const prova = g => { const q = quanti(g); if (q > max) { max = q; combo = []; } if (q === max && q > solo && combo.length < 12) combo.push(g); };
    for (let a = 0; a < c.length; a++) for (let b = a + 1; b < c.length; b++) prova([c[a], c[b]]);
    if (max < coperti.length) for (let a = 0; a < c.length; a++) for (let b = a + 1; b < c.length; b++) for (let d = b + 1; d < c.length; d++) prova([c[a], c[b], c[d]]);
    const n = Math.min(...combo.map(g => g.length)); combo = combo.filter(g => g.length === n);
  }
  return { piatti: l, combo, quanti: max, mancano: prodotti.filter(p => !coperti.includes(p)) };
}

/* impronta di ciò che si perderebbe: aprire una ricetta o metterla tra le preferite non conta */
const impronta = r => { let h = 5381; for (const c of JSON.stringify([r.n, r.c, r.p, r.t, r.tag, r.passi, r.nota || '', r.ing.map(i => [i.q, i.u, i.n]), r.foto, r.diario.map(x => [x.d, x.t])])) h = (h * 33 + c.charCodeAt(0)) % 9007199254740; return h; };
const impronte = l => Object.fromEntries(l.map(r => [r.id, impronta(r)]));

/* ---------- idee per i pasti ancora vuoti ---------- */
const BASE = /^(sale|pepe|olio|aglio|acqua|zucchero|farina)\b/;
const freschi = r => new Map(r.ing.filter(i => i.u !== 'q.b.' && !BASE.test(clean(i.n))).map(i => [ikey(nudo(i.n)), nudo(i.n)]));
const elenco = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l[0];
/* no: { "giorno|pasto": [ricette scartate] }. Ogni ricetta è proposta una volta sola e mai vicino a quando è già in calendario. */
function idee(S, giorni, spesa, no) {
  const oggi = today(), out = {}, usate = new Set(), ultima = {}, vicine = new Set();
  for (const [d, g] of Object.entries(S.piano)) for (const l of Object.values(g)) for (const e of l) if (e.rid) {
    if (d < oggi && (!ultima[e.rid] || d > ultima[e.rid])) ultima[e.rid] = d;
    if (d >= addDays(oggi, -6)) vicine.add(e.rid);
  }
  const lista = new Set(spesa.map(ikey)), ric = new Map(S.ricette.map(r => [r.id, r]));
  const settimana = giorni.flatMap(d => Object.values(S.piano[d] || {}).flat()).map(e => ric.get(e.rid)).filter(Boolean).map(r => [r, freschi(r)]);
  const caso = t => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) % 997; return h / 997; };
  const passati = id => ultima[id] ? Math.round((kdate(oggi) - kdate(ultima[id])) / 864e5) : 0;
  let prima = '';
  for (const d of giorni) for (const m of PASTI) {
    if (d < oggi || !S.opz.pasti.includes(m)) continue;
    const gia = S.piano[d]?.[m];
    if (gia) { prima = ric.get(gia[0].rid)?.c || ''; continue; }
    const pasto = m === 'Pranzo' || m === 'Cena', c = pasto ? ['Primi', 'Secondi', 'Zuppe', 'Piatti unici'] : ['Dolci'], k = d + '|' + m;
    const l = S.ricette.filter(r => c.includes(r.c) && !usate.has(r.id) && !vicine.has(r.id)).map(r => {
      const f = freschi(r), inLista = [...f].filter(([x]) => lista.has(x)).map(x => x[1]), g = passati(r.id);
      let con = null; if (!inLista.length) for (const [x, y] of settimana) { const q = [...f].filter(([z]) => y.has(z)).map(z => z[1]); if (q.length && (!con || q.length > con.q.length)) con = { n: x.n, q }; }
      const p = Math.min(3, inLista.length) * 2 + (con ? Math.min(2, con.q.length) : 0) + (g ? Math.min(60, g) / 15 : 1.5) + (r.fav ? 1.5 : 0) - (pasto && r.c === prima ? 2.5 : 0) + (m === 'Pranzo' ? r.c === 'Primi' : r.c !== 'Primi') * .8 + caso(k + r.id);
      const perche = inLista.length ? `Usa ${elenco(inLista.slice(0, 2))}, già nella spesa` : con ? `In comune con ${con.n}: ${elenco(con.q.slice(0, 2))}` : g >= 14 ? `Non lo fai da ${Math.floor(g / 7)} settimane` : g ? 'Non lo fai da più di una settimana' : r.fav ? 'Tra le tue preferite' : r.t ? `Pronto in ${r.t} minuti` : 'Mai messo in calendario';
      return { r, p, perche };
    }).sort((a, b) => b.p - a.p);
    /* scartate tutte, si ricomincia dalla prima */
    const via = no[k] || [], x = l.find(y => !via.includes(y.r.id)) || l[0];
    if (x) { out[k] = { ...x, altre: l.length > 1 }; usate.add(x.r.id); prima = x.r.c; }
  }
  return out;
}
if (typeof module !== 'undefined') module.exports = {};
