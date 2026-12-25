// frame.js <address of index.html> <photos> <out> <iphone,ipad> <languages> [only these views] : the finished App Store
// pictures as PNG. Each photo stands in a plain dark frame on a coloured ground, with a headline (texts.json) and one of the
// app's avatars (looks.json) looking over the frame's edge, or standing before it. Needs Node with Playwright and the page on
// a local web server: its font and its avatars are used. The photos: <photos>/<iphone|ipad>/<language>/<view>.png
const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path");
const [, , PAGE, PHOTOS, OUT, DEVICES, LANGS, ONLY] = process.argv,
  read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f), "utf8")),
  LOOKS = read("looks.json"),
  TEXTS = read("texts.json");
// w, h: the picture (Apple's size, also that of the photo); dw: the photo's width in it; top: the frame's upper edge; bez, rad:
// thickness and corners of the frame; m: margin; tw, max: width and largest letters of the headline, gap: its distance from the
// avatar; fig: height of the avatar's figure, over: how much of it looks over the frame, right: its distance from the edge;
// pair: two of them, smaller; front: height of a figure standing before the frame; handle: where iPadOS shows its handle for a
// smaller window in the photo's corner (not a part of the app): the row above it is drawn over it
const SIZE = {
  iphone: { w: 1320, h: 2868, dw: 1024, top: 548, bez: 24, rad: 128, m: 88, tw: 760, max: 118, gap: 30, fig: 880, over: 446, right: 30, pair: 0.84, front: 900 },
  ipad: { w: 2064, h: 2752, dw: 1580, top: 528, bez: 36, rad: 70, m: 150, tw: 1180, max: 156, gap: 60, fig: 960, over: 470, right: 120, pair: 0.94, front: 1120, handle: [1996, 2692, 68, 60] },
};

