// the avatars: every piece of clothing, hairstyle, hat and pose is put together without a false alarm; and a drawing step that the
// device leaves out (as happened on a phone short of memory: a figure without a face) is noticed, and the figure drawn again.
// node avatar.js; ALL=1: every top in every pose (a minute)
const { open, start, check, end } = require("./lib.js");
(async () => {
  const b = await start(),
    p = await open(b);
  // what there is: one after the other, the poses go along
  const r = await p.evaluate(async (all) => {
    const o = [],
      bad = [],
      two = (m) => Object.keys(m),
      add = (body, k, v, pose) => o.push([{ ...AV_DEFAULT, body, [k]: v, pose }, pose]);
    for (const body of ["m", "f"]) {
      let n = 0;
      const next = () => AV_POSES[n++ % AV_POSES.length];
      for (const [k, l] of [
        ["top", two(AV_TOPS)],
        ["bottom", two(AV_BOTTOMS)],
        ["shoes", two(AV_SHOES)],
        ["head", two(AV_HATS)],
        ["face", two(AV_FACES)],
        ["neck", two(AV_NECKS)],
        ["hand", two(AV_HANDS)],
        ["back", two(AV_BACKS)],
        ["beard", two(AV_BEARDS)],
        ["hair", two(AV_HAIRS[body] || AV_HAIRS)],
        ["skin", two(AV_SKINS)],
      ])
        for (const v of l) all && k === "top" ? AV_POSES.forEach((q) => add(body, k, v, q)) : add(body, k, v, next());
      // the tall and the closed hats on the largest hairstyles
      for (const h of two(AV_HATS)) for (const f of body === "f" ? ["long", "afro", "spacebuns"] : ["curly", "afro", "long"]) o.push([{ ...AV_DEFAULT, body, head: h, hair: f }, next()]);
      // wings and cape behind long hair and under a coat, in every pose
      for (const v of two(AV_BACKS)) for (const q of AV_POSES) o.push([{ ...AV_DEFAULT, body, back: v, hair: "long", top: "coat" }, q]);
    }
    const t = performance.now();
    for (const [L, pose] of o)
      for (const flip of L.hand !== "none" ? [false, true] : [false])
        try {
          await av3Compose(L, pose, flip);
        } catch (e) {
          bad.push([String(e.message || e), L.body, pose, Object.keys(L).filter((k) => L[k] !== AV_DEFAULT[k]).map((k) => k + "=" + L[k]).join(" "), flip]);
        }
    return { n: o.length, bad: bad.slice(0, 12), nbad: bad.length, ms: Math.round((performance.now() - t) / o.length) };
  }, !!process.env.ALL);
  console.log(`${r.n} figures, ${r.ms} ms each`);
  check("every figure is put together at the first try", !r.nbad && r.n > 200, r);
  // each drawing step left out once
  const q = await p.evaluate(async () => {
    const own = CanvasRenderingContext2D.prototype.drawImage,
      px = (c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data,
      far = (a, b) => {
        let s = 0;
        for (let j = 0; j < a.length; j += 4) if (Math.abs(a[j] - b[j]) + Math.abs(a[j + 1] - b[j + 1]) + Math.abs(a[j + 2] - b[j + 2]) + Math.abs(a[j + 3] - b[j + 3]) > 40) s++;
        return s;
      },
      res = {};
    let n = 0,
      skip = 0;
    CanvasRenderingContext2D.prototype.drawImage = function (...a) {
      return ++n === skip ? undefined : own.apply(this, a);
    };
    for (const [k, L] of Object.entries({
      plain: { ...AV_DEFAULT, skin: "t6", hair: "curly", hairColor: "black", pose: "cheer" },
      coat: { ...AV_DEFAULT, body: "f", hair: "halfup", top: "coat", head: "bow", pose: "wave" },
      hat: { ...AV_DEFAULT, beard: "full", face: "glasses", head: "cap", neck: "scarf", pose: "hips" },
    })) {
      skip = n = 0;
      const ref = px(await av3Compose(L, L.pose)),
        steps = n,
        o = { steps, seen: 0, small: 0, open: [] };
      for (let i = 1; i <= steps; i++) {
        n = 0;
        skip = i;
        try {
          const d = far(px(await av3Compose(L, L.pose)), ref);
          // (a hundredth of the frame: a beard, a pair of glasses, the shadow of a hand)
          d < 9000 ? o.small++ : o.open.push([i, d]);
        } catch (e) {
          e.lost ? o.seen++ : o.open.push([i, String(e)]);
        }
      }
      // and the way the app takes: the figure comes all the same, and it is whole
      window.__avLost = [];
      n = 0;
      skip = Math.round(steps * 0.8);
      while (skip > 1) {
        n = 0;
        try {
          await av3Compose(L, L.pose);
        } catch {
          break;
        }
        skip--;
      }
      n = 0;
      const c = await av3Get(L, L.pose);
      o.again = window.__avLost.length;
      o.whole = far(px(c), ref) === 0;
      res[k] = o;
    }
    CanvasRenderingContext2D.prototype.drawImage = own;
    return res;
  });
  for (const [k, o] of Object.entries(q)) {
    check(`${k}: a large part that is left out is noticed`, !o.open.length && o.seen > 20, o);
    check(`${k}: the figure is drawn again and whole`, o.again === 1 && o.whole, o);
  }
  // on the page (as fine as a phone's screen): is the finished picture left out there, it comes a moment later
  const h = await open(b, { dpr: 3 });
  for (const [k, route] of [
    ["shop", { name: "shop", tab: "Avatar" }],
    ["profile", { name: "home", tab: "profile" }],
  ]) {
    await h.evaluate(() => {
      const own = (window.__own = window.__own || CanvasRenderingContext2D.prototype.drawImage);
      window.__avLost = [];
      window.__cut = [];
      // the first picture of every canvas on the page is left out
      CanvasRenderingContext2D.prototype.drawImage = function (...a) {
        if (this.canvas.isConnected && !window.__cut.includes(this.canvas)) return void window.__cut.push(this.canvas);
        return own.apply(this, a);
      };
    });
    await h.go(route, 2500);
    const w = await h.evaluate(() => {
      const c = [...document.querySelectorAll("canvas[data-av]")].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width && r.top < innerHeight && r.bottom > 0;
      });
      return { all: c.length, cut: window.__cut.length, ready: c.filter((e) => e.dataset.avReady).length, there: c.filter((e) => av3Solid(e)).length, again: window.__avLost.length };
    });
    check(`${k}: a picture that is left out on the page comes a moment later`, w.cut > 0 && w.again >= w.cut && w.ready === w.all && w.there === w.all, w);
    await h.evaluate(() => (CanvasRenderingContext2D.prototype.drawImage = window.__own));
  }
  // two friends side by side
  const f = await p.evaluate(async () => {
    const o = [];
    for (const [kind] of AV_DUO) {
      const c = await av3Pair({ ...AV_DEFAULT }, { ...AV_DEFAULT, body: "f", hair: "long" }, kind);
      o.push([kind, c.width, c.height, !!av3Solid(c)]);
    }
    return o;
  });
  check("two friends side by side", f.length === 3 && f.every((x) => x[3]), f);
  for (const x of [p, h]) check("no errors", !x.err.length && !x.miss.length, [x.err.slice(0, 2), x.miss.slice(0, 5)]);
  await end(b);
})();
