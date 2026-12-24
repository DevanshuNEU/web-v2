/*
 * The Zakim wallpaper: the cable stays of the Zakim Bridge, seen from the road
 * deck, drawn with Canvas 2D and a real 3D projection. Runs in a browser only
 * (bake.py loads it into Chrome); the site ships the baked WebP files, not
 * this script.
 *
 * Usage: Zakim.render(canvas, { theme, phase, w, h, px, py })
 *   theme  'dark' | 'light'
 *   phase  'dawn' | 'day' | 'dusk' | 'night' (the sky over Boston, see
 *          src/lib/livingDesktop.ts). Default: dusk for dark, dawn for light,
 *          which reproduces the original two files exactly.
 *   px, py the pointer, -1 to 1 (about one degree of camera turn).
 *
 * Every phase keeps its theme's ink legible: dark phases stay dark under the
 * light icon labels, light phases stay pale under the dark ones.
 */
(function (root) {
  const rng = (s) => () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const mix = (a, b, t) => a + (b - a) * t;

  /*
   * One entry per theme and phase.
   *   sky    vertical gradient stops, top to bottom
   *   bloom  the glow rising from the horizon: [r, g, b, alpha]; bloomEnd is the
 *          transparent color it fades to (defaults to the bloom's own)
   *   lamps  how bright the lamp-lit cables are; 0 turns the lamps off and those
   *          cables read as plain steel
   *   steel  multiplier on the unlit cables' alpha
   *   tower  the tower's three faces (light side, shadow side, spire)
   */
  const PHASES = {
    dark: {
      // December, twenty minutes after sunset. City light comes from below.
      dusk: {
        sky: [[0, "#0b1519"], [0.36, "#13252c"], [0.62, "#322f39"], [0.83, "#6a4036"], [1, "#94582a"]],
        bloom: [255, 168, 84, 0.42], bloomEnd: [255, 170, 90], lamps: 1, steel: 1,
        tower: ["#2a3438", "#182226", "#3a4346"],
      },
      // Full night: the sky goes nearly black, only the sodium glow of the city
      // remains low down, and the lamp-lit cables carry the picture.
      night: {
        sky: [[0, "#060b0e"], [0.38, "#0a1418"], [0.64, "#151821"], [0.85, "#2b2128"], [1, "#4a2e22"]],
        bloom: [255, 150, 70, 0.26], lamps: 1.15, steel: 0.72,
        tower: ["#1e272b", "#11191c", "#2b3336"],
      },
      // Before sunrise: cold blue-grey above, a thin rose band at the horizon,
      // the lamps still on but fading against the sky.
      dawn: {
        sky: [[0, "#0c151d"], [0.38, "#17242f"], [0.64, "#2c3341"], [0.84, "#4f4552"], [1, "#7a5a58"]],
        bloom: [236, 160, 140, 0.30], lamps: 0.62, steel: 0.95,
        tower: ["#2c363c", "#1a242a", "#3c464b"],
      },
      // An overcast December noon, kept dark for the dark theme: flat
      // blue-grey, no glow, lamps off.
      day: {
        sky: [[0, "#141c21"], [0.38, "#1d282e"], [0.66, "#2c363d"], [0.86, "#3c464c"], [1, "#4b545a"]],
        bloom: [196, 206, 214, 0.10], lamps: 0, steel: 1.05,
        tower: ["#334046", "#1f2a2f", "#445055"],
      },
    },
    light: {
      // Early morning, the same view.
      dawn: {
        sky: [[0, "#b9c9d1"], [0.42, "#d3dadb"], [0.74, "#ecdfd0"], [1, "#f3cfae"]],
        bloom: [255, 206, 150, 0.70], bloomEnd: [255, 170, 90], lamps: 1, steel: 1,
        tower: ["#8f9a9f", "#6d797f", "#a9b1b3"],
      },
      // Clear midday: a pale blue sky, no warm glow, lamps off.
      day: {
        sky: [[0, "#aec6d4"], [0.42, "#cbdbe2"], [0.74, "#e0e8ea"], [1, "#eceee8"]],
        bloom: [255, 250, 236, 0.45], lamps: 0, steel: 1,
        tower: ["#8e9ba1", "#6c7a81", "#a8b2b5"],
      },
      // Late afternoon: mauve overhead, the low sun turns the horizon peach.
      dusk: {
        sky: [[0, "#adb5c6"], [0.42, "#cdc5cd"], [0.74, "#e9c8b8"], [1, "#efae88"]],
        bloom: [255, 168, 112, 0.62], lamps: 0.85, steel: 1,
        tower: ["#8e979c", "#6b757b", "#a8aeb0"],
      },
      // Night, held pale enough for dark labels: a dusk-to-night blue with the
      // city's warmth at the horizon, lamps on.
      night: {
        sky: [[0, "#a3b4c6"], [0.42, "#b9c4d0"], [0.74, "#c8cdd6"], [1, "#d3cac3"]],
        bloom: [255, 196, 136, 0.26], lamps: 1.1, steel: 1.08,
        tower: ["#7f8b93", "#5f6b73", "#98a1a6"],
      },
    },
  };
  const DEFAULT_PHASE = { dark: "dusk", light: "dawn" };

  function grain(ctx, w, h, amp, seed) {
    const n = 256, t = document.createElement("canvas"); t.width = t.height = n;
    const c = t.getContext("2d"), im = c.createImageData(n, n), r = rng(seed);
    for (let i = 0; i < n * n; i++) { const v = r() > 0.5 ? 255 : 0; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = r() * amp; }
    c.putImageData(im, 0, 0);
    ctx.fillStyle = ctx.createPattern(t, "repeat"); ctx.fillRect(0, 0, w, h);
  }

  function zakim(cv, o) {
    const ctx = cv.getContext("2d"), { w, h } = o, light = o.theme === "light", tall = h > w;
    const theme = light ? "light" : "dark";
    const P = PHASES[theme][o.phase] || PHASES[theme][DEFAULT_PHASE[theme]];
    const u = tall ? w / 390 : w / 1440;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    P.sky.forEach(([t, c]) => g.addColorStop(t, c));
    const sky = g;
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const [br, bg, bb, ba] = P.bloom;
    const bloom = ctx.createRadialGradient(w * 0.72, h * 1.12, 0, w * 0.72, h * 1.12, Math.max(w, h) * 0.75);
    const [er, eg, eb] = P.bloomEnd || P.bloom;
    bloom.addColorStop(0, `rgba(${br},${bg},${bb},${ba})`); bloom.addColorStop(1, `rgba(${er},${eg},${eb},0)`);
    ctx.fillStyle = bloom; ctx.fillRect(0, 0, w, h);

    // Camera on the deck, looking up at the tower. World: x right, y up, z away.
    const f = tall ? h * 0.66 : h * 0.98, yaw = tall ? 0.02 : -0.13 + (o.px || 0) * 0.02, pitch = (tall ? 0.60 : 0.50) + (o.py || 0) * 0.012;
    const cam = [-2, 1.6, 0], cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cx0 = w * (tall ? 0.52 : 0.69), cy0 = h * (tall ? 0.70 : 0.565);
    const view = ([x, y, z]) => {
      x -= cam[0]; y -= cam[1]; z -= cam[2];
      const x1 = x * cy - z * sy, z1 = x * sy + z * cy;
      return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
    };
    const NEAR = 0.6;
    const line = (A, B, width, color, alpha) => {
      let a = view(A), b = view(B);
      if (a[2] < NEAR && b[2] < NEAR) return;
      if (a[2] < NEAR) { const t = (NEAR - a[2]) / (b[2] - a[2]); a = a.map((v, i) => mix(v, b[i], t)); }
      if (b[2] < NEAR) { const t = (NEAR - b[2]) / (a[2] - b[2]); b = b.map((v, i) => mix(v, a[i], t)); }
      const p = ([x, y, z]) => [cx0 + (x / z) * f, cy0 - (y / z) * f, z];
      const pa = p(a), pb = p(b);
      const dx = pb[0] - pa[0], dy = pb[1] - pa[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      const wa = Math.min(5.5 * u, Math.max(0.55 * u, (width / pa[2]) * f)) / 2, wb = Math.min(5.5 * u, Math.max(0.55 * u, (width / pb[2]) * f)) / 2;
      const gr = ctx.createLinearGradient(pa[0], pa[1], pb[0], pb[1]);
      gr.addColorStop(0, color(alpha[0])); gr.addColorStop(1, color(alpha[1]));
      ctx.fillStyle = gr; ctx.beginPath();
      ctx.moveTo(pa[0] + nx * wa, pa[1] + ny * wa); ctx.lineTo(pb[0] + nx * wb, pb[1] + ny * wb);
      ctx.lineTo(pb[0] - nx * wb, pb[1] - ny * wb); ctx.lineTo(pa[0] - nx * wa, pa[1] - ny * wa); ctx.fill();
    };
    const face = (pts, fill) => {
      const v = pts.map(view); if (v.some((q) => q[2] < NEAR)) return;
      ctx.beginPath(); v.forEach(([x, y, z], i) => ctx[i ? "lineTo" : "moveTo"](cx0 + (x / z) * f, cy0 - (y / z) * f));
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    };
    const clampA = (a) => Math.max(0, Math.min(1, a));
    const steelRaw = light ? (a) => `rgba(34,46,54,${a})` : (a) => `rgba(236,226,208,${a})`;
    const lampRaw = light ? (a) => `rgba(150,72,10,${a})` : (a) => `rgba(255,190,104,${a})`;
    // A multiplier of exactly 1 passes the alpha through untouched, so the
    // default phases draw the same pixels as the original renderer.
    const steel = P.steel === 1 ? steelRaw : (a) => steelRaw(clampA(a * P.steel));
    const lamp = P.lamps === 1 ? lampRaw : (a) => lampRaw(clampA(a * P.lamps));

    const Z = 62, TOP = 86, LEG = 44, HALF = 17;            // metres, near enough
    // Far span first, then the tower, then the near span over our heads.
    const N = 34;
    const stays = (dir) => {
      for (const s of [-1, 1]) for (let i = 0; i < N; i++) {
        const t = i / (N - 1), y = mix(LEG + 9, TOP - 3, t), z = Z + dir * mix(9, dir < 0 ? 70 : 96, t);
        const warm = i % 6 === 5 && P.lamps > 0;
        const c = warm ? lamp : steel, k = light ? 0.80 : 0.78;
        line([s * 0.7, y, Z + dir * 0.9], [s * HALF, 0.5, z], 0.20, c, dir < 0 ? [k, warm ? 0.95 : 0.52] : light ? [k * 0.34, 0.12] : [k * 0.20, 0.12]);
      }
    };
    stays(1);
    const tw = P.tower;
    for (const s of [-1, 1]) {
      face([[s * HALF * 1.30, -20, Z - 2], [s * (HALF * 1.30 + 3.4), -20, Z - 2], [s * 2.0, LEG + 6, Z - 1.6], [s * -0.6, LEG + 2, Z - 1.6]], s < 0 ? tw[0] : tw[1]);
    }
    stays(-1);
    // Quiet zones: the sky comes back over the cables wherever the interface puts text.
    const veil = document.createElement("canvas"); veil.width = w; veil.height = h;
    const vc = veil.getContext("2d"); vc.fillStyle = sky; vc.fillRect(0, 0, w, h);
    vc.globalCompositeOperation = "destination-in";
    const fade = tall ? vc.createLinearGradient(0, h * 0.40, 0, h * 0.60) : vc.createLinearGradient(96 * u, 0, 230 * u, 0);
    fade.addColorStop(0, `rgba(0,0,0,${tall ? 0.86 : 0.84})`); fade.addColorStop(1, "rgba(0,0,0,0)");
    vc.fillStyle = fade; vc.fillRect(0, 0, w, h);
    ctx.drawImage(veil, 0, 0);
    if (!tall) {
      vc.globalCompositeOperation = "source-over"; vc.clearRect(0, 0, w, h); vc.fillStyle = sky; vc.fillRect(0, 0, w, h);
      vc.globalCompositeOperation = "destination-in";
      const top = vc.createLinearGradient(0, 28 * u, 0, 64 * u); top.addColorStop(0, "rgba(0,0,0,.9)"); top.addColorStop(1, "rgba(0,0,0,0)");
      vc.fillStyle = top; vc.fillRect(0, 0, w, h); ctx.drawImage(veil, 0, 0);
    }
    // The spire goes on last so every cable ends inside it.
    face([[-2.0, LEG + 6, Z - 1.6], [0, LEG + 1, Z - 2.2], [0, TOP, Z - 1.5], [-1.2, TOP, Z - 1.1]], tw[2]);
    face([[0, LEG + 1, Z - 2.2], [2.0, LEG + 6, Z - 1.6], [1.2, TOP, Z - 1.1], [0, TOP, Z - 1.5]], tw[1]);
    face([[-1.2, TOP, Z - 1.1], [0, TOP, Z - 1.5], [1.2, TOP, Z - 1.1], [0, TOP + 7, Z]], tw[0]);
    grain(ctx, w, h, light ? 9 : 11, 7);
  }

  root.Zakim = {
    phases: ["dawn", "day", "dusk", "night"],
    render(cv, o) { cv.width = o.w; cv.height = o.h; zakim(cv, o); return cv; },
  };
})(typeof window !== "undefined" ? window : globalThis);
