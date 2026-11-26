/* ASCII Flowers - an animated bouquet drawn entirely with text characters.
 * The bouquet is a rotating 3D point cloud shaded with a character ramp.
 * Plain HTML/CSS/JS, no dependencies. Open index.html in any browser.
 * Share links: index.html?to=Ama&n=13&seed=12345
 */
(() => {
  "use strict";

  const COLS = 120;
  const ROWS = 58;
  const CW = 7;            // character cell width in canvas pixels
  const CH = 14;           // character cell height (cells are ~2x taller than wide)
  const ASPECT = CH / CW;
  const RAMP = " .,-~=+*#%@";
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

  // ------------------------------------------------------------ 3D bouquet
  // The bouquet is a cloud of surface points (position, normal, colour). Each frame it is
  // spun around the vertical axis, projected onto the character grid with a z-buffer, and
  // every cell is shaded with the luminance ramp (brighter = denser character).
  const FLOWER_TYPES = [
    { petal: [255, 150, 200], center: "gold", petals: 8, size: 0.19 },  // pink cosmos
    { petal: [235, 45, 50], center: "dark", petals: 6, size: 0.18 },    // red
    { petal: [175, 110, 235], center: "gold", petals: 7, size: 0.18 },  // purple
    { petal: [255, 215, 40], center: "dark", petals: 12, size: 0.23 },  // sunflower-ish
    { petal: [255, 140, 40], center: "dark", petals: 9, size: 0.19 },   // orange
    { petal: [245, 245, 245], center: "gold", petals: 10, size: 0.19 }, // white daisy
  ];
  const TULIP_COLORS = [[235, 40, 55], [255, 140, 190], [255, 220, 60]];
  const CENTERS = { gold: [250, 190, 40], dark: [120, 70, 30] };
  const GREEN = [70, 205, 70];
  const STEM = [60, 160, 70];
  const PAPER = [[238, 232, 220], [200, 196, 190]];
  const RIBBON = [255, 90, 140];

  const v3 = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    norm: (a) => { const m = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / m, a[1] / m, a[2] / m]; },
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  };
  function basis(axis) {
    const helper = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = v3.norm(v3.cross(helper, axis));
    return [u, v3.cross(axis, u)];
  }

  function makeBouquet(count, seed) {
    const rnd = mulberry32(seed);
    const range = (a, b) => a + rnd() * (b - a);
    const pts = [];  // flat: anchor(3) offset(3) normal(3) rgb(3) head
    const push = (anchor, off, n, rgb, head = -1) => pts.push({ a: anchor, o: off, n, c: rgb, h: head });
    const ORIGIN = [0, 0, 0];

    // --- flower heads on a dome (golden-angle spiral so they never bunch up)
    const C = [0, 0.1, 0], R = 0.76, NECK = [0, -0.5, 0];
    const golden = Math.PI * (3 - Math.sqrt(5));
    const tulipEvery = 4;
    const heads = [];
    const typeOffset = Math.floor(rnd() * FLOWER_TYPES.length);
    for (let i = 0; i < count; i++) {
      const el = (90 - 66 * Math.sqrt(i / Math.max(1, count - 1))) * Math.PI / 180;
      const az = i * golden + seed % 7;
      const d = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
      const pos = v3.add(C, v3.mul(d, R * range(0.92, 1.05)));
      heads.push({ pos, d, tulip: i % tulipEvery === tulipEvery - 1, type: (i + typeOffset) % FLOWER_TYPES.length });
    }

    heads.forEach((hd, idx) => {
      const { pos, d } = hd;
      // stem from the head down to the neck of the wrap
      const steps = 60;
      for (let j = Math.round(steps * 0.45); j <= steps; j++) {
        const p = v3.add(pos, v3.mul(v3.add(NECK, v3.mul(pos, -1)), j / steps));
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2;
          const n = [Math.cos(ang), 0, Math.sin(ang)];
          push(v3.add(p, v3.mul(n, 0.008)), ORIGIN, n, [45, 120, 55]);
        }
      }

      if (hd.tulip) {
        // tulip: a cup pointing mostly upward, rim cut into three petal tips
        const axis = v3.norm(v3.add(d, [0, 1.4, 0]));
        const [u, w] = basis(axis);
        const rgb = TULIP_COLORS[Math.floor(rnd() * TULIP_COLORS.length)];
        const H = 0.3, RT = 0.12;
        for (let a = 0; a < 70; a++) {
          const phi = (a / 70) * Math.PI * 2;
          const rimCut = 1 - 0.22 * Math.abs(Math.sin(1.5 * phi));
          for (let b = 0; b <= 30; b++) {
            const h = b / 30;
            if (h > rimCut) continue;
            const r = RT * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, h * 0.85 + 0.12)));
            const radial = v3.add(v3.mul(u, Math.cos(phi)), v3.mul(w, Math.sin(phi)));
            const off = v3.add(v3.mul(axis, h * H - 0.04), v3.mul(radial, r));
            push(pos, off, v3.norm(v3.add(radial, v3.mul(axis, -0.3))), rgb, idx);
          }
        }
        return;
      }

      // open flower: petals radiating in the plane facing outward, with a domed centre
      const t = FLOWER_TYPES[hd.type];
      const axis = v3.norm(v3.add(d, [0, 0.25, 0]));
      const [u, w] = basis(axis);
      const size = t.size * 1.35 * range(0.92, 1.08);
      const rc = size * 0.3;
      const twist = rnd() * Math.PI;
      for (let p = 0; p < t.petals; p++) {
        const th = twist + (p / t.petals) * Math.PI * 2;
        const dir = v3.add(v3.mul(u, Math.cos(th)), v3.mul(w, Math.sin(th)));
        const side = v3.cross(axis, dir);
        const halfW = Math.min(0.1, (Math.PI * size) / t.petals * 0.55);
        for (let a = 0; a <= 24; a++) {
          const s = a / 24;
          const r = rc * 0.8 + s * (size - rc * 0.8);
          const wdt = halfW * Math.sin(Math.PI * Math.min(1, s * 0.9 + 0.1));
          for (let b = -6; b <= 6; b++) {
            const off = v3.add(v3.add(v3.mul(dir, r), v3.mul(side, (b / 6) * wdt)), v3.mul(axis, 0.35 * r * r));
            push(pos, off, v3.norm(v3.add(axis, v3.mul(dir, -0.4 * s))), t.petal, idx);
          }
        }
      }
      const crgb = CENTERS[t.center];
      for (let a = 0; a < 40; a++) {
        const phi = (a / 40) * Math.PI * 2;
        for (let b = 0; b <= 8; b++) {
          const k = b / 8;
          const n = v3.norm(v3.add(v3.mul(axis, Math.cos(k * 1.2)), v3.mul(v3.add(v3.mul(u, Math.cos(phi)), v3.mul(w, Math.sin(phi))), Math.sin(k * 1.2))));
          push(pos, v3.add(v3.mul(n, rc), v3.mul(axis, -rc * 0.55)), n, crgb, idx);
        }
      }
    });

    // --- wrapping paper: an open cone, wide at the top, striped
    const YT = 0.14, YB = -0.5, RTOP = 0.46, RBOT = 0.07;
    const slope = (RTOP - RBOT) / (YT - YB);
    for (let a = 0; a < 260; a++) {
      const phi = (a / 260) * Math.PI * 2;
      const edge = YT + 0.06 * Math.abs(Math.sin(3 * phi));
      for (let b = 0; b <= 80; b++) {
        const y = YB + (b / 80) * (edge - YB);
        const r = RBOT + (y - YB) * slope;
        const n = v3.norm([Math.cos(phi), -slope, Math.sin(phi)]);
        const band = Math.floor(Math.max(0, edge - y) / 0.045) % 2;
        push([Math.cos(phi) * r, y, Math.sin(phi) * r], ORIGIN, n, PAPER[band]);
      }
    }

    // --- leaves fanned out around the rim
    const leafCount = 7;
    for (let l = 0; l < leafCount; l++) {
      const phi = (l / leafCount) * Math.PI * 2 + range(-0.2, 0.2);
      const out = [Math.cos(phi), 0, Math.sin(phi)];
      const base = [out[0] * 0.38, 0.08 + range(-0.04, 0.04), out[2] * 0.38];
      const dir = v3.norm(v3.add(out, [0, 0.55, 0]));
      const side = v3.norm(v3.cross([0, 1, 0], out));
      const len = range(0.36, 0.46), wid = 0.12;
      const n = v3.norm(v3.cross(dir, side));
      for (let a = 0; a <= 36; a++) {
        const s = a / 36;
        const wdt = wid * Math.sin(Math.PI * s) ** 0.8;
        for (let b = -7; b <= 7; b++) {
          const p = v3.add(v3.add(base, v3.mul(dir, s * len)), v3.mul(side, (b / 7) * wdt));
          p[1] -= 0.32 * s * s; // droop
          push(p, ORIGIN, n, b === 0 ? [40, 140, 50] : GREEN);
        }
      }
    }

    // --- ribbon round the neck, with a bow at the front
    for (let a = 0; a < 90; a++) {
      const phi = (a / 90) * Math.PI * 2;
      for (let b = 0; b <= 4; b++) {
        const y = -0.4 + b * 0.012;
        const r = RBOT + (y - YB) * slope + 0.008;
        push([Math.cos(phi) * r, y, Math.sin(phi) * r], ORIGIN, [Math.cos(phi), 0, Math.sin(phi)], RIBBON);
      }
    }
    for (const sgn of [-1, 1]) {
      for (let a = 0; a < 60; a++) {
        const phi = (a / 60) * Math.PI * 2;
        for (let b = -2; b <= 2; b++) {
          const p = [sgn * (0.07 + 0.065 * Math.cos(phi)), -0.38 + 0.035 * Math.sin(phi), -0.115 + b * 0.008];
          push(p, ORIGIN, [0, 0, -1], RIBBON);
        }
        // tails
        const s = a / 60;
        push([sgn * (0.02 + 0.07 * s), -0.4 - 0.14 * s, -0.115], ORIGIN, [0, 0, -1], RIBBON);
        push([sgn * (0.025 + 0.07 * s), -0.4 - 0.14 * s, -0.115], ORIGIN, [0, 0, -1], RIBBON);
      }
    }

    // --- stems poking out below the wrap
    for (let s = 0; s < 5; s++) {
      const x0 = (s - 2) * 0.022, z0 = range(-0.02, 0.02);
      for (let j = 0; j <= 40; j++) {
        const k = j / 40;
        const y = YB + 0.02 - k * 0.5;
        for (let a = 0; a < 6; a++) {
          const ang = (a / 6) * Math.PI * 2;
          const n = [Math.cos(ang), 0, Math.sin(ang)];
          push([x0 * (1 + k) + n[0] * 0.012, y, z0 + n[2] * 0.012], ORIGIN, n, STEM);
        }
      }
    }

    // flatten into typed arrays for a fast render loop
    const N = pts.length;
    const A = new Float32Array(N * 3), O = new Float32Array(N * 3), Nn = new Float32Array(N * 3);
    const Col = new Uint8Array(N * 3), H = new Int16Array(N);
    pts.forEach((p, i) => {
      A.set(p.a, i * 3); O.set(p.o, i * 3); Nn.set(p.n, i * 3); Col.set(p.c, i * 3); H[i] = p.h;
    });
    const delays = heads.map((_, i) => 0.15 * i + range(0, 0.2));
    return { N, A, O, Nn, Col, H, delays, spin: range(0, Math.PI * 2) };
  }

  const zbuf = new Float32Array(COLS * ROWS);
  const LIGHT = (() => { const l = [-0.35, 0.45, -0.82]; const m = Math.hypot(...l); return l.map((x) => x / m); })();

  function renderBouquet(b, t) {
    const chars = new Array(COLS * ROWS).fill(" ");
    const colors = new Array(COLS * ROWS).fill(null);
    zbuf.fill(0);
    const angle = b.spin + t * (reduceMotion ? 0.08 : 0.55);
    const cy = Math.cos(angle), sy = Math.sin(angle);
    const tilt = 0.2, cx = Math.cos(tilt), sx = Math.sin(tilt);
    const DIST = 4, KY = 96, KX = KY * ASPECT;
    const midX = COLS / 2, midY = ROWS / 2 + 1;
    const grow = b.delays.map((dl) => easeOutBack((t - dl) / 1.2));
    const { N, A, O, Nn, Col, H } = b;

    for (let i = 0; i < N; i++) {
      const i3 = i * 3;
      const g = H[i] >= 0 ? grow[H[i]] : 1;
      if (g <= 0) continue;
      let x = A[i3] + O[i3] * g, y = A[i3 + 1] + O[i3 + 1] * g, z = A[i3 + 2] + O[i3 + 2] * g;
      // spin around Y, then tip towards the viewer around X
      let rx = x * cy + z * sy, rz = -x * sy + z * cy;
      let ry = y * cx - rz * sx; rz = y * sx + rz * cx;
      const ooz = 1 / (rz + DIST);
      const col = Math.round(midX + KX * rx * ooz);
      const row = Math.round(midY - KY * (ry - 0.02) * ooz);
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) continue;
      const k = row * COLS + col;
      if (ooz <= zbuf[k]) continue;
      zbuf[k] = ooz;
      let nx = Nn[i3], ny = Nn[i3 + 1], nz = Nn[i3 + 2];
      let mx = nx * cy + nz * sy, mz = -nx * sy + nz * cy;
      let my = ny * cx - mz * sx; mz = ny * sx + mz * cx;
      if (mz > 0) { mx = -mx; my = -my; mz = -mz; } // two-sided surfaces face the camera
      const L = Math.max(0, mx * LIGHT[0] + my * LIGHT[1] + mz * LIGHT[2]);
      const lum = 0.4 + 0.6 * L;
      chars[k] = RAMP[Math.min(RAMP.length - 1, 1 + Math.floor(lum * (RAMP.length - 1)))];
      const f = 0.62 + 0.5 * lum;
      colors[k] = `rgb(${Math.min(255, Col[i3] * f) | 0},${Math.min(255, Col[i3 + 1] * f) | 0},${Math.min(255, Col[i3 + 2] * f) | 0})`;
    }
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
  countInput.value = Math.min(15, Math.max(5, Number(params.get("n")) || 13));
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

  // ------------------------------------------------------------ music: "Ribs" by Lorde
  // Played through Spotify's official embedded player (Lorde's own release), so nothing
  // copyrighted is hosted here. Lorde's YouTube uploads don't allow embedding (error 150).
  // Visitors signed in to Spotify hear the whole song; everyone else gets Spotify's preview.
  // The player loads only after the visitor presses the button.
  const SONG_URI = "spotify:track:2MvvoeRt8NcOXWESkxWn3g";
  const musicBtn = document.getElementById("music");
  const playerBox = document.getElementById("player");
  let controller = null;
  let playing = false;

  function setPlaying(on) {
    playing = on;
    if (on) document.getElementById("tap-hint").hidden = true;
    musicBtn.setAttribute("aria-pressed", String(on));
    musicBtn.innerHTML = on ? "&#10074;&#10074; Pause music" : "&#9835; Play &ldquo;Ribs&rdquo; &ndash; Lorde";
  }

  function loadPlayer() {
    playerBox.hidden = false;
    window.onSpotifyIframeApiReady = (IFrameAPI) => {
      IFrameAPI.createController(document.getElementById("yt"), { uri: SONG_URI, width: "100%", height: 152 }, (c) => {
        controller = c;
        c.addListener("ready", () => c.play());
        c.addListener("playback_update", (e) => setPlaying(!e.data.isPaused));
      });
    };
    const tag = document.createElement("script");
    tag.src = "https://open.spotify.com/embed/iframe-api/v1";
    tag.async = true;
    tag.onerror = () => {
      playerBox.querySelector(".player-note").innerHTML =
        'The player could not load. <a href="https://open.spotify.com/track/2MvvoeRt8NcOXWESkxWn3g" target="_blank" rel="noopener">Listen on Spotify</a>.';
    };
    document.head.appendChild(tag);
  }

  musicBtn.addEventListener("click", (e) => {
    e.stopPropagation(); // don't also trigger the first-interaction autostart
    userPaused = playing;
    if (!controller) { if (playerBox.hidden) loadPlayer(); return; }
    controller.togglePlay();
  });

  // Autoplay: load the player straight away and try to play. Browsers block sound until the
  // visitor interacts with the page, so if that is refused the song starts on the first
  // click, tap or key press anywhere (unless they used the button to pause it).
  const hint = document.getElementById("tap-hint");
  let userPaused = false;
  function startOnInteraction() {
    if (!playing && !userPaused) {
      if (controller) controller.play(); else if (playerBox.hidden) loadPlayer();
    }
  }
  ["pointerdown", "keydown", "touchstart"].forEach((ev) =>
    document.addEventListener(ev, startOnInteraction, { once: true, capture: true }));
  loadPlayer();
  setTimeout(() => { if (!playing && !userPaused) hint.hidden = false; }, 2500);

  updateNote();
  requestAnimationFrame(frame);
})();
