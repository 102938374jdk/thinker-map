'use strict';
{
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const FIELD = {p: '哲學', s: '心理學', e: '教育學', o: '社會學'};
const TYPE = {teach: '師承', infl: '影響', crit: '批判', coll: '往來', echo: '對照'};
// 從這個人的角度描述關係：[他是起點, 他是終點]
const VERB = {teach: ['教過', '受教於'], infl: ['影響了', '受其影響'], crit: ['批判', '受批判於'], coll: ['往來', '往來'], echo: ['可對照', '可對照']};
const P = window.PEOPLE, L = window.LINKS.map(([a, b, t, n, u]) => ({a, b, t, n, u})), by = Object.fromEntries(P.map(p => [p.id, p]));
const INFO = window.SCHOOL_INFO || {};
const store = {get: k => { try { return localStorage[k] } catch { } }, set: (k, v) => { try { localStorage[k] = v } catch { } }};
const NUM = n => n <= 10 ? '零一二三四五六七八九十'[n] : String(n);

// 整理資料：補空欄、算關係數、取不會撞名的短名
const SHORT = {hildegard: '賀德佳', avicenna: '伊本・西那', averroes: '伊本・魯世德'};
const BREAK = ['墨家/與法家', '華人教育與/本土/社會科學', '近代中國/思想', '兒童中心/教育', '批判教育學與/教育社會學', '晚期/現代社會', '社會學/的先聲', '社會學/奠基者', '法蘭克福/學派', '漢唐宋/儒學', '社會/心理學', '古希臘/哲學'];
for (const p of P) {
  p.ctx = p.bio = p.ex = p.crit = p.myth = p.after = ''; p.src = []; p.ideas = p.k.map(n => [n, '']); p.works = p.w.map(n => [n, '']); // 全文之後才載入
  if (!INFO[p.school]) INFO[p.school] = [p.school, '其他', ''];
  p.deg = 0; p.short = SHORT[p.id] || p.zh.split('・').pop(); p.ready = !!p.ideas.length;
}
// 人物全文每 CHUNK 人一檔（d/0.js…），用到才載入
const part = {}, PARTS = Math.ceil(P.length / CHUNK);
function chunk(n) {
  return part[n] ||= new Promise((ok, no) => {
    const put = () => { DETAILS[n].forEach((r, i) => { const p = P[n * CHUNK + i]; [p.ctx, p.bio, , p.ex, p.crit, p.myth, p.after, , p.src] = r; p.ideas.forEach((x, j) => x[1] = r[2][j]); p.works.forEach((x, j) => x[1] = r[7][j]); p.full = true }); ok() };
    if (DETAILS[n]) return put(); const s = document.createElement('script'); s.src = `d/${n}.js`; s.onload = put; s.onerror = () => { delete part[n]; s.remove(); no() }; document.head.append(s);
  });
}
const need = p => chunk(P.indexOf(p) / CHUNK | 0); let whole = false;
const everything = async () => { if (whole) return; for (let n = 0; n < PARTS; n += 4) await Promise.all([0, 1, 2, 3].filter(i => n + i < PARTS).map(i => chunk(n + i))); whole = true };
for (const l of L) by[l.a].deg++, by[l.b].deg++;
{ const n = {}; for (const p of P) n[p.short] = (n[p.short] || 0) + 1; for (const p of P) if (n[p.short] > 1) p.short = p.zh } // 同名的人一律用全名
layout(P, INFO, innerWidth < innerHeight * .8);
const SL = Object.values(SCHOOLS);
for (const s of SL) { // 學派名太長時拆成兩行
  const n = s.name, len = n.length; s.lines = (BREAK.find(t => t.replaceAll('/', '') === n) || n).split('/'); if (s.lines[1] || len < 7) continue; let best = 3, m = 99;
  for (let i = 3; i <= len - 2; i++) { const c = Math.abs(i - len / 2) - ('與及的'.includes(n[i]) ? 1.6 : 0) - ('的、'.includes(n[i - 1]) ? 1.2 : 0); if (c < m) m = c, best = i }
  s.lines = [n.slice(0, best), n.slice(best)];
}

const NEAR = []; for (let x = -80; x <= 80; x += 4) for (let y = -80; y <= 80; y += 4) NEAR.push([x, y, Math.hypot(x, y)]); NEAR.sort((a, b) => a[2] - b[2]); // 學派名找空位用的細格，由近到遠
const MOST = 30; let again = 12; // again：學派名放不下時最多重排幾次（換視窗大小時重算）

// 畫布
const cv = $('#c'), g = cv.getContext('2d'), v = {x: 0, y: 0, k: .3};
let view = 'home', w = 0, h = 0, skin = SKINS.star, sel = null, hover = null, hotTag = null, path = null, field = '', off = new Set(), fly = null, touched = false, queued = false, tags = [];
const alive = l => !off.has(l.t);
const gone = p => SCHOOLS[p.school].region.off; // 使用者關掉的大區；選到的人仍會畫出來
const ask = () => { if (!queued && view === 'map') { queued = true; requestAnimationFrame(frame) } };
const fitK = () => Math.min(w / W, (h - 44) / H); // 上緣留給最高一排的大區名
function fit() { v.k = fitK(); v.x = (w - W * v.k) / 2; v.y = (h + 28 - H * v.k) / 2; ask() }
function resize() { again = 12; const r = cv.parentNode.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); w = r.width; h = r.height; cv.width = Math.round(w * d); cv.height = Math.round(h * d); g.setTransform(d, 0, 0, d, 0, 0); if (!touched) { fit(); if (sel || path) focusOn(false) } ask() }
function go(x, y, k, anim = true) { const to = {k, x: w / 2 - x * k, y: h / 2 - y * k}; if (!anim || STILL) { Object.assign(v, to); fly = null } else fly = {from: {...v}, to, t: performance.now()}; ask() }
function focusOn(anim = true) { // 本人與所有相關的人都要落在畫面內，四周留位置給名字
  const ids = path ? path.ids : [sel, ...L.filter(l => alive(l) && (l.a === sel || l.b === sel)).map(l => l.a === sel ? l.b : l.a)];
  const xs = ids.map(i => by[i].x), ys = ids.map(i => by[i].y);
  if (path) for (const r of new Set(ids.map(i => SCHOOLS[by[i].school].region))) xs.push(r.x - r.r, r.x + r.r), ys.push(r.top - 60, r.y + r.r); // 路徑要看得到整塊大區
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), mx = Math.min(path ? 90 : 240, w * (path ? .16 : .42)), my = Math.min(path ? 70 : 170, h * (path ? .2 : .4));
  go((x0 + x1) / 2, (y0 + y1) / 2, Math.min(1.2, (w - mx) / (x1 - x0 + 1), (h - my) / (y1 - y0 + 1)), anim);
}
const zoomTo = (x0, y0, x1, y1, max = 2) => { touched = true; go((x0 + x1) / 2, (y0 + y1) / 2, Math.min(max, (w - 40) / (x1 - x0), (h - 40) / (y1 - y0))) };
const toSchool = s => zoomTo(s.left - 75, s.top - 105, s.right + 75, s.bot + 65, 2.4), toRegion = r => zoomTo(r.x0 - 30, r.top - 110, r.x1 + 30, r.y1 + 20, .95);
const at = p => [p.x * v.k + v.x, p.y * v.k + v.y];
function curve(l) { const [x1, y1] = at(by[l.a]), [x2, y2] = at(by[l.b]), q = .1; return [x1, y1, (x1 + x2) / 2 + (y2 - y1) * q, (y1 + y2) / 2 - (x2 - x1) * q, x2, y2] }
let shown = [];
function draw() {
  const k = v.k, far = k < .5;
  const cur = path ? null : (hover && by[hover].deg ? hover : null) || sel, near = new Set(cur ? [cur] : path ? path.ids : []);
  const lit = l => path ? path.links.includes(l) : cur && (l.a === cur || l.b === cur);
  if (cur) for (const l of L) if (alive(l) && lit(l)) near.add(l.a), near.add(l.b);
  let named = near; // 窄畫面塞不下太多名字：只標最主要的 30 人（實際的影響與師承先於後人對照），其餘在下方清單
  if (cur && w <= 500 && near.size > MOST) {
    const real = new Set(L.filter(l => l.t !== 'echo' && (l.a === cur || l.b === cur)).flatMap(l => [l.a, l.b]));
    named = new Set([cur, ...[...near].filter(i => i !== cur).sort((a, b) => real.has(b) - real.has(a) || by[b].deg - by[a].deg).slice(0, MOST - 1)]);
  }
  const busy = near.size > 0, bright = p => busy ? near.has(p.id) : !field || p.fields.includes(field);
  const inView = (x, y, m = 0) => x > -m && y > -m && x < w + m && y < h + m, dots = !far || skin.farDots;
  // 遠景只畫大區之間歸併後的流向（fa），拉近後才換成一條條的關係線（lf），兩者在倍率 .4～.6 之間交接
  const fa = busy ? 0 : Math.max(0, Math.min(1, (.6 - k) / .18)), lf = Math.max(0, Math.min(1, (k - .4) / .2));
  skin.back(g, v, w, h, {fa, flows: fa ? flowsOf([...off].sort() + '|' + field, L, by, l => alive(l) && (!field || by[l.a].fields.includes(field) && by[l.b].fields.includes(field))) : []});
  if (busy) { g.fillStyle = skin.veil; g.fillRect(0, 0, w, h) } // 有選取時整個背景退後一層
  const zone = new Map(); if (busy) for (const i of near) { const r = SCHOOLS[by[i].school].region; zone.set(r, [...zone.get(r) || [], by[i]]) } // 亮著的人分屬哪些大區
  if (path) for (const r of zone.keys()) { // 路徑經過的大區圈起來
    const [x, y] = [r.x * k + v.x, r.y * k + v.y], q = `hsl(${r.a[2]},${skin.farDots ? '75%,68%' : '60%,34%'})`; g.beginPath(); g.arc(x, y, r.r * 1.08 * k, 0, 7); g.fillStyle = g.strokeStyle = q; g.globalAlpha = .13; g.fill(); g.globalAlpha = .6; g.lineWidth = 1.5; g.setLineDash([3, 6]); g.stroke(); g.setLineDash([]);
  }
  if (skin.bones && !busy && lf < 1) { // 星座骨架：學派內有關係的人相連
    g.strokeStyle = '#d5dcff'; g.lineWidth = 1; g.globalAlpha = .5 * (1 - lf); g.beginPath();
    for (const s of SL) if (!s.region.off && (!field || s.members.some(bright))) for (const [a, b] of bonesOf(s, L, by)) { const [x, y] = at(a), [x2, y2] = at(b); g.moveTo(x, y); g.lineTo(x2, y2) } g.stroke();
  }
  g.lineCap = 'round'; const base = .26, trail = []; // trail：亮起的連線上的取樣點，名字要避開
  for (const pass of [0, 1]) for (const l of L) {
    if (!alive(l)) continue; const on = lit(l); if (!!on !== !!pass) continue; if (!on && (!lf || busy && far || gone(by[l.a]) || gone(by[l.b]))) continue;
    const c = curve(l); if (Math.max(c[0], c[4]) < 0 || Math.min(c[0], c[4]) > w || Math.max(c[1], c[5]) < 0 || Math.min(c[1], c[5]) > h) continue;
    const a = by[l.a], b = by[l.b], ends = inView(c[0], c[1]) + inView(c[4], c[5]); if (!on && !far && !ends) continue; // 兩端都不在眼前的線不畫
    g.globalAlpha = on ? .95 : busy || !(bright(a) && bright(b)) ? .04 : lf * (!far && ends < 2 ? .07 : a.school === b.school ? base + .12 : base); g.strokeStyle = COL[l.t]; g.lineWidth = on ? 2.4 : 1;
    g.setLineDash(l.t === 'echo' ? [2, 6] : skin.dash);
    g.beginPath(); g.moveTo(c[0], c[1]); g.quadraticCurveTo(c[2], c[3], c[4], c[5]); g.stroke(); g.setLineDash([]);
    if (!on) continue;
    for (let i = 1; i < 40; i++) { const q = i / 40, m = 1 - q; trail.push([m * m * c[0] + 2 * m * q * c[2] + q * q * c[4], m * m * c[1] + 2 * m * q * c[3] + q * q * c[5]]) }
    if (!['echo', 'coll'].includes(l.t)) { // 箭頭放在曲線六成處
      const q = .6, m = 1 - q, x = m * m * c[0] + 2 * m * q * c[2] + q * q * c[4], y = m * m * c[1] + 2 * m * q * c[3] + q * q * c[5], an = Math.atan2(m * (c[3] - c[1]) + q * (c[5] - c[3]), m * (c[2] - c[0]) + q * (c[4] - c[2]));
      g.fillStyle = COL[l.t]; g.beginPath(); g.moveTo(x + Math.cos(an) * 8, y + Math.sin(an) * 8); g.lineTo(x + Math.cos(an + 2.5) * 8, y + Math.sin(an + 2.5) * 8); g.lineTo(x + Math.cos(an - 2.5) * 8, y + Math.sin(an - 2.5) * 8); g.fill();
    }
  }
  // 人物：拉遠時古地圖與像素只留島，星空留星座；有選取時相關的人一定畫出來
  shown = P.filter(p => { const [x, y] = at(p); return inView(x, y, 70) && (!gone(p) || near.has(p.id)) && (busy && far ? near.has(p.id) : dots || near.has(p.id)) });
  const boxes = [], labels = []; tags = [];
  for (const p of [...shown].sort((a, b) => a.y - b.y)) { const [x, y] = at(p); g.globalAlpha = bright(p) ? 1 : far ? .5 : .28; p.rad = skin.node(g, p, x, y, far && near.has(p.id) ? Math.max(k, .62) : k, {sel: p.id === sel || p.id === hover});
    if (busy && p.id === cur) { g.globalAlpha = .9; g.strokeStyle = COL.hot; g.lineWidth = 1.5; g.beginPath(); skin.plate ? g.rect(Math.round(x - p.rad - 4) + .5, Math.round(y - p.rad - 4) + .5, Math.round(p.rad * 2 + 8), Math.round(p.rad * 2 + 8)) : g.arc(x, y, p.rad + 4, 0, 7); g.stroke(); p.rad += 6 } // 本人外加一圈
    boxes.push([x - p.rad, y - p.rad, x + p.rad, y + p.rad, p.id]) }
  const nodes = boxes.slice();
  // 文字：大區、學派、人名依序放，放不下就換位置，仍重疊則省略
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const free = (b, id) => b[0] > 2 && b[2] < w - 2 && b[1] > 2 && b[3] < h - 2 && !boxes.some(o => o[4] !== id && b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  const own = (b, p) => { const x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, [a, c] = at(p), q = Math.hypot(a - x, c - y) - p.rad; return shown.every(o => { if (o === p) return true; const [m, n] = at(o); return Math.hypot(m - x, n - y) - o.rad > q }) }; // 名字必須離自己最近
  const clear = b => !trail.some(([x, y]) => x > b[0] - 3 && x < b[2] + 3 && y > b[1] - 3 && y < b[3] + 3);
  const text = (s, x, y, color, lw) => { g.strokeStyle = skin.halo; g.lineWidth = lw; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y) };
  const keep = (b, s) => { boxes.push(b); labels.push([b[0], b[1], b[2], b[3], s]) };
  const space = e => { if ('letterSpacing' in g) g.letterSpacing = e };
  const onLand = b => far && !skin.farDots && Object.values(SCHOOLS).some(s => { const X = s.x * k + v.x, Y = s.y * k + v.y; return Math.hypot(X - Math.max(b[0], Math.min(b[2], X)), Y - Math.max(b[1], Math.min(b[3], Y))) < s.r * k }); // 大區名會不會壓到島
  if (!busy) { // 有選取時，大區與學派名全部讓位
    const tiny = skin.plate && w < 600 && far, zr = tiny ? 14 : Math.round(Math.max(16, Math.min(30, 13 + k * 34))), bs = skin.badge && !tiny ? Math.round(zr * 1.6) : 0, bg = bs ? bs + 7 : 0; g.font = `${skin.bold} ${zr}px ${skin.head}`; space('.18em'); // bs：名字左邊的大區圖示
    for (const r of REGIONS) {
      if (r.off) continue; const x0 = r.x * k + v.x, tw = (g.measureText(r.name).width + bg) / 2 + 10, pad = skin.plate ? 4 : 0, edge = tw + pad + 4, up = r.top * k + v.y, low = r.y1 * k + v.y;
      for (const [dx, y, strict] of [[0, up - zr * 1.05, 1], [0, up - zr * 1.6, 1], [0, up - zr * 2.2, 1], [-.5, up - zr * 1.05, 1], [.5, up - zr * 1.05, 1], [-.9, up - zr * .7, 1], [.9, up - zr * .7, 1], [0, low + zr * 1.2, 1], [0, up - zr * 1.05, 0], [0, up - zr * 2.2, 0]]) { // 先找不壓到島的位置
        const shift = x0 + dx * tw * 1.4, x = far && shift > 0 && shift < w ? Math.max(edge, Math.min(w - edge, shift)) : shift, tx = x + bg / 2 + zr * .09;
        const b = [x - tw - pad, y - zr * .8 - pad, x + tw + pad, y + zr * .8 + pad, 0]; if (!free(b) || strict && onLand(b)) continue; g.globalAlpha = 1;
        if (skin.plate) { g.fillStyle = '#221c33'; g.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); g.fillStyle = '#fff7e0'; g.fillRect(b[0] + 3, b[1] + 3, b[2] - b[0] - 6, b[3] - b[1] - 6); g.fillStyle = COL.hot; g.fillText(r.name, tx, y + 1) }
        else text(r.name, tx, y, COL.hot, 6);
        if (bs) skin.badge(g, r, x - tw + 9 + bs / 2, y, bs);
        keep(b, r.name); tags.push({b, r}); break;
      }
    }
    space('0px');
    if (k * LOW > 19) {
      const zs = Math.round(far ? Math.max(11, Math.min(14, 8.5 + k * 13)) : Math.max(15, Math.min(22, 11 + k * 7))); g.font = `${skin.bold} ${zs}px ${skin.head}`;
      let short = false;
      for (const s of [...SL].sort((a, b) => far && (b.miss | 0) - (a.miss | 0) || far && b.lines.length - a.lines.length || b.n - a.n)) { // 名字最長的先放
        if (s.region.off) continue;
        const X = s.x * k + v.x, lines = far ? s.lines : [s.name], cy = s.y * k + v.y, wide = t => Math.max(...lines.map(q => g.measureText(q).width)) / 2 + t; let z2 = zs, tw = wide(4);
        if (far && !skin.farDots) { while (z2 > 10 && tw > s.r * k * 1.08) { z2--; g.font = `${skin.bold} ${z2}px ${skin.head}`; tw = wide(3) } } // 字先縮到島內，再放不下就等拉近
        for (const less of far && skin.farDots ? [0, 1, 2, 3] : [0]) { // 星空放不下時，字縮小再找一次位置
        if (less) { z2 = Math.max(10, zs - less); g.font = `${skin.bold} ${z2}px ${skin.head}`; tw = wide(3) }
        const lh = z2 * 1.25, hh = lines.length * lh / 2, fits = !far || skin.farDots || tw <= s.r * k * 1.08 && hh <= s.r * k * .7;
        if (!fits) break; let done = false;
        const top = s.top * k + v.y - Math.min(40, 26 * k + 12) - hh, low = s.bot * k + v.y + 12 + hh;
        const L1 = s.left * k + v.x - tw - 10, R1 = s.right * k + v.x + tw + 10;
        for (const [x, y] of !far ? [[X, top], [X, top - lh]] : skin.farDots ? [[X, low], [X, top + 8], [X, low + lh], [X, top - 6], [R1, cy], [L1, cy], [R1, cy + 16], [L1, cy + 16], [R1, cy - 16], [L1, cy - 16], [R1 - tw * .6, low], [L1 + tw * .6, low], [R1 - tw * .6, top + 8], [L1 + tw * .6, top + 8], ...(less ? [[X + tw * .5, low], [X - tw * .5, low], [X + tw * .5, top + 6], [X - tw * .5, top + 6], [X, cy], [R1 - 8, cy + 30], [L1 + 8, cy + 30], [R1 - 8, cy - 30], [L1 + 8, cy - 30], [X, low + lh * 2], [X, top - lh]] : []), ...(less > 1 ? NEAR.filter(p => p[2] > s.r * k * .5 && p[2] < s.r * k * 1.45).map(p => [X + p[0], cy + p[1]]) : [])] : [[X, cy]]) { // 星空沒有島，下、上放不下就放左右
          const b = [x - tw, y - hh, x + tw, y + hh, 0]; if (b[2] < 0 || b[0] > w || b[3] < 0 || b[1] > h || !free(b)) continue;
          g.globalAlpha = 1; lines.forEach((t, i) => text(t, x, y - hh + lh * (i + .5), far ? COL.ink : COL.hot, far ? 4 : 5)); keep(b, s.name); tags.push({b, s}); done = true; break;
        }
        if (done) break;
        if (less === 3 && again > 0 && X > 0 && X < w && cy > 0 && cy < h) { s.miss = (s.miss | 0) + 1; short = true } // 這次放不下，下一次先排它
        }
        if (z2 !== zs) g.font = `${skin.bold} ${zs}px ${skin.head}`;
      }
      if (short) { again--; ask() }
    }
  }
  // 人名：相關的人一定要有名字，附近放不下就往外推並拉一條細線
  const d0 = 5 + skin.size * .55, RING = [[0, 1], [1, 0], [-1, 0], [0, -1], [.75, .75], [-.75, .75], [.75, -.75], [-.75, -.75], [.4, .92], [-.4, .92], [.4, -.92], [-.4, -.92], [.92, .4], [-.92, .4], [.92, -.4], [-.92, -.4]];
  for (const p of shown.sort((a, b) => (b.id === cur) - (a.id === cur) || named.has(b.id) - named.has(a.id) || b.deg - a.deg)) {
    const hot = named.has(p.id); if (!hot && k < .6) continue;
    const [x, y] = at(p), z = skin.size + (p.id === cur ? 4 : 0); g.font = `${p.id === cur ? 700 : 400} ${z}px ${skin.font}`;
    const sub = path && hot ? SCHOOLS[p.school].name : '', small = `400 ${z - 2}px ${skin.font}`; let tw = g.measureText(p.short).width / 2 + 3; if (sub) { const f = g.font; g.font = small; tw = Math.max(tw, g.measureText(sub).width / 2 + 3); g.font = f } // 路徑上的人多寫一行學派
    const zz = z * (sub ? 1.24 : .62);
    const put = (b, cx, cy, out) => {
      g.globalAlpha = bright(p) ? 1 : .35;
      if (out) { const ex = Math.max(b[0], Math.min(b[2], x)), ey = Math.max(b[1], Math.min(b[3], y)), q = Math.hypot(ex - x, ey - y) || 1; g.strokeStyle = COL.ink; g.lineWidth = 1; g.globalAlpha = .6; g.beginPath(); g.moveTo(x + (ex - x) / q * p.rad, y + (ey - y) / q * p.rad); g.lineTo(ex, ey); g.stroke(); g.globalAlpha = 1 }
      if (sub) { const f = g.font; text(p.short, cx, cy - z * .6, COL.ink, 4); g.font = small; text(sub, cx, cy + z * .62, COL.ink, 4); g.font = f } else text(p.short, cx, cy, COL.ink, 4);
      keep(b.with(4, 0), p.short);
    };
    let placed = false;
    for (const [out, loose] of hot ? [[0], [16], [34], [54], [78], [104], [132], [34, 1], [78, 1], [132, 1], [180, 1]] : [[0]]) { // 真的放不下才允許名字壓到連線
      let done = false;
      for (const [ux, uy] of RING) {
        const cx = x + ux * (p.rad + (ux ? tw + 5 : 0) + out), cy = y + uy * (p.rad + d0 + (sub ? z * .62 : 0) + (ux ? -2 : 0) + out), b = [cx - tw, cy - zz, cx + tw, cy + zz, p.id];
        if (!free(b, p.id) || b[0] < x + p.rad && b[2] > x - p.rad && b[1] < y + p.rad && b[3] > y - p.rad || (hot ? !loose && !clear(b) : !own(b, p))) continue;
        put(b, cx, cy, out); done = true; break;
      }
      if (done) { placed = true; break }
    }
    if (hot && !placed && x > 0 && x < w && y > 0 && y < h) { // 附近都滿了：在整個畫面找最近的空位
      let best, bd = 1e9;
      for (let cy = zz + 3; cy < h - zz - 2; cy += 7) for (let cx = tw + 3; cx < w - tw - 2; cx += 9) { const q = Math.hypot(cx - x, cy - y); if (q < bd && free([cx - tw, cy - zz, cx + tw, cy + zz])) { bd = q; best = [cx, cy] } }
      if (best) put([best[0] - tw, best[1] - zz, best[0] + tw, best[1] + zz, 0], best[0], best[1], 1);
    }
  }
  if (busy && (path || w > 500)) { // 有選取時也標出大區；有相關人物的較亮，其餘淡淡留著當方位（窄畫面選人時名字已滿，不標）
    const z = Math.round(Math.max(16, Math.min(24, 12 + k * 30))), pad = skin.plate ? 4 : 0;
    for (const r of [...REGIONS].sort((a, b) => zone.has(b) - zone.has(a))) {
      const m = zone.get(r); if (!m && r.off) continue; g.font = `${skin.bold} ${m ? z : z - 3}px ${skin.head}`; space('.12em');
      const tw = g.measureText(r.name).width / 2 + 8, hh = z * .75, X = r.x * k + v.x, top = r.top * k + v.y, low = (r.y + r.r) * k + v.y, at2 = [[X, top - z], [X, top - z * 2.2], [X, low + z], [X, low + z * 2.2]];
      if (m) { const q = m.map(at), a = Math.min(...q.map(c => c[0])), b = Math.max(...q.map(c => c[0])), c = Math.min(...q.map(c => c[1])), d = Math.max(...q.map(c => c[1])); for (const o of [34, 56, 82, 112, 146]) at2.push([(a + b) / 2, c - o], [(a + b) / 2, d + o], [a - tw - o * .6, (c + d) / 2], [b + tw + o * .6, (c + d) / 2]) }
      const box = ([x, y]) => [x - tw - pad, y - hh - pad, x + tw + pad, y + hh + pad, 0], fine = at2.filter(q => free(box(q))), c = fine.find(q => clear(box(q))) || m && fine[0]; if (!c) continue;
      const b = box(c); g.globalAlpha = m ? 1 : .42;
      if (skin.plate) { g.fillStyle = '#221c33'; g.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); g.fillStyle = '#fff7e0'; g.fillRect(b[0] + 2, b[1] + 2, b[2] - b[0] - 4, b[3] - b[1] - 4); g.fillStyle = COL.hot; g.fillText(r.name, c[0] + 1, c[1] + 1) } else text(r.name, c[0] + 1, c[1], COL.hot, 5);
      keep(b, r.name);
    }
    space('0px');
  }
  g.globalAlpha = 1; window.MAPDBG = {labels, nodes, k, v};
}
function frame(t) {
  queued = false; if (view !== 'map') return;
  if (fly) { const q = Math.min(1, (t - fly.t) / 600), e = 1 - (1 - q) ** 3; for (const n of ['x', 'y', 'k']) v[n] = fly.from[n] + (fly.to[n] - fly.from[n]) * e; if (q >= 1) fly = null; else ask() }
  if (w > 0 && h > 0) draw();
}

