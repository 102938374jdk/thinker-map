// 星圖的排版與三種畫面風格。排版只在載入時算一次，結果固定；背景陸塊各自預先建好，平移縮放時只是重貼。
'use strict';
const rnd = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) };
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const STILL = matchMedia('(prefers-reduced-motion:reduce)').matches;
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h };
let COL = {}, W = 4000, H = 2600;
const SCHOOLS = {}, REGIONS = []; let rose = [0, 0], spots = [];
// 大區在畫面上的大致方位（0～1）、星雲色相、像素草地（亮、暗、花）、古地圖水彩
const AREA = {
  '東亞與南亞': [.12, .27, 28, '#6cbf4b', '#4f9c3c', '#ff9fc0', '#b5543a'], '古代地中海': [.37, .2, 212, '#c4bd6c', '#a39a4e', '#ffffff', '#3f6f8f'],
  '近代歐洲': [.62, .24, 248, '#58b060', '#3e8f4a', '#ffe46b', '#5a5a9a'], '當代哲學': [.88, .3, 276, '#49a891', '#348a75', '#e8f8ff', '#7a4a86'],
  '教育與成長': [.11, .77, 138, '#8ed05a', '#6bb040', '#ffd23f', '#4f7a3a'], '心理學': [.4, .76, 328, '#a78bd6', '#8569b6', '#ffe9ff', '#a04a6a'],
  '社會學': [.69, .77, 40, '#e0b850', '#bf9838', '#fff4c0', '#a8781e'], '批判與解放': [.91, .8, 2, '#d8744a', '#b85a34', '#ffd9a0', '#a03a2a']
};
const SPARE = [[.5, .5, 190, '#6cbf4b', '#4f9c3c', '#ffe46b', '#4a6a6a'], [.25, .5, 90, '#58b060', '#3e8f4a', '#fff', '#6a6a3a'], [.75, .52, 300, '#49a891', '#348a75', '#fff', '#6a3a6a']];

// 直式螢幕改排成兩欄四列
const TALL = {'東亞與南亞': [.27, .1], '古代地中海': [.75, .08], '近代歐洲': [.26, .36], '當代哲學': [.75, .34], '教育與成長': [.27, .63], '心理學': [.74, .63], '社會學': [.27, .9], '批判與解放': [.75, .92]};
const UNIT = 3991; let LOW = 190; // LOW：最小的島有多大，決定拉多遠還寫學派名
function layout(people, info, tall) {
  for (const k in SCHOOLS) delete SCHOOLS[k]; REGIONS.length = 0;
  for (const [id, [name, region, desc]] of Object.entries(info || {})) {
    const m = people.filter(p => p.school === id).sort((a, b) => a.born - b.born); if (!m.length) continue; // 沒有人的學派不佔位置
    let r = REGIONS.find(q => q.name === region); if (!r) REGIONS.push(r = {name: region, schools: [], a: AREA[region] || SPARE[REGIONS.length % 3]});
    // 依人數一圈一圈往外排，每圈間隔固定，人再多也不會撐成一個大空心圓
    const n = m.length, rings = []; let K = 1; const cap = k => (n <= 8 ? n : Math.floor((50 + k * 64) * 6.283 / 64));
    for (let sum = cap(0); sum < n; K++) sum += cap(K);
    const sum = Array.from({length: K}, (_, k) => cap(k)).reduce((a, b) => a + b, 0); let left = n;
    for (let k = 0; k < K; k++) { const c = k === K - 1 ? left : Math.min(left, Math.round(cap(k) * n / sum)); rings.push({n: c, R: n < 2 ? 0 : n <= 8 ? Math.max(54, n * 88 / 6.283) : 50 + k * 64}); left -= c }
    const rr = rings[K - 1].R + 60;
    r.schools.push(SCHOOLS[id] = {id, name, region: r, desc, members: m, n, rings, r: rr, seed: hash(id) % 997});
  }
  const all = Object.values(SCHOOLS);
  // 小島下限與島距跟著整張圖等比例放大（UNIT 是 1484 人時的圖寬），人再多學派名稱也放得下
  const wide = () => Math.sqrt(all.reduce((a, s) => a + 3.1416 * (Math.max(s.r, 190) + 50) ** 2, 0)), u = Math.max(1, wide() / UNIT);
  LOW = 190 * u; for (const s of all) { const low = LOW; if (s.r < low) { if (s.n > 1) { const f = Math.min(1.35, (low - 60) / (s.r - 60)); s.rings.forEach(g => g.R *= f) } s.r = low } }
  const S = Math.sqrt(all.reduce((a, s) => a + 3.1416 * (s.r + 50 * u) ** 2, 0));
  for (const r of REGIONS) { const t = tall && TALL[r.name]; r.tx = t ? t[0] * S * 1.1 : r.a[0] * S * 1.95; r.ty = t ? t[1] * S * 2.5 : r.a[1] * S * 1.15; r.schools.forEach((s, i) => { s.x = r.tx + Math.cos(i * 2.4) * 130 * Math.sqrt(i); s.y = r.ty + Math.sin(i * 2.4) * 130 * Math.sqrt(i) }) }
  for (let it = 0; it < 420; it++) {
    for (const s of all) { s.x += (s.region.tx - s.x) * .012; s.y += (s.region.ty - s.y) * .012 }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], need = a.r + b.r + (a.region === b.region ? 125 * u : (tall ? 380 : 170) * u); let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= need) continue; if (d < .01) dx = 1, dy = 0, d = 1; const m = (need - d) / 2 / d; const fx = tall ? .9 : 1.12, fy = tall ? 1.12 : .9; a.x -= dx * m * fx; a.y -= dy * m * fy; b.x += dx * m * fx; b.y += dy * m * fy;
    }
  }
  const x0 = Math.min(...all.map(s => s.x - s.r)) - 240, y0 = Math.min(...all.map(s => s.y - s.r)) - 300;
  for (const s of all) {
    s.x = Math.round(s.x - x0); s.y = Math.round(s.y - y0);
    let at = 0;
    s.rings.forEach((g, k) => { for (let j = 0; j < g.n; j++, at++) {
      const p = s.members[at], R = g.R * (s.n < 2 ? 0 : .94 + rnd(p.born, at) * .12), a = j / g.n * 6.283 + s.seed + k * .5 + (rnd(at, s.seed) - .5) * (1.2 / g.n);
      p.x = s.x + Math.cos(a) * R * 1.12; p.y = s.y + Math.sin(a) * R * .94;
    } });
    s.top = Math.min(...s.members.map(p => p.y)); s.bot = Math.max(...s.members.map(p => p.y)); s.left = Math.min(...s.members.map(p => p.x)); s.right = Math.max(...s.members.map(p => p.x));
  }
  W = Math.max(...all.map(s => s.x + s.r)) + 240; H = Math.max(...all.map(s => s.y + s.r)) + 220;
  for (const r of REGIONS) {
    r.x = r.schools.reduce((a, s) => a + s.x, 0) / r.schools.length; r.y = r.schools.reduce((a, s) => a + s.y, 0) / r.schools.length;
    r.r = Math.max(...r.schools.map(s => Math.hypot(s.x - r.x, s.y - r.y) + s.r)); r.top = Math.min(...r.schools.map(s => s.y - s.r));
    r.x0 = Math.min(...r.schools.map(s => s.x - s.r)); r.x1 = Math.max(...r.schools.map(s => s.x + s.r)); r.y1 = Math.max(...r.schools.map(s => s.y + s.r));
    r.count = r.schools.reduce((a, s) => a + s.n, 0);
  }
  // 三個最空曠的位置（離島、離大區名、彼此都遠），給羅盤、船、海怪用
  spots = []; for (let n = 0; n < 3; n++) { let far = -1e9, at = null; for (let i = 0; i < 500; i++) { const x = 220 + rnd(i, 31) * (W - 440), y = 220 + rnd(i, 32) * (H - 440), d = Math.min(...all.map(s => Math.hypot(x - s.x, y - s.y) - s.r), ...REGIONS.map(r => Math.hypot(x - r.x, (y - r.top + 90) * 2) - 330), ...spots.map(q => Math.hypot(x - q[0], y - q[1]) - 700)); if (d > far) far = d, at = [x, y, d] } spots.push(at) }
  rose = spots[0];
  shapes.clear(); terrain = null; waves = null; sky = null; flowKey = null;
}

