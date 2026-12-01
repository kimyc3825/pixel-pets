// 동물 모습 변형(털색, 품종)을 고르고 그림 글자 지도를 바꾸는 공용 도구. 고양이·강아지와 엔진(petkit.js)이 함께 쓴다.
// 변형 하나는 { name, weight, palette, scale, longBody, shortLegs } 꼴이다.
//   palette: 바꿀 글자만 적은 색 덮어쓰기. 소품과 같이 쓰는 글자는 소품 색도 같이 바뀐다(흰 비둘기의 깃털이 흰색이 되는 식).
//   scale: 그림 한 칸의 화면 크기(px). 없으면 3. 작은 품종은 2.
//   longBody: 몸통을 그만큼 칸 단위로 늘인다(닥스훈트). shortLegs: 다리를 그만큼 칸 단위로 줄인다(먼치킨, 코기).
// 고른 변형의 이름은 동물마다 저장해 두고, 껐다 켤 때만 새로 고른다.
// 페이지가 window.PIXEL_PETS.variants = { dog: "닥스훈트" }처럼 정하면 그 변형으로 고정한다.
(() => {
  if (window.PixelPetVariants) return;
  const CFG = window.PIXEL_PETS || {};

  const weightOf = (v) => (typeof v.weight === "number" ? v.weight : 1);
  const pick = (list) => {
    const total = list.reduce((sum, v) => sum + weightOf(v), 0);
    let r = Math.random() * total;
    for (let i = 0; i < list.length; i += 1) {
      r -= weightOf(list[i]);
      if (r < 0) return list[i];
    }
    return list[list.length - 1];
  };
  const find = (list, name) => {
    for (let i = 0; i < list.length; i += 1) if (list[i].name === name) return list[i];
    return null;
  };
  // 저장된 이름 → 페이지가 고정한 이름 → 무작위 순서로 고른다.
  const choose = (key, list, savedName) => find(list, savedName) || find(list, (CFG.variants || {})[key]) || pick(list);

  const filled = (ch) => ch !== ".";
  // [lo, hi] 열 가운데 몸통만 지나는 열을 고른다. 칠해진 칸의 맨 아래가 가장 높은 열(다리 사이 빈 곳)이고, 같으면 가운데에 가까운 열.
  const torsoCol = (rows, lo, hi) => {
    let best = -1;
    let bestBottom = Infinity;
    let bestCount = 0;
    const mid = (lo + hi) / 2;
    for (let c = lo; c <= hi; c += 1) {
      let bottom = -1;
      let count = 0;
      rows.forEach((row, y) => {
        if (filled(row[c] || ".")) {
          bottom = y;
          count += 1;
        }
      });
      if (count < 3) continue;
      const better = bottom < bestBottom || (bottom === bestBottom && Math.abs(c - mid) < Math.abs(best - mid));
      if (best < 0 || better) {
        best = c;
        bestBottom = bottom;
        bestCount = count;
      }
    }
    return bestCount ? best : -1;
  };
  // c열을 n번 더 복제해 몸통을 늘인다.
  const insertCols = (rows, c, n) => rows.map((row) => row.slice(0, c) + row[c].repeat(n) + row.slice(c));
  const padLeft = (rows, n) => rows.map((row) => ".".repeat(n) + row);
  // from행부터 k행을 지운다.
  const dropRows = (rows, from, k) => rows.slice(0, from).concat(rows.slice(from + k));
  // r행을 n번 더 복제한다(매달린 그림의 몸통 늘이기).
  const insertRows = (rows, r, n) => rows.slice(0, r + 1).concat(Array(n).fill(rows[r]), rows.slice(r + 1));

  // 옆모습 그림들(오른쪽을 봄, 크기 W×H)을 변형에 맞게 바꾼다.
  // opts.stretch(name): 몸통을 늘일 그림인지. 아니면 왼쪽에 빈 칸을 덧대 크기만 맞춘다. 어느 쪽이든 머리는 오른쪽으로 longBody칸 옮겨진다.
  // opts.colRange: 몸통 열을 찾을 범위.
  // opts.legs(name): 다리를 줄일 그림인지(서 있거나 앉은 그림). 맞으면 발 바로 위 행을, 아니면(머리를 땅에 댄 그림 등) 맨 위 행을 지운다.
  //   맨 위 행을 지운 그림은 머리가 shortLegs칸 위로 올라간다. 입 위치를 쓰는 쪽에서 이를 반영한다.
  // opts.keepRows: 맨 아래에서 남길 행 수(발과 바닥 윤곽선).
  const reshape = (frames, variant, opts) => {
    const n = variant.longBody || 0;
    const k = variant.shortLegs || 0;
    if (!n && !k) return frames;
    const out = {};
    Object.keys(frames).forEach((name) => {
      let rows = frames[name];
      if (n) {
        const c = opts.stretch(name) ? torsoCol(rows, opts.colRange[0], opts.colRange[1]) : -1;
        rows = c >= 0 ? insertCols(rows, c, n) : padLeft(rows, n);
      }
      if (k) rows = opts.legs(name) ? dropRows(rows, rows.length - opts.keepRows - k, k) : rows.slice(k);
      out[name] = rows;
    });
    return out;
  };
  // 매달린 그림(세로)은 가운데 몸통 행을 복제해 늘인다. 다리는 그대로 둔다.
  const reshapeHang = (frames, variant) => {
    const n = variant.longBody || 0;
    if (!n) return frames;
    const out = {};
    Object.keys(frames).forEach((name) => {
      const rows = frames[name];
      out[name] = insertRows(rows, Math.floor(rows.length / 2), n);
    });
    return out;
  };

  window.PixelPetVariants = { pick, find, choose, torsoCol, insertCols, padLeft, dropRows, insertRows, reshape, reshapeHang };
})();