// 拖曳、縮放、點選
const pts = new Map(); let moved = 0, gap = 0;
const pick = (x, y) => { let best = null, m = 1e9; for (const p of shown) { const [a, b] = at(p), q = Math.hypot(a - x, b - y); if (q < Math.max(18, (p.rad || 0) + 6) && q < m) m = q, best = p.id } return best };
const tagAt = (x, y) => tags.find(t => x > t.b[0] && x < t.b[2] && y > t.b[1] && y < t.b[3]);
const zoom = (f, x = w / 2, y = h / 2) => { const k = Math.max(fitK() * .8, Math.min(3, v.k * f)); v.x = x - (x - v.x) * k / v.k; v.y = y - (y - v.y) * k / v.k; v.k = k; fly = null; touched = true; ask() };
const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] };
cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e)); if (pts.size === 1) moved = 0; gap = 0 };
cv.onpointermove = e => {
  const [x, y] = pos(e), o = pts.get(e.pointerId);
  if (!o) { const n = pick(x, y), t = n ? null : tagAt(x, y); cv.style.cursor = n || t ? 'pointer' : 'grab'; if (n !== hover) { hover = n; ask() } return }
  if (pts.size === 1) { moved += Math.hypot(x - o[0], y - o[1]); if (moved > 5) { v.x += x - o[0]; v.y += y - o[1]; fly = null; touched = true; hover = null; ask() } }
  pts.set(e.pointerId, [x, y]);
  if (pts.size === 2) { const [a, b] = [...pts.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(q / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = q; moved = 99 }
};
cv.onpointerup = e => {
  const tap = pts.delete(e.pointerId) && moved <= 5; gap = 0; if (!tap) return;
  const [x, y] = pos(e), id = pick(x, y), t = id ? null : tagAt(x, y); hover = null;
  if (id) location.hash = 'map-' + id; else if (t) t.s ? toSchool(t.s) : toRegion(t.r); else if (sel || path) location.hash = 'map';
};
cv.addEventListener('contextrestored', () => { sky = terrain = null; resize() }); // 顯示卡重置後重建背景
cv.onpointercancel = e => pts.delete(e.pointerId);
cv.onpointerleave = () => { if (hover) hover = null, ask() };
cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0014), ...pos(e)) }, {passive: false});
$('#zin').onclick = () => zoom(1.4); $('#zout').onclick = () => zoom(1 / 1.4); $('#fit').onclick = () => { touched = false; fly = null; go(W / 2, H / 2 - 14 / fitK(), fitK()) };