// 島嶼輪廓：每個學派一座島，輪廓由幾道正弦波疊成，固定不變
const shapes = new Map();
function coast(s, grow) {
  const pts = [];
  for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283, q = s.seed, r = (s.r + grow) * (.9 + .07 * Math.sin(a * 2 + q) + .05 * Math.sin(a * 3 + q * 1.7) + .035 * Math.sin(a * 5 + q * .6) + .02 * Math.sin(a * 9 + q)); pts.push([s.x + Math.cos(a) * r * 1.1, s.y + Math.sin(a) * r * .95]) }
  return pts;
}
function land(grow, list = Object.values(SCHOOLS), key = grow) {
  if (shapes.has(key)) return shapes.get(key);
  const path = new Path2D();
  for (const s of list) { const p = coast(s, grow), n = p.length; path.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2); for (let i = 0; i < n; i++) { const b = p[(i + 1) % n]; path.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + b[0]) / 2, (p[i][1] + b[1]) / 2) } path.closePath() }
  shapes.set(key, path); return path;
}
const inSea = (x, y, pad) => Object.values(SCHOOLS).every(s => Math.hypot((x - s.x) / 1.1, (y - s.y) / .95) > s.r + pad);

// 星空
const dust = Array.from({length: 620}, (_, i) => [rnd(i, 1), rnd(i, 2), .5 + rnd(i, 3) ** 4 * 1.7, .25 + rnd(i, 4) * .6]);
const glow = {};
function glowOf(col) {
  if (glow[col]) return glow[col];
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const g = c.getContext('2d', {willReadFrequently: true}), a = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  a.addColorStop(0, '#fff'); a.addColorStop(.1, col); a.addColorStop(.28, col + '50'); a.addColorStop(1, col + '00');
  g.fillStyle = a; g.fillRect(0, 0, 96, 96); return glow[col] = c;
}
// 近看時的小頭像（星空、古地圖共用），每人只畫一次
const chips = {};
function chip(p, tone) {
  const key = p.id + tone; if (chips[key]) return chips[key];
  const d = 96, c = document.createElement('canvas'); c.width = c.height = d; const g = c.getContext('2d', {willReadFrequently: true}); // 放一般記憶體，顯示卡重置也不會變空白
  g.beginPath(); g.arc(d / 2, d / 2, d / 2, 0, 7); g.clip(); g.fillStyle = tone === 'map' ? '#e9d9b0' : '#1a2046'; g.fillRect(0, 0, d, d);
  if (tone === 'map') { try { g.filter = 'sepia(.3) saturate(.88)' } catch { } } else { g.fillStyle = COL[p.fields[0]] + '55'; g.fillRect(0, 0, d, d) }
  g.scale(d / 140, d / 140); g.translate(-30, -24); g.lineCap = g.lineJoin = 'round';
  for (const q of bustOps(p)) {
    g.save(); if (q.h) g.translate(0, 7); if (q.c) g.clip(new Path2D(q.c)); g.globalAlpha = q.o || 1; const path = new Path2D(q.d);
    if (q.f) { g.fillStyle = q.f; if (q.fo) g.globalAlpha = q.fo; g.fill(path); g.globalAlpha = q.o || 1 } if (q.s) { g.strokeStyle = q.s; g.lineWidth = q.w; g.stroke(path) } g.restore();
  }
  return chips[key] = c;
}

