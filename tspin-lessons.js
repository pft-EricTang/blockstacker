/* Lessons for tspin.html. rows are bottom-aligned, '#' = filled. steps = pieces in order.
 * A setup step has `cells` (target as [column, row counted up from the bottom, 0 = bottom]).
 * A spin step has `lines` = lines the T-spin must clear. */
(function (root) {
'use strict';
const mirror = rows => rows.map(r => r.split('').reverse().join(''));
const TSD = ['##........', '#...######', '##.#######'];
const LESSONS = [
  { name: '① T-Spin Single', en: 'Finish with a rotation, with 3 of the 4 corners around the T filled. Soft drop to the gap, then rotate under the overhang.', tip: 'T 轉的條件：最後一個動作是「旋轉」，而且 T 中心的四個斜角至少有三個被佔住。先軟降到洞口，再轉進屋簷底下。',
    rows: ['##........', '#...#####.', '##.#######'], steps: [{ t: 'T', lines: 1 }] },
  { name: '② T-Spin Double（右進）', en: 'The most common TSD: overhang on the left, slide the T down and rotate in to clear two lines.', tip: '最常用的 TSD：左邊有一塊「屋簷」，T 從右邊滑下去再轉進去，一次清兩行。',
    rows: TSD, steps: [{ t: 'T', lines: 2 }] },
  { name: '③ T-Spin Double（左進）', en: 'Mirror image: overhang on the right, rotate the other way.', tip: '鏡像版本。屋簷在右邊，旋轉方向相反。',
    rows: mirror(TSD), steps: [{ t: 'T', lines: 2 }] },
  { name: '④ 實戰：自己蓋屋簷', en: 'In a match you build the overhang yourself: place the O first, then spin the T in.', tip: '比賽時屋簷要自己蓋。先把 O 放到左邊做出屋簷，再用 T 轉進去。',
    rows: ['#...######', '##.#######'], steps: [{ t: 'O', cells: [[0,2],[1,2],[0,3],[1,3]] }, { t: 'T', lines: 2 }] },
  { name: '⑤ 連續兩次 TSD（B2B）', en: 'Stack two slots for back-to-back TSDs. After the first clear the top overhang falls into place.', tip: '兩個 T 洞上下疊好，連續 T-Spin 會拿到 Back-to-Back 加成。第一個清掉後，上面的屋簷會掉下來變成第二個洞的屋簷。',
    rows: ['##....#...', '#...######', '##.#######', '######...#', '#######.##'], steps: [{ t: 'T', lines: 2 }, { t: 'T', lines: 2 }] },
  { name: '⑥ T-Spin Triple', en: 'TST relies on a wall kick: rotating above the overhang throws the T down into the shaft.', tip: 'TST 靠的是旋轉的「踢牆」：T 停在屋簷上方時一轉，會被彈進下面的直洞。看起來進不去，其實可以。',
    rows: ['##........', '#.........', '#.########', '#..#######', '#.########'], steps: [{ t: 'T', lines: 3 }] }
];
/* Endless drill: a random stack with one TSD slot somewhere, sometimes mirrored. */
function randomDrill(rnd) {
  rnd = rnd || Math.random;
  const x = Math.floor(rnd() * 8);                       // left column of the 3-wide slot
  const top = [], mid = [], bot = [];
  for (let c = 0; c < 10; c++) {
    mid.push(c >= x && c < x + 3 ? '.' : '#');
    bot.push(c === x + 1 ? '.' : '#');
    top.push(c === x ? '#' : (c < x && rnd() < .5 ? '#' : '.'));
  }
  const floor = [];
  for (let i = Math.floor(rnd() * 4); i > 0; i--) {
    const gap = Math.floor(rnd() * 10);
    floor.push('##########'.split('').map((v, c) => c === gap ? '.' : v).join(''));
  }
  // the row under the slot must support it
  if (floor.length) floor[0] = floor[0].split('').map((v, c) => c === x + 1 ? '#' : (c === (x + 5) % 10 ? '.' : '#')).join('');
  let rows = [top.join(''), mid.join(''), bot.join('')].concat(floor);
  if (rnd() < .5) rows = mirror(rows);
  return { name: '⑦ 實戰隨機題', en: 'A new board every time. Find the slot yourself; use the guide only if stuck.', tip: '盤面和洞的位置每次都不同。先自己找 T 洞，找不到再按「看提示」。', rows, steps: [{ t: 'T', lines: 2 }], random: true };
}
const api = { LESSONS, randomDrill };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TSLessons = api;
})(this);