// 風格
function setSkin(n, again = true) {
  if (!SKINS[n]) n = 'star'; skin = SKINS[n]; document.documentElement.dataset.skin = n; store.set('thinker-skin', n);
  COL = {ink: css('--ink'), hot: css('--hot')}; for (const k of [...Object.keys(FIELD), ...Object.keys(TYPE)]) COL[k] = css('--' + k);
  document.querySelectorAll('[data-skin-to]').forEach(b => b.setAttribute('aria-pressed', b.dataset.skinTo === n));
  fonts(); ask(); if (again) { const y = scrollY; route(); scrollTo(0, y) }
}
function fonts() { // 載入星圖要用的字，到了就重畫
  const all = P.map(p => p.short).join('') + SL.map(s => s.name).join('') + REGIONS.map(r => r.name).join('');
  Promise.allSettled([document.fonts.load('400 16px ' + skin.font, all), document.fonts.load('700 20px ' + skin.head, all), document.fonts.load('900 20px ' + skin.head, all)]).then(() => { ask(); Hero.paint() });
}
{ const l = $('#webfont'), on = () => { l.media = 'all'; if (skin) fonts() }; if (l) l.sheet ? on() : l.addEventListener('load', on, {once: true}) } // 外部字型不擋畫面，載好才套用
document.querySelectorAll('[data-skin-to]').forEach(b => b.onclick = () => setSkin(b.dataset.skinTo));

