// what is marked on the 3D models: every marked part has one even colour from all sides (no spot so pale that it looks as if it
// were not marked), an exact place does not look purple, the pulse can be seen, and a part looks as before when another is marked.
// node tests/marks3d.js        one card of every model file; ALL=1: every card (about five minutes); LESSONS=a,b: these lessons
const { check, start, open, end } = require("./lib.js");
const SIDES = [[0, 5], [60, 10], [-60, 10], [110, 5], [-110, 5], [180, 10]];
// in the page: draws the model from a side, says for every marked part how it looks
const inPage = () => {
  const lab = (c) => {
    const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
      [R, G, B] = c.map(f),
      q = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116),
      x = q((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047),
      y = q(0.2126 * R + 0.7152 * G + 0.0722 * B),
      z = q((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const draw = (D, yaw, pitch) => {
    const a = (yaw * Math.PI) / 180, q = (pitch * Math.PI) / 180, gl = D.renderer.getContext(), at = D.testAt, cam = D.camera;
    D.anim = null;
    D.controls.target.copy(at.t);
    cam.position.set(Math.sin(a) * Math.cos(q), Math.sin(q), Math.cos(a) * Math.cos(q)).multiplyScalar(at.r).add(at.t);
    cam.lookAt(at.t);
    cam.updateMatrixWorld();
    D.renderer.render(D.root.parent, cam);
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, p = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, p);
    return p;
  };
  // which marked part is in front: number k has the red 40 + 5 k, everything else is black
  const mask = (D, yaw, pitch) => {
    const M = D.meshes.filter((m) => m.visible), old = M.map((m) => m.material), marks = D.lit.map((l) => l.Z);
    M.forEach((m, i) => {
      const z = old[i], k = marks.indexOf(z), n = (m.material = new THREE.MeshBasicMaterial({ color: k < 0 ? 0 : new THREE.Color((40 + 5 * k) / 255, 1, 0).convertSRGBToLinear(), side: z.side, depthWrite: z.depthWrite, transparent: z.transparent }));
      n.clippingPlanes = z.clippingPlanes;
      n.opacity = k < 0 && z.transparent ? 0 : 1;
    });
    const p = draw(D, yaw, pitch);
    M.forEach((m, i) => (m.material.dispose(), (m.material = old[i])));
    return p;
  };
  window.__look = (sides) => {
    const D = window.__ana3d, A = D.anim, d = A ? A.p1.clone().sub(A.q1) : D.camera.position.clone().sub(D.controls.target);
    D.testAt = { r: d.length(), t: (A ? A.q1 : D.controls.target).clone() };
    const first = [(Math.atan2(d.x, d.z) * 180) / Math.PI, (Math.asin(d.y / d.length()) * 180) / Math.PI], o = { pale: 0, film: D.lit.some((l) => l.o), n: D.lit.length, off: 0 };
    // pale: lighter than the part is elsewhere, and with much less colour
    if (!o.film)
      for (const s of sides) {
        const M = mask(D, ...s), P = draw(D, ...s), L = {};
        for (let i = 0; i < M.length; i += 4) if (M[i + 1] > 250) { const c = lab([P[i], P[i + 1], P[i + 2]]), k = Math.round((M[i] - 40) / 5); (L[k] = L[k] || []).push([c[0], Math.hypot(c[1], c[2])]); }
        for (const [k, l] of Object.entries(L)) {
          if (l.length < 300) continue;
          const mid = (j) => l.map((x) => x[j]).sort((a, b) => a - b)[l.length >> 1], ml = mid(0), mc = mid(1), v = l.filter((x) => x[0] > ml + 2 && x[1] < mc * 0.62).length / l.length;
          v > o.pale && ((o.pale = v), (o.where = [D.meshes.find((m) => m.material === D.lit[k].Z).name, ...s]));
        }
      }
    // the pulse, seen as the page shows the model first
    const M = mask(D, ...first), at = (u) => (D.lit.forEach((l) => litAt(l, u)), draw(D, ...first)), P0 = at(0), P1 = at(1), P = at(0.75), a = [0, 0, 0], b = [0, 0, 0];
    let n = 0, purple = 0;
    for (let i = 0; i < M.length; i += 4) if (M[i + 1] > 250) {
      n++;
      for (let j = 0; j < 3; j++) (a[j] += P0[i + j]), (b[j] += P1[i + j]);
      const [r, g, c] = [P[i], P[i + 1], P[i + 2]], x = Math.max(r, g, c), m = Math.min(r, g, c), h = x === m ? 0 : x === r ? ((g - c) / (x - m)) * 60 : x === g ? 120 + ((c - r) / (x - m)) * 60 : 240 + ((r - g) / (x - m)) * 60;
      (h + 360) % 360 > 245 && (h + 360) % 360 < 335 && x - m > 18 && purple++;
    }
    const p = lab(a.map((v) => v / (n || 1))), q = lab(b.map((v) => v / (n || 1)));
    o.seen = n;
    o.pulse = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    o.purple = n ? purple / n : 0;
    // a part that is not marked has its shine and its light
    o.off = D.meshes.filter((m) => m.material.userData.mark && !D.lit.some((l) => l.Z === m.material) && m.visible && (m.material.userData.mark.value || m.material.roughness !== m.material.userData.rough)).map((m) => m.name);
    o.on = D.lit.every((l) => l.Z.userData.mark.value === 1 && l.Z.roughness === 1);
    return o;
  };
};
(async () => {
  const b = await start(), want = process.env.LESSONS && process.env.LESSONS.split(","), jobs = [];
  let cards = 0;
  const work = async (first) => {
    const p = await open(b, { still: 1, w: 360, h: 760 });
    await p.evaluate(inPage);
    if (first) {
      const L = await p.evaluate(() => ALL_LESSONS.filter((l) => window.ANATOMIA_MODELS[l.id]).map((l) => [l.id, window.ANATOMIA_MODELS[l.id].file, l.items.map((x) => (window.ANATOMIA_MODELS[l.id].items[x.id] ? 1 : 0))]));
      const had = {};
      for (const [id, file, has] of L) {
        if (want ? !want.includes(id) : !process.env.ALL && had[file]) continue;
        const list = has.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
        if (!list.length) continue;
        had[file] = 1;
        jobs.push([id, file, want || process.env.ALL ? list : list.slice(0, 2)]);
      }
      console.log(jobs.length, "lessons,", jobs.reduce((s, j) => s + j[2].length, 0), "cards");
      ready();
    }
    await list;
    for (let j; (j = jobs.shift()); ) {
      const [id, file, which] = j;
      await p.evaluate(() => (window.__ana3d = null));
      await p.go({ name: "home" }, 40);
      await p.go({ name: "learn", lessonId: id }, 80);
      let at = 0, bad = [];
      for (const i of which) {
        for (; at < i; at++) await p.evaluate(() => { const x = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Weiter"); x && x.click(); }), await p.waitForTimeout(30);
        // (on a busy machine the page is not there at once)
        await p.waitForFunction(() => { const x = [...document.querySelectorAll("button")].find((x) => /3D echt/.test(x.textContent)); return x && (x.getAttribute("aria-pressed") === "true" || (x.click(), !0)); }, null, { timeout: 20000 }).catch(() => {});
        const ok = await p.waitForFunction(() => window.__ana3d && window.__ana3d.root && window.__ana3d.lit && document.querySelector("canvas"), null, { timeout: 40000 }).then(() => 1, () => 0);
        await p.waitForTimeout(60);
        const r = ok && (await p.evaluate((s) => window.__look(s), SIDES));
        cards++;
        if (!r) bad.push([i, "no model"]);
        else if (r.n && (r.pale > 0.01 || (r.film && r.purple > 0.05) || (r.seen > 60 && r.pulse < 5) || r.off.length || !r.on)) bad.push([i, { ...r, pale: +r.pale.toFixed(3), purple: +r.purple.toFixed(2), pulse: +r.pulse.toFixed(1) }]);
      }
      check(`${id} (${file})`, !bad.length, bad);
    }
    check("no errors", !p.err.length, p.err);
    await p.ctx.close();
  };
  let ready;
  const list = new Promise((r) => (ready = r));
  await Promise.all([work(1), work(), work()]);
  console.log(cards, "cards looked at");
  await end(b);
})();