// 八個大區的代表圖像：100×100 的線稿，星空當星座圖、古地圖當印記
const EMB = Object.fromEntries(Object.entries({
  '古代地中海': 'M10 38L50 12L90 38ZM45 28a5 5 0 1 0 10 0a5 5 0 1 0-10 0M14 44H86M20 44V80M27 44V80M39 44V80M46 44V80M54 44V80M61 44V80M73 44V80M80 44V80M12 80H88M8 86H92M4 92H96',
  '東亞與南亞': 'M50 14C38 34 38 58 50 74C62 58 62 34 50 14ZM50 74C34 66 24 48 26 28C36 34 42 42 44 50M50 74C66 66 76 48 74 28C64 34 58 42 56 50M50 74C30 76 12 66 6 46C16 46 24 48 31 53M50 74C70 76 88 66 94 46C84 46 76 48 69 53M14 86Q32 80 50 86T86 86M28 94Q39 90 50 94T72 94',
  '近代歐洲': 'M8 50a42 42 0 1 0 84 0a42 42 0 1 0-84 0M20 50a30 30 0 1 0 60 0a30 30 0 1 0-60 0M50 4L57 43L96 50L57 57L50 96L43 57L4 50L43 43ZM50 50L71 29M50 50L29 29M50 50L71 71M50 50L29 71M50 4V96',
  '批判與解放': 'M6 45H16V57H6ZM16 47L58 40M16 55L58 62M58 40C70 36 78 28 82 14M58 62C70 66 78 74 82 88M82 14C91 38 91 64 82 88M30 58V74H40V60M94 34L99 30M96 51H100M94 68L99 72',
  '當代哲學': 'M10 14H60Q66 14 66 20V46Q66 52 60 52H34L22 64V52H16Q10 52 10 46V20Q10 14 16 14ZM74 38H84Q90 38 90 44V70Q90 76 84 76H80V88L68 76H46Q40 76 40 70V60M25 33h.1M38 33h.1M51 33h.1',
  '社會學': 'M41 30a9 9 0 1 0 18 0a9 9 0 1 0-18 0M30 80C30 58 38 46 50 46C62 46 70 58 70 80M17 38a7 7 0 1 0 14 0a7 7 0 1 0-14 0M8 80C8 62 14 52 24 52C29 52 32 54 35 57M69 38a7 7 0 1 0 14 0a7 7 0 1 0-14 0M92 80C92 62 86 52 76 52C71 52 68 54 65 57M4 88H96',
  '心理學': 'M34 94V76C20 68 14 54 16 40C18 22 34 8 52 10C70 12 80 26 80 40L89 57H80V68Q80 77 72 77H62V94M48 44C48 38 58 38 58 46C58 56 40 56 40 42C40 28 64 28 66 44',
  '教育與成長': 'M50 88V42M50 60C30 60 18 48 16 30C36 30 48 42 50 60ZM50 46C52 28 64 18 84 18C82 38 70 46 50 46ZM50 42C45 34 50 28 50 22C50 28 55 34 50 42M24 88H76M34 95H66'
}).map(([k, d]) => [k, new Path2D(d)]));
// 像素招牌上的小圖示（12×12；# 墨線、o 大區色、w 白）
const PIXI = {
  '古代地中海': '.....##.....|...##oo##...|.##oooooo##.|############|##.##..##.##|##.##..##.##|##.##..##.##|##.##..##.##|##.##..##.##|############|oooooooooooo|############',
  '東亞與南亞': '.....##.....|....#oo#....|....#oo#....|.##.#oo#.##.|#oo##oo##oo#|#ooo#oo#ooo#|.#oo#oo#oo#.|.#ooo##ooo#.|..#oooooo#..|...######...|.#..####..#.|..##....##..',
  '近代歐洲': '....####....|..##.oo.##..|.#...oo...#.|.#...oo...#.|#...oooo...#|#....oo....#|#....##....#|#...####...#|.#...##...#.|.#...##...#.|..##.##.##..|....####....',
  '批判與解放': '............|.........##.|.......##o#.|.....##ooo#.|##.##ooooo#.|#o#ooooooo#.|#o#ooooooo#.|##.##ooooo#.|.....##ooo#.|.......##o#.|.........##.|............',
  '當代哲學': '########....|#oooooo#....|#o#o#oo#....|#oooooo#....|###.####....|.##..#######|.#...#wwwww#|.....#w#w#w#|.....#wwwww#|.....####.##|.........##.|.........#..',
  '社會學': '............|.....##.....|....#ww#....|.##.#ww#.##.|#ww#.##.#ww#|#ww######ww#|.###oooo###.|#oo#oooo#oo#|#oo#oooo#oo#|#oo#oooo#oo#|############|............',
  '心理學': '...#####....|..#ooooo#...|.#ooooooo#..|.#oowwooo#..|.#owoowoo##.|.#oowwoooo#.|.#ooooooo##.|..#ooooo#...|..#oooo##...|...#ooo#....|...#ooo#....|..######....',
  '教育與成長': '............|.##.....##..|#oo#...#oo#.|#ooo#.#ooo#.|.#oo###oo#..|..##.#.##...|.....#......|.....#......|.....#......|..#######...|.#ooooooo#..|..#######...'
};
for (const k in PIXI) PIXI[k] = PIXI[k].split('|');
const offKey = () => REGIONS.map(r => r.off ? 1 : 0).join('');