// 星圖篩選
$('#fields').innerHTML = Object.entries(FIELD).map(([k, n]) => `<button data-field="${k}" aria-pressed="false" style="--k:var(--${k})"><i></i>${n}</button>`).join('');
$('#types').innerHTML = Object.entries(TYPE).map(([k, n]) => `<button data-type="${k}" aria-pressed="true" style="--k:var(--${k})"><i></i>${n}</button>`).join('');
$('#fields').onclick = e => { const b = e.target.closest('button'); if (!b) return; field = field === b.dataset.field ? '' : b.dataset.field; document.querySelectorAll('[data-field]').forEach(x => x.setAttribute('aria-pressed', x.dataset.field === field)); ask() };
$('#types').onclick = e => { const b = e.target.closest('button'); if (!b) return; const t = b.dataset.type; off.has(t) ? off.delete(t) : off.add(t); b.setAttribute('aria-pressed', !off.has(t)); if (location.hash.startsWith('#path')) route(); ask() };
$('#more').onclick = e => { const f = $('#filters'); f.hidden = !f.hidden; e.currentTarget.setAttribute('aria-expanded', !f.hidden) };

// 共用小工具
const yr = y => y < 0 ? '前 ' + -y : y, life = p => p.circa === 3 ? '生年不詳' + (p.died ? `，${yr(p.died)} 年逝世` : '') : p.circa === 2 ? `年代不詳，推定在 ${yr(p.born)} 到 ${yr(p.died)} 年間` : (p.circa ? '約 ' : '') + (p.died === null || p.died === undefined ? `${yr(p.born)} 年生` : `${yr(p.born)}–${yr(p.died)}`);
const tags2 = p => [...p.fields].map(f => `<span class="fld" style="--k:var(--${f})">${FIELD[f]}</span>`).join('');
const other = (p, l) => by[l.a === p.id ? l.b : l.a];
const relOf = p => L.filter(l => l.a === p.id || l.b === p.id).sort((x, y) => (x.t === 'echo') - (y.t === 'echo') || other(p, y).deg - other(p, x).deg);
const relItem = (p, l, pre = '') => { const me = l.a === p.id, o = by[me ? l.b : l.a]; return `<li><a href="#${pre}${o.id}">${portrait(o)}<span><b style="--k:var(--${l.t})">${VERB[l.t][me ? 0 : 1]}</b><strong>${esc(o.zh)}</strong></span></a><p>${esc(l.n)}</p></li>` };
const card = p => `<li><a href="#${p.id}">${portrait(p)}<strong>${esc(p.zh)}</strong><small>${life(p)}</small>${p.tag ? `<span>${esc(p.tag)}</span>` : ''}</a></li>`;
const tile = s => `<li><a class="tile" href="#people-${s.id}"><span class="faces">${s.members.slice(0, 3).map(portrait).join('')}</span><strong>${esc(s.name)}</strong><small>${s.n} 人</small><span>${esc(s.desc)}</span></a></li>`;
const page = $('#page'), panel = $('#panel');

