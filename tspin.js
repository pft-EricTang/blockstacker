/* T-spin core shared by the practice page and the games: SRS rotation, T-spin test, solver, live hints.
 * Coordinates are y-down (row 0 = top). grid[r][c] truthy = filled. */
(function (root) {
'use strict';
const COLS = 10, ROWS = 20;
const SH = {
  I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], O: [[1,1],[1,1]],
  T: [[0,1,0],[1,1,1],[0,0,0]], S: [[0,1,1],[1,1,0],[0,0,0]], Z: [[1,1,0],[0,1,1],[0,0,0]],
  J: [[1,0,0],[1,1,1],[0,0,0]], L: [[0,0,1],[1,1,1],[0,0,0]] };
const rotCW = m => m[0].map((_, i) => m.map(r => r[i]).reverse());
const MATS = {};
for (const t in SH) { MATS[t] = [SH[t]]; for (let i = 1; i < 4; i++) MATS[t].push(rotCW(MATS[t][i - 1])); }

/* Standard SRS kick tables, written y-up as usually published, flipped below. Key = from>to (0,1=R,2,3=L). */
const JL = { '01': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]], '10': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
  '12': [[0,0],[1,0],[1,-1],[0,2],[1,2]], '21': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
  '23': [[0,0],[1,0],[1,1],[0,-2],[1,-2]], '32': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
  '30': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]], '03': [[0,0],[1,0],[1,1],[0,-2],[1,-2]] };
const IK = { '01': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]], '10': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
  '12': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]], '21': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
  '23': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]], '32': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
  '30': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]], '03': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]] };
const flip = a => a.map(([x, y]) => [x, y ? -y : 0]);
const KT = {}, KI = {};
for (const k in JL) { KT[k] = flip(JL[k]); KI[k] = flip(IK[k]); }
/* dir: +1 clockwise, -1 counter-clockwise */
function kicks(t, r, dir) { const to = (r + (dir > 0 ? 1 : 3)) % 4; return (t === 'I' ? KI : KT)['' + r + to]; }

function hit(grid, m, x, y) {
  for (let r = 0; r < m.length; r++) for (let c = 0; c < m.length; c++) if (m[r][c]) {
    const gx = x + c, gy = y + r;
    if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
    if (gy >= 0 && grid[gy][gx]) return true;
  }
  return false;
}
/* 0 = no spin, 1 = mini, 2 = full. lastKick = index of the kick used by the last rotation. */
function spinType(grid, x, y, r, lastKick) {
  const f = (c, rr) => { const gx = x + c, gy = y + rr; return gx < 0 || gx >= COLS || gy >= ROWS || (gy >= 0 && !!grid[gy][gx]); };
  const cs = [f(0,0), f(2,0), f(0,2), f(2,2)];
  if (cs.filter(Boolean).length < 3) return 0;
  const front = [[0,1],[1,3],[2,3],[0,2]][r];
  return (cs[front[0]] && cs[front[1]]) || lastKick === 4 ? 2 : 1;
}
function cellsOf(t, x, y, r) {
  const m = MATS[t][r], out = [];
  for (let a = 0; a < m.length; a++) for (let b = 0; b < m.length; b++) if (m[a][b]) out.push([x + b, y + a]);
  return out;
}
function linesAfter(grid, cells) {
  let n = 0;
  const rows = new Set(cells.map(c => c[1]));
  rows.forEach(y => { if (y >= 0 && grid[y].every((v, x) => v || cells.some(c => c[0] === x && c[1] === y))) n++; });
  return n;
}
function spawnState(t) { return { x: Math.round(COLS / 2 - SH[t].length / 2), y: t === 'I' ? -1 : 0, r: 0 }; }

/* Breadth-first search over every input sequence: L, R, D (soft drop to floor), CW, CCW, then hard drop.
 * accept(result) returns a score (higher is better) or null. Returns the best, shortest result. */
