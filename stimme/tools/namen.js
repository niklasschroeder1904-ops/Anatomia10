// every text the voice reads, per language setting: node namen.js -> namen.json {"la-de": {text: [kinds]}, ..., "de": {...}}
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch(), out = {};
  const one = async (key, ui, term, name) => {
    const c = await b.newContext(), p = await c.newPage(); p.on('pageerror', e => console.log(key, 'Fehler', e.message));
    await p.addInitScript(([ui, term, name]) => { window.__anaTest = 1; try { localStorage.setItem('ana:lang', JSON.stringify({ ui, term, name })); } catch {} }, [ui, term, name]);
    await p.goto(`http://127.0.0.1:${process.env.PORT || 8813}/index.html`); await p.waitForFunction(() => typeof window.__anaGo === 'function', null, { timeout: 60000 });
    out[key] = await p.evaluate((key) => {
      const R = {}, add = (t, k, x) => { if (!t) return; const s = speakText(t); if (!s) return; const v = R[s] || (R[s] = { k: [], o: t, s: sayAs(s, key.slice(-2)), lat: x && x.lat, de: x && x.deO }); v.k.includes(k) || v.k.push(k); };
      ALL_LESSONS.forEach((L, i) => (L.items || []).forEach((it) => { add(it.la, 'karte', it); const v = R[speakText(it.la)]; v && v.i == null && (v.i = i); }));
      Object.values(window.ANATOMIA_LABELS).forEach((P) => ((P && P.labels) || []).forEach((l) => l.k === 'l' && add(String(l.la || '').replace(/:$/, ''), 'bild', l)));
      ATLAS_WHAT.forEach((w) => add(capFirst(TERM_LANG === 'la' ? latIn(w.l) : TERM_LANG === 'de' ? w.d : nameKnown(TERM_LANG, w.l, w.d) ? nameIn(TERM_LANG, w.l, w.d) : textIn(TERM_LANG, w.d)), 'suche', { lat: w.l, deO: w.d }));
      [...BM_ORGANS, ...BM_BACK_EXTRA].forEach((o) => add(o.la, 'koerper', { lat: o.la, deO: o.de }));
      return { voice: termVoice(), n: R };
    }, key);
    await c.close();
  };
  const jobs = [['la-de', 'de', 'la', 'de'], ['la-en', 'en', 'la', 'en'], ['la-es', 'es', 'la', 'es'], ['la-sv', 'sv', 'la', 'sv'], ['la-nb', 'nb', 'la', 'nb'], ['de', 'de', 'de', 'la'], ['en', 'en', 'en', 'la'], ['es', 'es', 'es', 'la'], ['sv', 'sv', 'sv', 'la'], ['nb', 'nb', 'nb', 'la'],
    ['la-fr', 'fr', 'la', 'fr'], ['la-it', 'it', 'la', 'it'], ['la-pl', 'pl', 'la', 'pl'], ['fr', 'fr', 'fr', 'la'], ['it', 'it', 'it', 'la'], ['pl', 'pl', 'pl', 'la']];
  for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map((j) => one(...j)));
  await b.close(); fs.writeFileSync('namen.neu', JSON.stringify(out)); fs.renameSync('namen.neu', 'namen.json');
  for (const [k, v] of Object.entries(out)) { const T = Object.keys(v.n), c = (x) => T.filter((t) => v.n[t].k.includes(x)).length; console.log(k.padEnd(6), v.voice, 'Texte', T.length, 'Karten', c('karte'), 'Bilder', c('bild'), 'Zeichen', T.reduce((a, t) => a + t.length, 0)); }
})();