// 側欄：八個大區各有圖示；手機上是抽屜
const ICON = {'古代地中海': 'M4 9l8-5 8 5zM6 9v9M10 9v9M14 9v9M18 9v9M4 20h16', '東亞與南亞': 'M12 19c-5 0-8-3-9-7 3 0 5 1 6 3-1-4 0-8 3-11 3 3 4 7 3 11 1-2 3-3 6-3-1 4-4 7-9 7z', '近代歐洲': 'M12 21a9 9 0 100-18 9 9 0 000 18zM15.500 8.500l-2 5-5 2 2-5z', '批判與解放': 'M4 10v4l11 5V5zM15 9c3 0 3 6 0 6M7 15.500V20h3v-3', '當代哲學': 'M4 4h11v8H9l-3 3v-3H4zM18 9h2v8h-2v3l-3-3h-5v-2', '社會學': 'M12 8a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM5.500 20a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM18.500 20a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM11 8l-4 7M13 8l4 7M8 17.500h8', '心理學': 'M8 21v-4c-3-2-4-4-4-7a7.500 7.500 0 0115-1l2 5h-2v3h-4v4M9 10c0-3 5-3 5 0 0 2-2.500 2-2.500 4', '教育與成長': 'M12 20V10M12 13c-5 0-7-2-7-7 5 0 7 2 7 7zM12 11c0-4 2-6 7-6 0 4-2 6-7 6M6 20h12'};
const icon = (d, c = 'ic') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const small = matchMedia('(max-width:1000px)'), side = $('#side');
function drawer(on, back) { on = on && small.matches; document.body.classList.toggle('open', on); side.inert = small.matches && !on; $('#menu').setAttribute('aria-expanded', on); if (back) $('#menu').focus() }
$('#menu').onclick = () => { drawer(true); side.querySelector('a').focus() }; $('#seek').onclick = () => { drawer(true); $('#q').focus() }; $('#veil').onclick = () => drawer(false, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('open') && $('.side .hits').hidden) drawer(false, true) });
side.addEventListener('click', e => { if (e.target.closest('a')) drawer(false) }); small.onchange = () => { drawer(false); fold() };
// 收合：沒按過時，只有星圖頁自動收成窄條；按過就記住使用者的選擇
function fold() { const r = store.get('thinker-rail'), on = !small.matches && (r ? r === '1' : view === 'map'), b = $('#fold'); document.body.classList.toggle('rail', on); b.setAttribute('aria-expanded', !on); b.title = on ? '展開選單' : '收合選單'; b.setAttribute('aria-label', b.title) }
$('#fold').onclick = () => { if (small.matches) return drawer(false, true); store.set('thinker-rail', document.body.classList.contains('rail') ? '0' : '1'); fold() };
// 星圖分區：說明每一區是什麼，並可個別開關
const zones = $('#zones');
function drawZones() {
  const n = REGIONS.filter(r => r.off).length;
  zones.innerHTML = `<header><h2>星圖分區</h2><button class="x" id="zx" aria-label="關閉分區">✕</button></header><p class="meta">點名稱靠近那一區，用開關決定要不要顯示。</p><ul>${REGIONS.map((r, i) => `<li class="${r.off ? 'off' : ''}"><button class="zn" data-near="${i}">${icon(ICON[r.name])}<span><strong>${esc(r.name)}</strong><small>${esc(HOOK[r.name] || '')}</small></span></button><button class="sw" role="switch" aria-checked="${!r.off}" data-z="${i}" aria-label="顯示${esc(r.name)}"><i></i></button></li>`).join('')}</ul><button id="zall">${n ? '全部打開' : '全部關掉'}</button>`;
}
function openZones(on) { zones.hidden = !on; $('#zbtn').setAttribute('aria-expanded', on); if (on) drawZones() }
$('#zbtn').onclick = () => { const on = zones.hidden; if (on && (sel || path)) location.hash = 'map'; openZones(on) };
zones.onclick = e => {
  const z = e.target.closest('[data-z]'), q = e.target.closest('[data-near]'), keep = s => { drawZones(); zones.querySelector(s).focus(); ask() };
  if (z) { const r = REGIONS[z.dataset.z]; r.off = !r.off; keep(`[data-z="${z.dataset.z}"]`) }
  else if (q) { const r = REGIONS[q.dataset.near]; r.off = false; keep(`[data-near="${q.dataset.near}"]`); toRegion(r) }
  else if (e.target.closest('#zall')) { const on = REGIONS.some(r => r.off); REGIONS.forEach(r => r.off = !on); keep('#zall') }
  else if (e.target.closest('#zx')) { openZones(false); $('#zbtn').focus() }
};

// 主畫面
const QS = [['freud', '接班人為何決裂？', '佛洛伊德與榮格，從情同父子到不再往來。'], ['taoxingzhi', '為什麼要改兩次名字？', '陶行知把老師的命題，整個翻了過來。'], ['gilligan', '會不會是量尺錯了？', '吉利根替「不同的聲音」找到位置。'], ['arendt', '不思考，會怎樣？', '鄂蘭旁聽一場審判，留下爭議至今的判斷。']].filter(q => by[q[0]]);
// 每個大區一句話；學派名留到圖鑑才出現
const HOOK = {'古代地中海': '怎樣才算活得好？最早的幾種回答。', '東亞與南亞': '修身、放下、治世，三條路各走了兩千年。', '近代歐洲': '上帝與國王不再是答案之後，人憑什麼知道、又憑什麼服從？', '批判與解放': '誰被排除在「人」之外？從這個問題開始拆。', '當代哲學': '語言、身體與正義，把老問題重新問一遍。', '社會學': '你以為是自己的選擇，有多少其實來自社會？', '心理學': '把心靈帶進實驗室與診療室之後，我們知道了什麼？', '教育與成長': '孩子怎麼長大，學校又該長成什麼樣子？'};
function showHome() {
  const d = new Date(), pool = P.filter(p => p.tag && p.ready), day = pool[Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) * 37 % pool.length];
  page.innerHTML = `<section class="hero"><div class="say"><h1>思想家，<br>從不<em>單獨</em>存在</h1>
    <p class="sub">${P.length} 位哲學、心理、教育與社會學的思想家，以及他們如何影響彼此。</p>
    <p class="acts"><a class="go" href="#map">走進星圖</a><button class="ghost" id="lucky">隨機認識一位</button></p></div>
    <div class="head"><canvas id="hero" aria-hidden="true"></canvas><a class="tip" id="tip" hidden></a></div></section>
  <div class="desk">
  ${day ? `<section class="box today"><header><h2>今天認識</h2><small>${d.getMonth() + 1} 月 ${d.getDate()} 日</small></header><div class="in"><a class="face" href="#${day.id}" tabindex="-1" aria-hidden="true">${portrait(day)}</a><div><h3><a href="#${day.id}">${esc(day.zh)}</a></h3><p class="tag">${esc(day.tag)}</p><p id="dayex">${esc(day.ex)}</p><a class="alt" href="#${day.id}">讀這個人的故事</a></div></div></section>` : ''}
  ${QS.length ? `<section class="box qs"><header><h2>從一個問題開始</h2></header><ul>${QS.map(([i, a, b]) => `<li><a href="#${i}">${portrait(by[i])}<span><strong>${a}</strong>${b}</span></a></li>`).join('')}</ul></section>` : ''}
  <section class="box thread"><header><h2>一條線，兩個人</h2><button id="again">換一條</button></header><div id="thread" aria-live="polite"></div></section></div>`;
  if (day && !day.full) need(day).then(() => { const q = $('#dayex'); if (q) q.textContent = day.ex }, () => {});
  const lines = L.filter(l => l.t !== 'echo' && l.n), thread = l => { const a = by[l.a], b = by[l.b], end = p => `<a href="#${p.id}">${portrait(p)}<strong>${esc(p.zh)}</strong><small>${life(p)}</small></a>`; $('#thread').innerHTML = `<div class="duo" style="--k:var(--${l.t})">${end(a)}<div class="wire"><b>${VERB[l.t][0]}</b><i class="${l.t}"></i></div>${end(b)}</div><p>${esc(l.n)}</p>` };
  let at0 = Math.floor(d / 864e5) * 53 % lines.length; thread(lines[at0]);
  $('#again').onclick = () => { at0 = (at0 + 1 + Math.floor(Math.random() * (lines.length - 1))) % lines.length; thread(lines[at0]) };
  $('#lucky').onclick = () => location.hash = P[Math.floor(Math.random() * P.length)].id;
  Hero.mount($('#hero'), $('#tip'));
}