// runs in the page
async function compose([G, L, text, src, lang, front]) {
  const scale = G.dw / G.w,
    H = Math.round(G.h * scale),
    root = document.getElementById("shotroot") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "shotroot" }));
  document.documentElement.lang = lang;
  root.innerHTML = `<style>
    #shotroot { position: fixed; inset: 0; z-index: 2147483647; overflow: hidden; background: linear-gradient(180deg, ${L.bg[0]}, ${L.bg[1]}) }
    #shotroot .halo { position: absolute; border-radius: 50%; background: rgba(255, 255, 255, ${L.ink ? 0.34 : 0.15}) }
    #shotroot .txt { position: absolute; left: ${G.m}px; top: 0; height: ${G.top}px; display: flex; align-items: center; color: ${L.ink || "#fff"}; font: 700 100px/1.06 Fredoka, sans-serif; letter-spacing: -0.01em; text-wrap: balance }
    #shotroot .dev { position: absolute; left: ${(G.w - G.dw) / 2 - G.bez}px; top: ${G.top}px; width: ${G.dw + 2 * G.bez}px; height: ${H + 2 * G.bez}px; border-radius: ${G.rad + G.bez}px; background: #10141c;
      box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.16) inset, 0 34px 80px rgba(0, 0, 0, 0.34), 0 8px 22px rgba(0, 0, 0, 0.22) }
    #shotroot .scr { position: absolute; left: ${G.bez}px; top: ${G.bez}px; width: ${G.dw}px; height: ${H}px; border-radius: ${G.rad}px; overflow: hidden }
    #shotroot .scr img { width: 100%; height: 100%; display: block }
    #shotroot canvas { position: absolute }
  </style><div class="halo"></div><div class="txt"><div></div></div>`;
  // the avatar (or two), cut out along its outline
  const look = (o) => ({ ...AV_DEFAULT, ...o }),
    A = L.pair ? await av3Pair(look(L.look), look(L.friend), L.pair) : await av3Get(look(L.look), L.look.pose || "stand"),
    I = A.getContext("2d").getImageData(0, 0, A.width, A.height).data;
  let x0 = A.width, x1 = 0, y0 = A.height, y1 = 0;
  for (let y = 0; y < A.height; y++)
    for (let x = 0; x < A.width; x++)
      if (I[(y * A.width + x) * 4 + 3] > 40) ((x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y)));
  const f = document.createElement("canvas"),
    s = (G.fig * (L.pair ? G.pair : 1)) / 984,
    c = f.getContext("2d");
  f.width = Math.round((x1 - x0 + 1) * s);
  f.height = Math.round((y1 - y0 + 1) * s);
  c.imageSmoothingQuality = "high";
  c.drawImage(A, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, f.width, f.height);
  // raised arms go higher, but not out of the picture; nothing of the figure shows beside the frame further down
  const over = Math.min(G.over, G.top - 34),
    yb = Math.round(over + G.rad * 0.6 + G.bez),
    low = yb < f.height ? c.getImageData(0, yb, f.width, f.height - yb).data : [];
  let edge = 0;
  for (let i = 0; i < low.length; i += 4) if (low[i + 3] > 20) edge = Math.max(edge, (i / 4) % f.width);
  const mid = G.w - G.m - 200 * (G.fig / 880) - (L.pair ? 70 : 0),
    left = Math.min(Math.round(mid - f.width / 2), G.w - G.right - f.width, (G.w + G.dw) / 2 + G.bez - 14 - edge),
    halo = root.querySelector(".halo"),
    R = G.over * 0.756;
  root.appendChild(f);
  if (front) {
    const k = G.front / f.height;
    f.style.cssText = `width:${f.width * k}px;height:${G.front}px;left:${G.w - 46 - f.width * k}px;top:${G.h - 96 - G.front}px;z-index:5;filter:drop-shadow(0 18px 26px rgba(0,0,0,.28))`;
    halo.hidden = true;
  } else {
    f.style.cssText = `left:${left}px;top:${G.top - over}px`;
    halo.style.cssText = `width:${2 * R}px;height:${2 * R}px;left:${left + f.width / 2 - R}px;top:${G.top - over / 2 - R}px`;
  }
  const dev = document.createElement("div"),
    scr = document.createElement("div"),
    img = new Image();
  dev.className = "dev";
  scr.className = "scr";
  dev.appendChild(scr);
  img.src = src;
  await img.decode();
  if (img.naturalWidth !== G.w || img.naturalHeight !== G.h) throw `Foto ${img.naturalWidth} x ${img.naturalHeight}`;
  scr.appendChild(img);
  if (G.handle) {
    const [x, y, w, h] = G.handle,
      p = document.createElement("canvas");
    p.width = w;
    p.height = h;
    p.getContext("2d").drawImage(img, x, y, w, 1, 0, 0, w, h);
    p.style.cssText = `left:${x * scale}px;top:${y * scale}px;width:${w * scale + 1}px;height:${h * scale + 1}px`;
    scr.appendChild(p);
  }
  root.appendChild(dev);
  // the headline: two lines when the letters stay large enough, else three; whole words, clear of the avatar
  await document.fonts.load("700 100px Fredoka");
  const box = root.querySelector(".txt"),
    t = box.firstChild,
    W = front ? G.w - 2 * G.m : Math.min(G.tw, left - G.m - G.gap),
    fit = (lines) => {
      for (let z = G.max; z > 40; z -= 2) {
        t.style.fontSize = z + "px";
        const h = t.getBoundingClientRect().height;
        if (Math.round(h / (z * 1.06)) <= lines && t.scrollWidth <= W + 1 && h <= G.top - 130) return z;
      }
      return 0;
    };
  t.textContent = text;
  box.style.width = W + "px";
  let z = fit(2);
  if (z < G.max * 0.84) z = Math.max(z, fit(3));
  t.style.fontSize = z + "px";
  return z;
}

(async () => {
  const jobs = [];
  for (const d of DEVICES.split(","))
    for (const l of LANGS.split(","))
      for (const n of Object.keys(LOOKS)) if (!ONLY || ONLY.split(",").includes(n)) jobs.push([d, l, n]);
  const b = await chromium.launch();
  let k = 0;
  await Promise.all(
    [0, 1, 2, 3].map(async () => {
      const c = await b.newContext({ deviceScaleFactor: 1, serviceWorkers: "block" }),
        p = await c.newPage();
      await p.addInitScript(() => (window.__anaTest = 1));
      await c.route("**/photo/**", (r) => r.fulfill({ path: `${PHOTOS}/${new URL(r.request().url()).pathname.split("/photo/")[1]}.png`, contentType: "image/png" }));
      await p.goto(PAGE);
      await p.waitForFunction(() => typeof av3Get === "function" && typeof window.__anaGo === "function", null, { timeout: 60000 });
      while (k < jobs.length) {
        const [d, l, n] = jobs[k++],
          G = SIZE[d],
          L = LOOKS[n];
        await p.setViewportSize({ width: G.w, height: G.h });
        const z = await p.evaluate(compose, [G, L, TEXTS[l][n], `photo/${d}/${l}/${n}`, l, !!L.front && L.front.includes(d)]);
        fs.mkdirSync(`${OUT}/${l}/${d}`, { recursive: true });
        await p.waitForTimeout(120);
        await p.screenshot({ path: `${OUT}/${l}/${d}/${n}.png` });
        console.log(d, l, n, z + " px");
      }
      await c.close();
    }),
  );
  await b.close();
})().catch((e) => {
  console.log("FAILED", String(e).slice(0, 700));
  process.exit(1);
});
