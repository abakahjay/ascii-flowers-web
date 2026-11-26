/* ASCII Flowers - an animated bouquet drawn entirely with text characters.
 * Plain HTML/CSS/JS, no dependencies. Open index.html in any browser.
 * Share links: index.html?to=Ama&n=7&seed=12345
 */
(() => {
  "use strict";

  const COLS = 110;
  const ROWS = 52;
  const CW = 8;            // character cell width in canvas pixels
  const CH = 16;           // character cell height (cells are ~2x taller than wide)
  const ASPECT = CH / CW;
  const RAMP = " .:-=+*#%@";
  const VIDEO_RAMP = " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const canvas = document.getElementById("screen");
  const ctx = canvas.getContext("2d");
  const noteEl = document.getElementById("note");
  const toInput = document.getElementById("to");
  const countInput = document.getElementById("count");
  const video = document.getElementById("source");
  const monoInput = document.getElementById("mono");

  canvas.width = COLS * CW;
  canvas.height = ROWS * CH;
  ctx.font = `${CH - 2}px ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace`;
  ctx.textBaseline = "top";

  // ------------------------------------------------------------ helpers
  function mulberry32(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hsl = (h, s, l) => `hsl(${((h % 1) + 1) % 1 * 360} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
  const easeOutBack = (t) => {
    t = Math.max(0, Math.min(1, t));
    const c1 = 1.70158, c3 = 2.70158;
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
  };

  // ------------------------------------------------------------ bouquet
  function makeBouquet(count, seed) {
    const rnd = mulberry32(seed);
    const range = (a, b) => a + rnd() * (b - a);
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const baseX = COLS / 2;
    const baseY = ROWS - 3;
    const span = COLS * 0.72;
    const baseR = Math.min(ROWS * 0.17, (span / count / ASPECT) * 1.2);
    const palette = [0.95, 0.0, 0.08, 0.13, 0.83, 0.75, 0.58, 0.9, 0.03];

    const flowers = [];
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) / Math.max(1, count - 1);
      const arc = 1 - (2 * spread) ** 2;
      flowers.push({
        x: baseX + spread * span + range(-1, 1),
        y: ROWS * 0.33 - arc * ROWS * 0.16 + (i % 2) * baseR * 1.5 + range(-0.8, 0.8),
        r: baseR * range(0.9, 1.15),
        petals: pick([5, 5, 6, 8]),
        hue: pick(palette) + range(-0.02, 0.02),
        rot: range(0, Math.PI * 2),
        phase: range(0, Math.PI * 2),
        delay: 0.25 * i + range(0, 0.3),
      });
    }
    flowers.sort((a, b) => a.y - b.y); // lower heads drawn last, in front
    const leaves = Array.from({ length: count + 2 }, () => ({
      u: range(0.35, 0.75), side: rnd() < 0.5 ? -1 : 1, idx: Math.floor(rnd() * count),
    }));
    return { flowers, leaves, baseX, baseY };
  }

  function renderBouquet(b, t) {
    const chars = new Array(COLS * ROWS).fill(" ");
    const colors = new Array(COLS * ROWS).fill(null);
    const put = (x, y, ch, color) => {
      x = Math.round(x); y = Math.round(y);
      if (x >= 0 && x < COLS && y >= 0 && y < ROWS) { chars[y * COLS + x] = ch; colors[y * COLS + x] = color; }
    };
    const sway = reduceMotion ? 0.3 : 1;

    const heads = b.flowers.map((f) => [
      f.x + Math.sin(t * 1.3 + f.phase) * 1.2 * sway,
      f.y + Math.cos(t * 0.9 + f.phase) * 0.3 * sway,
    ]);

    // stems (quadratic bezier into the wrap)
    heads.forEach(([hx, hy]) => {
      const cx = (hx + b.baseX) / 2 + (hx - b.baseX) * 0.25;
      const cy = (hy + b.baseY) / 2;
      const steps = Math.floor(Math.abs(b.baseY - hy) * 3) + 4;
      let px = null, py = null;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const x = (1 - u) ** 2 * hx + 2 * (1 - u) * u * cx + u * u * b.baseX;
        const y = (1 - u) ** 2 * hy + 2 * (1 - u) * u * cy + u * u * b.baseY;
        if (px !== null) {
          const dx = x - px, dy = y - py;
          const ch = Math.abs(dx) < Math.abs(dy) * 0.35 ? "|" : dx * dy < 0 ? "/" : "\\";
          put(x, y, ch, hsl(0.3, 0.6, 0.25 + 0.15 * u));
        }
        px = x; py = y;
      }
    });

    // leaves
    b.leaves.forEach(({ u, side, idx }) => {
      const [hx, hy] = heads[idx];
      const x = hx + (b.baseX - hx) * u;
      const y = hy + (b.baseY - hy) * u;
      for (let k = 0; k < 3; k++) put(x + side * (k + 1), y - k * 0.4, k === 0 ? (side < 0 ? "(" : ")") : "~", hsl(0.28, 0.65, 0.35));
    });

    // wrapping paper cone + ribbon
    const top = b.baseY - 4;
    for (let y = top; y < ROWS; y++) {
      const half = 3 + (ROWS - 1 - y) * 1.6;
      for (let x = Math.floor(b.baseX - half); x <= Math.floor(b.baseX + half); x++) {
        const edge = Math.abs(x - b.baseX) > half - 1;
        const ch = edge ? (x < b.baseX ? "/" : "\\") : (x + y) % 4 === 0 ? "#" : "=";
        put(x, y, ch, hsl(0.08, 0.3, edge ? 0.7 : 0.45));
      }
    }
    put(b.baseX - 1, top - 1, "\\", hsl(0.97, 0.7, 0.6));
    put(b.baseX, top - 1, "@", hsl(0.97, 0.8, 0.65));
    put(b.baseX + 1, top - 1, "/", hsl(0.97, 0.7, 0.6));

    // flower heads: rose curves shaded with the density ramp
    b.flowers.forEach((f, i) => {
      const grow = easeOutBack((t - f.delay) / 1.6);
      if (grow <= 0) return;
      const [hx, hy] = heads[i];
      const R = f.r * grow;
      const spin = f.rot + t * 0.15 * sway;
      const x0 = Math.max(0, Math.floor(hx - R * ASPECT) - 1), x1 = Math.min(COLS, Math.ceil(hx + R * ASPECT) + 2);
      const y0 = Math.max(0, Math.floor(hy - R) - 1), y1 = Math.min(ROWS, Math.ceil(hy + R) + 2);
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const dx = (x - hx) / ASPECT, dy = y - hy;
          const d = Math.hypot(dx, dy);
          if (d > R) continue;
          const lobe = Math.abs(Math.cos((f.petals * Math.atan2(dy, dx)) / 2 + spin)) ** 0.7;
          const edge = R * (0.4 + 0.6 * lobe);
          if (d > edge) continue;
          if (d < R * 0.25) {
            const v = 1 - d / (R * 0.25);
            put(x, y, v > 0.4 ? "@" : "o", hsl(0.12, 0.95, 0.45 + 0.15 * v));
            continue;
          }
          const shade = 1 - d / edge;
          if (shade < 0.12) { put(x, y, ":", hsl(f.hue, 0.8, 0.3)); continue; }
          const ch = lobe < 0.25 ? "." : RAMP[Math.min(RAMP.length - 1, 3 + Math.floor(shade * (RAMP.length - 3)))];
          put(x, y, ch, hsl(f.hue, 0.6 + 0.35 * shade, 0.62 - 0.18 * (1 - shade)));
        }
      }
    });
    return { chars, colors };
  }

  function paint({ chars, colors }) {
    ctx.fillStyle = "#0a0a0d";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    let last = null;
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch === " ") continue;
      const c = colors[i] || "#ccc";
      if (c !== last) { ctx.fillStyle = c; last = c; }
      ctx.fillText(ch, (i % COLS) * CW, Math.floor(i / COLS) * CH);
    }
  }

  // ------------------------------------------------------------ photo / video / webcam -> ASCII
  const sample = document.createElement("canvas");
  const sctx = sample.getContext("2d", { willReadFrequently: true });
  let image = null;

  function renderMedia(src, w, h) {
    // fit the source inside the grid, keeping proportions (cells are 2:1)
    let cols = COLS, rows = Math.round((COLS * h) / w / ASPECT);
    if (rows > ROWS) { rows = ROWS; cols = Math.round((ROWS * w * ASPECT) / h); }
    sample.width = cols; sample.height = rows;
    sctx.drawImage(src, 0, 0, cols, rows);
    const px = sctx.getImageData(0, 0, cols, rows).data;
    const offX = Math.floor((COLS - cols) / 2), offY = Math.floor((ROWS - rows) / 2);
    const chars = new Array(COLS * ROWS).fill(" ");
    const colors = new Array(COLS * ROWS).fill(null);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        const r = px[i], g = px[i + 1], bl = px[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * bl;
        if (lum < 18) continue;
        const k = (offY + y) * COLS + offX + x;
        chars[k] = VIDEO_RAMP[Math.min(VIDEO_RAMP.length - 1, Math.floor((lum / 255) * (VIDEO_RAMP.length - 1)))];
        if (monoInput.checked) { colors[k] = "#e8e8e8"; continue; }
        const peak = Math.max(r, g, bl, 1);
        const boost = (c) => Math.min(255, Math.round(c * (255 / peak) * 0.6 + c * 0.4));
        colors[k] = `rgb(${boost(r)},${boost(g)},${boost(bl)})`;
      }
    }
    return { chars, colors };
  }

  // ------------------------------------------------------------ state + loop
  const params = new URLSearchParams(location.search);
  let mode = "bouquet";
  let seed = Number(params.get("seed")) || Math.floor(Math.random() * 1e9);
  countInput.value = Math.min(11, Math.max(3, Number(params.get("n")) || 7));
  toInput.value = (params.get("to") ?? "BabyGoldy").slice(0, 40);
  let bouquet = makeBouquet(Number(countInput.value), seed);
  let start = performance.now();

  function updateNote() {
    const name = toInput.value.trim();
    noteEl.textContent = mode === "bouquet" && name ? `~ for ${name} ~` : "";
  }

  function frame(now) {
    if (mode === "bouquet") {
      paint(renderBouquet(bouquet, (now - start) / 1000));
    } else if (mode === "video" && video.readyState >= 2) {
      paint(renderMedia(video, video.videoWidth, video.videoHeight));
    } else if (mode === "image" && image) {
      paint(renderMedia(image, image.naturalWidth, image.naturalHeight));
    }
    requestAnimationFrame(frame);
  }

  function regrow() {
    seed = Math.floor(Math.random() * 1e9);
    bouquet = makeBouquet(Number(countInput.value), seed);
    start = performance.now();
  }

  function stopVideo() {
    const stream = video.srcObject;
    if (stream) stream.getTracks().forEach((tr) => tr.stop());
    video.srcObject = null;
    if (video.src) { URL.revokeObjectURL(video.src); video.removeAttribute("src"); }
    video.pause();
  }

  function backToBouquet() {
    stopVideo();
    image = null;
    mode = "bouquet";
    start = performance.now();
    updateNote();
  }

  // ------------------------------------------------------------ events
  document.getElementById("controls").addEventListener("submit", (e) => e.preventDefault());
  document.getElementById("regrow").addEventListener("click", () => { backToBouquet(); regrow(); });
  countInput.addEventListener("input", () => { if (mode === "bouquet") regrow(); });
  toInput.addEventListener("input", updateNote);
  document.getElementById("bouquet").addEventListener("click", backToBouquet);

  document.getElementById("share").addEventListener("click", async (e) => {
    const url = new URL(location.href);
    url.search = "";
    if (toInput.value.trim()) url.searchParams.set("to", toInput.value.trim());
    url.searchParams.set("n", countInput.value);
    url.searchParams.set("seed", String(seed));
    const btn = e.currentTarget;
    try {
      await navigator.clipboard.writeText(url.toString());
      btn.textContent = "Link copied";
    } catch {
      prompt("Copy this link:", url.toString());
    }
    setTimeout(() => { btn.textContent = "Copy link"; }, 1800);
  });

  document.getElementById("file").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    stopVideo();
    const url = URL.createObjectURL(file);
    if (file.type.startsWith("video/")) {
      video.src = url;
      video.play().catch(() => {});
      mode = "video";
    } else {
      const img = new Image();
      img.onload = () => { image = img; mode = "image"; };
      img.src = url;
    }
    updateNote();
  });

  document.getElementById("webcam").addEventListener("click", async () => {
    try {
      stopVideo();
      video.srcObject = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      await video.play();
      mode = "video";
      updateNote();
    } catch (err) {
      noteEl.textContent = "Webcam not available (" + err.name + ")";
    }
  });

  updateNote();
  requestAnimationFrame(frame);
})();