// 圖鑑
let gs = 'region', ge = 3, gf = 'p', timer = 0;
const ERAS = [[-1e9, '西元前'], [0, '一到十四世紀'], [1400, '十五到十七世紀'], [1700, '十八世紀出生'], [1800, '十九世紀前半出生'], [1850, '十九世紀後半出生'], [1900, '1900 到 1924 年出生'], [1925, '1925 到 1949 年出生'], [1950, '1950 年之後出生']];
const PAGE = 24; // 名單一次只放 24 人，按鈕再看更多
function cards(box, all, n = PAGE) {
  box.innerHTML = `<ul class="cards">${all.slice(0, n).map(card).join('')}</ul>${all.length > n ? `<p class="morep"><button>再看 ${Math.min(PAGE, all.length - n)} 人</button></p>` : ''}`;
  const b = box.querySelector('.morep button'); if (b) b.onclick = () => { cards(box, all, n + PAGE); box.querySelectorAll('.cards a')[n].focus({preventScroll: true}) };
}
const chips = (list, now) => `<div class="chips">${list.map(([k, n]) => `<button data-c="${k}" aria-pressed="${k == now}">${n}</button>`).join('')}</div><div class="list"></div>`;
function showPeople() {
  page.innerHTML = `<section class="wrap dex"><header class="lead"><h1>人物圖鑑</h1><p>${P.length} 位思想家。先選一種方式進去。</p></header>
  <div class="tabs" id="gs" role="group" aria-label="瀏覽方式">${[['region', '依思想大區'], ['time', '依年代'], ['field', '依領域']].map(([k, n]) => `<button data-g="${k}">${n}</button>`).join('')}</div><div id="grid" aria-live="polite"></div></section>`;
  const G = $('#grid'), fill = () => {
    document.querySelectorAll('[data-g]').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === gs));
    if (gs === 'region') { G.innerHTML = `<ul class="doors">${REGIONS.map((r, i) => `<li><a href="#region-${i}">${icon(ICON[r.name], 'mark')}<span><strong>${esc(r.name)}</strong><span>${esc(HOOK[r.name] || '')}</span><small>${r.count} 人</small></span></a></li>`).join('')}</ul>`; return }
    const time = gs === 'time'; G.innerHTML = time ? chips(ERAS.map((e, i) => [i, e[1]]), ge) : chips(Object.entries(FIELD), gf);
    cards(G.querySelector('.list'), P.filter(p => time ? p.born >= ERAS[ge][0] && p.born < (ERAS[ge + 1]?.[0] ?? 1e9) : p.fields.includes(gf)).sort((a, b) => a.born - b.born));
  };
  $('#gs').onclick = e => { const b = e.target.closest('button'); if (b) gs = b.dataset.g, fill() };
  G.onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; const c = b.dataset.c; gs === 'time' ? ge = +c : gf = c; fill(); G.querySelector(`[data-c="${c}"]`).focus({preventScroll: true}) };
  fill();
}
function showFound(q) {
  if (!whole) everything().then(() => decodeURIComponent(location.hash) === '#find-' + q && showFound(q), () => {});
  const all = find(q).map(r => r[1]); page.innerHTML = `<section class="wrap dex"><header class="lead"><h1>「${esc(q)}」</h1><p>${all.length ? `找到 ${all.length} 人，最相關的排在前面。` : '沒有符合的人，換個詞試試。'}</p></header><div class="list"></div></section>`; cards(page.querySelector('.list'), all);
}
// 大區：一次只看一區，學派與代表人物
function showRegion(i) {
  const r = REGIONS[i];
  page.innerHTML = `<section class="dex"><header class="ban"><div><h1>${esc(r.name)}</h1><p>${esc(HOOK[r.name] || '')}</p><small>${r.schools.length} 個學派・${r.count} 人</small></div>${icon(ICON[r.name], 'mark')}</header><div class="wrap"><ul class="tiles">${r.schools.map(tile).join('')}</ul></div></section>`;
}
function showSchool(s) {
  const r = s.region, i = REGIONS.indexOf(r), rest = r.schools.filter(x => x !== s);
  page.innerHTML = `<section class="wrap dex"><header class="lead"><p class="crumb"><a href="#region-${i}">${esc(r.name)}</a></p><h1>${esc(s.name)}</h1><p>${esc(s.desc)}</p><p><a class="alt" href="#map-s-${s.id}">在星圖上看這個學派</a></p></header>
  <ul class="cards">${s.members.map(card).join('')}</ul>
  ${rest.length ? `<section class="reg more"><header><h2>${esc(r.name)}的其他學派</h2></header><ul class="tiles">${rest.map(tile).join('')}</ul></section>` : ''}</section>`;
}
function showSheet() { page.innerHTML = `<section class="wrap"><header class="lead"><h1>全部肖像</h1><p>${P.length} 人。肖像是風格化的插畫，並非寫實還原。</p></header><ul class="sheet">${P.map(p => `<li><a href="#${p.id}">${portrait(p)}<small>${esc(p.zh)}</small></a></li>`).join('')}</ul></section>` }

// 人物專頁
function showPerson(p, err) {
  if (p.ready && !p.full && !err) need(p).then(() => location.hash === '#' + p.id && showPerson(p), () => location.hash === '#' + p.id && showPerson(p, true));
  const rel = relOf(p), s = SCHOOLS[p.school], m = s.members, i = m.indexOf(p), N = 6, sep = /[一-龥]/.test(p.en) ? p.id : p.en, ri = REGIONS.indexOf(s.region);
  const same = m.filter(x => x !== p), prev = m[i - 1], next = m[i + 1];
  const S = [
    ['ctx', '時代背景', p.ctx && `<p>${esc(p.ctx)}</p>`, 'open'],
    ['bio', '生平', p.bio && `<p>${esc(p.bio)}</p>`],
    ['ideas', p.ideas.length === 3 ? '三個核心概念' : '核心概念', p.ideas.length && `<ul>${p.ideas.map(([a, b]) => `<li><h3>${esc(a)}</h3><p>${esc(b)}</p></li>`).join('')}</ul>`, 'ideas'],
    ['ex', '放進生活裡', p.ex && `<p>${esc(p.ex)}</p>`, 'life'],
    ['crit', '爭議與限制', p.crit && `<p>${esc(p.crit)}</p>`],
    ['myth', '常見誤解', p.myth && `<p>${esc(p.myth)}</p>`, 'myth'],
    ['works', '代表著作', p.works.length && `<ul>${p.works.map(([a, b]) => `<li><h3>${esc(a)}</h3>${b ? `<p>${esc(b)}</p>` : ''}</li>`).join('')}</ul>`, 'works'],
    ['kin', '與誰有關', rel.length && `<ul class="rel">${rel.slice(0, N).map(l => relItem(p, l)).join('')}</ul>${rel.length > N ? `<button id="all">看全部 ${rel.length} 條關係</button>` : ''}<p><a class="alt" href="#map-${p.id}">在星圖上看</a></p>`, 'kin'],
    ['after', '後續影響', p.after && `<p>${esc(p.after)}</p>`],
    ['src', '出處與延伸', `${p.src.length ? `<ul class="links">${p.src.map(([a, u]) => `<li><a target="_blank" rel="noopener" href="${esc(u)}">${esc(a)}</a></li>`).join('')}</ul>` : ''}<p class="meta">想再查：<a target="_blank" rel="noopener" href="https://zh.wikipedia.org/w/index.php?search=${encodeURIComponent(p.zh.replace(/・/g, '·'))}">中文維基百科</a>、<a target="_blank" rel="noopener" href="https://plato.stanford.edu/search/searcher.py?query=${encodeURIComponent(sep)}">史丹佛哲學百科（英文）</a></p>`, 'src']
  ].filter(x => x[2]);
  page.innerHTML = `<article class="who" style="--k:var(--${p.fields[0]})"><header class="top"><div class="in"><div class="face">${portrait(p)}</div><div class="idn">
    <p class="crumb"><a href="#region-${ri}">${esc(s.region.name)}</a><a href="#people-${s.id}">${esc(s.name)}</a></p>
    <h1>${esc(p.zh)}</h1><p class="en">${esc(p.en)}</p><p class="meta"><span>${life(p)}</span><span>${esc(p.place)}</span>${tags2(p)}</p>${p.tag ? `<p class="tag">${esc(p.tag)}</p>` : ''}</div></div></header>
  <div class="body"><nav class="toc" aria-label="本頁目錄"><ul>${(p.full || !p.ready ? S : []).map(([id, t]) => `<li><button data-to="s-${id}">${t}</button></li>`).join('')}</ul></nav>
  <div class="col">${!p.ready ? '<p class="soon">這位人物的完整介紹還在撰寫與查證中。</p>' : p.full ? '' : `<p class="soon" role="status">${err ? '介紹沒有載入成功，請檢查網路後重新整理。' : '正在打開介紹…'}</p>`}${(p.full || !p.ready ? S : []).map(([id, t, html, c]) => `<section class="sec ${c || ''}" id="s-${id}"><h2>${t}</h2>${html}</section>`).join('')}</div></div>
  <footer class="same"><div class="in">${prev || next ? `<nav class="pn" aria-label="同學派的前後人物">${prev ? `<a class="prev" href="#${prev.id}">${portrait(prev)}<span><small>更早</small><strong>${esc(prev.zh)}</strong></span></a>` : '<i></i>'}${next ? `<a class="next" href="#${next.id}"><span><small>更晚</small><strong>${esc(next.zh)}</strong></span>${portrait(next)}</a>` : ''}</nav>` : ''}
  ${same.length ? `<h2>同屬<a href="#people-${s.id}">${esc(s.name)}</a></h2><ul class="minis">${same.map(x => `<li><a href="#${x.id}">${portrait(x)}<strong>${esc(x.zh)}</strong></a></li>`).join('')}</ul>` : ''}</div></footer></article>`;
  const b = $('#all'); if (b) b.onclick = () => { const u = page.querySelector('.rel'); u.innerHTML = rel.map(l => relItem(p, l)).join(''); b.remove(); u.children[N].querySelector('a').focus({preventScroll: true}) };
  const toc = page.querySelector('.toc'), btn = id => toc.querySelector(`[data-to="${id}"]`);
  toc.onclick = e => { const t = e.target.closest('button'); if (t) { const el = $('#' + t.dataset.to); el.scrollIntoView({behavior: STILL ? 'auto' : 'smooth', block: 'start'}); el.setAttribute('tabindex', -1); el.focus({preventScroll: true}) } };
  spy?.disconnect(); spy = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { toc.querySelectorAll('[aria-current]').forEach(x => x.removeAttribute('aria-current')); btn(e.target.id)?.setAttribute('aria-current', 'true') } }, {rootMargin: '-30% 0px -60% 0px'});
  page.querySelectorAll('.sec').forEach(x => spy.observe(x));
}
let spy = null;