// 大區之間歸併後的流向：同一對大區的關係合成一條，只留最粗的十條
let flowKey = null, flowList = [];
function flowsOf(key, links, by, ok) {
  if (key === flowKey) return flowList; flowKey = key; const m = new Map();
  for (const l of links) {
    if (!ok(l)) continue; const a = SCHOOLS[by[l.a].school].region, b = SCHOOLS[by[l.b].school].region; if (a === b) continue;
    const i = REGIONS.indexOf(a), j = REGIONS.indexOf(b), id = Math.min(i, j) * 99 + Math.max(i, j); let f = m.get(id); if (!f) m.set(id, f = {a: i < j ? a : b, b: i < j ? b : a, n: 0, d: 0});
    f.n++; if (l.t !== 'echo' && l.t !== 'coll') f.d += f.a === a ? 1 : -1;
  }
  flowList = [...m.values()].filter(f => f.n >= 3).sort((x, y) => y.n - x.n).slice(0, 10);
  for (const f of flowList) { // 弧線一律往圖中央彎，走各區之間的空帶；w 是取樣點，第三項表示已離開兩端的大區
    if (f.d < 0) [f.a, f.b] = [f.b, f.a]; const a = f.a, b = f.b, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; let nx = a.y - b.y, ny = b.x - a.x;
    if (Math.hypot(mx + nx - W / 2, my + ny - H / 2) > Math.hypot(mx - nx - W / 2, my - ny - H / 2)) nx = -nx, ny = -ny;
    const cx = mx + nx * .26, cy = my + ny * .26; f.w = [];
    for (let i = 0; i <= 32; i++) { const q = i / 32, u = 1 - q, x = u * u * a.x + 2 * u * q * cx + q * q * b.x, y = u * u * a.y + 2 * u * q * cy + q * q * b.y; f.w.push([x, y, Math.hypot(x - a.x, y - a.y) > a.r * .62 && Math.hypot(x - b.x, y - b.y) > b.r * .62]) }
  }
  return flowList;
}
// 星座骨架：學派內真正有關係的人相連，落單的接到最近的同伴，每個星座因此各有形狀
function bonesOf(s, links, by) {
  if (s.bones) return s.bones; const m = s.members, seen = new Set(), out = [], root = new Map(m.map(p => [p, p])), top = p => { while (root.get(p) !== p) p = root.get(p); return p };
  const add = (a, b) => { const id = a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id; if (seen.has(id)) return; seen.add(id); out.push([a, b]); root.set(top(a), top(b)) };
  for (const l of links) { const a = by[l.a], b = by[l.b]; if (a.school === s.id && b.school === s.id) add(a, b) }
  for (;;) { let best = null, d = 1e9; for (const a of m) for (const b of m) if (top(a) !== top(b)) { const q = Math.hypot(a.x - b.x, a.y - b.y); if (q < d) d = q, best = [a, b] } if (!best) break; add(best[0], best[1]) }
  return s.bones = out;
}

// 星空的遠景：銀河、塵帶與各大區的星雲，畫在縮小五倍的畫布上，之後只是重貼；大區開關改變時重建
let sky = null; const SQ = 5;
function makeSky() {
  const M = Math.round(Math.max(W, H) * .3), c = document.createElement('canvas'); c.width = Math.ceil((W + 2 * M) / SQ); c.height = Math.ceil((H + 2 * M) / SQ); c.M = M; c.key = offKey();
  const g = c.getContext('2d'); g.setTransform(1 / SQ, 0, 0, 1 / SQ, M / SQ, M / SQ);
  const blob = (x, y, r, col, al) => { const a = g.createRadialGradient(x, y, 0, x, y, r); a.addColorStop(0, `hsla(${col},${al})`); a.addColorStop(.5, `hsla(${col},${al * .36})`); a.addColorStop(1, `hsla(${col},0)`); g.fillStyle = a; g.fillRect(x - r, y - r, r * 2, r * 2) };
  const way = t => [-M + t * (W + 2 * M), H * (.86 - .72 * t) + Math.sin(t * 7) * H * .06], edge = t => Math.sin(Math.PI * t) ** .6;
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 110; i++) { const t = rnd(i, 51), [x, y] = way(t); blob(x + (rnd(i, 54) - .5) * 240, y + (rnd(i, 52) - .5) * H * .24, H * (.07 + rnd(i, 53) * .13), `${215 + rnd(i, 55) * 50},50%,70%`, .085 * edge(t)) }
  for (let i = 0; i < 70; i++) { const t = rnd(i, 61), [x, y] = way(t); blob(x, y + (rnd(i, 62) - .5) * H * .08, H * (.022 + rnd(i, 63) * .05), `${36 + rnd(i, 64) * 24},45%,80%`, .12 * edge(t)) }
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 46; i++) { const t = rnd(i, 71), [x, y] = way(t); blob(x, y + H * .03 + (rnd(i, 72) - .5) * H * .05, H * (.018 + rnd(i, 73) * .035), '232,45%,4%', .5 * edge(t)) }
  g.globalCompositeOperation = 'lighter';
  for (const r of REGIONS) {
    if (r.off) continue; const hue = r.a[2]; blob(r.x, r.y, r.r + 340, `${hue},60%,50%`, .15);
    r.schools.forEach((s, i) => blob(s.x + (rnd(i, s.seed) - .5) * 90, s.y + (rnd(s.seed, i) - .5) * 90, s.r * 1.7, `${hue + (rnd(i, 81 + s.seed) - .5) * 46},70%,58%`, .11));
    for (let i = 0; i < 3; i++) { const an = rnd(i, r.count) * 6.283; blob(r.x + Math.cos(an) * r.r * .75, r.y + Math.sin(an) * r.r * .6, r.r * .55, `${hue + 48},70%,60%`, .08) }
  }
  const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.M = M; o.key = c.key; const q = o.getContext('2d'); q.filter = 'blur(2px)'; q.drawImage(c, 0, 0); // 柔化漸層的網點，放大才不會出現格紋
  return o;
}

// 古地圖的海面記號與裝飾
let waves = null;
function seaMarks() {
  if (waves) return waves; waves = [];
  for (let i = 0; i < 420; i++) { const x = rnd(i, 11) * W, y = rnd(i, 12) * H; if (inSea(x, y, 70) && spots.every(q => Math.hypot(x - q[0], y - q[1]) > 190)) waves.push([x, y, 10 + rnd(i, 13) * 12]) }
  return waves;
}
const SHIP = [new Path2D('M2 -76Q42 -52 6 -22ZM-6 -68Q-40 -46 -8 -22ZM36 -44Q58 -32 40 -16Z'), new Path2D('M-54 -14Q-46 -2 -40 8Q0 22 46 8Q56 -6 68 -24Q40 -10 0 -10Q-30 -10 -54 -14Z'), new Path2D('M0 -10V-88M38 -14V-50M0 -88l15 5l-15 5M-26 0H30M-84 22q10 -8 20 0t20 0M36 26q10 -8 20 0t20 0M-20 30q8 -6 16 0')];
const SERP = [new Path2D('M-80 10C-76 -32 -40 -32 -36 10ZM-22 10C-18 -44 24 -44 28 10Z'), new Path2D('M42 10C40 -30 52 -60 76 -56C93 -52 95 -36 81 -31L98 -25L75 -18C66 -22 62 -8 66 10Z'), new Path2D('M-70 -8l-7 -10M-58 -19l-2 -12M-45 -9l7 -10M-12 -17l-7 -11M3 -29v-12M17 -17l7 -11M52 -44l-9 -6M60 -54l-5 -10M76 -45h.1M-104 18q12 -8 24 0t24 0M-36 20q10 -7 20 0M30 20q10 -7 20 0t20 0')];
function decor(g, parts, x, y, s, fill) {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 2.4; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#3c2a12';
  parts.forEach((p, i) => { if (i < 2) { g.fillStyle = fill[i]; g.fill(p) } g.stroke(p) }); g.restore();
}

