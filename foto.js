/* Foto delle ricette: troppo grandi per localStorage, stanno in IndexedDB. Miniature sempre in memoria, foto intere solo quando servono. */
const FOTO = (() => {
  const ESEMPIO = 'foto-tiramisu.jpg', mini = new Map([['esempio', ESEMPIO]]);
  const VALIDA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  let db;
  const apri = () => db ||= new Promise((ok, no) => {
    const r = indexedDB.open('ricettario-foto', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('foto'); r.result.createObjectStore('mini'); };
    r.onsuccess = () => { r.result.onclose = () => { db = null; }; ok(r.result); };
    r.onerror = () => { db = null; no(r.error); };
  });
  const fai = async (modo, fn) => {
    const d = await apri();
    return new Promise((ok, no) => { const t = d.transaction(['foto', 'mini'], modo), r = fn(t.objectStore('foto'), t.objectStore('mini')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); });
  };
  const carica = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  /* ridisegnare la foto la rimpicciolisce e toglie anche luogo e dati dello scatto */
  const riduci = (i, lato, q) => {
    const k = Math.min(1, lato / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  };
  const metti = async (id, i) => {
    const g = riduci(i, 1100, .72), m = riduci(i, 360, .7);
    if (!VALIDA.test(g)) throw new Error('foto');
    await fai('readwrite', (a, b) => { a.put(g, id); b.put(m, id); }); mini.set(id, m);
  };
  return {
    mini, metti,
    async inizia() {
      const d = await apri();
      await new Promise((ok, no) => { const r = d.transaction('mini').objectStore('mini').openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return ok(); mini.set(c.key, c.value); c.continue(); }; r.onerror = () => no(r.error); });
    },
    async daFile(id, file) { const u = URL.createObjectURL(file); try { await metti(id, await carica(u)); } finally { URL.revokeObjectURL(u); } },
    intera: async id => id === 'esempio' ? ESEMPIO : await fai('readonly', a => a.get(id)),
    async tutte(ids) { const o = {}; for (const id of ids) if (id !== 'esempio') { const x = await fai('readonly', a => a.get(id)).catch(() => null); if (x) o[id] = x; } return o; },
    /* dal file di copia: solo immagini vere, mai indirizzi esterni. Restituisce quante non sono entrate */
    async daCopia(foto, ids) {
      let perse = 0;
      for (const id of ids) {
        const x = foto && Object.hasOwn(foto, id) ? foto[id] : null;
        if (mini.has(id) || typeof x !== 'string') continue;
        try { if (!VALIDA.test(x) || x.length > 6e6) throw 0; await metti(id, await carica(x)); } catch (e) { perse++; }
      }
      return perse;
    },
    async pulisci(tieni) {
      const via = [...mini.keys()].filter(k => k !== 'esempio' && !tieni.has(k));
      if (via.length) await fai('readwrite', (a, b) => { for (const k of via) { a.delete(k); b.delete(k); } }); via.forEach(k => mini.delete(k));
    }
  };
})();