// 星圖旁的簡介
function showBrief(p) {
  const rel = relOf(p).filter(alive);
  panel.innerHTML = `<a class="x" href="#map" aria-label="關閉">✕</a><div class="mini">${portrait(p)}<div><h1>${esc(p.zh)}</h1><p class="meta">${life(p)}<br>${esc(SCHOOLS[p.school].name)}</p></div></div>
  ${p.tag ? `<p class="tag">${esc(p.tag)}</p>` : ''}<a class="go" href="#${p.id}">讀完整介紹</a>${rel.length ? `<h2>${rel.length} 條關係</h2>${new Set(rel.flatMap(l => [l.a, l.b])).size > MOST ? `<p class="meta few">畫面較小，圖上先標出最主要的 ${MOST} 人，放大可以看到更多。</p>` : ''}<ul class="rel">${rel.slice(0, 6).map(l => relItem(p, l, 'map-')).join('')}</ul>${rel.length > 6 ? `<button id="rest">看全部 ${rel.length} 條</button>` : ''}` : '<p class="meta soon">這位人物的關係還在整理中。</p>'}`;
  const b = $('#rest'); if (b) b.onclick = () => { const u = panel.querySelector('.rel'); u.innerHTML = rel.map(l => relItem(p, l, 'map-')).join(''); b.remove(); u.children[6].querySelector('a').focus({preventScroll: true}) };
}
function route2(a, b) { // 最短路徑：步數優先，同步數時少走「對照」
  const cost = {[a]: 0}, prev = {}, done = new Set(), nb = {};
  for (const l of L) if (alive(l)) (nb[l.a] ||= []).push(l), (nb[l.b] ||= []).push(l);
  for (;;) {
    let u = null; for (const x in cost) if (!done.has(x) && (u === null || cost[x] < cost[u])) u = x; if (u === null || u === b) break; done.add(u);
    for (const l of nb[u] || []) { const n = l.a === u ? l.b : l.a, c = cost[u] + 1 + (l.t === 'echo' ? .01 : 0); if (!(cost[n] <= c)) cost[n] = c, prev[n] = l }
  }
  if (a !== b && !prev[b]) return null;
  const links = [], ids = [b]; for (let x = b; x !== a;) { const l = prev[x]; links.unshift(l); x = l.a === x ? l.b : l.a; ids.unshift(x) }
  return {ids, links};
}
// 可打字的人物選單：輸入即篩選，方向鍵移動、Enter 選定、Esc 取消
let refocus = '';
function picker(q, now, done) {
  const ul = q.nextElementSibling; let at = 0, ids = [];
  const close = () => { ul.hidden = true; q.setAttribute('aria-expanded', false); q.removeAttribute('aria-activedescendant') };
  const mark = () => { [...ul.children].forEach((li, i) => li.setAttribute('aria-selected', i === at)); const li = ul.children[at]; if (ids.length && li) { q.setAttribute('aria-activedescendant', li.id); ul.scrollTop = li.offsetTop - ul.clientHeight / 2 } };
  const show = () => {
    ids = (q.value.trim() ? find(q.value).filter(r => r[0] < 4).map(r => r[1]) : [...P].sort((x, y) => y.deg - x.deg)).slice(0, 30).map(p => p.id); at = 0;
    ul.innerHTML = ids.map((id, i) => `<li role="option" id="${q.id}-${i}" data-id="${id}">${portrait(by[id])}<span>${esc(by[id].zh)}<small>${esc(SCHOOLS[by[id].school].name)}</small></span></li>`).join('') || '<li class="none">找不到這個人，換個字試試。</li>'; ul.hidden = false; q.setAttribute('aria-expanded', true); mark();
  };
  q.onclick = () => { if (ul.hidden) q.select(), q.value === by[now].zh ? ul.hidden = true : show() }; q.oninput = show;
  q.onblur = () => { close(); q.value = by[now].zh };
  q.onkeydown = e => {
    if (e.isComposing) return;
    if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); if (ul.hidden) show(); else if (ids.length) at = (at + (e.key === 'ArrowDown' ? 1 : ids.length - 1)) % ids.length, mark() }
    else if (e.key === 'Enter' && !ul.hidden && ids.length) { e.preventDefault(); done(ids[at]) } else if (e.key === 'Escape') { close(); q.value = by[now].zh; q.select() }
  };
  ul.onpointerdown = e => { if (e.pointerType === 'mouse') e.preventDefault() }; // 點選前不讓輸入框失去焦點
  ul.onmousedown = e => e.preventDefault(); ul.onclick = e => { const li = e.target.closest('[data-id]'); if (li) done(li.dataset.id) };
}
function showPath(a, b) {
  path = a === b ? {ids: [a], links: []} : route2(a, b);
  const stop = id => `<li class="stop"><a href="#${id}">${portrait(by[id])}<span><strong>${esc(by[id].zh)}</strong><small>${esc(SCHOOLS[by[id].school].region.name)}・${esc(SCHOOLS[by[id].school].name)}</small><small class="flds">${tags2(by[id])}</small></span></a></li>`, zoneOf = id => SCHOOLS[by[id].school].region;
  panel.innerHTML = `<h1>找兩人的路徑</h1><p class="meta">輸入兩個人，看他們隔了幾步。</p><div class="pair">${[['pa', '起點', a], ['pb', '終點', b]].map(([i, n, x]) => `<div class="pk"><label for="${i}">${n}</label><input id="${i}" type="text" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="${i}l" autocomplete="off" value="${esc(by[x].zh)}" placeholder="輸入名字、學派或概念"><ul id="${i}l" role="listbox" aria-label="${n}的搜尋結果" hidden></ul></div>`).join('')}</div>
  <p class="btns"><button id="swap">對調</button><button id="luck">隨機兩人</button></p>
  ${a === b ? '<h2>請選兩個不同的人</h2>' : !path ? '<h2>目前走不通</h2><p>這兩人之間還沒有連得起來的關係，或是有些關係被關掉了。按「篩選」打開其他關係再試一次。</p>' : `<h2>相隔 ${path.links.length} 步</h2><p class="route">${path.ids.map(zoneOf).filter((r, i, q) => r !== q[i - 1]).map(r => `<span>${icon(ICON[r.name])}${esc(r.name)}</span>`).join('<i>→</i>')}</p><ol class="steps">${stop(a)}${path.links.map((l, i) => `<li class="why" style="--k:var(--${l.t})"><b>${esc(by[l.a].short)}${{teach: '教過', infl: '影響了', crit: '批判', coll: '與', echo: '可對照'}[l.t]}${esc(by[l.b].short)}${l.t === 'coll' ? '有往來' : ''}</b><br>${esc(l.n)}${zoneOf(path.ids[i]) !== zoneOf(path.ids[i + 1]) ? `<em>從${esc(zoneOf(path.ids[i]).name)}跨到${esc(zoneOf(path.ids[i + 1]).name)}</em>` : ''}</li>${stop(path.ids[i + 1])}`).join('')}</ol><p class="meta">能這樣連起來，不代表思想一路從起點傳到終點。</p>`}`;
  if (!path) path = {ids: [a, b], links: []};
  const set = (x, y) => location.hash = `path-${x}-${y}`, linked = P.filter(p => p.deg);
  picker($('#pa'), a, id => { refocus = 'pa'; id === a ? showPath(a, b) : set(id, b) }); picker($('#pb'), b, id => { refocus = 'pb'; id === b ? showPath(a, b) : set(a, id) });
  if (refocus) { const q = $('#' + refocus); refocus = ''; q.focus({preventScroll: true}) }
  $('#swap').onclick = () => set(b, a);
  $('#luck').onclick = () => { const x = linked[Math.random() * linked.length | 0].id; let y = x; while (y === x) y = linked[Math.random() * linked.length | 0].id; set(x, y) };
}
function showAbout() {
  page.innerHTML = `<section class="wrap read2"><header class="lead"><h1>關於這個網站</h1></header><h2>怎麼看星圖</h2><p>每個點是一位思想家，顏色代表主要領域。靠在一起的人屬於同一個學派，相近的學派又組成大區；這是方便瀏覽的分法，許多人並不完全屬於某一派。拉遠時只看得到大區與學派，拉近才會出現人名與肖像。</p>
  <h2>五種關係</h2><p>師承、影響、批判與往來，談的是思想家之間實際的關聯。對照只表示後人常把兩人放在一起比較，不代表他們讀過彼此。</p>
  <h2>內容的限制</h2><p>文字由 AI 撰寫，再依公開的百科、大學與學會網頁查證，並抽查過一部分；沒有逐本對照原典，也沒有經過專家審訂。書名中譯不一定與臺灣譯本相同。每位人物頁末列有出處，用於報告或教學前，請再查閱原典與專業辭典。</p>
  <h2>肖像</h2><p>人物肖像是風格化的插畫，只用髮型、鬍鬚、眼鏡與服飾幫助辨認，並非寫實還原。年代久遠的人物，相貌多半已不可考。<a href="#sheet">看全部肖像</a></p></section>`;
}

