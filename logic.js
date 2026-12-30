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
const ALIAS = { gr: 'g', grammi: 'g', grammo: 'g', chili: 'kg', chilo: 'kg', litro: 'l', litri: 'l', cucchiaio: 'cucchiai', cucchiaino: 'cucchiaini', spicchio: 'spicchi', fetta: 'fette', foglia: 'foglie', rametto: 'rametti', pizzico: 'pizzichi', bustina: 'bustine', scatola: 'scatole' };
function parseIng(line) {
  let s = line.replace(/^[\s\-•*–]+/, '').trim();
  if (!s) return null;
  if (/\bq\.?\s?b\.?(?=\W|$)/i.test(s)) return { q: 0, u: 'q.b.', n: s.replace(/\bq\.?\s?b\.?/i, '').replace(/^\W+|\W+$/g, '').replace(/^(di |d')/i, '') };
  s = s.replace('½', '1/2').replace('¼', '1/4').replace('¾', '3/4');
  const m = s.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?|un[oa]?(?=\s))\s*(.*)$/i);
  if (!m) {
    /* quantità in fondo, come in molti siti: "Guanciale 150 g", "Tuorli (medi) 6" */
    const f = s.match(/^(.*[^\d\s,.\/]):?\s+(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?)\s*([a-zà-ù]+)?\.?$/i);
    if (f) { const x = (f[3] || '').toLowerCase(), u = ALIAS[x] || x; if (!x || UNITA.includes(u)) return { q: num(f[2]), u: u || 'pz', n: f[1].trim() }; }
    return { q: 0, u: 'q.b.', n: s };
  }
  let q = /^un/i.test(m[1]) ? 1 : num(m[1]), rest = m[2], u = 'pz';
  const w = rest.match(/^([a-zà-ù]+)\.?(?:\s+|$)/i);
  if (w) { const x = w[1].toLowerCase(), y = ALIAS[x] || x; if (UNITA.includes(y) && y !== 'q.b.') { u = y; rest = rest.slice(w[0].length); } }
  return { q, u, n: rest.replace(/^(di |d')/i, '').trim() || s };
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
  v: 1, ricette: ESEMPI.map(([n, c, p, t, tag, ing, passi], i) => ({ id: 'es' + i, n, c, p, t, tag: tag.split(', '), ing: ing.map(([q, u, n]) => ({ q, u, n })), passi, fav: false, uso: 0 })),
  piano: {}, spesa: { giorni: [], extra: [], fatti: {}, via: {}, q: {}, libere: [] }, scelte: {}, reparti: [],
  opz: { p: 2, pasti: ['Pranzo', 'Cena'] }, copia: 0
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
  o.opz = { p: int(op.p, 2), pasti: pasti.length ? pasti : ['Pranzo', 'Cena'] }; o.copia = +d.copia || 0;
  return o;
}
const PASTI = ['Colazione', 'Pranzo', 'Spuntino', 'Cena'];
if (typeof module !== 'undefined') module.exports = {};
