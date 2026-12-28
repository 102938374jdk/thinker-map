// 主畫面的圖：所有人物組成一張側臉。星空是星盤上的星座，古地圖是一座島，像素是一片草地。
// 只在掛上、改變大小或換風格時畫一次；滑過星點會顯示名字，點下去進入該人物。
'use strict';
const Hero = (() => {
  const K = [[30, 100], [31, 86], [25, 75], [16, 63], [12, 48], [13, 32], [21, 16], [35, 6], [52, 3], [67, 7], [77, 18], [80, 30], [80, 38], [78, 42], [84, 50], [90, 57], [88, 60], [81, 62], [83, 66], [80, 68.5], [82, 72], [78, 75], [80, 81], [76, 87], [66, 87], [60, 88], [58, 94], [60, 100]];
  const edge = []; // Catmull-Rom 平滑
  for (let i = 0; i < K.length - 1; i++) { const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)]; for (let q = 0; q < 6; q++) { const t = q / 6, f = n => .5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t); edge.push([f(0), f(1)]) } }
  edge.push(K.at(-1));
  const inside = (x, y) => { let r = false; for (let i = 0, j = edge.length - 1; i < edge.length; j = i++) { const [a, b] = edge[i], [c, d] = edge[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) r = !r } return r };
  const rim = [...edge.filter((_, i) => i % 2 === 0), ...Array.from({length: 15}, (_, i) => [32 + i * 2, 100])];
  const far = (x, y) => { let m = 99; for (const [a, b] of rim) m = Math.min(m, Math.hypot(a - x, b - y)); return m };
  let cv, tip, g, w = 0, h = 0, s, ox, oy, base, ro, pts = [], pair = [], hot = null, gap = 3;
  const X = x => ox + x * s, Y = y => oy + y * s;
  function init(P, L) {
    const spots = [], N = P.length, cand = [];
    for (let k = 0; k < 2600; k++) { const x = 11 + rnd(k, 1) * 80, y = 3 + rnd(k, 2) * 94; if (inside(x, y) && far(x, y) > 2.6) cand.push([x, y, 99]) }
    for (let i = 0; i < N && cand.length; i++) { // 每次挑離已選點最遠的候選點，分布才均勻
      let bi = 0; for (let k = 1; k < cand.length; k++) if (cand[k][2] > cand[bi][2]) bi = k; const b = cand.splice(bi, 1)[0]; spots.push(b);
      for (const c of cand) c[2] = Math.min(c[2], Math.hypot(c[0] - b[0], c[1] - b[1]));
    }
    // 讓同一學派的人盡量待在一起
    const left = [...spots], idx = {};
    pts = P.map(q => { const tx = 13 + q.x / W * 70, ty = 4 + q.y / H * 90; let bi = 0, m = 1e9; left.forEach((c, i) => { const d = Math.hypot(c[0] - tx, c[1] - ty); if (d < m) m = d, bi = i }); const [x, y] = left.splice(bi, 1)[0] || [50, 50]; return idx[q.id] = {x, y, p: q} });
    gap = 99; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) gap = Math.min(gap, Math.max(Math.abs(pts[i].x - pts[j].x), Math.abs(pts[i].y - pts[j].y)));
    pair = L.map(l => [idx[l.a], idx[l.b], l.t]).filter(([a, b]) => Math.hypot(a.x - b.x, a.y - b.y) < 30);
  }
  function size() { if (!cv || !cv.isConnected) return; const r = cv.parentNode.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); w = r.width; h = r.height; if (!w || !h) return; cv.width = w * d; cv.height = h * d; g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); s = Math.min(w / 118, h / 118); ox = (w - 100 * s) / 2 + 2 * s; oy = (h - 103 * s) / 2; base = null; paint() }
  const trace = (c, grow = 0) => { c.beginPath(); edge.forEach(([x, y]) => c.lineTo(X(x), Y(y))); c.closePath() };
  function lines(alpha, dash, col) { g.setLineDash(dash); g.lineWidth = 1; for (const [a, b, t] of pair) { g.strokeStyle = col || COL[t]; g.globalAlpha = alpha; g.beginPath(); g.moveTo(X(a.x), Y(a.y)); g.lineTo(X(b.x), Y(b.y)); g.stroke() } g.globalAlpha = 1; g.setLineDash([]) }
  const draw = {
    star() {
      const cx = X(49), cy = Y(51), R = 57 * s;
      const n = g.createRadialGradient(X(46), Y(42), 0, X(46), Y(42), 60 * s); n.addColorStop(0, '#5a6bd852'); n.addColorStop(.5, '#6a48b02e'); n.addColorStop(1, '#0c102400'); g.fillStyle = n; g.fillRect(0, 0, w, h);
      // 星盤：兩圈細線與刻度
      g.strokeStyle = '#e9cf8f'; g.lineWidth = 1; g.globalAlpha = .5; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); g.globalAlpha = .28; g.beginPath(); g.arc(cx, cy, R - 2.6 * s, 0, 7); g.stroke();
      g.beginPath(); for (let i = 0; i < 180; i++) { const a = i * Math.PI / 90, len = i % 15 === 0 ? 2.6 : i % 5 === 0 ? 1.6 : .8; g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a) * (R - len * s), cy + Math.sin(a) * (R - len * s)) } g.globalAlpha = .5; g.stroke();
      g.globalAlpha = .13; g.beginPath(); g.ellipse(cx, cy, R * .98, R * .36, -.42, 0, 7); g.stroke(); g.beginPath(); g.ellipse(cx, cy, R * .98, R * .62, .9, 0, 7); g.stroke(); g.globalAlpha = 1;
      dust.slice(0, 260).forEach(([x, y, r, o]) => { const dx = x * w - cx, dy = y * h - cy; if (dx * dx + dy * dy > R * R) return; g.globalAlpha = o * .8; g.fillStyle = '#dfe6ff'; g.fillRect(x * w, y * h, r, r) }); g.globalAlpha = 1;
      lines(.3, []);
      g.beginPath(); edge.forEach(([x, y]) => g.lineTo(X(x), Y(y))); g.strokeStyle = '#f3dca4'; g.globalAlpha = .85; g.lineWidth = 1.3; g.stroke(); g.globalAlpha = 1;
      K.forEach(([x, y], i) => { const r = s * (1 + rnd(i, 5) * .8); g.drawImage(glowOf('#ffe0a0'), X(x) - r, Y(y) - r, r * 2, r * 2) });
      for (const q of pts) { const r = s * (1.15 + Math.min(q.p.deg, 14) * .13) * (q === hot ? 1.8 : 1); g.drawImage(glowOf(COL[q.p.fields[0]]), X(q.x) - r, Y(q.y) - r, r * 2, r * 2) }
    },
    map() {
      g.lineJoin = 'round'; const cx = X(49), cy = Y(51);
      g.strokeStyle = '#7d6436'; g.globalAlpha = .2; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 32; i++) { const a = i / 32 * 6.283; g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * w) } g.stroke(); g.globalAlpha = 1;
      for (const [m, c] of [[10.4, '#b9a474'], [9.9, '#d9c497'], [7.2, '#ad9764'], [6.7, '#d9c497'], [4.2, '#9c8552'], [3.7, '#d9c497']]) { trace(g); g.lineWidth = m * s; g.strokeStyle = c; g.stroke() }
      trace(g); g.strokeStyle = '#6f5630'; g.lineWidth = 2 * s; g.setLineDash([1.6, 5]); g.stroke(); g.setLineDash([]);
      trace(g); g.fillStyle = '#f2e4be'; g.fill();
      g.save(); trace(g); g.clip(); g.lineWidth = s * 4; g.strokeStyle = '#a8703a'; g.globalAlpha = .22; trace(g); g.stroke(); g.globalAlpha = 1; g.restore();
      trace(g); g.lineWidth = 2.2; g.strokeStyle = '#3c2a12'; g.stroke();
      for (let i = 0; i < 46; i++) { const x = rnd(i, 21) * 100, y = rnd(i, 22) * 100, z = s * (1 + rnd(i, 23)); if (inside(x, y) || far(x, y) < 9 || far(x, y) > 30) continue; g.strokeStyle = '#7d6436'; g.globalAlpha = .55; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X(x) - z, Y(y)); g.quadraticCurveTo(X(x) - z / 2, Y(y) - z * .5, X(x), Y(y)); g.quadraticCurveTo(X(x) + z / 2, Y(y) + z * .5, X(x) + z, Y(y)); g.stroke() } g.globalAlpha = 1;
      lines(.4, [4, 4], '#5c4320');
      for (const q of pts) { const u = s * (.5 + Math.min(q.p.deg, 14) * .035) * (q === hot ? 1.8 : 1); g.lineWidth = 1.1; g.strokeStyle = '#33230f'; g.fillStyle = COL[q.p.fields[0]]; g.beginPath(); g.arc(X(q.x), Y(q.y), u, 0, 7); g.fill(); g.stroke() }
      // 羅盤
      const CX = X(100), CY = Y(12), R = 7 * s; g.strokeStyle = '#4a3418'; g.lineWidth = 1.5; g.beginPath(); g.arc(CX, CY, R, 0, 7); g.stroke();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? R * .8 : R * 1.5; for (const q of [-1, 1]) { g.fillStyle = q > 0 ? '#4a3418' : '#f2e4be'; g.beginPath(); g.moveTo(CX, CY); g.lineTo(CX + Math.sin(a) * r, CY - Math.cos(a) * r); g.lineTo(CX + Math.sin(a + q * .4) * R * .3, CY - Math.cos(a + q * .4) * R * .3); g.closePath(); g.fill(); g.lineWidth = 1; g.stroke() } }
    },
    pixel() { // 一座島：草地依大區換顏色，沙灘、淺灘、樹林；每個人是一個不重疊的小人
      const n = 112;
      if (!base) {
        base = document.createElement('canvas'); base.width = base.height = n; const c = base.getContext('2d');
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const a = x - 6, b = y - 6, d = (inside(a, b) ? -1 : 1) * far(a, b) + (rnd(x >> 1, y >> 1) - .5) * 1.2, r = rnd(x, y);
          if (d < 0) { let m = 1e9, q = pts[0]; for (const o of pts) { const e = (o.x - a) ** 2 + (o.y - b) ** 2; if (e < m) m = e, q = o } const pal = SCHOOLS[q.p.school].region.a; c.fillStyle = r > .9 ? pal[4] : r < .02 ? pal[5] : pal[3]; if (m > 5.5 && inside(a, b + 1) && rnd(x, y + 50) > .55) c.fillStyle = (x + y) % 2 ? '#2f6b3a' : '#3f8f4a' }
          else c.fillStyle = d < 1.5 ? '#f0dca0' : d < 3.2 ? '#79c2ec' : d < 5.4 ? '#4a96d8' : '#0000';
          c.fillRect(x, y, 1, 1);
        }
      }
      g.imageSmoothingEnabled = false; g.drawImage(base, X(-6), Y(-6), n * s, n * s);
      const z = Math.max(1, Math.min(3, Math.floor(gap * s / 9)));
      for (const q of [...pts].sort((a, b) => a.y - b.y)) {
        const look = LOOK[q.p.id] || [], sk = (SKINC[look[6]] || SKINC.l)[0], bare = ['bald', 'shaved', 'tonsure', 'tufts', 'baldlong', 'horseshoe', 'queue', 'chonmage'].includes(look[0]), hr = bare ? sk : (HAIRC[look[1]] || HAIRC.brown)[0];
        const x = Math.round(X(q.x)) - 3 * z, y = Math.round(Y(q.y)) - 4 * z, px = (i, j, w, h, c) => { g.fillStyle = c; g.fillRect(x + i * z, y + j * z, w * z, h * z) };
        px(0, 0, 7, 8, q === hot ? '#fff' : '#221c33'); px(1, 1, 5, 2, hr); px(2, 2, 3, 2, sk); px(1, 4, 5, 3, COL[q.p.fields[0]]); px(3, 6, 1, 1, '#221c33');
      }
    }
  };
  function paint() { if (!cv?.isConnected || !w || !pts.length) return; g.clearRect(0, 0, w, h); draw[document.documentElement.dataset.skin]?.() }
  function near(e) { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, m = 16; for (const q of pts) { const d = Math.hypot(X(q.x) - x, Y(q.y) - y); if (d < m) m = d, best = q } return best }
  function point(e) {
    const q = near(e); if (q === hot) return; hot = q; cv.style.cursor = q ? 'pointer' : ''; paint();
    if (!q) { tip.hidden = true; return }
    tip.hidden = false; tip.textContent = q.p.zh; tip.href = '#' + q.p.id; tip.style.left = X(q.x) + 'px'; tip.style.top = Y(q.y) + 'px';
  }
  return {init, paint, mount(c, t) {
    cv = c; tip = t; hot = null; ro?.disconnect(); ro = new ResizeObserver(size); ro.observe(c.parentNode); size();
    c.onpointermove = point; c.onpointerleave = () => { if (hot) { hot = null; tip.hidden = true; paint() } };
    c.onclick = e => { const q = near(e); if (q) location.hash = q.p.id };
  }};
})();