function search(grid, t, start, accept) {
  const s0 = { x: start.x, y: start.y, r: start.r, k: start.k == null ? -1 : start.k, path: [] };
  if (hit(grid, MATS[t][s0.r], s0.x, s0.y)) return null;
  const q = [s0], seen = new Set([s0.x + ',' + s0.y + ',' + s0.r + ',' + s0.k]);
  let best = null;
  for (let i = 0; i < q.length; i++) {
    const s = q[i], m = MATS[t][s.r];
    let fy = s.y; while (!hit(grid, m, s.x, fy + 1)) fy++;
    const k = fy === s.y ? s.k : -1;
    const cells = cellsOf(t, s.x, fy, s.r);
    if (cells.every(c => c[1] >= 0)) {
      const res = { x: s.x, y: fy, r: s.r, cells, lines: linesAfter(grid, cells),
        spin: t === 'T' && k >= 0 ? spinType(grid, s.x, fy, s.r, k) : 0, path: s.path.concat('H') };
      const sc = accept(res);
      if (sc != null && (!best || sc > best.score)) { best = res; best.score = sc; }
    }
    const push = (x, y, r, kk, a) => {
      const key = x + ',' + y + ',' + r + ',' + kk;
      if (!seen.has(key)) { seen.add(key); q.push({ x, y, r, k: kk, path: s.path.concat(a) }); }
    };
    if (!hit(grid, m, s.x - 1, s.y)) push(s.x - 1, s.y, s.r, -1, 'L');
    if (!hit(grid, m, s.x + 1, s.y)) push(s.x + 1, s.y, s.r, -1, 'R');
    if (fy !== s.y) push(s.x, fy, s.r, -1, 'D');
    if (t !== 'O') for (const dir of [1, -1]) {
      const nr = (s.r + (dir > 0 ? 1 : 3)) % 4, list = kicks(t, s.r, dir);
      for (let j = 0; j < list.length; j++) {
        const x = s.x + list[j][0], y = s.y + list[j][1];
        if (!hit(grid, MATS[t][nr], x, y)) { push(x, y, nr, j, dir > 0 ? 'CW' : 'CCW'); break; }
      }
    }
  }
  return best;
}
const bestSpin = (grid, t0) => search(grid, 'T', t0 || spawnState('T'), r => r.spin === 2 && r.lines > 0 ? r.lines : null);

const WORD = { L: '◀(A)', R: '▶(D)', D: '▼到底(S)', CW: '⟳(P)', CCW: '⟲(L)', H: '⤓(W)' };
const pathText = p => p.map(a => WORD[a]).join(' ');
const NAME = ['', 'Single', 'Double', 'Triple'];

/* o = {grid, cur:{t,x,y,r,k}, hold, next:'....', canHold}. Returns null or {level, msg, sub, cells}. */
function hint(o) {
  const cur = o.cur;
  if (!cur) return null;
  if (cur.t === 'T') {
    const b = bestSpin(o.grid, cur);
    if (b) return { level: 'now', msg: '可以 T-Spin ' + NAME[b.lines] + '！ T-Spin now', sub: pathText(b.path), cells: b.cells };
    return null;
  }
  const b = bestSpin(o.grid);
  if (!b) return null;
  if (o.canHold && (o.hold === 'T' || (!o.hold && o.next[0] === 'T')))
    return { level: 'hold', msg: '按 HOLD 換出 T → T-Spin ' + NAME[b.lines], sub: 'Press Hold to get your T', cells: b.cells };
  if (o.hold === 'T') return { level: 'soon', msg: 'T 在暫存，洞別蓋住 (T-Spin ' + NAME[b.lines] + ')', sub: 'T is in Hold: keep the slot open', cells: b.cells };
  const n = o.next.slice(0, 3).indexOf('T');
  if (n >= 0) return { level: 'soon', msg: 'T 洞好了，再 ' + (n + 1) + ' 塊就是 T', sub: 'Slot ready: T in ' + (n + 1), cells: b.cells };
  return null;
}
/* Draw the target outline on a board canvas. */
function draw(ctx, h, cs) {
  if (!h) return;
  ctx.save();
  ctx.lineWidth = Math.max(2, cs / 10);
  ctx.strokeStyle = h.level === 'soon' ? 'rgba(255,217,61,.55)' : '#fff';
  ctx.setLineDash([cs / 4, cs / 6]);
  h.cells.forEach(([x, y]) => { ctx.strokeRect(x * cs + 2, y * cs + 2, cs - 4, cs - 4); });
  ctx.restore();
}
const enabled = () => { try { return localStorage.getItem('pf_tshint') !== '0'; } catch (e) { return true; } };
const setEnabled = v => { try { localStorage.setItem('pf_tshint', v ? '1' : '0'); } catch (e) {} };

const api = { COLS, ROWS, SH, MATS, kicks, hit, spinType, cellsOf, linesAfter, spawnState, search, bestSpin, hint, draw, pathText, enabled, setEnabled };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TSpin = api;
})(this);