// 像素地形：把島嶼畫在縮小四倍的畫布上，再把每個像素歸到固定色票；深海留透明，航線才能壓在海面、藏在島下。關掉的大區整個沉入海裡
let terrain = null; const TQ = 4, TM = 110;
function makeTerrain() {
  const w = Math.ceil(W / TQ) + TM * 2, h = Math.ceil(H / TQ) + TM * 2, c = document.createElement('canvas'); c.width = w; c.height = h; c.key = offKey();
  const g = c.getContext('2d', {willReadFrequently: true}); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.setTransform(1 / TQ, 0, 0, 1 / TQ, TM, TM);
  [[70, 50], [44, 100], [22, 150], [0, 200]].forEach(([grow, v], i) => { g.fillStyle = `rgb(${v},${v},${v})`; for (const r of REGIONS) if (!r.off) g.fill(land(grow, r.schools, 'r' + grow + r.name)) });
  g.setTransform(1, 0, 0, 1, 0, 0);
  const img = g.getImageData(0, 0, w, h), d = img.data, all = Object.values(SCHOOLS).filter(s => !s.region.off);
  const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const sea = ['#3a80c6', '#4a96d8', '#79c2ec'].map(hex), sand = hex('#f0dca0'), glint = hex('#63a8e4');
  const cell = new Map(), pal = new Map(REGIONS.map(r => [r, [hex(r.a[3]), hex(r.a[4]), hex(r.a[5])]]));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = (y * w + x) * 4, lv = Math.max(0, Math.min(4, Math.round((d[a] + (rnd(x >> 1, y >> 1) - .5) * 30) / 50))), n = rnd(x, y); let col;
    if (lv === 0 && n <= .993) { d[a + 3] = 0; continue }
    if (lv < 3) col = lv === 0 ? glint : sea[lv];
    else if (lv === 3) col = sand;
    else { const ck = (y >> 3) * 4096 + (x >> 3); let p = cell.get(ck); if (!p) { const wx = (x - TM) * TQ, wy = (y - TM) * TQ; let best = all[0], m = 1e9; for (const s of all) { const q = Math.hypot(wx - s.x, wy - s.y) - s.r; if (q < m) m = q, best = s } cell.set(ck, p = pal.get(best.region)) } col = n > .93 ? p[1] : n < .012 ? p[2] : p[0] }
    d[a] = col[0]; d[a + 1] = col[1]; d[a + 2] = col[2]; d[a + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // 外海的浪花
  g.fillStyle = '#63a8e4'; for (let i = 0; i < 520; i++) { const wx = rnd(i, 21) * (W + 600) - 300, wy = rnd(i, 22) * (H + 600) - 300; if (!inSea(wx, wy, 130)) continue; const x = Math.round(wx / TQ) + TM, y = Math.round(wy / TQ) + TM; g.fillRect(x, y, 3, 1); g.fillRect(x + 3, y - 1, 2, 1); g.fillRect(x - 2, y - 1, 2, 1) }
  // 島中央的小樹林
  for (const s of all) { const k = s.n < 3 ? 0 : Math.min(9, 3 + s.n); for (let i = 0; i < k; i++) { const x = Math.round((s.x + (rnd(i, s.seed) - .5) * s.rings[0].R * .9) / TQ) + TM, y = Math.round((s.y + (rnd(s.seed, i) - .5) * s.rings[0].R * .7) / TQ) + TM; g.fillStyle = '#2f6b3a'; g.fillRect(x - 1, y - 2, 3, 3); g.fillStyle = '#3f8f4a'; g.fillRect(x - 1, y - 2, 2, 1); g.fillRect(x, y - 3, 1, 1); g.fillStyle = '#6b4a2a'; g.fillRect(x, y + 1, 1, 1) } }
  return c;
}

const SKINS = {
  star: {
    font: '"Noto Sans TC","Microsoft JhengHei",sans-serif', head: '"Noto Serif TC","PMingLiU",serif', halo: '#080a18', size: 14, dash: [], chipAt: 1.05, bold: 900, farDots: true, veil: 'rgba(4,5,14,.55)',
    back(g, v, w, h, st = {}) {
      const k = v.k; g.imageSmoothingEnabled = true;
      const a = g.createLinearGradient(0, 0, w * .3, h); a.addColorStop(0, '#05060f'); a.addColorStop(1, '#0c0a20'); g.fillStyle = a; g.fillRect(0, 0, w, h);
      if (!sky || sky.key !== offKey()) sky = makeSky();
      const sx = Math.max(0, (-v.x / k + sky.M) / SQ), sy = Math.max(0, (-v.y / k + sky.M) / SQ), ex = Math.min(sky.width, ((w - v.x) / k + sky.M) / SQ), ey = Math.min(sky.height, ((h - v.y) / k + sky.M) / SQ);
      if (ex > sx && ey > sy) g.drawImage(sky, sx, sy, ex - sx, ey - sy, (sx * SQ - sky.M) * k + v.x, (sy * SQ - sky.M) * k + v.y, (ex - sx) * SQ * k, (ey - sy) * SQ * k);
      // 星圖的經緯細線
      g.save(); g.translate(v.x, v.y); g.scale(k, k); g.strokeStyle = '#aebcff'; g.globalAlpha = .05; g.lineWidth = 1 / k; g.beginPath();
      for (let r = 500; r < W; r += 500) { g.moveTo(W / 2 + r, H / 2); g.arc(W / 2, H / 2, r, 0, 6.3) }
      for (let i = 0; i < 12; i++) { const q = i * Math.PI / 6; g.moveTo(W / 2 + Math.cos(q) * 500, H / 2 + Math.sin(q) * 500); g.lineTo(W / 2 + Math.cos(q) * W, H / 2 + Math.sin(q) * W) }
      g.stroke(); g.restore();
      g.fillStyle = '#dfe6ff'; const m = (n, q) => ((n % q) + q) % q;
      for (const [x, y, r, o] of dust) { g.globalAlpha = o; g.fillRect(m(x * w + v.x * .06, w), m(y * h + v.y * .06, h), r, r) }
      // 各大區的星座圖：像古星圖那樣把代表圖像淡淡描在星群後面
      g.lineJoin = g.lineCap = 'round';
      for (const r of REGIONS) {
        const e = EMB[r.name], S = r.r * 1.5 * k / 100, x = r.x * k + v.x, y = r.y * k + v.y; if (r.off || !e || x + S * 50 < 0 || y + S * 50 < 0 || x - S * 50 > w || y - S * 50 > h) continue;
        g.save(); g.translate(x, y); g.scale(S, S); g.translate(-50, -50); g.strokeStyle = `hsl(${r.a[2]},80%,74%)`;
        g.globalAlpha = k < .5 ? .06 : .035; g.lineWidth = 5 / S; g.stroke(e); g.globalAlpha = k < .5 ? .22 : k < 1 ? .16 : .1; g.lineWidth = 1.2 / S; g.stroke(e); g.restore();
      }
      // 大區之間的流向：起點寬、終點細的光帶
      for (const f of st.flows || []) {
        if (f.a.off || f.b.off) continue; let p = f.w.filter(q => q[2]); if (p.length < 6) p = f.w.slice(11, 22); p = p.map(([x, y]) => [x * k + v.x, y * k + v.y]);
        const n = p.length - 1, wd = (2 + Math.sqrt(f.n) * 1.35) * Math.max(.55, Math.min(1, k / .28)), L = [], R = [];
        p.forEach(([x, y], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, hw = wd / 2 * (1 - .65 * i / n), ux = (a[1] - b[1]) / d * hw, uy = (b[0] - a[0]) / d * hw; L.push([x + ux, y + uy]); R.unshift([x - ux, y - uy]) });
        const gr = g.createLinearGradient(p[0][0], p[0][1], p[n][0], p[n][1]); gr.addColorStop(0, `hsla(${f.a.a[2]},85%,72%,0)`); gr.addColorStop(.16, `hsla(${f.a.a[2]},85%,72%,.4)`); gr.addColorStop(1, `hsla(${f.b.a[2]},85%,74%,.2)`);
        g.globalAlpha = st.fa; g.fillStyle = gr; g.beginPath(); [...L, ...R].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill();
        const [x, y] = p[n], an = Math.atan2(y - p[n - 1][1], x - p[n - 1][0]), z = 5 + wd * .45; g.fillStyle = `hsla(${f.b.a[2]},85%,80%,.7)`;
        g.beginPath(); g.moveTo(x + Math.cos(an) * z, y + Math.sin(an) * z); g.lineTo(x + Math.cos(an + 2.4) * z, y + Math.sin(an + 2.4) * z); g.lineTo(x + Math.cos(an - 2.4) * z, y + Math.sin(an - 2.4) * z); g.fill();
      }
      g.globalAlpha = 1;
    },
    bones: true,
    node(g, p, x, y, k, st) {
      // 星等：關係越多的人越亮越大，最亮的幾顆帶十字星芒
      const z = .3 + .7 * Math.min(1.5, k), mag = Math.min(1, p.deg / 16) ** .7, r = (12 + 21 * mag) * z * Math.min(1, .72 + k) * (st.sel ? 1.4 : 1);
      if (k >= this.chipAt) {
        const d = Math.min(74, 30 * k) * (st.sel ? 1.2 : 1); g.drawImage(glowOf(COL[p.fields[0]]), x - d * 1.15, y - d * 1.15, d * 2.3, d * 2.3); g.drawImage(chip(p, 'star'), x - d / 2, y - d / 2, d, d);
        g.strokeStyle = COL[p.fields[0]]; g.lineWidth = st.sel ? 3 : 1.6; g.beginPath(); g.arc(x, y, d / 2, 0, 7); g.stroke();
        if (p.fields[1]) { g.strokeStyle = COL[p.fields[1]]; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, d / 2 + 4, -1.2, .4); g.stroke() }
        return d / 2 + 2;
      }
      g.drawImage(glowOf(COL[p.fields[0]]), x - r, y - r, r * 2, r * 2);
      if (p.deg >= 8 || st.sel) { const q = r * 1.25, t = Math.max(.6, r * .05), al = g.globalAlpha; g.globalAlpha = al * .75; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - q, y); g.lineTo(x - t, y - t); g.lineTo(x, y - q); g.lineTo(x + t, y - t); g.lineTo(x + q, y); g.lineTo(x + t, y + t); g.lineTo(x, y + q); g.lineTo(x - t, y + t); g.fill(); g.globalAlpha = al }
      else { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, .5 + z * 1.1, 0, 7); g.fill() }
      if (p.fields[1] && k > .45) { g.strokeStyle = COL[p.fields[1]]; g.lineWidth = 1.3; g.beginPath(); g.arc(x, y, r * .36 + 2, 0, 7); g.stroke() }
      return r * .34 + 2;
    }
  },
  map: {
    font: '"Iansui","DFKai-SB","BiauKai",serif', head: '"Iansui","DFKai-SB","BiauKai",serif', halo: '#efe0b9', size: 15, dash: [7, 5], chipAt: 1.05, bold: 400, veil: 'rgba(226,208,166,.5)',
    back(g, v, w, h, st = {}) {
      g.imageSmoothingEnabled = true; g.fillStyle = '#d7c296'; g.fillRect(0, 0, w, h);
      g.save(); g.translate(v.x, v.y); g.scale(v.k, v.k); const px = 1 / v.k;
      // 航線
      g.strokeStyle = '#7d6436'; g.globalAlpha = .14; g.lineWidth = px; g.beginPath();
      for (const [cx, cy] of [[W * .5, H * .52], [W * .08, H * .5], [W * .93, H * .5]]) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * W, cy + Math.sin(a) * W) }
      g.stroke();
      // 圖廓：雙線框與黑白相間的刻度
      const B = 34, T = 22; g.globalAlpha = .8; g.strokeStyle = g.fillStyle = '#3c2a12'; g.lineWidth = 5; g.strokeRect(B, B, W - B * 2, H - B * 2); g.lineWidth = 1.5; g.strokeRect(B + T, B + T, W - (B + T) * 2, H - (B + T) * 2);
      g.beginPath(); const nx = Math.round((W - B * 2 - T * 2) / 130), ny = Math.round((H - B * 2 - T * 2) / 130), ux = (W - B * 2 - T * 2) / nx, uy = (H - B * 2 - T * 2) / ny;
      for (let i = 0; i < nx; i += 2) { g.rect(B + T + i * ux, B + 6, ux, T - 12); g.rect(B + T + i * ux, H - B - T + 6, ux, T - 12) }
      for (let i = 0; i < ny; i += 2) { g.rect(B + 6, B + T + i * uy, T - 12, uy); g.rect(W - B - T + 6, B + T + i * uy, T - 12, uy) }
      g.fill(); g.globalAlpha = 1;
      // 大區之間的流向：畫成海上的航路，粗細代表關係數量，會被陸地蓋住兩端
      if (st.flows && st.flows.length) {
        g.strokeStyle = '#8a2f1c'; g.lineCap = 'butt'; g.setLineDash([10 * px, 7 * px]);
        for (const f of st.flows) { if (f.a.off || f.b.off) continue; g.globalAlpha = .72 * st.fa; g.lineWidth = (1.2 + Math.sqrt(f.n) * .52) * px * Math.max(.55, Math.min(1, v.k / .28)); g.beginPath(); f.w.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke() }
        g.setLineDash([]); g.globalAlpha = 1;
      }
      // 各大區：三圈淡線、一圈短齒、陸地、該區的水彩、墨線；關掉的大區只留淡影
      g.lineJoin = 'round';
      for (const r of REGIONS) {
        const own = grow => land(grow, r.schools, 'r' + grow + r.name), A = r.off ? .1 : 1; g.globalAlpha = A;
        for (const [grow, col, lw] of [[58, '#b9a474', 1.5], [42, '#ad9764', 1.5], [27, '#9c8552', 1.6]]) { g.strokeStyle = col; g.lineWidth = lw * Math.max(px, .8); g.stroke(own(grow)) }
        g.strokeStyle = '#6f5630'; g.lineWidth = 12; g.setLineDash([1.6, 5.5]); g.stroke(own(8)); g.setLineDash([]);
        g.fillStyle = r.off ? '#e3d2a8' : '#f0e2bb'; g.globalAlpha = r.off ? .5 : 1; g.fill(own(0)); if (r.off) continue;
        g.save(); g.clip(own(0)); g.fillStyle = g.strokeStyle = r.a[6]; g.globalAlpha = .07; g.fill(own(0)); g.globalAlpha = .3; g.lineWidth = 34; g.stroke(own(0)); g.restore();
        g.strokeStyle = '#3c2a12'; g.lineWidth = Math.max(2.2, 1.4 * px); g.stroke(own(0));
      }
      g.globalAlpha = 1;
      // 海面波紋
      if (v.k > .22) { g.strokeStyle = '#7d6436'; g.globalAlpha = .5; g.lineWidth = Math.max(1.2, px); g.beginPath(); for (const [x, y, z] of seaMarks()) { g.moveTo(x - z, y); g.quadraticCurveTo(x - z / 2, y - z * .5, x, y); g.quadraticCurveTo(x + z / 2, y + z * .5, x + z, y) } g.stroke(); g.globalAlpha = 1 }
      // 山
      if (v.k > .42) for (const s of Object.values(SCHOOLS)) { if (s.n < 4 || s.region.off) continue; g.lineWidth = 1.8; for (let i = 0; i < 3; i++) { const x = s.x + (i - 1) * 24, y = s.y + (i % 2) * 9 + 10, z = 12 + rnd(x, y) * 8; g.fillStyle = '#e2cf9c'; g.strokeStyle = '#5c4320'; g.beginPath(); g.moveTo(x - z, y); g.lineTo(x - 2, y - z * 1.3); g.lineTo(x + z, y); g.fill(); g.stroke(); g.fillStyle = '#a98a52'; g.beginPath(); g.moveTo(x - 2, y - z * 1.3); g.lineTo(x + z, y); g.lineTo(x + 2, y); g.fill() } }
      // 羅盤、船與海怪，各放在最空曠的海面
      const size = q => Math.max(1, Math.min(1.9, q[2] / 120)), [X, Y] = rose, R = size(spots[0] || [0, 0, 170]) * .8;
      g.save(); g.translate(X, Y); g.scale(R, R); g.strokeStyle = '#4a3418'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 86, 0, 7); g.stroke(); g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 74, 0, 7); g.stroke();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 66 : 132; for (const q of [-1, 1]) { g.fillStyle = q > 0 ? '#4a3418' : '#f0e2bb'; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); g.lineTo(Math.sin(a + q * .4) * 27, -Math.cos(a + q * .4) * 27); g.closePath(); g.fill(); g.stroke() } }
      g.restore();
      if (spots[1] && spots[1][2] > 90) decor(g, SHIP, spots[1][0], spots[1][1] + 20, size(spots[1]), ['#f3e8c8', '#b39357']);
      if (spots[2] && spots[2][2] > 90) decor(g, SERP, spots[2][0], spots[2][1] + 10, size(spots[2]), ['#c2b47c', '#c2b47c']);
      g.restore();
      const e = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .42, w / 2, h / 2, Math.hypot(w, h) * .58); e.addColorStop(0, '#5a380e00'); e.addColorStop(1, '#5a380e59'); g.fillStyle = e; g.fillRect(0, 0, w, h);
    },
    // 大區名旁的圓形印記
    badge(g, r, x, y, d) {
      const e = EMB[r.name]; g.fillStyle = '#f0e2bb'; g.beginPath(); g.arc(x, y, d / 2, 0, 7); g.fill(); g.fillStyle = r.a[6] + '44'; g.fill(); g.strokeStyle = '#3c2a12'; g.lineWidth = 1.5; g.stroke();
      if (!e) return; const S = d * .64 / 100; g.save(); g.translate(x, y); g.scale(S, S); g.translate(-50, -50); g.lineJoin = g.lineCap = 'round'; g.lineWidth = 1.3 / S; g.stroke(e); g.restore();
    },
    node(g, p, x, y, k, st) {
      if (k >= this.chipAt) {
        const d = Math.min(74, 30 * k) * (st.sel ? 1.2 : 1); g.drawImage(chip(p, 'map'), x - d / 2, y - d / 2, d, d);
        g.strokeStyle = '#33230f'; g.lineWidth = st.sel ? 3.4 : 2; g.beginPath(); g.arc(x, y, d / 2, 0, 7); g.stroke(); g.strokeStyle = COL[p.fields[0]]; g.lineWidth = 2; g.beginPath(); g.arc(x, y, d / 2 + 3.5, 0, 7); g.stroke();
        return d / 2 + 4;
      }
      const u = (3.6 + Math.min(p.deg, 14) * .16) * (.45 + .55 * Math.min(1.5, k)) * (st.sel ? 1.5 : 1);
      g.lineWidth = Math.max(1, u * .3); g.strokeStyle = '#33230f'; g.fillStyle = COL[p.fields[0]]; g.beginPath(); g.arc(x, y, u, 0, 7); g.fill(); g.stroke();
      if (p.deg > 5 && k > .3) { g.beginPath(); g.arc(x, y, u + 3, 0, 7); g.stroke() }
      if (p.fields[1] && k > .45) { g.fillStyle = COL[p.fields[1]]; g.beginPath(); g.moveTo(x, y - u - 2); g.lineTo(x, y - u * 3 - 3); g.lineTo(x + u * 1.6, y - u * 2.2 - 2); g.lineTo(x, y - u * 1.5 - 2); g.fill(); g.stroke() }
      return u + 3;
    }
  },
  pixel: {
    font: '"Cubic 11","Microsoft JhengHei",sans-serif', head: '"Cubic 11","Microsoft JhengHei",sans-serif', halo: '#fff7e0', size: 13, dash: [6, 6], chipAt: .8, plate: true, bold: 400, veil: 'rgba(206,226,248,.42)',
    back(g, v, w, h, st = {}) {
      if (!terrain || terrain.key !== offKey()) terrain = makeTerrain(); g.fillStyle = '#3a80c6'; g.fillRect(0, 0, w, h); g.imageSmoothingEnabled = false;
      // 大區之間的流向：海面上的一串方點，越大代表關係越多
      for (const f of st.flows || []) {
        if (f.a.off || f.b.off) continue; const u = (f.n >= 30 ? 5 : f.n >= 18 ? 4 : 3) - (v.k < .2 ? 1 : 0), gap = u * 2.6; let left = 0, a = f.w[0]; g.globalAlpha = .85 * st.fa; g.fillStyle = '#fff7e0';
        for (const b of f.w.slice(1)) { const x0 = a[0] * v.k + v.x, y0 = a[1] * v.k + v.y, dx = b[0] * v.k + v.x - x0, dy = b[1] * v.k + v.y - y0, d = Math.hypot(dx, dy) || 1; let q = left; for (; q < d; q += gap) g.fillRect(Math.round(x0 + dx * q / d - u / 2), Math.round(y0 + dy * q / d - u / 2), u, u); left = q - d; a = b }
      }
      g.globalAlpha = 1;
      g.drawImage(terrain, v.x - TM * TQ * v.k, v.y - TM * TQ * v.k, terrain.width * TQ * v.k, terrain.height * TQ * v.k);
    },
    // 招牌上的像素小圖示
    badge(g, r, x, y, d) {
      const rows = PIXI[r.name]; if (!rows) return; const z = Math.max(1, Math.floor(d / 12)), x0 = Math.round(x - z * 6), y0 = Math.round(y - z * 6), col = {'#': '#221c33', o: r.a[4], w: '#ffffff'};
      rows.forEach((row, j) => { for (let i = 0; i < 12; i++) if (row[i] !== '.') { g.fillStyle = col[row[i]]; g.fillRect(x0 + i * z, y0 + j * z, z, z) } });
    },
    node(g, p, x, y, k, st) {
      g.imageSmoothingEnabled = false; x = Math.round(x); y = Math.round(y);
      if (k < this.chipAt) { const u = Math.max(2, Math.round(2 + k * 4)) + (st.sel ? 2 : 0); g.fillStyle = '#221c33'; g.fillRect(x - u - 1, y - u - 1, u * 2 + 2, u * 2 + 2); g.fillStyle = COL[p.fields[0]]; g.fillRect(x - u + 1, y - u + 1, u * 2 - 2, u * 2 - 2); if (u > 3) { g.fillStyle = '#fff'; g.fillRect(x - u + 1, y - u + 1, 2, 2) } return u + 2 }
      const z = (k < 1.25 ? 1 : k < 2.2 ? 2 : 3) + (st.sel ? 1 : 0), s = pix(p, 8);
      g.fillStyle = '#221c3355'; g.fillRect(x - 9 * z, y + 13 * z, 18 * z, 3 * z);
      g.drawImage(s, x - 12 * z, y - 16 * z, s.width * z, s.height * z);
      return 16 * z;
    }
  }
};