// 換頁
function route() {
  const k = decodeURIComponent(location.hash.slice(1)); let title = ''; sel = path = null; hover = null;
  const pm = k.match(/^path-(\w+)-(\w+)$/), mm = k.match(/^map-(\w+)$/), ms = k.match(/^map-s-(\w+)$/), ps = k.match(/^people-(\w+)$/), rg = k.match(/^region-(\d+)$/), fd = k.match(/^find-(.+)$/), ok = i => Object.hasOwn(by, i);
  view = k === 'map' || k.startsWith('path') || mm && ok(mm[1]) || ms && SCHOOLS[ms[1]] ? 'map' : ok(k) ? 'person' : k === 'people' || fd || rg && REGIONS[+rg[1]] || ps && SCHOOLS[ps[1]] ? 'people' : k === 'about' || k === 'sheet' ? 'about' : 'home';
  document.body.dataset.view = view; $('#map').hidden = view !== 'map'; page.hidden = view === 'map'; $('.foot').hidden = view === 'map'; spy?.disconnect();
  const tab = view === 'map' ? k.startsWith('path') ? 'path' : 'map' : view === 'home' ? 'home' : view === 'person' || view === 'people' ? 'people' : '';
  const mark = (a, on) => on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  document.querySelectorAll('nav.main a').forEach(a => mark(a, a.dataset.nav === tab)); drawer(false); fold();
  if (view === 'map') {
    const isPath = k.startsWith('path');
    if (ms) title = SCHOOLS[ms[1]].name; else if (mm) { sel = mm[1]; showBrief(by[sel]); title = by[sel].zh }
    else if (isPath) { const gd = pm && ok(pm[1]) && ok(pm[2]), d = ['confucius', 'piaget'].every(ok) ? ['confucius', 'piaget'] : [P[0].id, P.at(-1).id]; showPath(gd ? pm[1] : d[0], gd ? pm[2] : d[1]); title = '找路徑' }
    else title = '星圖';
    if (sel || isPath) openZones(false); panel.hidden = !sel && !isPath; panel.scrollTop = 0; resize(); if (sel || path) focusOn(); if (ms) toSchool(SCHOOLS[ms[1]]);
  } else if (view === 'person') showPerson(by[k]), title = by[k].zh; else if (view === 'people') { if (fd) showFound(fd[1]), title = '搜尋：' + fd[1]; else if (ps) showSchool(SCHOOLS[ps[1]]), title = SCHOOLS[ps[1]].name; else if (rg) showRegion(+rg[1]), title = REGIONS[+rg[1]].name; else showPeople(), title = '人物圖鑑' }
  else if (k === 'sheet') showSheet(), title = '全部肖像'; else if (view === 'about') showAbout(), title = '關於'; else showHome();
  document.title = title ? title + '｜思想星圖' : '思想星圖'; ask();
}
addEventListener('hashchange', () => { route(); scrollTo(0, 0) });

// 搜尋
function find(raw) {
  const s = raw.trim().toLowerCase(), r = []; if (!s) return r;
  for (const p of P) {
    const idea = p.ideas.find(i => i[0].toLowerCase().includes(s)), sn = SCHOOLS[p.school].name;
    const why = (p.zh + p.en + p.id).toLowerCase().includes(s) ? [0, sn] : idea ? [1, '概念：' + idea[0]] : p.works.some(x => x[0].toLowerCase().includes(s)) ? [2, '著作'] : (sn + SCHOOLS[p.school].region.name).includes(s) ? [3, sn] : (p.bio + p.tag + p.ex + p.crit + p.myth + p.ctx + p.after + p.ideas.join() + p.works.join()).toLowerCase().includes(s) ? [4, '內文提到'] : null;
    if (why) r.push([why[0], p, why[1]]);
  }
  return r.sort((a, b) => a[0] - b[0] || b[1].deg - a[1].deg);
}
function bindFind(box) {
  const q = box.querySelector('input'), hits = box.querySelector('ul');
  q.oninput = q.onfocus = () => {
    if (!q.value.trim()) { hits.hidden = true; return }
    if (!whole) everything().then(() => { if (document.activeElement === q) q.oninput() }, () => {}); // 內文搜尋要等全文載入
    const all = find(q.value); hits.innerHTML = (all.slice(0, 6).map(([, p, y]) => `<li><a href="#${p.id}">${portrait(p)}<span>${esc(p.zh)}<small>${esc(y)}</small></span></a></li>`).join('') + (all.length > 6 ? `<li><a class="allhits" href="#find-${encodeURIComponent(q.value.trim())}">看全部 ${all.length} 人</a></li>` : '')) || '<li class="none">找不到。試試「自由」「依附」或「孔子」。</li>'; hits.hidden = false;
  };
  q.onkeydown = e => { const f = hits.querySelector('a'); if (e.key === 'Escape') hits.hidden = true; if (f && !hits.hidden && e.key === 'Enter' && !e.isComposing) f.click(); if (f && !hits.hidden && e.key === 'ArrowDown') { e.preventDefault(); f.focus() } };
  hits.onkeydown = e => { if (e.key === 'Escape') { q.focus(); hits.hidden = true } if (!/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault(); const li = document.activeElement.closest('li'), n = e.key === 'ArrowDown' ? li.nextElementSibling : li.previousElementSibling; n ? n.querySelector('a').focus() : e.key === 'ArrowUp' && q.focus() };
  hits.onclick = e => { if (e.target.closest('a')) { hits.hidden = true; q.value = '' } };
}
bindFind($('.side .find'));
document.addEventListener('pointerdown', e => document.querySelectorAll('.find').forEach(f => { if (!f.contains(e.target)) f.querySelector('ul').hidden = true }));

Hero.init(P, L); setSkin(store.get('thinker-skin') || 'star', false); route();
new ResizeObserver(() => { if (view === 'map') resize() }).observe(cv.parentNode);
window.MAPTEST = {all: everything, draw: () => { fly = null; draw() }, zoom: k => go(W / 2, H / 2, k, false), school: id => toSchool(SCHOOLS[id]), top: n => [...P].sort((a, b) => b.deg - a.deg).slice(0, n).map(p => p.id)}; // 給 tools/shot.cjs 檢查重疊用
}
