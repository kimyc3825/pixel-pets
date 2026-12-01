// Pixel Pets 웹페이지용 묶음 파일. tools/build_web.py가 renderer/의 스크립트를 이어 붙여 만든다. 직접 고치지 않는다.
// 들어 있는 동물: cat, dog, pigeon, squirrel, rabbit, frog, hedgehog, duck, chicken
// 사용법: https://github.com/kimyc3825/pixel-pets 의 AGENTS.md

// ===== renderer/variants.js =====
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
})();;

// ===== renderer/cat.js =====
// 화면 위를 돌아다니는 픽셀 고양이. 엔진(petkit.js)을 쓰지 않는 독립 스크립트다.
// 걷기, 달리기, 와다다, 앉기(꼬리 흔들기, 하품), 잠자기, 기지개, 사냥(커서 덮치기)을 오간다. 1.2초 안에 세 번 누르면 와다다로 도망간다.
// window.__pets.cat(show, hide, toggle)로 켜고 끈다. 데스크톱은 트레이 메뉴, 웹페이지는 web.js가 부른다. 켜짐 여부와 위치는 localStorage에 남는다.
// 클릭: 그림이 칠해진 칸 위에서만 클릭을 받고 나머지는 아래(웹페이지, 데스크톱에서는 바탕화면)로 통과한다.
// 드래그하면 목덜미를 잡혀 축 늘어진 채 매달려 따라오고, 손을 빨리 움직이면 몸이 흔들린다.
// 켤 때마다 털색(COATS)과 몸 형태(보통, 먼치킨, 아기 고양이)를 골라 바꾼다. 그림은 아래 BASE_FRAMES·BASE_HANG의 글자 지도이고 글자마다 PALETTE 색 하나에 대응한다('.'은 투명).
(() => {
  if (window.__pixelPetCat) {
    return;
  }
  window.__pixelPetCat = true;

  // 페이지가 스크립트보다 먼저 window.PIXEL_PETS = { topGap, storagePrefix }를 정하면 그 값을 쓴다.
  const CFG = window.PIXEL_PETS || {};
  const STORAGE_KEY = (CFG.storagePrefix || "pixel_pets_") + "cat_v1";
  // W·H·SCALE는 털색·몸 형태(아래 VARIANTS)에 따라 켤 때마다 바뀐다. 기본 그림은 26×17칸, 한 칸 3px다.
  let W = 26;
  let H = 17;
  let SCALE = 3;
  const EDGE = 8;
  const TOP_GAP = typeof CFG.topGap === "number" ? CFG.topGap : 8;

  // o 윤곽선, b 털, h 밝은 털, s 줄무늬, d 그늘, w 흰 털, c 흰 털 그늘, e 눈, k 눈 반짝임, p 귀 안쪽과 입, n 코
  // 드래그할 때 목덜미를 잡혀 매달린 그림. 잡는 곳(목덜미)은 그림 가운데 위쪽 HANG_ANCHOR_ROW 칸이다.
  const BASE_HANG = {
    hang0: [
      "....oo....oo....",
      "...opbo..obpo...",
      "...opbboobbpo...",
      "...obbsbbsbbo...",
      "...obbbbbbbbo...",
      "...obeebbeebo...",
      "...owbbnnbbwo...",
      "....owwoowwo....",
      "..oooooooooooo..",
      ".obbbbbbbbbbbbo.",
      ".obbsbwwwwbbbbo.",
      ".obbbbwwwwbsbbo.",
      ".obbsbwwwwbbbbo.",
      ".obbbbwwwwbsbbo.",
      ".obbbbwwwwbbbbo.",
      ".owwobwwwwbobbo.",
      "..oooddbbddowwo.",
      "....oddboddooo..",
      "....oddboddo....",
      "....oddsoddo....",
      "....occbocco....",
      ".....oooboo.....",
      ".......oso......",
      "........obo.....",
      "........obo.....",
      ".......oso......",
      "........o.......",
    ],
    hang1: [
      "....oo....oo....",
      "...opbo..obpo...",
      "...opbboobbpo...",
      "...obbsbbsbbo...",
      "...obbbbbbbbo...",
      "...obeebbeebo...",
      "...owbbnnbbwo...",
      "....owwoowwo....",
      "..oooooooooooo..",
      ".obbbbbbbbbbbbo.",
      ".obbsbwwwwbbbbo.",
      ".obbbbwwwwbsbbo.",
      ".obbsbwwwwbbbbo.",
      ".obbbbwwwwbsbbo.",
      ".obbbbwwwwbbbbo.",
      ".obbobwwwwbowwo.",
      ".owwddbbbbddoo..",
      "..ooddooboddo...",
      "...oddooboddo...",
      "...oddoosocco...",
      "...occoobooo....",
      "....ooobo.......",
      "......oso.......",
      ".....obo........",
      ".....obo........",
      "......oso.......",
      ".......o........",
    ],
  };
  const HANG_ANCHOR_ROW = 1;
  let HANG_ANCHOR_Y = (HANG_ANCHOR_ROW + 0.5) * SCALE;

  const BASE_PALETTE = {
    o: "#2a1a12",
    b: "#f4a63c",
    h: "#ffc96b",
    s: "#d7792a",
    d: "#b85f1f",
    w: "#fff1d6",
    c: "#eccda5",
    e: "#1b1b1b",
    k: "#ffffff",
    p: "#ff9bb0",
    n: "#e8697f",
  };

  const BASE_FRAMES = {
    walk0: [
      "..........................",
      "..........................",
      "...o.............oo....oo.",
      "..obo...........opbo..obpo",
      ".osbo...........opbboobbpo",
      "osbo............obbsbbsbbo",
      "obbo............obkebbkebo",
      "obso..ooooooooooobeebbeebo",
      ".obboohhshhshhshowbbnnbbwo",
      "..obbbbssbssbssbbowwoowwo.",
      "...obbbbbbbbbbbbbboooooo..",
      "...obbbbbbbbbbwwwwwbo.....",
      "....obddddddwwwwwwbo......",
      "...obbooddoooddoobbo......",
      "...obbooddo.oddoobbo......",
      "...owwoocco.occoowwo......",
      "....oo..oo...oo..oo.......",
    ],
    walk1: [
      "..........................",
      ".o...............oo....oo.",
      "obo.............opbo..obpo",
      "osso............opbboobbpo",
      "osbo............obbsbbsbbo",
      "obbo............obkebbkebo",
      "obso..ooooooooooobeebbeebo",
      ".obboohhshhshhshowbbnnbbwo",
      "..obbbbssbssbssbbowwoowwo.",
      "...obbbbbbbbbbbbbboooooo..",
      "...obbbbbbbbbbwwwwwbo.....",
      "....obddddddwwwwwwbo......",
      ".....obbdoooooodbbo.......",
      ".....obbdo....odbbo.......",
      ".....obbdo....odbbo.......",
      ".....owwco....ocwwo.......",
      "......ooo......ooo........",
    ],
    walk2: [
      "..........................",
      "..........................",
      "...o.............oo....oo.",
      "..obo...........opbo..obpo",
      ".osbo...........opbboobbpo",
      "osbo............obbsbbsbbo",
      "obbo............obkebbkebo",
      "obso..ooooooooooobeebbeebo",
      ".obboohhshhshhshowbbnnbbwo",
      "..obbbbssbssbssbbowwoowwo.",
      "...obbbbbbbbbbbbbboooooo..",
      "...obbbbbbbbbbwwwwwbo.....",
      "....obddddddwwwwwwbo......",
      "...oddoobbooobbooddo......",
      "...oddoobbo.obbooddo......",
      "...occoowwo.owwoocco......",
      "....oo..oo...oo..oo.......",
    ],
    walk3: [
      "..........................",
      ".o...............oo....oo.",
      "obo.............opbo..obpo",
      "osso............opbboobbpo",
      "osbo............obbsbbsbbo",
      "obbo............obkebbkebo",
      "obso..ooooooooooobeebbeebo",
      ".obboohhshhshhshowbbnnbbwo",
      "..obbbbssbssbssbbowwoowwo.",
      "...obbbbbbbbbbbbbboooooo..",
      "...obbbbbbbbbbwwwwwbo.....",
      "....obddddddwwwwwwbo......",
      ".....odbboooooobbdo.......",
      ".....odbbo....obbdo.......",
      ".....odbbo....obbdo.......",
      ".....ocwwo....owwco.......",
      "......ooo......ooo........",
    ],
    sit: [
      "............oo....oo......",
      "...........opbo..obpo.....",
      "...........opbboobbpo.....",
      "...........obbsbbsbbo.....",
      "...........obkebbkebo.....",
      "...........obeebbeebo.....",
      "...........owbbnnbbwo.....",
      "............owwoowwo......",
      "............oooooooo......",
      "...........ohhhwwwwbo.....",
      "..........obbbbbwwbbo.....",
      "...o.....obsbbbowwbbo.....",
      "..obo...obsbsbbowwbbo.....",
      ".obbooooobsbbbbowwcbo.....",
      ".obosbbsbbbsbbbobbcbo.....",
      "..obsbbsbbbbbbbbwwwbo.....",
      "...ooooooooooooooooo......",
    ],
    blink: [
      "............oo....oo......",
      "...........opbo..obpo.....",
      "...........opbboobbpo.....",
      "...........obbsbbsbbo.....",
      "...........obbbbbbbbo.....",
      "...........oboobboobo.....",
      "...........owbbnnbbwo.....",
      "............owwoowwo......",
      "............oooooooo......",
      "...........ohhhwwwwbo.....",
      "..........obbbbbwwbbo.....",
      "...o.....obsbbbowwbbo.....",
      "..obo...obsbsbbowwbbo.....",
      ".obbooooobsbbbbowwcbo.....",
      ".obosbbsbbbsbbbobbcbo.....",
      "..obsbbsbbbbbbbbwwwbo.....",
      "...ooooooooooooooooo......",
    ],
    happy: [
      "............oo....oo......",
      "...........opbo..obpo.....",
      "...........opbboobbpo.....",
      "...........obbsbbsbbo.....",
      "...........obobbbbobo.....",
      "...........oobobboboo.....",
      "...........owbbnnbbwo.....",
      "............owoppowo......",
      "............oooooooo......",
      "...........ohhhwwwwbo.....",
      ".....o....obbbbbwwbbo.....",
      "....obo..obsbbbowwbbo.....",
      "...osbo.obsbsbbowwbbo.....",
      "...osbooobsbbbbowwcbo.....",
      "...osobsbbbsbbbobbcbo.....",
      "....obbsbbbbbbbbwwwbo.....",
      ".....ooooooooooooooo......",
    ],
    sleep0: [
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "...............oo....oo...",
      ".....oooooooooopbo..obpo..",
      "...oohshhshhshopbboobbpo..",
      "..obbssbssbssbobbsbbsbbo..",
      ".obbbbbbbbbbbbobbbbbbbbo..",
      ".obdddddddddddoboobboobo..",
      ".obbooooooooooowbbnnbbwo..",
      ".obobbbsbbsbbsbowwoowwo...",
      "..oobbbsbbsbbsbboooooo....",
      "...oooooooooooooo.........",
    ],
    sleep1: [
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "...............oo....oo...",
      "....ooooooooooopbo..obpo..",
      "...obhshhshhshopbboobbpo..",
      "..obbssbssbssbobbsbbsbbo..",
      ".obbbbbbbbbbbbobbbbbbbbo..",
      ".obdddddddddddoboobboobo..",
      ".obbooooooooooowbbnnbbwo..",
      ".obobbbsbbsbbsbowwoowwo...",
      "..oobbbsbbsbbsbboooooo....",
      "...oooooooooooooo.........",
    ],
    run0: [
      "..........................",
      ".................oo....oo.",
      "................opbo..obpo",
      "................opbboobbpo",
      "................obbsbbsbbo",
      "oo..............obkebbkebo",
      "sboo.oooooooooooobeebbeebo",
      "oosbohhshhshhshhowbbnnbbwo",
      "..oobbssbssbssbssowwoowwo.",
      "...obbbbbbbbbbbbbboooooo..",
      "....odddddddddwwwwwwo.....",
      "...oobbdoooooooooodbbo....",
      "..obbbdo..........odbbo...",
      ".obbcoo............oobbo..",
      "owwoo................owwo.",
      ".oo...................oo..",
      "..........................",
    ],
    run1: [
      "..........................",
      "..........................",
      "................oo....oo..",
      "..o............opbo..obpo.",
      ".obo...........opbboobbpo.",
      ".oso..oooooooooobbsbbsbbo.",
      "..oboohhshhshhsobkebbkebo.",
      "..osoobssbssbssobeebbeebo.",
      "...obbbbbbbbbbbowbbnnbbwo.",
      "....obbbbbbbbbbbowwoowwo..",
      ".....oddddddwwwwwoooooo...",
      ".....obbddooooobbdo.......",
      "......obbddo.obbddo.......",
      "......obboddoobbdo........",
      ".......obbccobbcco........",
      ".......owwooowwoo.........",
      "........oo...oo...........",
    ],
    run2: [
      "..........................",
      "..........................",
      "..........................",
      ".................oo....oo.",
      "................opbo..obpo",
      "................opbboobbpo",
      "................obbsbbsbbo",
      "..ooo.ooooooooooobkebbkebo",
      ".obsbohhshhshhshobeebbeebo",
      "osooobbssbssbssbowbbnnbbwo",
      ".o..obbbbbbbbbbbbowwoowwo.",
      "...oobddddddddwwwwoooooo..",
      "..obbbddooooooooobbddo....",
      ".owwccoo........obbddo....",
      "..oooo..........obbddo....",
      "................owwcco....",
      ".................oooo.....",
    ],
    run3: [
      "..........................",
      "..........................",
      ".................oo....oo.",
      "................opbo..obpo",
      "................opbboobbpo",
      ".o..............obbsbbsbbo",
      "osoo............obkebbkebo",
      ".obso.ooooooooooobeebbeebo",
      "..oobohhshhshhshowbbnnbbwo",
      "....obbssbssbssbsowwoowwo.",
      "....obbbbbbbbbbbbboooooo..",
      ".....oddddddddwwwwwwbboo..",
      ".....obbddoooooooooocbwwo.",
      ".....obbddo.........oooo..",
      ".....obbddo...............",
      ".....owwcco...............",
      "......oooo................",
    ],
    sitTail1: [
      "............oo....oo......",
      "...........opbo..obpo.....",
      "...........opbboobbpo.....",
      "...........obbsbbsbbo.....",
      "...........obkebbkebo.....",
      "...........obeebbeebo.....",
      "...........owbbnnbbwo.....",
      "............owwoowwo......",
      "............oooooooo......",
      "...........ohhhwwwwbo.....",
      "..........obbbbbwwbbo.....",
      ".........obsbbbowwbbo.....",
      "........obsbsbbowwbbo.....",
      "oo..ooooobsbbbbowwcbo.....",
      "bboosbbsbbbsbbbobbcbo.....",
      "obbbsbbsbbbbbbbbwwwbo.....",
      ".ooooooooooooooooooo......",
    ],
    sitTail2: [
      "............oo....oo......",
      "...........opbo..obpo.....",
      "...........opbboobbpo.....",
      "...........obbsbbsbbo.....",
      "...........obkebbkebo.....",
      "...........obeebbeebo.....",
      "...........owbbnnbbwo.....",
      "............owwoowwo......",
      "............oooooooo......",
      "..o........ohhhwwwwbo.....",
      ".obo......obbbbbwwbbo.....",
      "obo......obsbbbowwbbo.....",
      "obo.....obsbsbbowwbbo.....",
      "obboooooobsbbbbowwcbo.....",
      ".obosbbsbbbsbbbobbcbo.....",
      "..obsbbsbbbbbbbbwwwbo.....",
      "...ooooooooooooooooo......",
    ],
    yawn0: [
      "............oo....oo......",
      "...........opbo..obpo.....",
      "...........opbboobbpo.....",
      "...........obbsbbsbbo.....",
      "...........obbbbbbbbo.....",
      "...........oboobboobo.....",
      "...........owbbnnbbwo.....",
      "............owoppowo......",
      "............oooooooo......",
      "...........ohhhwwwwbo.....",
      "..........obbbbbwwbbo.....",
      "...o.....obsbbbowwbbo.....",
      "..obo...obsbsbbowwbbo.....",
      ".obbooooobsbbbbowwcbo.....",
      ".obosbbsbbbsbbbobbcbo.....",
      "..obsbbsbbbbbbbbwwwbo.....",
      "...ooooooooooooooooo......",
    ],
    yawn1: [
      "............oo....oo......",
      "...........opbo..obpo.....",
      "...........opbboobbpo.....",
      "...........obbsbbsbbo.....",
      "...........obbbbbbbbo.....",
      "...........oooobboooo.....",
      "...........owoppppowo.....",
      "............owppppwo......",
      "............oooooooo......",
      "...........ohhhwwwwbo.....",
      "..........obbbbbwwbbo.....",
      "...o.....obsbbbowwbbo.....",
      "..obo...obsbsbbowwbbo.....",
      ".obbooooobsbbbbowwcbo.....",
      ".obosbbsbbbsbbbobbcbo.....",
      "..obsbbsbbbbbbbbwwwbo.....",
      "...ooooooooooooooooo......",
    ],
    stretch: [
      "..obso....................",
      "..oso.....................",
      ".obo......................",
      ".osoooooo.................",
      "..obbbbbboo...............",
      "..obbhhbbbboo.............",
      "..obbbshhbbbboo.oo....oo..",
      "..obbbsbbhhbbbbopbo..obpo.",
      "...obbbbbsbhbbbopbboobbpo.",
      "....obbbbsbbsbbobbsbbsbbo.",
      "...obbobbbbbsbbobbbbbbbbo.",
      "...obboddobbbbboboobboobo.",
      "...obboddoooobbowbbnnbbwo.",
      "....obbddo.oooooowwoowwo..",
      "....obbddooddddddoooooo...",
      "....owwccoobbbbbbbbbwwo...",
      ".....oooo..ooooooooooo....",
    ],
    crouch0: [
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      ".................oo....oo.",
      "................opbo..obpo",
      "................opbboobbpo",
      "................obbsbbsbbo",
      "......ooooooooooobkebbkebo",
      "o...oohhshhshhshobeebbeebo",
      "sooobbbbsbbsbbsbowbbnnbbwo",
      "obsbbbbbbbbbbbbbbowwoowwo.",
      ".ooobbbbbbbbbbbbbboooooo..",
      "....obddddddddddboddo.....",
      "....owwoccoooooowwcco.....",
      ".....oo.oo......oooo......",
    ],
    crouch1: [
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      ".................oo....oo.",
      "................opbo..obpo",
      "................opbboobbpo",
      ".o..ooooo.......obbsbbsbbo",
      "osoobbbbboooooooobkebbkebo",
      "oboobbhhshhshhshobeebbeebo",
      ".osbbbbbsbbsbbsbowbbnnbbwo",
      "..oobbbbbbbbbbbbbowwoowwo.",
      "...obbbbbbbbbbbbbboooooo..",
      "....obddddddddddboddo.....",
      "....owwoccoooooowwcco.....",
      ".....oo.oo......oooo......",
    ],
  };


  // 털색과 몸 형태를 따로 골라 합친다. palette는 BASE_PALETTE에서 바꿀 글자만.
  const COATS = [
    { name: "치즈 태비", weight: 3 },
    {
      name: "고등어 태비",
      weight: 3,
      palette: { b: "#9a8f7e", h: "#bcb2a2", s: "#3f3a33", d: "#6e6558", w: "#f1ece3", c: "#d4cdc1" },
    },
    {
      name: "턱시도",
      weight: 2,
      palette: { b: "#2b2a2e", h: "#3e3c43", s: "#2b2a2e", d: "#1e1d21", w: "#fafafa", c: "#dcdcdc", e: "#c8d84a" },
    },
    {
      name: "올블랙",
      weight: 1.5,
      palette: {
        o: "#141316",
        b: "#2b2a2e",
        h: "#3e3c43",
        s: "#2b2a2e",
        d: "#1e1d21",
        w: "#3e3c43",
        c: "#323036",
        e: "#e0c64a",
        p: "#a86a7a",
      },
    },
    {
      name: "러시안 블루",
      weight: 1.5,
      palette: { b: "#7d8a9c", h: "#9aa6b6", s: "#74808f", d: "#5e6a7a", w: "#b6c0cc", c: "#9aa5b2", e: "#4fae55" },
    },
    {
      name: "흰 고양이",
      weight: 1.5,
      palette: { o: "#5a4f4a", b: "#f6f3ee", h: "#ffffff", s: "#e6e0d6", d: "#d6cfc4", w: "#ffffff", c: "#e8e2d8", e: "#4a8fd8" },
    },
    {
      name: "크림 태비",
      weight: 1.5,
      palette: { b: "#f2d2a0", h: "#fbe4bf", s: "#ddb27a", d: "#c9985e" },
    },
  ];
  const BODIES = [
    { label: (coat) => coat, weight: 7 },
    { label: (coat) => `${coat} 먼치킨`, weight: 1.5, shortLegs: 2 },
    { label: (coat) => `아기 ${coat}`, weight: 1.5, scale: 2 },
  ];
  const VARIANTS = [];
  COATS.forEach((coat) => {
    BODIES.forEach((body) => {
      VARIANTS.push({
        name: body.label(coat.name),
        weight: coat.weight * body.weight,
        palette: coat.palette,
        shortLegs: body.shortLegs,
        scale: body.scale,
      });
    });
  });
  // 발 바로 위를 지워 다리를 줄이는 그림(서 있거나 앉은 그림). 나머지(잠자는 그림)는 맨 위 빈 행을 지운다.
  const RESHAPE = {
    stretch: () => false,
    legs: (name) => /^(walk|run|sit|blink|happy|yawn|stretch|crouch)/.test(name),
    colRange: [7, 13],
    keepRows: 2,
  };

  let variant = VARIANTS[0];
  let PALETTE = BASE_PALETTE;
  let FRAMES = BASE_FRAMES;
  let HANG = BASE_HANG;
  let ALL_FRAMES = Object.assign({}, FRAMES, HANG);
  // 고양이 머리(눈) 위치(px). 그림이 오른쪽을 볼 때 기준이고, 왼쪽을 보면 캔버스를 뒤집으므로 좌우를 바꿔 계산한다.
  let HEAD_X = 21 * SCALE;
  let HEAD_Y = 9 * SCALE;

  const applyVariant = (v) => {
    const V = window.PixelPetVariants;
    variant = v;
    PALETTE = Object.assign({}, BASE_PALETTE, v.palette || {});
    FRAMES = V ? V.reshape(BASE_FRAMES, v, RESHAPE) : BASE_FRAMES;
    HANG = V ? V.reshapeHang(BASE_HANG, v) : BASE_HANG;
    ALL_FRAMES = Object.assign({}, FRAMES, HANG);
    W = FRAMES.walk0[0].length;
    H = FRAMES.walk0.length;
    SCALE = v.scale || 3;
    HANG_ANCHOR_Y = (HANG_ANCHOR_ROW + 0.5) * SCALE;
    HEAD_X = 21 * SCALE;
    HEAD_Y = 9 * SCALE;
    Object.keys(sprites).forEach((name) => delete sprites[name]);
  };
  window.__petArt = window.__petArt || {};
  window.__petArt.cat = { BASE_FRAMES, BASE_HANG, BASE_PALETTE, VARIANTS, RESHAPE };

  const style = document.createElement("style");
  style.textContent = `
.pixel-pet-cat {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 5500;
  pointer-events: none;
  transition: opacity 0.6s;
  will-change: transform;
}
.pixel-pet-cat canvas {
  position: absolute;
  left: 0;
  top: 0;
  display: block;
  image-rendering: pixelated;
  pointer-events: none;
  cursor: grab;
  touch-action: none;
}
.pixel-pet-cat-bubble {
  position: absolute;
  left: 50%;
  bottom: 100%;
  transform: translateX(-50%);
  padding: 2px 7px;
  border: 1px solid #3b2417;
  border-radius: 8px;
  background: #fffaf0;
  color: #3b2417;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
  opacity: 0;
  transition: opacity 0.2s;
}
.pixel-pet-cat-bubble.is-shown {
  opacity: 1;
}
.pixel-pet-cat-dust {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 5499;
  width: 6px;
  height: 6px;
  background: #e6d6bb;
  pointer-events: none;
  animation: pixel-pet-cat-dust 0.5s ease-out forwards;
}
@keyframes pixel-pet-cat-dust {
  from { opacity: 0.85; transform: translate(var(--dust-x), var(--dust-y)) scale(1); }
  to { opacity: 0; transform: translate(calc(var(--dust-x) + var(--dust-dx)), calc(var(--dust-y) - 8px)) scale(2.2); }
}
`;
  document.head.appendChild(style);

  const readState = () => {
    try {
      return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null") || {};
    } catch (error) {
      return {};
    }
  };
  const writeState = (state) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      // 사생활 보호 창처럼 저장소를 못 쓰면 이번 화면에서만 고양이가 산다.
    }
  };

  const sprites = {};
  const buildSprites = () => {
    Object.keys(ALL_FRAMES).forEach((name) => {
      const rows = ALL_FRAMES[name];
      const sprite = document.createElement("canvas");
      sprite.width = rows[0].length;
      sprite.height = rows.length;
      const sctx = sprite.getContext("2d");
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x += 1) {
          const color = PALETTE[row[x]];
          if (color) {
            sctx.fillStyle = color;
            sctx.fillRect(x, y, 1, 1);
          }
        }
      });
      sprites[name] = sprite;
    });
  };

  const reducedMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  // 달리기는 앞발 착지 → 모으기 → 뒷발 박차기 → 공중에서 뻗기 순서로 돈다.
  // zoom은 고양이가 갑자기 미친 듯이 뛰어다니는 "와다다"다. 같은 달리기 그림을 더 빠르게 돌린다.
  const GAITS = {
    walk: { speed: 55, frameMs: 140, cycle: ["walk0", "walk1", "walk2", "walk3"], dustMs: 0 },
    run: { speed: 150, frameMs: 85, cycle: ["run2", "run1", "run3", "run0"], dustMs: 170 },
    zoom: { speed: 340, frameMs: 55, cycle: ["run2", "run1", "run3", "run0"], dustMs: 45 },
  };
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (items) => items[Math.floor(Math.random() * items.length)];

  let root = null;
  let canvas = null;
  let ctx = null;
  let bubble = null;
  let rafId = 0;
  let last = 0;
  let x = 0;
  let y = 0;
  let tx = 0;
  let ty = 0;
  let dir = 1;
  let mode = "off";
  let modeUntil = 0;
  let shownFrame = "";
  let bubbleUntil = 0;
  let mouse = null;
  let happyUntil = 0;
  let gait = "walk";
  let zoomLegs = 0;
  let nextDust = 0;
  let pokes = [];
  let press = null;
  let drag = null;
  let suppressClickUntil = 0;
  let shownSize = "";
  let shownTransform = null;
  let shownPointer = "";
  let plan = "";
  let pounce = null;

  const bounds = () => ({
    minX: EDGE,
    minY: TOP_GAP,
    maxX: Math.max(EDGE, window.innerWidth - W * SCALE - EDGE),
    maxY: Math.max(TOP_GAP, window.innerHeight - H * SCALE - EDGE),
  });
  const clamp = () => {
    const b = bounds();
    x = Math.min(b.maxX, Math.max(b.minX, x));
    y = Math.min(b.maxY, Math.max(b.minY, y));
  };

  const say = (text, ms) => {
    if (!bubble) return;
    bubble.textContent = text;
    bubble.classList.add("is-shown");
    bubbleUntil = performance.now() + ms;
  };

  const setMode = (next, ms) => {
    mode = next;
    modeUntil = performance.now() + (ms || 0);
  };

  const moveTo = (px, py, nextGait) => {
    tx = px;
    ty = py;
    const b = bounds();
    tx = Math.min(b.maxX, Math.max(b.minX, tx));
    ty = Math.min(b.maxY, Math.max(b.minY, ty));
    gait = nextGait;
    setMode("move");
  };

  const randomSpot = () => {
    const b = bounds();
    return [rand(b.minX, b.maxX), rand(b.minY, b.maxY)];
  };

  // 와다다 한 구간은 화면 반대편 쪽으로 멀리 뛴다. 가까운 곳을 고르면 순간 이동처럼 보인다.
  const zoomSpot = () => {
    const b = bounds();
    const goRight = x < (b.minX + b.maxX) / 2;
    const px = goRight ? rand((b.minX + b.maxX) / 2, b.maxX) : rand(b.minX, (b.minX + b.maxX) / 2);
    return [px, rand(b.minY, b.maxY)];
  };

  const startZoomies = () => {
    zoomLegs = 2 + Math.floor(Math.random() * 3);
    say("!", 500);
    setMode("alert", 380);
  };

  const faceMouse = () => {
    if (mouse) dir = mouse.x >= x + (W * SCALE) / 2 ? 1 : -1;
  };
  const headOffsetX = () => (dir > 0 ? HEAD_X : W * SCALE - HEAD_X);

  const startHunt = () => {
    const side = mouse.x >= x + (W * SCALE) / 2 ? 1 : -1;
    dir = side;
    plan = "hunt";
    moveTo(mouse.x - headOffsetX() - side * 120, mouse.y - HEAD_Y, "walk");
  };

  const startPounce = () => {
    faceMouse();
    if (!mouse || Math.hypot(mouse.x - (x + headOffsetX()), mouse.y - (y + HEAD_Y)) > 400) {
      say("…?", 1200);
      setMode("sit", rand(2000, 3500));
      return;
    }
    const b = bounds();
    const toX = Math.min(b.maxX, Math.max(b.minX, mouse.x - headOffsetX()));
    const toY = Math.min(b.maxY, Math.max(b.minY, mouse.y - HEAD_Y));
    const dist = Math.hypot(toX - x, toY - y);
    pounce = {
      fromX: x,
      fromY: y,
      toX,
      toY,
      start: performance.now(),
      ms: Math.min(600, Math.max(260, dist * 1.6)),
      lift: Math.min(50, 14 + dist * 0.3),
    };
    setMode("pounce");
  };

  const startStretch = () => {
    setMode("stretch", 1600);
  };

  const chooseNext = () => {
    const roll = Math.random();
    if (reducedMotion) {
      if (roll < 0.1) setMode("yawn", 1400);
      else if (roll < 0.75) setMode("sit", rand(3000, 7000));
      else setMode("sleep", rand(10000, 25000));
      return;
    }
    const mouseDist = mouse ? Math.hypot(mouse.x - x, mouse.y - y) : 0;
    if (roll < 0.06) {
      startZoomies();
    } else if (roll < 0.16 && mouse && mouseDist > 160 && mouseDist < 900) {
      startHunt();
    } else if (roll < 0.2) {
      startStretch();
    } else if (roll < 0.24) {
      setMode("yawn", 1400);
    } else if (roll < 0.4) {
      moveTo(...randomSpot(), "walk");
    } else if (roll < 0.5) {
      moveTo(...randomSpot(), "run");
    } else if (roll < 0.62 && mouse) {
      const far = Math.hypot(mouse.x - x, mouse.y - y) > 300;
      moveTo(mouse.x - (W * SCALE) / 2, mouse.y - H * SCALE, far ? "run" : "walk");
    } else if (roll < 0.86) {
      setMode("sit", rand(3000, 7000));
    } else {
      setMode("sleep", rand(10000, 25000));
    }
  };

  const arrive = () => {
    if (plan === "hunt") {
      plan = "";
      faceMouse();
      setMode("crouch", rand(1300, 2300));
      return;
    }
    if (gait === "zoom" && zoomLegs > 0) {
      zoomLegs -= 1;
      moveTo(...zoomSpot(), "zoom");
      return;
    }
    if (gait === "zoom") {
      gait = "walk";
      say(pick(["…", "(시치미)", "냥?"]), 1600);
      setMode("sit", rand(2500, 4000));
      return;
    }
    chooseNext();
  };

  const kickDust = (now) => {
    const spec = GAITS[gait];
    if (!spec.dustMs || now < nextDust) return;
    nextDust = now + spec.dustMs;
    const dust = document.createElement("div");
    dust.className = "pixel-pet-cat-dust";
    const backX = dir > 0 ? x + 3 * SCALE : x + (W - 5) * SCALE;
    dust.style.setProperty("--dust-x", `${Math.round(backX + rand(-4, 4))}px`);
    dust.style.setProperty("--dust-y", `${Math.round(y + (H - 3) * SCALE + rand(-3, 2))}px`);
    dust.style.setProperty("--dust-dx", `${dir > 0 ? -10 : 10}px`);
    document.body.appendChild(dust);
    window.setTimeout(() => dust.remove(), 600);
  };

  const draw = (frame) => {
    const sprite = sprites[frame];
    const hanging = !!HANG[frame];
    if (frame !== shownFrame) {
      const size = `${sprite.width}x${sprite.height}`;
      if (size !== shownSize) {
        // 매달린 그림은 세로로 길다. 캔버스 크기를 바꾸고 고양이 칸 가운데에 맞춘다.
        canvas.width = sprite.width;
        canvas.height = sprite.height;
        canvas.style.width = `${sprite.width * SCALE}px`;
        canvas.style.height = `${sprite.height * SCALE}px`;
        canvas.style.left = `${((W - sprite.width) * SCALE) / 2}px`;
        shownSize = size;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(sprite, 0, 0);
      shownFrame = frame;
    }
    // 그림은 오른쪽을 보고 있다. 왼쪽으로 갈 때는 캔버스만 뒤집어 말풍선 글자는 그대로 둔다.
    const flip = dir < 0 && !hanging ? "scaleX(-1)" : "";
    const swing = hanging && drag ? `rotate(${drag.angle.toFixed(1)}deg)` : "";
    const transform = `${swing} ${flip}`.trim();
    if (transform !== shownTransform) {
      canvas.style.transform = transform;
      shownTransform = transform;
    }
    root.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  };

  // 마우스가 그림이 칠해진 칸(주변 1칸 포함) 위에 있는지 본다. 좌우 반전을 반영한다.
  const opaqueAt = (cx, cy) => {
    const rows = FRAMES[shownFrame];
    if (!rows) return false;
    let gx = Math.floor((cx - x) / SCALE);
    const gy = Math.floor((cy - y) / SCALE);
    if (dir < 0) gx = W - 1 - gx;
    for (let oy = -1; oy <= 1; oy += 1) {
      const row = rows[gy + oy];
      if (!row) continue;
      for (let ox = -1; ox <= 1; ox += 1) {
        const c = row[gx + ox];
        if (c && c !== ".") return true;
      }
    }
    return false;
  };


  // 데스크톱 오버레이: 마우스가 이 동물(또는 공) 위에 있는지 호스트에 알린다. 호스트가 창의 클릭 통과를 켜고 끈다.
  const reportCatHover = (on) => {
    if (window.__petsHover) window.__petsHover("cat", !!on);
  };
  const hoverExtra = () => false;

  const updateHover = () => {
    const on = !!(press || drag || (mouse && mode !== "leave" && opaqueAt(mouse.x, mouse.y)));
    const value = on ? "auto" : "none";
    if (value !== shownPointer) {
      canvas.style.pointerEvents = value;
      shownPointer = value;
    }
    reportCatHover(on || hoverExtra());
  };

  const step = (now) => {
    rafId = window.requestAnimationFrame(step);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    let frame = "sit";
    if (mode === "move") {
      const spec = GAITS[gait];
      const dx = tx - x;
      const dy = ty - y;
      const dist = Math.hypot(dx, dy);
      if (dist < 2) {
        arrive();
      } else {
        const move = Math.min(dist, spec.speed * dt);
        x += (dx / dist) * move;
        y += (dy / dist) * move;
        if (Math.abs(dx) > 1) dir = dx > 0 ? 1 : -1;
        frame = spec.cycle[Math.floor(now / spec.frameMs) % spec.cycle.length];
        kickDust(now);
      }
    } else if (mode === "alert") {
      frame = "sit";
      if (now > modeUntil) moveTo(...zoomSpot(), "zoom");
    } else if (mode === "sit") {
      const swish = now % 5600;
      if (now < happyUntil) frame = "happy";
      else if (swish < 1200) frame = ["sitTail1", "sit", "sitTail2", "sit"][Math.floor(swish / 200) % 4];
      else frame = now % 3400 < 170 ? "blink" : "sit";
      if (now > modeUntil) chooseNext();
    } else if (mode === "stretch") {
      frame = "stretch";
      if (now > modeUntil) setMode("yawn", 1400);
    } else if (mode === "yawn") {
      const left = modeUntil - now;
      frame = left > 1150 || left < 300 ? "yawn0" : "yawn1";
      if (now > modeUntil) setMode("sit", rand(2000, 4000));
    } else if (mode === "crouch") {
      faceMouse();
      // 덮치기 직전 0.7초 동안 엉덩이를 씰룩인다.
      frame = modeUntil - now < 700 && Math.floor(now / 110) % 2 ? "crouch1" : "crouch0";
      if (now > modeUntil) startPounce();
    } else if (mode === "pounce") {
      const t = Math.min(1, (now - pounce.start) / pounce.ms);
      x = pounce.fromX + (pounce.toX - pounce.fromX) * t;
      y = pounce.fromY + (pounce.toY - pounce.fromY) * t - Math.sin(Math.PI * t) * pounce.lift;
      frame = t < 0.2 ? "run3" : t < 0.85 ? "run0" : "run2";
      if (t >= 1) setMode("land", 260);
    } else if (mode === "land") {
      frame = "crouch0";
      if (now > modeUntil) {
        say(pick(["잡았다!", "냥!", "♥", "냠"]), 1600);
        happyUntil = now + 1600;
        setMode("sit", rand(2500, 4000));
      }
    } else if (mode === "sleep") {
      frame = Math.floor(now / 1400) % 2 ? "sleep1" : "sleep0";
      const z = ["z", "zZ", "zZz"][Math.floor(now / 700) % 3];
      if (bubble.textContent !== z || now > bubbleUntil) say(z, 800);
      if (now > modeUntil) {
        bubble.classList.remove("is-shown");
        bubbleUntil = 0;
        startStretch();
      }
    } else if (mode === "drag") {
      const px = mouse ? mouse.x : x + (W * SCALE) / 2;
      const py = mouse ? mouse.y : y + HANG_ANCHOR_Y;
      const vx = dt > 0 ? (px - drag.lastX) / dt : 0;
      drag.lastX = px;
      drag.vx += (vx - drag.vx) * 0.3;
      // 손을 빨리 옮기면 몸이 반대쪽으로 쏠렸다가 흔들리며 제자리로 돌아온다(감쇠 진자).
      const target = Math.max(-40, Math.min(40, -drag.vx * 0.06));
      drag.omega += ((target - drag.angle) * 90 - drag.omega * 5) * dt;
      drag.angle = Math.max(-60, Math.min(60, drag.angle + drag.omega * dt));
      x = px - (W * SCALE) / 2;
      y = py - HANG_ANCHOR_Y;
      const legMs = Math.abs(drag.omega) > 60 ? 170 : 900;
      frame = Math.floor(now / legMs) % 2 ? "hang1" : "hang0";
    } else if (mode === "drop") {
      frame = "crouch0";
      if (now > modeUntil) {
        if (!reducedMotion && Math.random() < 0.35) {
          startZoomies();
        } else {
          say(pick(["냥", "흥", "(시치미)", "(털 고르기)"]), 1500);
          setMode("sit", rand(2500, 4000));
        }
      }
    } else if (mode === "leave") {
      frame = "sit";
    }
    if (bubbleUntil && now > bubbleUntil) {
      bubble.classList.remove("is-shown");
      bubbleUntil = 0;
    }
    draw(frame);
    updateHover();
  };

  const spawn = (state, fromRect) => {
    if (root) return;
    applyVariant(window.PixelPetVariants ? window.PixelPetVariants.choose("cat", VARIANTS, state.variant) : VARIANTS[0]);
    buildSprites();
    root = document.createElement("div");
    root.className = "pixel-pet-cat";
    root.style.width = `${W * SCALE}px`;
    root.style.height = `${H * SCALE}px`;
    root.setAttribute("aria-hidden", "true");
    canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    canvas.style.transformOrigin = `50% ${HANG_ANCHOR_Y}px`;
    ctx = canvas.getContext("2d");
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onCancel);
    canvas.addEventListener("lostpointercapture", onCancel);
    bubble = document.createElement("span");
    bubble.className = "pixel-pet-cat-bubble";
    root.appendChild(bubble);
    root.appendChild(canvas);
    document.body.appendChild(root);
    if (fromRect) {
      x = fromRect.left + fromRect.width / 2 - (W * SCALE) / 2;
      y = fromRect.top - H * SCALE;
    } else {
      x = Number(state.x);
      y = Number(state.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        x = window.innerWidth / 2;
        y = window.innerHeight / 2;
      }
    }
    dir = state.dir === -1 ? -1 : 1;
    clamp();
    shownFrame = "";
    shownSize = "";
    shownTransform = null;
    shownPointer = "";
    press = null;
    drag = null;
    last = 0;
    gait = "walk";
    zoomLegs = 0;
    plan = "";
    if (fromRect) {
      setMode("sit", 1200);
      say("냥!", 1200);
    } else {
      chooseNext();
    }
    rafId = window.requestAnimationFrame(step);
  };

  const despawn = () => {
    if (!root) return;
    setMode("leave");
    say("안녕", 900);
    const leaving = root;
    window.setTimeout(() => {
      leaving.style.opacity = "0";
    }, 500);
    window.setTimeout(() => {
      window.cancelAnimationFrame(rafId);
      leaving.remove();
      reportCatHover(false);
      if (root === leaving) {
        root = null;
        mode = "off";
      }
    }, 1200);
  };

  const saveState = () => {
    if (root && mode !== "leave") {
      writeState({ on: true, x: Math.round(x), y: Math.round(y), dir, variant: variant.name });
    }
  };

  const startDrag = () => {
    drag = { angle: 0, omega: 0, vx: 0, lastX: mouse ? mouse.x : x + (W * SCALE) / 2 };
    plan = "";
    pokes = [];
    happyUntil = 0;
    zoomLegs = 0;
    gait = "walk";
    setMode("drag");
    say(pick(["냐…", "(축)", "냥?!", "…"]), 1400);
    canvas.style.cursor = "grabbing";
  };

  const endDrag = () => {
    // 매달린 그림의 발끝 높이에 내려선다.
    y += (HANG.hang0.length - H) * SCALE;
    drag = null;
    canvas.style.cursor = "";
    clamp();
    setMode("drop", 280);
  };

  // 누른 채 5px 넘게 움직이면 드래그, 그 전에 떼면 클릭(tap)으로 본다.
  // 포인터 캡처를 잡아 두므로 손을 뗄 때 마우스가 버튼 위에 있어도 그 버튼은 눌리지 않는다.
  const onDown = (event) => {
    if (event.button !== 0 || !root || mode === "leave") return;
    event.preventDefault();
    event.stopPropagation();
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch (error) {
      // 캡처를 못 잡아도 드래그는 캔버스 위에서 계속된다.
    }
    press = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };

  const onMove = (event) => {
    if (!press || event.pointerId !== press.id) return;
    mouse = { x: event.clientX, y: event.clientY };
    if (!drag && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) startDrag();
  };

  const onUp = (event) => {
    if (!press || event.pointerId !== press.id) return;
    event.preventDefault();
    event.stopPropagation();
    press = null;
    suppressClickUntil = performance.now() + 400;
    try {
      canvas.releasePointerCapture(event.pointerId);
    } catch (error) {
      // 이미 풀렸으면 그대로 둔다.
    }
    if (drag) endDrag();
    else tap(event);
  };

  const onCancel = () => {
    press = null;
    if (drag) endDrag();
  };

  const onClickCapture = (event) => {
    // 고양이를 누르거나 놓은 직후의 click이 뒤 화면 요소로 가지 않게 한 번 더 막는다.
    if (performance.now() < suppressClickUntil) {
      suppressClickUntil = 0;
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const tap = (event) => {
    const now = performance.now();
    pokes = pokes.filter((t) => now - t < 1200).concat(now);
    plan = "";
    if (pokes.length >= 3 && !reducedMotion) {
      // 1.2초 안에 세 번 찌르면 와다다로 도망간다.
      pokes = [];
      happyUntil = 0;
      startZoomies();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    dir = event.clientX >= rect.left + rect.width / 2 ? 1 : -1;
    if (mode === "sleep") {
      say("…냥?", 1500);
    } else {
      say(pick(["냥", "냐앙", "냥냥", "♥", "그르릉"]), 1500);
      happyUntil = performance.now() + 1500;
    }
    setMode("sit", 2500);
  };

  const start = () => {
    document.addEventListener("click", onClickCapture, true);
    document.addEventListener(
      "pointermove",
      (event) => {
        mouse = { x: event.clientX, y: event.clientY };
      },
      { passive: true },
    );
    window.addEventListener("resize", () => {
      if (root) clamp();
    });
    // 클릭이 통과되는 동안에는 mousemove만 전달될 수 있다.
    document.addEventListener(
      "mousemove",
      (event) => {
        mouse = { x: event.clientX, y: event.clientY };
      },
      { passive: true },
    );
    window.addEventListener("pagehide", saveState);
    window.addEventListener("beforeunload", saveState);
    window.__pets = window.__pets || {};
    window.__pets.cat = {
      label: "고양이",
      variant: () => (root ? variant.name : ""),
      isOn: () => !!root && mode !== "leave",
      hasState: () => readState().on !== undefined,
      show: (fromRect) => {
        if (root) return;
        writeState({ on: true });
        spawn({}, fromRect || null);
      },
      hide: () => {
        if (!root || mode === "leave") return;
        writeState({ on: false });
        despawn();
      },
      toggle: () => {
        if (root && mode !== "leave") window.__pets.cat.hide();
        else window.__pets.cat.show();
      },
    };
    const state = readState();
    if (state.on) spawn(state, null);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();;

// ===== renderer/dog.js =====
// 화면 위를 돌아다니는 픽셀 강아지. 엔진(petkit.js)을 쓰지 않는 독립 스크립트다.
// 달리기는 점점 빨라지고, 빨리 달리다 반대로 틀면 앞발로 버티며 조금 미끄러진 뒤 돌아선다.
// 주인(커서)에게 달려와 꼬리 흔들기, 냄새 맡으며 걷기, 땅 파기, 짖기, 배 보이기, 뼈다귀 씹고 묻기, 공 물어오기.
// 공 놀이: 강아지를 누르면 공을 물고 와 커서 근처에 내려놓는다. 공을 누르면 던져지고, 물어온 뒤 커서를 따라와 내려놓는다.
// window.__pets.dog(show, hide, toggle)로 켜고 끈다. 데스크톱은 트레이 메뉴, 웹페이지는 web.js가 부른다. 켜짐 여부와 위치는 localStorage에 남는다.
// 클릭: 그림이 칠해진 칸과 바닥의 공 위에서만 클릭을 받고 나머지는 아래(웹페이지, 데스크톱에서는 바탕화면)로 통과한다.
// 드래그하면 꼬리를 잡혀 거꾸로 데롱데롱 매달린 채 네 발을 허우적댄다.
// 켤 때마다 품종(VARIANTS: 비글, 닥스훈트, 치와와 등)을 하나 골라 색과 몸 크기를 바꾼다. 그림은 아래 BASE_FRAMES·ITEMS·BASE_HANG의 글자 지도이고 글자마다 PALETTE 색 하나에 대응한다('.'은 투명).
(() => {
  if (window.__pixelPetDog) {
    return;
  }
  window.__pixelPetDog = true;

  // 페이지가 스크립트보다 먼저 window.PIXEL_PETS = { topGap, storagePrefix }를 정하면 그 값을 쓴다.
  const CFG = window.PIXEL_PETS || {};
  const STORAGE_KEY = (CFG.storagePrefix || "pixel_pets_") + "dog_v1";
  // W·H·SCALE는 품종(아래 VARIANTS)에 따라 켤 때마다 바뀐다. 기본 그림은 26×17칸, 한 칸 3px다.
  let W = 26;
  let H = 17;
  let SCALE = 3;
  const EDGE = 8;
  const TOP_GAP = typeof CFG.topGap === "number" ? CFG.topGap : 8;

  // 드래그할 때 꼬리를 잡혀 거꾸로 매달린 그림. 잡는 곳(꼬리 끝)은 그림 가운데 맨 위 HANG_ANCHOR_ROW 칸이다.
  const BASE_HANG = {
    hang0: [
      ".......owwo.......",
      ".......obbo.......",
      "..oo...obbo.......",
      ".owwo.oobboo......",
      "..obbobbbbbbo.ooo.",
      "...obbbbbbbbbobwwo",
      "....obbwwwwbbbboo.",
      "....osbwwwwbsoo...",
      "....osbwwwwbso....",
      "....obbwwwwbbo....",
      "....obbwwwwbbo....",
      "....obbwwwwbbo....",
      "....obbwwwwbbbo...",
      "...obbbbbbbbbbo...",
      "..obborrrrrrobbo..",
      ".owwo.ooogoo.obbo.",
      "..oooobettebooowo.",
      "...ssbwwoowwbsso..",
      "...ssbbwnnwbbss...",
      "...ssseebbeesss...",
      "...ssskebbkesss...",
      "...ossbbbbbbsso...",
      "....ooohhhhooo....",
      ".......oooo.......",
      "..................",
      "..................",
      "..................",
    ],
    hang1: [
      ".......owwo.......",
      ".......obbo.......",
      ".......obbo....oo.",
      "......oobboo..owwo",
      "..oooobbbbbboobbo.",
      ".owwbbbbbbbbbbbo..",
      "..oobbbwwwwbbbo...",
      "....osbwwwwbso....",
      "....osbwwwwbso....",
      "....obbwwwwbbo....",
      "....obbwwwwbbo....",
      "....obbwwwwbbo....",
      "....obbwwwwbbbo...",
      "...obbbbbbbbobbo..",
      "...obboooooo.obbo.",
      "...obbrrrrrr..owwo",
      "..owwoooogoo...oo.",
      "...ooobettebooo...",
      "...ssbwwoowwbss...",
      "...ssbbwnnwbbss...",
      "...ssseebbeesss...",
      "...ssskebbkesss...",
      "...ossbbbbbbsso...",
      "....ooohhhhooo....",
      ".......oooo.......",
      "..................",
      "..................",
    ],
  };
  const HANG_ANCHOR_ROW = 0;
  let HANG_ANCHOR_Y = (HANG_ANCHOR_ROW + 0.5) * SCALE;

  // o 윤곽선, b 털, h 밝은 털, s 진한 갈색(귀, 등 무늬), d 그늘, w 흰 털, c 흰 털 그늘,
  // e 눈, k 눈 반짝임, n 코, t 혀, r 목줄, g 이름표, y 테니스공
  const BASE_PALETTE = {
    o: "#2b1d14",
    b: "#c98a4b",
    h: "#e0a868",
    s: "#8a5a2e",
    d: "#9e6634",
    w: "#fff3df",
    c: "#e8d3b4",
    e: "#1b1b1b",
    k: "#ffffff",
    n: "#1b1b1b",
    t: "#ff7f98",
    r: "#d94141",
    g: "#ffd34d",
    y: "#c8e04a",
  };

  const BASE_FRAMES = {
    walk0: [
      "..........................",
      "..................oooo....",
      "...............ooohhhhooo.",
      "....o.........ossbbbbbbsso",
      "...owo........ssskebbkesss",
      "..obo.........ssseebbeesss",
      "..obo.........ssbbwnnwbbss",
      "..oboooooooooossbwwoowwbss",
      "...obhhsssssshooobwwwwbooo",
      "...obbbbssssbbbbboooooo...",
      "...obbbbbbbbbbbbrrrrrr....",
      "...obbbbbbbbbwwwwwbg......",
      "....oddddddddwwwwwo.......",
      "...obbooddoooddobbo.......",
      "...obbooddo.oddobbo.......",
      "...owwoocco.occowwo.......",
      "....oo..oo...oo.oo........",
    ],
    // 달리다 반대로 틀 때 앞다리로 버티며 미끄러지는 그림
    skid: [
      "..........................",
      "..................oooo....",
      "...............ooohhhhooo.",
      "....o.........ossbbbbbbsso",
      "...owo........ssskebbkesss",
      "..obo.........ssseebbeesss",
      "..obo.........ssbbwnnwbbss",
      "..oboooooooooossbwwoowwbss",
      "...obhhsssssshooobwwwwbooo",
      "...obbbbssssbbbbboooooo...",
      "...obbbbbbbbbbbbrrrrrr....",
      "...obbbbbbbbbwwwwwbg......",
      "....oddddddddwwwwwo.......",
      "...obbddddo.oddoobbo......",
      "...obbbddo...oddoobbo.....",
      "...owwcco.....occoowwo....",
      "....oooo.......oo..oo.....",
    ],
    walk1: [
      "..................oooo....",
      "...............ooohhhhooo.",
      ".o............ossbbbbbbsso",
      "owo...........ssskebbkesss",
      "obo...........ssseebbeesss",
      ".obo..........ssbbwnnwbbss",
      "..oboooooooooossbwwoowwbss",
      "...obhhsssssshooobwwwwbooo",
      "...obbbbssssbbbbboooooo...",
      "...obbbbbbbbbbbbrrrrrr....",
      "...obbbbbbbbbwwwwwbg......",
      "....oddddddddwwwwwo.......",
      "....obbdoooooobbdo........",
      "....obbdo....obbdo........",
      "....obbdo....obbdo........",
      "....owwco....owwco........",
      ".....ooo......ooo.........",
    ],
    walk2: [
      "..........................",
      "..................oooo....",
      "...............ooohhhhooo.",
      "....o.........ossbbbbbbsso",
      "...owo........ssskebbkesss",
      "..obo.........ssseebbeesss",
      "..obo.........ssbbwnnwbbss",
      "..oboooooooooossbwwoowwbss",
      "...obhhsssssshooobwwwwbooo",
      "...obbbbssssbbbbboooooo...",
      "...obbbbbbbbbbbbrrrrrr....",
      "...obbbbbbbbbwwwwwbg......",
      "....oddddddddwwwwwo.......",
      "...oddoobbooobboddo.......",
      "...oddoobbo.obboddo.......",
      "...occoowwo.owwocco.......",
      "....oo..oo...oo.oo........",
    ],
    walk3: [
      "..................oooo....",
      "...............ooohhhhooo.",
      ".....o........ossbbbbbbsso",
      "....owo.......ssskebbkesss",
      "....obo.......ssseebbeesss",
      "...obo........ssbbwnnwbbss",
      "...obooooooooossbwwoowwbss",
      "...obhhsssssshooobwwwwbooo",
      "...obbbbssssbbbbboooooo...",
      "...obbbbbbbbbbbbrrrrrr....",
      "...obbbbbbbbbwwwwwbg......",
      "....oddddddddwwwwwo.......",
      "....odbboooooodbbo........",
      "....odbbo....odbbo........",
      "....odbbo....odbbo........",
      "....ocwwo....ocwwo........",
      ".....ooo......ooo.........",
    ],
    run0: [
      "..................oooo....",
      "...............ooohhhhooo.",
      "..............ossbbbbbbsso",
      "..............ssskebbkesss",
      "..............ssseebbeesss",
      "oo............ssbbwnnwbbss",
      "wboo.ooooooooossbwwoowwbss",
      "oobbohhsssssshooobwttwbooo",
      "..oobbbbssssbbbbboottoo...",
      "...obbbbbbbbbbwwwwwoo.....",
      "....odddddddddwwwwwo......",
      "...oobbdooooooooodbbo.....",
      "..obbbdo.........odbbo....",
      ".obbcoo...........oobbo...",
      "owwoo...............owwo..",
      ".oo..................oo...",
      "..........................",
    ],
    run1: [
      "..................oooo....",
      "...............ooohhhhooo.",
      "..............ossbbbbbbsso",
      "..............ssskebbkesss",
      "oo............ssseebbeesss",
      "wboo..oooooooossbbwnnwbbss",
      "oobboohhssssssssbwwoowwbss",
      "..ooobbbbssssbooobwttwbooo",
      "....obbbbbbbbbbbboottoo...",
      "....obbbbbbbwwwwwbooo.....",
      ".....oddddddwwwwwo........",
      ".....obbddoooobbdo........",
      "......obbddoobbdo.........",
      "......obboddobbdo.........",
      ".......obbccbbcco.........",
      ".......owwoowwoo..........",
      "........oo..oo............",
    ],
    run2: [
      "..........................",
      "..........................",
      "..................oooo....",
      "...............ooohhhhooo.",
      "..............ossbbbbbbsso",
      "..............ssskebbkesss",
      "oo............ssseebbeesss",
      "wboo..oooooooossbbwnnwbbss",
      "oobboohhssssssssbwwoowwbss",
      "..ooobbbbssssbooobwttwbooo",
      "....obbbbbbbbbwwwoottoo...",
      "...oobddddddddwwwwwoo.....",
      "..obbbddoooooooobbddo.....",
      ".owwccoo.......obbddo.....",
      "..oooo.........obbddo.....",
      "...............owwcco.....",
      "................oooo......",
    ],
    run3: [
      "..........................",
      "..................oooo....",
      "...............ooohhhhooo.",
      "..............ossbbbbbbsso",
      "..............ssskebbkesss",
      "..............ssseebbeesss",
      "oo............ssbbwnnwbbss",
      "wboo..oooooooossbwwoowwbss",
      "oobboohhssssssooobwttwbooo",
      "..ooobbbbssssbbbboottoo...",
      "....obbbbbbbbbwwwwwoo.....",
      ".....oddddddddwwwwwbboo...",
      ".....obbddooooooooocbwwo..",
      ".....obbddo........oooo...",
      ".....obbddo...............",
      ".....owwcco...............",
      "......oooo................",
    ],
    sit: [
      ".............oooo.........",
      "..........ooohhhhooo......",
      ".........ossbbbbbbsso.....",
      ".........ssskebbkesss.....",
      ".........ssseebbeesss.....",
      ".........ssbbwnnwbbss.....",
      ".........ssbwwoowwbss.....",
      ".........ooobwwwwbooo.....",
      "...........oooooooo.......",
      "..........orrrrrrbbo......",
      ".....o...obbbbgwwbbo......",
      "....owo.obssbbowwbbo......",
      "....oboobbssbbowwbbo......",
      ".....obobbbbbbowwcbo......",
      "......obbbbbbbowwcbo......",
      ".......oobbbbbbwwwbo......",
      ".........oooooooooo.......",
    ],
    sitWag: [
      ".............oooo.........",
      "..........ooohhhhooo......",
      ".........ossbbbbbbsso.....",
      ".........ssskebbkesss.....",
      ".........ssseebbeesss.....",
      ".........ssbbwnnwbbss.....",
      ".........ssbwwoowwbss.....",
      ".........ooobwwwwbooo.....",
      "...........oooooooo.......",
      "........o.orrrrrrbbo......",
      ".......owobbbbgwwbbo......",
      "......obobssbbowwbbo......",
      "......obbbssbbowwbbo......",
      "......obbbbbbbowwcbo......",
      ".......obbbbbbowwcbo......",
      "........obbbbbbwwwbo......",
      ".........oooooooooo.......",
    ],
    pant: [
      ".............oooo.........",
      "..........ooohhhhooo......",
      ".........ossbbbbbbsso.....",
      ".........ssskebbkesss.....",
      ".........ssseebbeesss.....",
      ".........ssbbwnnwbbss.....",
      ".........ssbwwoowwbss.....",
      ".........ooobwttwbooo.....",
      "...........ooottooo.......",
      "..........orrrrrrbbo......",
      ".....o...obbbbgwwbbo......",
      "....owo.obssbbowwbbo......",
      "....oboobbssbbowwbbo......",
      ".....obobbbbbbowwcbo......",
      "......obbbbbbbowwcbo......",
      ".......oobbbbbbwwwbo......",
      ".........oooooooooo.......",
    ],
    pantWag: [
      ".............oooo.........",
      "..........ooohhhhooo......",
      ".........ossbbbbbbsso.....",
      ".........ssskebbkesss.....",
      ".........ssseebbeesss.....",
      ".........ssbbwnnwbbss.....",
      ".........ssbwwoowwbss.....",
      ".........ooobwttwbooo.....",
      "...........ooottooo.......",
      "........o.orrrrrrbbo......",
      ".......owobbbbgwwbbo......",
      "......obobssbbowwbbo......",
      "......obbbssbbowwbbo......",
      "......obbbbbbbowwcbo......",
      ".......obbbbbbowwcbo......",
      "........obbbbbbwwwbo......",
      ".........oooooooooo.......",
    ],
    blink: [
      ".............oooo.........",
      "..........ooohhhhooo......",
      ".........ossbbbbbbsso.....",
      ".........sssbbbbbbsss.....",
      ".........ssseebbeesss.....",
      ".........ssbbwnnwbbss.....",
      ".........ssbwwoowwbss.....",
      ".........ooobwwwwbooo.....",
      "...........oooooooo.......",
      "..........orrrrrrbbo......",
      ".....o...obbbbgwwbbo......",
      "....owo.obssbbowwbbo......",
      "....oboobbssbbowwbbo......",
      ".....obobbbbbbowwcbo......",
      "......obbbbbbbowwcbo......",
      ".......oobbbbbbwwwbo......",
      ".........oooooooooo.......",
    ],
    bark: [
      ".............oooo.........",
      "..........ooohhhhooo......",
      ".........ossbbbbbbsso.....",
      ".........ssskebbkesss.....",
      ".........ssseebbeesss.....",
      ".........ssbbwnnwbbss.....",
      ".........ssbwwoowwbss.....",
      ".........ooobettebooo.....",
      "...........oooooooo.......",
      "..........orrrrrrbbo......",
      ".....o...obbbbgwwbbo......",
      "....owo.obssbbowwbbo......",
      "....oboobbssbbowwbbo......",
      ".....obobbbbbbowwcbo......",
      "......obbbbbbbowwcbo......",
      ".......oobbbbbbwwwbo......",
      ".........oooooooooo.......",
    ],
    happy: [
      ".............oooo.........",
      "..........ooohhhhooo......",
      ".........ossbbbbbbsso.....",
      ".........sssbebbebsss.....",
      ".........sssebbbbesss.....",
      ".........ssbbwnnwbbss.....",
      ".........ssbwwoowwbss.....",
      ".........ooobwttwbooo.....",
      "...........ooottooo.......",
      "........o.orrrrrrbbo......",
      ".......owobbbbgwwbbo......",
      "......obobssbbowwbbo......",
      "......obbbssbbowwbbo......",
      "......obbbbbbbowwcbo......",
      ".......obbbbbbowwcbo......",
      "........obbbbbbwwwbo......",
      ".........oooooooooo.......",
    ],
    lie: [
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      ".................oooo.....",
      "..............ooohhhhooo..",
      ".............ossbbbbbbsso.",
      ".............ssskebbkesss.",
      ".....oooooooossseebbeesss.",
      "...oohssssshhssbbwnnwbbss.",
      "o.obbbsssssbbssbwwoowwbss.",
      "bobbbbbbbbbbbooobwwwwbooo.",
      "obbbbbbbbbbbbbbboooooo....",
      ".oobbbbbbbbbbbbbbooooooo..",
      "...oooooooooooobbbbbbowwo.",
      "...............ooooooooo..",
    ],
    lieWag: [
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      ".................oooo.....",
      "..............ooohhhhooo..",
      ".............ossbbbbbbsso.",
      ".............ssskebbkesss.",
      ".o...oooooooossseebbeesss.",
      "obooohssssshhssbbwnnwbbss.",
      "obobbbsssssbbssbwwoowwbss.",
      ".obbbbbbbbbbbooobwwwwbooo.",
      ".obbbbbbbbbbbbbboooooo....",
      "..obbbbbbbbbbbbbbooooooo..",
      "...oooooooooooobbbbbbowwo.",
      "...............ooooooooo..",
    ],
    chew: [
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      ".................oooo.....",
      "..............ooohhhhooo..",
      ".............ossbbbbbbsso.",
      ".............sssbebbebsss.",
      ".....oooooooosssebbbbesss.",
      "...oohssssshhssbbwnnwbbss.",
      "o.obbbsssssbbssbwwoowwbss.",
      "bobbbbbbbbbbbooobwwwwbooo.",
      "obbbbbbbbbbbbbbboooooo....",
      ".oobbbbbbbbbbbbbbooooooo..",
      "...oooooooooooobbbbbbowwo.",
      "...............ooooooooo..",
    ],
    sleep0: [
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      ".................oooo.....",
      "..............ooohhhhooo..",
      ".............ossbbbbbbsso.",
      "....ooooooooosssbbbbbbsss.",
      "..oobhssssshhssseebbeesss.",
      ".obbbbsssssbbssbbwnnwbbss.",
      ".obbbbbbbbbbbssbwwoowwbss.",
      ".obbbbbbbbbbbooobwwwwbooo.",
      "..obbbbbbbbbbbbboooooo....",
      "...oooooooooooooo.........",
    ],
    sleep1: [
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      ".................oooo.....",
      "..............ooohhhhooo..",
      "....oooooooooossbbbbbbsso.",
      "..oobhssssshhsssbbbbbbsss.",
      ".obbbbsssssbbssseebbeesss.",
      ".obbbbbbbbbbbssbbwnnwbbss.",
      ".obbbbbbbbbbbssbwwoowwbss.",
      ".obbbbbbbbbbbooobwwwwbooo.",
      "..obbbbbbbbbbbbboooooo....",
      "...oooooooooooooo.........",
    ],
    sniff0: [
      "..........................",
      "..........................",
      "..........................",
      "....o.....................",
      "...owo....................",
      "..obo.....................",
      "..obo.....................",
      "..oboooooooooooooooooo....",
      "...obhhsssssshhooohhhhooo.",
      "...obbbbssssbbossbbbbbbsso",
      "...obbbbbbbbbbssskebbkesss",
      "...obbbbbbbbbwssseebbeesss",
      "....oddddddddwssbbwnnwbbss",
      "...obbooddooodssbwwoowwbss",
      "...obbooddo.odooobwwwwbooo",
      "...owwoocco.occowoooooo...",
      "....oo..oo...oo.oo........",
    ],
    sniff1: [
      "..........................",
      "..........................",
      "..........................",
      ".....o....................",
      "....owo...................",
      "....obo...................",
      "...obo....................",
      "...obooooooooooooooooo....",
      "...obhhsssssshhooohhhhooo.",
      "...obbbbssssbbossbbbbbbsso",
      "...obbbbbbbbbbssskebbkesss",
      "...obbbbbbbbbwssseebbeesss",
      "....oddddddddwssbbwnnwbbss",
      "....odbboooooossbwwoowwbss",
      "....odbbo....oooobwwwwbooo",
      "....ocwwo....ocwwoooooo...",
      ".....ooo......ooo.........",
    ],
    dig0: [
      "....o.....................",
      "...owo....................",
      "..obo.....................",
      "..obo.....................",
      "..obo.....................",
      "...obooooo................",
      "...obsssssooo.....oooo....",
      "..obbbbbbbbbbooooohhhhooo.",
      "..obbbbbbbbbbbossbbbbbbsso",
      "...obbbbbbbbbbssskebbkesss",
      "..obbddobbbbbbssseebbeesss",
      "..obbddooooooossbbwnnwbbss",
      "..obbddo.....ossbwwoowwbss",
      "..obbddo.....oooobwwwwbooo",
      "..obbddo......oo.oooooo...",
      "..owwcco.........owwo.....",
      "...oooo...........oo......",
    ],
    dig1: [
      ".o........................",
      "owo.......................",
      "obo.......................",
      ".obo......................",
      "..obo.....................",
      "...obooooo................",
      "...obsssssooo.....oooo....",
      "..obbbbbbbbbbooooohhhhooo.",
      "..obbbbbbbbbbbossbbbbbbsso",
      "...obbbbbbbbbbssskebbkesss",
      "..obbddobbbbbbssseebbeesss",
      "..obbddooooooossbbwnnwbbss",
      "..obbddo......ssbwwoowwbss",
      "..obbddo......ooobwwwwbooo",
      "..obbddo.......oooooooo...",
      "..owwcco.........occo.....",
      "...oooo...........oo......",
    ],
    roll0: [
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      ".....oo..oo..oo....oooo...",
      "....owwooccoowwoooohhhhooo",
      "....obbooddoobbossbbbbbbss",
      ".....obboddoobbsssbebbebss",
      "....oobboddoobbsssebbbbess",
      ".o.obbwwwwwwwwwssbbwnnwbbs",
      "obobbbwwwwwwwwwssbwwoowwbs",
      ".obbbbbbbbbbbbbooobwttwboo",
      "..oosssssssssssssooottoo..",
      "....ooooooooooooo...oo....",
      "..........................",
    ],
    roll1: [
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "..........................",
      "....oo....oo.oo....oooo...",
      "...owwo..occowwoooohhhhooo",
      "...obbo..oddobbossbbbbbbss",
      "....obbo.oddbbosssbebbebss",
      "....obboooddbbosssebbbbess",
      ".o.obbwwwwwwwwwssbbwnnwbbs",
      "obobbbwwwwwwwwwssbwwoowwbs",
      ".obbbbbbbbbbbbbooobwttwboo",
      "..oosssssssssssssooottoo..",
      "....ooooooooooooo...oo....",
      "..........................",
    ],
  };

  const ITEMS = {
    ball: [
      "..ooo..",
      ".oyyyo.",
      "oykyywo",
      "oyyywyo",
      "oyywyyo",
      ".oyyyo.",
      "..ooo..",
    ],
    bone: [
      ".oo.....oo.",
      "owwooooowwo",
      ".owwwwwwwo.",
      "owwooooowwo",
      ".oo.....oo.",
    ],
  };

  // 프레임별 입 위치(그림 칸 단위, 오른쪽을 볼 때). 공과 뼈다귀를 물 때 이 자리에 그린다.
  const BASE_MOUTH = {
    walk: [19.5, 8],
    run: [19.5, 8],
    sit: [14.5, 7],
    lie: [18.5, 12],
    sniff: [19.5, 14],
    dig: [19.5, 13],
  };
  const mouthGroup = (frame) => {
    if (frame.indexOf("walk") === 0 || frame === "skid") return "walk";
    if (frame.indexOf("run") === 0) return "run";
    if (frame.indexOf("lie") === 0 || frame === "chew") return "lie";
    if (frame.indexOf("sniff") === 0) return "sniff";
    if (frame.indexOf("dig") === 0) return "dig";
    return "sit";
  };

  const INTERACTIVE = [
    "a",
    "button",
    "input",
    "select",
    "textarea",
    "label",
    '[role="button"]',
    '[role="tab"]',
    '[role="checkbox"]',
    '[role="switch"]',
    '[role="menuitem"]',
    '[role="slider"]',
    '[tabindex]:not([tabindex="-1"])',
    ".q-btn",
    ".q-tab",
    ".q-field",
    ".q-item",
    ".q-toggle",
    ".q-checkbox",
    ".q-table tbody tr",
    "[data-pixel-pet-toggle]",
    "[data-pixel-pet-menu]",
    ".pixel-pet-menu",
  ].join(",");


  // 품종. palette는 BASE_PALETTE에서 바꿀 글자만, scale은 한 칸 크기(px), longBody·shortLegs는 몸통 늘이기·다리 줄이기(칸).
  // 귀 모양은 모두 기본(늘어진 귀)이라 귀가 늘어진 품종 위주로 골랐다.
  const VARIANTS = [
    { name: "비글", weight: 3 },
    {
      name: "골든 리트리버",
      weight: 2,
      palette: { b: "#e0a24a", h: "#f2c072", s: "#c98a36", d: "#b07a30", w: "#f6dcae", c: "#e0c08a" },
    },
    {
      name: "검은 래브라도",
      weight: 1.5,
      palette: { b: "#2e2b31", h: "#45414a", s: "#2e2b31", d: "#201e23", w: "#4d4852", c: "#3a363f", e: "#8a5426" },
    },
    {
      name: "닥스훈트",
      weight: 2,
      longBody: 5,
      shortLegs: 2,
      palette: { b: "#b5562a", h: "#d07a44", s: "#94431f", d: "#7e3a1a", w: "#c9764a", c: "#a85c34" },
    },
    {
      name: "웰시코기",
      weight: 1.5,
      longBody: 2,
      shortLegs: 2,
      palette: { b: "#e0913c", h: "#f2b066", s: "#c97a2a", d: "#b06a24", w: "#fbf3e6", c: "#e6d6c0" },
    },
    {
      name: "치와와",
      weight: 1.5,
      scale: 2,
      palette: { b: "#e8c48e", h: "#f6dcb0", s: "#d9a868", d: "#c49256", w: "#fbf0dc", c: "#e8d6b4" },
    },
    {
      name: "말티즈",
      weight: 1.5,
      scale: 2,
      palette: { o: "#5a4f4a", b: "#fbf8f2", h: "#ffffff", s: "#efe5d5", d: "#e2d8c8", w: "#ffffff", c: "#ece4d8" },
    },
    {
      name: "로트와일러",
      weight: 1,
      palette: { b: "#26232a", h: "#3a3640", s: "#26232a", d: "#1b191e", w: "#b5652e", c: "#8e4c22" },
    },
  ];
  // 몸통을 늘이는 그림(몸이 가로로 누운 그림)과, 발 바로 위를 지워 다리를 줄이는 그림(서 있거나 앉은 그림).
  const STRETCH = /^(walk|run|skid|sniff|dig|lie|chew|sleep|roll)/;
  const LEGS = /^(walk|run|skid|sit|pant|blink|bark|happy)/;
  const RESHAPE = { stretch: (name) => STRETCH.test(name), legs: (name) => LEGS.test(name), colRange: [7, 13], keepRows: 2 };

  let variant = VARIANTS[0];
  let PALETTE = BASE_PALETTE;
  let FRAMES = BASE_FRAMES;
  let HANG = BASE_HANG;
  let MOUTH = BASE_MOUTH;
  let ALL_FRAMES = Object.assign({}, FRAMES, HANG);

  const applyVariant = (v) => {
    const V = window.PixelPetVariants;
    variant = v;
    PALETTE = Object.assign({}, BASE_PALETTE, v.palette || {});
    FRAMES = V ? V.reshape(BASE_FRAMES, v, RESHAPE) : BASE_FRAMES;
    HANG = V ? V.reshapeHang(BASE_HANG, v) : BASE_HANG;
    ALL_FRAMES = Object.assign({}, FRAMES, HANG);
    W = FRAMES.walk0[0].length;
    H = FRAMES.walk0.length;
    SCALE = v.scale || 3;
    HANG_ANCHOR_Y = (HANG_ANCHOR_ROW + 0.5) * SCALE;
    // 몸통을 늘이면 머리가 오른쪽으로, 머리를 땅에 댄 그림은 다리를 줄인 만큼 위로 옮겨진다.
    const n = v.longBody || 0;
    const k = v.shortLegs || 0;
    MOUTH = {};
    Object.keys(BASE_MOUTH).forEach((group) => {
      const [mx, my] = BASE_MOUTH[group];
      const raised = group === "lie" || group === "sniff" || group === "dig";
      MOUTH[group] = [mx + n, raised ? my - k : my];
    });
    Object.keys(sprites).forEach((name) => delete sprites[name]);
  };
  // 점검 도구(tools/preview_variants.js)가 그림을 꺼내 볼 수 있게 둔다.
  window.__petArt = window.__petArt || {};
  window.__petArt.dog = { BASE_FRAMES, BASE_HANG, BASE_PALETTE, VARIANTS, RESHAPE };

  const style = document.createElement("style");
  style.textContent = `
.pixel-pet-dog {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 5500;
  pointer-events: none;
  transition: opacity 0.6s;
  will-change: transform;
}
.pixel-pet-dog canvas {
  position: absolute;
  left: 0;
  top: 0;
  display: block;
  image-rendering: pixelated;
  pointer-events: none;
  cursor: grab;
  touch-action: none;
}
.pixel-pet-dog-item canvas {
  display: block;
  image-rendering: pixelated;
}
.pixel-pet-dog-item.is-throwable {
  pointer-events: auto;
  cursor: pointer;
}
.pixel-pet-dog-bubble {
  position: absolute;
  left: 50%;
  bottom: 100%;
  transform: translateX(-50%);
  padding: 2px 7px;
  border: 1px solid #2b1d14;
  border-radius: 8px;
  background: #fffaf0;
  color: #2b1d14;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
  opacity: 0;
  transition: opacity 0.2s;
}
.pixel-pet-dog-bubble.is-shown {
  opacity: 1;
}
.pixel-pet-dog-item {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 5499;
  pointer-events: none;
  will-change: transform;
}
.pixel-pet-dog-item.is-carried {
  z-index: 5501;
}
.pixel-pet-dog-item.is-new canvas {
  animation: pixel-pet-dog-pop 0.35s ease-out;
}
@keyframes pixel-pet-dog-pop {
  0% { transform: scale(0); }
  70% { transform: scale(1.3); }
  100% { transform: scale(1); }
}
.pixel-pet-dog-dust {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 5498;
  width: 6px;
  height: 6px;
  pointer-events: none;
  animation: pixel-pet-dog-dust 0.55s ease-out forwards;
}
@keyframes pixel-pet-dog-dust {
  from { opacity: 0.9; transform: translate(var(--dust-x), var(--dust-y)) scale(1); }
  to { opacity: 0; transform: translate(calc(var(--dust-x) + var(--dust-dx)), calc(var(--dust-y) + var(--dust-dy))) scale(1.8); }
}
`;
  document.head.appendChild(style);

  const readState = () => {
    try {
      return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null") || {};
    } catch (error) {
      return {};
    }
  };
  const writeState = (state) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      // 저장소를 못 쓰면 이번 화면에서만 강아지가 산다.
    }
  };

  const paint = (rows) => {
    const sprite = document.createElement("canvas");
    sprite.width = rows[0].length;
    sprite.height = rows.length;
    const sctx = sprite.getContext("2d");
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x += 1) {
        const color = PALETTE[row[x]];
        if (color) {
          sctx.fillStyle = color;
          sctx.fillRect(x, y, 1, 1);
        }
      }
    });
    return sprite;
  };
  const sprites = {};
  const buildSprites = () => {
    Object.keys(ALL_FRAMES).forEach((name) => {
      sprites[name] = paint(ALL_FRAMES[name]);
    });
  };

  const reducedMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (items) => items[Math.floor(Math.random() * items.length)];
  const RUN_CYCLE = ["run2", "run1", "run3", "run0"];
  const GAITS = {
    walk: { speed: 60, frameMs: 130, cycle: ["walk0", "walk1", "walk2", "walk3"], dustMs: 0 },
    sniff: { speed: 26, frameMs: 260, cycle: ["sniff0", "sniff1"], dustMs: 0 },
    run: { speed: 170, frameMs: 80, cycle: RUN_CYCLE, dustMs: 170 },
    dash: { speed: 250, frameMs: 62, cycle: RUN_CYCLE, dustMs: 70 },
  };
  // 달리기(run, dash)는 최고 속도를 바로 내지 않고 가속한다(px/s²).
  // 달리던 방향의 반대쪽으로 틀거나 멈추려 할 때는 RUN_BRAKE로 감속하므로, 빨리 달리던 중이면 조금 미끄러진 뒤에 돌아선다.
  // 몸이 보는 방향은 목표가 아니라 실제로 움직이는 방향을 따른다.
  const RUN_ACCEL = { run: 300, dash: 420 };
  const RUN_BRAKE = 560;
  const SKID_SPEED = 50;
  const SKID_LEAN_DEG = 7;

  let root = null;
  let canvas = null;
  let ctx = null;
  let bubble = null;
  let rafId = 0;
  let last = 0;
  let x = 0;
  let y = 0;
  let tx = 0;
  let ty = 0;
  let dir = 1;
  let mode = "off";
  let modeUntil = 0;
  let modeStart = 0;
  let shownFrame = "";
  let bubbleUntil = 0;
  let mouse = null;
  let gait = "walk";
  let plan = "";
  let nextDust = 0;
  let pantUntil = 0;
  let nextBark = 0;
  let nextBoneAt = 0;
  let carry = null;
  let followSide = 1;
  let press = null;
  let drag = null;
  let suppressClickUntil = 0;
  let shownSize = "";
  let shownTransform = null;
  let shownPointer = "";
  let ball = null;
  let bone = null;
  let vx = 0;
  let vy = 0;
  let runPhase = 0;

  const bounds = () => ({
    minX: EDGE,
    minY: TOP_GAP,
    maxX: Math.max(EDGE, window.innerWidth - W * SCALE - EDGE),
    maxY: Math.max(TOP_GAP, window.innerHeight - H * SCALE - EDGE),
  });
  const clampPoint = (px, py) => {
    const b = bounds();
    return [Math.min(b.maxX, Math.max(b.minX, px)), Math.min(b.maxY, Math.max(b.minY, py))];
  };
  const clamp = () => {
    [x, y] = clampPoint(x, y);
  };

  const say = (text, ms) => {
    if (!bubble) return;
    bubble.textContent = text;
    bubble.classList.add("is-shown");
    bubbleUntil = performance.now() + ms;
  };

  const setMode = (next, ms) => {
    mode = next;
    modeStart = performance.now();
    modeUntil = modeStart + (ms || 0);
  };

  const moveTo = (px, py, nextGait) => {
    [tx, ty] = clampPoint(px, py);
    gait = nextGait;
    setMode("move");
  };

  const randomSpot = () => {
    const b = bounds();
    return [rand(b.minX, b.maxX), rand(b.minY, b.maxY)];
  };

  // 화면 좌표에서 입이 있는 곳. 왼쪽을 보면 캔버스를 뒤집으므로 좌우를 바꾼다.
  const mouthAt = (frame, px, py, facing) => {
    const [mx, my] = MOUTH[mouthGroup(frame)];
    const gx = facing > 0 ? mx : W - mx;
    return [px + gx * SCALE, py + my * SCALE];
  };
  // 입을 (cx, cy)에 두려면 강아지가 서야 할 좌표. 걷는 그림 기준이다.
  const standFor = (cx, cy, facing) => {
    const [mx, my] = MOUTH.walk;
    const gx = facing > 0 ? mx : W - mx;
    return [cx - gx * SCALE, cy - my * SCALE];
  };

  const isSafeSpot = (cx, cy) => {
    if (cx < 4 || cy < 4 || cx > window.innerWidth - 4 || cy > window.innerHeight - 4) return false;
    const el = document.elementFromPoint(cx, cy);
    return !el || !el.closest(INTERACTIVE);
  };

  // ---------- 공과 뼈다귀 ----------
  const makeItem = (name) => {
    const rows = ITEMS[name];
    const el = document.createElement("div");
    el.className = "pixel-pet-dog-item is-new";
    const itemCanvas = paint(rows);
    itemCanvas.style.width = `${rows[0].length * SCALE}px`;
    itemCanvas.style.height = `${rows.length * SCALE}px`;
    el.appendChild(itemCanvas);
    document.body.appendChild(el);
    window.setTimeout(() => el.classList.remove("is-new"), 400);
    if (name === "ball") el.addEventListener("pointerdown", onBallDown);
    return { name, el, throwable: false, w: rows[0].length * SCALE, h: rows.length * SCALE, x: 0, y: 0, state: "ground" };
  };
  const placeItem = (item) => {
    item.el.style.transform = `translate(${Math.round(item.x)}px, ${Math.round(item.y)}px)`;
  };
  const removeItem = (item) => {
    if (item && item.el) item.el.remove();
  };
  const itemCenter = (item) => [item.x + item.w / 2, item.y + item.h / 2];

  const holdItem = (item, frame) => {
    const [mx, my] = mouthAt(frame, x, y, dir);
    item.x = mx - item.w / 2;
    item.y = my - item.h / 2 + (item.name === "ball" ? 2 : 0);
    placeItem(item);
  };

  const findDropSpot = (cx, cy, item) => {
    const offsets = [
      [0, 0], [0, 30], [0, -30], [40, 0], [-40, 0], [40, 40], [-40, 40], [40, -40], [-40, -40],
      [0, 60], [70, 0], [-70, 0], [0, -60], [90, 50], [-90, 50], [90, -50], [-90, -50],
    ];
    for (let i = 0; i < offsets.length; i += 1) {
      const px = cx + offsets[i][0];
      const py = cy + offsets[i][1];
      if (isSafeSpot(px, py) && isSafeSpot(px - item.w / 2, py - item.h / 2) && isSafeSpot(px + item.w / 2, py + item.h / 2)) {
        return [px, py];
      }
    }
    for (let i = 0; i < 40; i += 1) {
      const px = rand(60, window.innerWidth - 60);
      const py = rand(80, window.innerHeight - 60);
      if (isSafeSpot(px, py) && isSafeSpot(px - item.w / 2, py - item.h / 2) && isSafeSpot(px + item.w / 2, py + item.h / 2)) {
        return [px, py];
      }
    }
    return null;
  };

  const throwBall = () => {
    const b = bounds();
    const [bx, by] = itemCenter(ball);
    let target = null;
    for (let i = 0; i < 12; i += 1) {
      const angle = rand(0, Math.PI * 2);
      const dist = rand(260, 620);
      const px = bx + Math.cos(angle) * dist;
      const py = by + Math.sin(angle) * dist * 0.6;
      if (px > b.minX + 30 && px < b.maxX + W * SCALE - 30 && py > b.minY + 30 && py < b.maxY + H * SCALE - 20) {
        target = [px, py];
        break;
      }
    }
    if (!target) target = [(b.minX + b.maxX) / 2 + W * SCALE / 2, (b.minY + b.maxY) / 2 + H * SCALE / 2];
    if (carry && carry !== ball) dropCarried();
    ball.state = "flying";
    ball.fly = { fromX: bx, fromY: by, toX: target[0], toY: target[1], start: performance.now(), ms: 1100 };
    say("!", 600);
    plan = "ball";
    gait = "dash";
    setMode("move");
  };

  // 공이 땅에 닿는 자리(그림자 위치)와 튀는 높이. 세 번 튀며 점점 낮아진다.
  const ballGround = (now) => {
    const f = ball.fly;
    const t = Math.min(1, (now - f.start) / f.ms);
    const ease = 1 - (1 - t) * (1 - t);
    const gx = f.fromX + (f.toX - f.fromX) * ease;
    const gy = f.fromY + (f.toY - f.fromY) * ease;
    const lift = Math.abs(Math.sin(Math.PI * t * 3)) * (1 - t) * 90;
    return { t, gx, gy, lift };
  };

  const dropCarried = () => {
    if (!carry) return;
    const item = carry;
    const [cx, cy] = itemCenter(item);
    const spot = item.name === "ball" ? findDropSpot(cx, cy, item) : [cx, cy];
    item.el.classList.remove("is-carried");
    if (!spot) {
      // 안전한 자리가 없으면 공을 내려놓지 않고 가져간다.
      removeItem(item);
      if (ball === item) ball = null;
      carry = null;
      say("멍?", 1200);
      return;
    }
    item.x = spot[0] - item.w / 2;
    item.y = spot[1] - item.h / 2;
    item.state = "ground";
    placeItem(item);
    carry = null;
  };

  const pickUp = (item) => {
    carry = item;
    item.state = "carried";
    item.el.classList.add("is-carried");
  };

  const offerBall = () => {
    if (!mouse || reducedMotion) {
      setMode("roll", 2400);
      say("헥헥 ♥", 2000);
      return;
    }
    if (!ball) ball = makeItem("ball");
    pickUp(ball);
    say("놀자!", 1400);
    const side = mouse.x >= x + (W * SCALE) / 2 ? -1 : 1;
    dir = -side;
    followSide = side;
    plan = "return";
    moveTo(...standFor(mouse.x + side * 50, mouse.y + 24, -side), "run");
  };

  const spawnBone = () => {
    if (bone || !root) return;
    const [px, py] = randomSpot();
    bone = makeItem("bone");
    bone.x = px + (W * SCALE) / 2 - bone.w / 2;
    bone.y = py + H * SCALE - bone.h;
    placeItem(bone);
  };

  const goForBone = () => {
    plan = "bone";
    say("!", 700);
    const [cx, cy] = itemCenter(bone);
    const facing = cx >= x + (W * SCALE) / 2 ? 1 : -1;
    dir = facing;
    moveTo(...standFor(cx, cy, facing), "run");
  };

  const kickDust = (now, color, fromFront) => {
    const spec = GAITS[gait];
    const every = fromFront ? 90 : spec.dustMs;
    if (!every || now < nextDust) return;
    nextDust = now + every;
    const dust = document.createElement("div");
    dust.className = "pixel-pet-dog-dust";
    dust.style.background = color;
    // 앞발은 그림 오른쪽 끝에서 7~8칸 안쪽, 뒷발은 왼쪽 끝에서 3~5칸 안쪽이다.
    const px = fromFront ? (dir > 0 ? x + (W - 8) * SCALE : x + 6 * SCALE) : dir > 0 ? x + 3 * SCALE : x + (W - 5) * SCALE;
    dust.style.setProperty("--dust-x", `${Math.round(px + rand(-4, 4))}px`);
    dust.style.setProperty("--dust-y", `${Math.round(y + (H - 3) * SCALE + rand(-3, 2))}px`);
    dust.style.setProperty("--dust-dx", `${(fromFront ? -16 : -10) * dir + rand(-4, 4)}px`);
    dust.style.setProperty("--dust-dy", `${fromFront ? -14 - rand(0, 8) : -8}px`);
    document.body.appendChild(dust);
    window.setTimeout(() => dust.remove(), 650);
  };

  // ---------- 행동 고르기 ----------
  const chooseNext = () => {
    if (bone && bone.state === "ground" && !reducedMotion) {
      goForBone();
      return;
    }
    const roll = Math.random();
    if (reducedMotion) {
      if (roll < 0.5) setMode("sit", rand(3000, 7000));
      else if (roll < 0.8) setMode("lie", rand(5000, 10000));
      else setMode("sleep", rand(10000, 25000));
      return;
    }
    if (roll < 0.15 && mouse) {
      // 주인(커서) 곁으로 온다. 멀면 뛰어온다.
      plan = "owner";
      const side = mouse.x >= x + (W * SCALE) / 2 ? -1 : 1;
      const far = Math.hypot(mouse.x - x, mouse.y - y) > 280;
      dir = -side;
      followSide = side;
      moveTo(...standFor(mouse.x + side * 70, mouse.y + 20, -side), far ? "run" : "walk");
    } else if (roll < 0.33) {
      moveTo(...randomSpot(), "walk");
    } else if (roll < 0.43) {
      plan = Math.random() < 0.4 ? "dig" : "";
      moveTo(...randomSpot(), "sniff");
    } else if (roll < 0.53) {
      moveTo(...randomSpot(), "run");
    } else if (roll < 0.57 && mouse) {
      offerBall();
    } else if (roll < 0.62) {
      setMode("dig", rand(2000, 3000));
    } else if (roll < 0.67) {
      setMode("bark", 1300);
      say(pick(["멍!", "멍! 멍!", "왈!"]), 1200);
    } else if (roll < 0.82) {
      setMode("sit", rand(3000, 7000));
    } else if (roll < 0.92) {
      setMode("lie", rand(5000, 10000));
    } else {
      setMode("sleep", rand(10000, 25000));
    }
  };

  const arrive = () => {
    const was = plan;
    plan = "";
    if (gait === "run" || gait === "dash") pantUntil = performance.now() + 6000;
    if (was === "owner") {
      if (mouse) dir = mouse.x >= x + (W * SCALE) / 2 ? 1 : -1;
      setMode("greet", rand(3000, 5000));
      if (Math.random() < 0.5) say(pick(["멍!", "헥헥", "♥"]), 1200);
    } else if (was === "dig") {
      setMode("dig", rand(2000, 3000));
    } else if (was === "bone") {
      if (bone && bone.state === "ground") {
        pickUp(bone);
        plan = "chewSpot";
        moveTo(...randomSpot(), "walk");
      } else {
        chooseNext();
      }
    } else if (was === "chewSpot") {
      setMode("chew", rand(6000, 10000));
    } else if (was === "return") {
      if (mouse) dir = mouse.x >= x + (W * SCALE) / 2 ? 1 : -1;
      dropCarried();
      if (ball && ball.state === "ground") {
        say("멍!", 1200);
        nextBark = performance.now() + 4500;
        setMode("wait", 20000);
      } else {
        setMode("sit", 2000);
      }
    } else {
      chooseNext();
    }
  };

  const sitFrame = (now, wagging, panting) => {
    const wag = wagging && Math.floor(now / 110) % 2;
    if (panting) return wag ? "pantWag" : "pant";
    if (!wagging && now % 3600 < 150) return "blink";
    return wag ? "sitWag" : "sit";
  };

  const draw = (frame) => {
    const sprite = sprites[frame];
    const hanging = !!HANG[frame];
    if (frame !== shownFrame) {
      const size = `${sprite.width}x${sprite.height}`;
      if (size !== shownSize) {
        // 매달린 그림은 세로로 길다. 캔버스 크기를 바꾸고 강아지 칸 가운데에 맞춘다.
        canvas.width = sprite.width;
        canvas.height = sprite.height;
        canvas.style.width = `${sprite.width * SCALE}px`;
        canvas.style.height = `${sprite.height * SCALE}px`;
        canvas.style.left = `${((W - sprite.width) * SCALE) / 2}px`;
        shownSize = size;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(sprite, 0, 0);
      shownFrame = frame;
    }
    // 그림은 오른쪽을 보고 있다. 왼쪽으로 갈 때는 캔버스만 뒤집어 말풍선 글자는 그대로 둔다.
    const flip = dir < 0 && !hanging ? "scaleX(-1)" : "";
    const swing = hanging && drag ? `rotate(${drag.angle.toFixed(1)}deg)` : "";
    // 위쪽 가운데를 축으로 돌려 발이 앞으로 나가게 한다(몸을 뒤로 젖혀 버티는 모양).
    const lean = frame === "skid" ? `rotate(${-SKID_LEAN_DEG * dir}deg)` : "";
    const transform = `${swing} ${lean} ${flip}`.replace(/\s+/g, " ").trim();
    if (transform !== shownTransform) {
      canvas.style.transform = transform;
      shownTransform = transform;
    }
    root.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  };

  // 마우스가 그림이 칠해진 칸(주변 1칸 포함) 위에 있는지 본다. 좌우 반전을 반영한다.
  const opaqueAt = (cx, cy) => {
    const rows = FRAMES[shownFrame];
    if (!rows) return false;
    let gx = Math.floor((cx - x) / SCALE);
    const gy = Math.floor((cy - y) / SCALE);
    if (dir < 0) gx = W - 1 - gx;
    for (let oy = -1; oy <= 1; oy += 1) {
      const row = rows[gy + oy];
      if (!row) continue;
      for (let ox = -1; ox <= 1; ox += 1) {
        const c = row[gx + ox];
        if (c && c !== ".") return true;
      }
    }
    return false;
  };


  // 데스크톱 오버레이: 마우스가 이 동물(또는 공) 위에 있는지 호스트에 알린다. 호스트가 창의 클릭 통과를 켜고 끈다.
  const reportDogHover = (on) => {
    if (window.__petsHover) window.__petsHover("dog", !!on);
  };
  const hoverExtra = () => {
    if (!ball || !ball.throwable || !mouse) return false;
    return (
      mouse.x >= ball.x - 2 && mouse.x <= ball.x + ball.w + 2 && mouse.y >= ball.y - 2 && mouse.y <= ball.y + ball.h + 2
    );
  };

  const updateHover = () => {
    const on = !!(press || drag || (mouse && mode !== "leave" && opaqueAt(mouse.x, mouse.y)));
    const value = on ? "auto" : "none";
    if (value !== shownPointer) {
      canvas.style.pointerEvents = value;
      shownPointer = value;
    }
    reportDogHover(on || hoverExtra());
    if (ball) {
      const throwable = ball.state === "ground" && carry !== ball && mode !== "leave";
      if (throwable !== ball.throwable) {
        ball.el.classList.toggle("is-throwable", throwable);
        ball.throwable = throwable;
      }
    }
  };

  const step = (now) => {
    rafId = window.requestAnimationFrame(step);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const panting = now < pantUntil;
    let frame = "sit";
    let hop = 0;
    if (mode !== "move") {
      vx = 0;
      vy = 0;
    }

    if (ball && ball.state === "flying") {
      const g = ballGround(now);
      ball.x = g.gx - ball.w / 2;
      ball.y = g.gy - ball.h / 2 - g.lift;
      placeItem(ball);
      if (g.t >= 1) {
        ball.state = "ground";
        ball.y = g.gy - ball.h / 2;
        placeItem(ball);
      }
    }

    if (mode === "move") {
      if ((plan === "return" || plan === "owner") && mouse) {
        // 주인(커서)이 움직이면 계속 따라간다. 커서의 어느 쪽에 설지는 출발할 때 정한 followSide를 지킨다.
        const gap = plan === "return" ? 50 : 70;
        const drop = plan === "return" ? 24 : 20;
        [tx, ty] = clampPoint(...standFor(mouse.x + followSide * gap, mouse.y + drop, -followSide));
      }
      if (plan === "ball" && ball) {
        // 공이 굴러가는 동안 계속 공이 떨어질 자리를 쫓는다.
        const [cx, cy] = ball.state === "flying" ? [ballGround(now).gx, ballGround(now).gy] : itemCenter(ball);
        const facing = cx >= x + (W * SCALE) / 2 ? 1 : -1;
        [tx, ty] = clampPoint(...standFor(cx, cy, facing));
      }
      const spec = GAITS[gait];
      const dx = tx - x;
      const dy = ty - y;
      const dist = Math.hypot(dx, dy);
      const physical = !!RUN_ACCEL[gait] && !reducedMotion;
      if (!physical) {
        vx = 0;
        vy = 0;
      }
      // 빠르게 달리는 중에 목표를 스쳐 지나가면 바로 서지 않고 미끄러졌다가 돌아온다.
      if (dist < 3 && (!physical || Math.hypot(vx, vy) < SKID_SPEED)) {
        vx = 0;
        vy = 0;
        if (plan === "ball" && ball) {
          if (ball.state === "ground") {
            pickUp(ball);
            say(pick(["멍!", "♥"]), 900);
            pantUntil = now + 6000;
            if (mouse) {
              const side = mouse.x >= x + (W * SCALE) / 2 ? -1 : 1;
              dir = -side;
              followSide = side;
              plan = "return";
              moveTo(...standFor(mouse.x + side * 50, mouse.y + 24, -side), "run");
            } else {
              plan = "";
              dropCarried();
              setMode("sit", 2000);
            }
          } else {
            frame = sitFrame(now, true, true);
          }
        } else {
          arrive();
        }
      } else if (physical) {
        // 목표 가까이에서는 RUN_BRAKE의 60%로 서서히 멈출 수 있는 속도까지만 낸다.
        const want = Math.min(spec.speed, Math.sqrt(2 * RUN_BRAKE * 0.6 * dist));
        const wx = (dx / Math.max(dist, 0.001)) * want;
        const wy = (dy / Math.max(dist, 0.001)) * want;
        const speed = Math.hypot(vx, vy);
        const braking = vx * wx + vy * wy < 0 || want < speed;
        const rate = (braking ? RUN_BRAKE : RUN_ACCEL[gait]) * dt;
        let ex = wx - vx;
        let ey = wy - vy;
        const err = Math.hypot(ex, ey);
        if (err > rate) {
          ex *= rate / err;
          ey *= rate / err;
        }
        vx += ex;
        vy += ey;
        x += vx * dt;
        y += vy * dt;
        clamp();
        const speedNow = Math.hypot(vx, vy);
        if (Math.abs(vx) > 12) dir = vx > 0 ? 1 : -1;
        const skidding = vx * wx < 0 && Math.abs(vx) > SKID_SPEED;
        // 느릴 때는 걷는 그림, 빠를 때는 달리는 그림. 다리 움직임 빠르기를 실제 속도에 맞춘다.
        const cyc = speedNow < 75 ? GAITS.walk : spec;
        runPhase += ((dt * 1000) / cyc.frameMs) * Math.max(0.35, Math.min(1.2, speedNow / cyc.speed));
        if (skidding) {
          frame = "skid";
          kickDust(now, "#e6d6bb", true);
        } else {
          frame = cyc.cycle[Math.floor(runPhase) % cyc.cycle.length];
          if (cyc === spec) kickDust(now, "#e6d6bb", false);
        }
      } else {
        const move = Math.min(dist, spec.speed * dt);
        x += (dx / dist) * move;
        y += (dy / dist) * move;
        if (Math.abs(dx) > 1) dir = dx > 0 ? 1 : -1;
        frame = spec.cycle[Math.floor(now / spec.frameMs) % spec.cycle.length];
        if (spec.dustMs) kickDust(now, "#e6d6bb", false);
      }
    } else if (mode === "sit") {
      frame = sitFrame(now, Math.floor(now / 2400) % 3 === 0, panting);
      if (now > modeUntil) chooseNext();
    } else if (mode === "greet") {
      if (mouse) dir = mouse.x >= x + (W * SCALE) / 2 ? 1 : -1;
      frame = sitFrame(now, true, true);
      if (now > modeUntil) chooseNext();
    } else if (mode === "wait") {
      // 공을 내려놓고 던져 주기를 기다린다. 꼬리를 흔들며 가끔 짖는다.
      if (mouse) dir = mouse.x >= x + (W * SCALE) / 2 ? 1 : -1;
      frame = now < nextBark - 4200 ? "bark" : sitFrame(now, true, true);
      if (now > nextBark) {
        say(pick(["멍!", "멍! 멍!", "(던져줘)"]), 1100);
        nextBark = now + 4500;
      }
      if (now > modeUntil) {
        say("…", 1500);
        setMode("bored", 12000);
      }
    } else if (mode === "bored") {
      frame = Math.floor(now / 600) % 4 === 0 ? "lieWag" : "lie";
      if (now > modeUntil) {
        if (ball && ball.state === "ground") {
          removeItem(ball);
          ball = null;
        }
        chooseNext();
      }
    } else if (mode === "lie") {
      frame = Math.floor(now / 500) % 6 === 0 ? "lieWag" : "lie";
      if (now > modeUntil) chooseNext();
    } else if (mode === "sleep") {
      frame = Math.floor(now / 1400) % 2 ? "sleep1" : "sleep0";
      const z = ["z", "zZ", "zZz"][Math.floor(now / 700) % 3];
      if (bubble.textContent !== z || now > bubbleUntil) say(z, 800);
      if (now > modeUntil) {
        say("하암", 1200);
        setMode("sit", rand(2000, 3500));
      }
    } else if (mode === "dig") {
      frame = Math.floor(now / 120) % 2 ? "dig1" : "dig0";
      kickDust(now, "#8a6a45", true);
      if (now > modeUntil) {
        if (!bone && Math.random() < 0.3) {
          // 땅을 파다 뼈다귀를 찾았다.
          bone = makeItem("bone");
          pickUp(bone);
          say("!", 900);
          setMode("chew", rand(6000, 9000));
        } else {
          chooseNext();
        }
      }
    } else if (mode === "chew") {
      frame = Math.floor(now / 280) % 2 ? "chew" : "lie";
      if (now > modeUntil) {
        // 다 씹은 뼈다귀는 땅에 묻는다.
        if (bone) {
          removeItem(bone);
          bone = null;
          carry = null;
        }
        say("(묻었다)", 1400);
        setMode("dig", 1500);
      }
    } else if (mode === "bark") {
      const t = now - modeStart;
      frame = t % 450 < 220 ? "bark" : "sit";
      if (now > modeUntil) chooseNext();
    } else if (mode === "roll") {
      frame = Math.floor(now / 180) % 2 ? "roll1" : "roll0";
      if (now > modeUntil) setMode("sit", 2000);
    } else if (mode === "hop") {
      const t = (now - modeStart) / 260;
      hop = Math.abs(Math.sin(Math.PI * t)) * 9;
      frame = "happy";
      if (now > modeUntil) setMode(ball && ball.state === "ground" ? "wait" : "sit", ball ? 12000 : 2000);
    } else if (mode === "drag") {
      const px = mouse ? mouse.x : x + (W * SCALE) / 2;
      const py = mouse ? mouse.y : y + HANG_ANCHOR_Y;
      const vx = dt > 0 ? (px - drag.lastX) / dt : 0;
      drag.lastX = px;
      drag.vx += (vx - drag.vx) * 0.3;
      // 손을 빨리 옮기면 몸이 반대쪽으로 쏠렸다가 흔들리며 제자리로 돌아온다(감쇠 진자).
      const target = Math.max(-35, Math.min(35, -drag.vx * 0.05));
      drag.omega += ((target - drag.angle) * 90 - drag.omega * 5) * dt;
      drag.angle = Math.max(-55, Math.min(55, drag.angle + drag.omega * dt));
      x = px - (W * SCALE) / 2;
      y = py - HANG_ANCHOR_Y;
      frame = Math.floor(now / 130) % 2 ? "hang1" : "hang0";
    } else if (mode === "drop") {
      frame = "sit";
      if (now > modeUntil) {
        if (ball && (ball.state === "ground" || ball.state === "flying") && !reducedMotion) {
          // 공 놀이 중이었으면 내려놓자마자 공한테 다시 달려간다.
          plan = "ball";
          gait = "dash";
          setMode("move");
        } else {
          say(pick(["멍!", "헥헥 ♥", "♥"]), 1200);
          setMode("hop", 780);
        }
      }
    } else if (mode === "leave") {
      frame = "sit";
    }

    if (bubbleUntil && now > bubbleUntil) {
      bubble.classList.remove("is-shown");
      bubbleUntil = 0;
    }
    const realY = y;
    y -= hop;
    draw(frame);
    if (carry) holdItem(carry, frame);
    y = realY;
    updateHover();

    if (!nextBoneAt) nextBoneAt = now + rand(60000, 150000);
    if (now > nextBoneAt && !reducedMotion) {
      nextBoneAt = now + rand(60000, 150000);
      if (!bone && !carry && mode !== "wait") {
        spawnBone();
        // 쉬고 있으면 바로 알아챈다. 다른 일을 하는 중이면 그 일이 끝난 뒤 간다.
        if (bone && (mode === "sit" || mode === "lie" || mode === "greet")) goForBone();
      }
    }
  };

  const spawn = (state, fromRect) => {
    if (root) return;
    applyVariant(window.PixelPetVariants ? window.PixelPetVariants.choose("dog", VARIANTS, state.variant) : VARIANTS[0]);
    buildSprites();
    root = document.createElement("div");
    root.className = "pixel-pet-dog";
    root.style.width = `${W * SCALE}px`;
    root.style.height = `${H * SCALE}px`;
    root.setAttribute("aria-hidden", "true");
    canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    canvas.style.transformOrigin = `50% ${HANG_ANCHOR_Y}px`;
    ctx = canvas.getContext("2d");
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onCancel);
    canvas.addEventListener("lostpointercapture", onCancel);
    bubble = document.createElement("span");
    bubble.className = "pixel-pet-dog-bubble";
    root.appendChild(bubble);
    root.appendChild(canvas);
    document.body.appendChild(root);
    if (fromRect) {
      x = fromRect.left + fromRect.width / 2 - (W * SCALE) / 2;
      y = fromRect.bottom + 4;
    } else {
      x = Number(state.x);
      y = Number(state.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        x = window.innerWidth / 2;
        y = window.innerHeight / 2;
      }
    }
    dir = state.dir === -1 ? -1 : 1;
    clamp();
    shownFrame = "";
    shownSize = "";
    shownTransform = null;
    shownPointer = "";
    press = null;
    drag = null;
    last = 0;
    gait = "walk";
    plan = "";
    nextBoneAt = 0;
    if (fromRect) {
      setMode("hop", 780);
      say("멍!", 1200);
    } else {
      chooseNext();
    }
    rafId = window.requestAnimationFrame(step);
  };

  const despawn = () => {
    if (!root) return;
    setMode("leave");
    say("멍멍!", 900);
    const leaving = root;
    const items = [ball, bone];
    window.setTimeout(() => {
      leaving.style.opacity = "0";
      items.forEach((item) => {
        if (item && item.el) item.el.style.opacity = "0";
      });
    }, 500);
    window.setTimeout(() => {
      window.cancelAnimationFrame(rafId);
      leaving.remove();
      items.forEach(removeItem);
      reportDogHover(false);
      if (root === leaving) {
        root = null;
        mode = "off";
        ball = null;
        bone = null;
        carry = null;
      }
    }, 1200);
  };

  const saveState = () => {
    if (root && mode !== "leave") {
      writeState({ on: true, x: Math.round(x), y: Math.round(y), dir, variant: variant.name });
    }
  };

  const startDrag = () => {
    drag = { angle: 0, omega: 0, vx: 0, lastX: mouse ? mouse.x : x + (W * SCALE) / 2 };
    if (carry) dropCarried();
    plan = "";
    gait = "walk";
    setMode("drag");
    say(pick(["깨갱!", "멍?!", "낑…", "(데롱데롱)"]), 1400);
    canvas.style.cursor = "grabbing";
  };

  const endDrag = () => {
    // 매달린 그림의 아래쪽(머리) 높이에 내려선다.
    y += (HANG.hang0.length - H) * SCALE;
    drag = null;
    canvas.style.cursor = "";
    clamp();
    setMode("drop", 250);
  };

  // 누른 채 5px 넘게 움직이면 드래그, 그 전에 떼면 클릭(tap)으로 본다.
  // 포인터 캡처를 잡아 두므로 손을 뗄 때 마우스가 버튼 위에 있어도 그 버튼은 눌리지 않는다.
  const onDown = (event) => {
    if (event.button !== 0 || !root || mode === "leave") return;
    event.preventDefault();
    event.stopPropagation();
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch (error) {
      // 캡처를 못 잡아도 드래그는 캔버스 위에서 계속된다.
    }
    press = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };

  const onMove = (event) => {
    if (!press || event.pointerId !== press.id) return;
    mouse = { x: event.clientX, y: event.clientY };
    if (!drag && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) startDrag();
  };

  const onUp = (event) => {
    if (!press || event.pointerId !== press.id) return;
    event.preventDefault();
    event.stopPropagation();
    press = null;
    suppressClickUntil = performance.now() + 400;
    try {
      canvas.releasePointerCapture(event.pointerId);
    } catch (error) {
      // 이미 풀렸으면 그대로 둔다.
    }
    if (drag) endDrag();
    else tap(event);
  };

  const onCancel = () => {
    press = null;
    if (drag) endDrag();
  };

  const onBallDown = (event) => {
    if (event.button !== 0 || !ball || !ball.throwable || !root || mode === "leave") return;
    event.preventDefault();
    event.stopPropagation();
    try {
      ball.el.setPointerCapture(event.pointerId);
    } catch (error) {
      // 캡처를 못 잡아도 아래 click 차단으로 막는다.
    }
    suppressClickUntil = performance.now() + 600;
    throwBall();
  };

  const onClickCapture = (event) => {
    // 강아지나 공을 누르거나 놓은 직후의 click이 뒤 화면 요소로 가지 않게 한 번 더 막는다.
    if (performance.now() < suppressClickUntil) {
      suppressClickUntil = 0;
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const tap = (event) => {
    if (mouse) dir = event.clientX >= x + (W * SCALE) / 2 ? 1 : -1;
    if (mode === "sleep") {
      say("…멍?", 1500);
      setMode("sit", 2500);
    } else if (ball && ball.state === "ground") {
      say(pick(["멍! 멍!", "(공 던져줘)"]), 1300);
      setMode("hop", 780);
    } else if (carry || mode === "move" || mode === "chew") {
      say("♥", 1000);
    } else if (Math.random() < 0.5) {
      plan = "";
      say("헥헥 ♥", 2000);
      setMode("roll", 2400);
    } else {
      plan = "";
      offerBall();
    }
  };

  const start = () => {
    document.addEventListener("click", onClickCapture, true);
    document.addEventListener(
      "pointermove",
      (event) => {
        mouse = { x: event.clientX, y: event.clientY };
      },
      { passive: true },
    );
    window.addEventListener("resize", () => {
      if (root) clamp();
    });
    // 클릭이 통과되는 동안에는 mousemove만 전달될 수 있다.
    document.addEventListener(
      "mousemove",
      (event) => {
        mouse = { x: event.clientX, y: event.clientY };
      },
      { passive: true },
    );
    window.addEventListener("pagehide", saveState);
    window.addEventListener("beforeunload", saveState);
    window.__pets = window.__pets || {};
    window.__pets.dog = {
      label: "강아지",
      variant: () => (root ? variant.name : ""),
      isOn: () => !!root && mode !== "leave",
      hasState: () => readState().on !== undefined,
      show: (fromRect) => {
        if (root) return;
        writeState({ on: true });
        spawn({}, fromRect || null);
      },
      hide: () => {
        if (!root || mode === "leave") return;
        writeState({ on: false });
        despawn();
      },
      toggle: () => {
        if (root && mode !== "leave") window.__pets.dog.hide();
        else window.__pets.dog.show();
      },
    };
    const state = readState();
    if (state.on) spawn(state, null);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();;

// ===== renderer/petkit.js =====
// 고양이·강아지를 뺀 동물들이 함께 쓰는 엔진. 고양이·강아지는 먼저 만든 독립 스크립트라 이 엔진을 쓰지 않는다.
// 동물 스크립트는 PetKit.create(def)에 그림(window.PET_SPRITES[key])과 행동 함수만 넘긴다.
// 엔진이 맡는 것: 그리기와 좌우 반전, 이동(gait), 말풍선, 소품, 드래그(매달린 그림과 감쇠 진자 흔들림),
// 누르기와 드래그 구분, 클릭 통과 보고, 위치 저장, 트레이 켜고 끄기 등록.
//
// def 필드
//   key, label, hello, bye, dragLines, hangFrameMs
//   gaits: { 이름: { speed, frameMs, cycle(배열이나 (p)=>배열), period?, motion?(phase, p) => {frame, speed, lift} } }
//   start(p, restored)  켤 때 첫 행동. restored는 저장된 위치에서 이어 가는지
//   chooseNext(p)       할 일이 끝났을 때 다음 행동
//   update(p, now, dt)  엔진이 모르는 mode의 그림 이름을 돌려준다(행동 진행도 여기서)
//   track(p, now)       move 중 매 프레임. 목표 갱신, {frame, lift}로 그림과 높이를 덮어쓸 수 있다
//   arrive(p, plan)     move 목표에 닿았을 때
//   tick(p, now, dt)    매 프레임 항상(소품 생성 타이머, 놀람 감지 등)
//   tap(p, event)       눌렀다 뗐을 때
//   grabbed(p)          드래그 시작, whileDragged(p, now, dt) 매달린 동안 매 프레임, dropped(p) 내려놓은 뒤, cleanup(p) 끌 때 소품 정리
(() => {
  if (window.PetKit) return;

  const SCALE = 3;
  const EDGE = 8;
  // 페이지가 스크립트보다 먼저 window.PIXEL_PETS = { topGap, storagePrefix }를 정하면 그 값을 쓴다.
  const CFG = window.PIXEL_PETS || {};
  const TOP_GAP = typeof CFG.topGap === "number" ? CFG.topGap : 8;
  const STORAGE_PREFIX = CFG.storagePrefix || "pixel_pets_";

  const style = document.createElement("style");
  style.textContent = `
.pet-root {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 5500;
  pointer-events: none;
  transition: opacity 0.6s;
  will-change: transform;
}
.pet-root canvas {
  position: absolute;
  left: 0;
  top: 0;
  display: block;
  image-rendering: pixelated;
  pointer-events: none;
  cursor: grab;
  touch-action: none;
}
.pet-bubble {
  position: absolute;
  left: 50%;
  bottom: 100%;
  transform: translateX(-50%);
  padding: 2px 7px;
  border: 1px solid #2b1d14;
  border-radius: 8px;
  background: #fffaf0;
  color: #2b1d14;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
  opacity: 0;
  transition: opacity 0.2s;
}
.pet-bubble.is-shown {
  opacity: 1;
}
.pet-item {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 5499;
  pointer-events: none;
  will-change: transform;
  transition: opacity 0.5s;
}
.pet-item canvas {
  display: block;
  image-rendering: pixelated;
}
.pet-item.is-new canvas {
  animation: pet-pop 0.35s ease-out;
}
@keyframes pet-pop {
  0% { transform: scale(0); }
  70% { transform: scale(1.3); }
  100% { transform: scale(1); }
}
.pet-puff {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 5498;
  width: 6px;
  height: 6px;
  pointer-events: none;
  animation: pet-puff var(--puff-ms, 0.55s) ease-out forwards;
}
@keyframes pet-puff {
  from { opacity: 0.95; transform: translate(var(--puff-x), var(--puff-y)) scale(1); }
  to { opacity: 0; transform: translate(calc(var(--puff-x) + var(--puff-dx)), calc(var(--puff-y) + var(--puff-dy))) scale(var(--puff-grow, 1.8)); }
}
`;
  document.head.appendChild(style);

  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (items) => items[Math.floor(Math.random() * items.length)];
  const reducedMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const paint = (rows, palette) => {
    const sprite = document.createElement("canvas");
    sprite.width = rows[0].length;
    sprite.height = rows.length;
    const sctx = sprite.getContext("2d");
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x += 1) {
        const color = palette[row[x]];
        if (color && row[x] !== ".") {
          sctx.fillStyle = color;
          sctx.fillRect(x, y, 1, 1);
        }
      }
    });
    return sprite;
  };

  const create = (def) => {
    const art = window.PET_SPRITES && window.PET_SPRITES[def.key];
    if (!art) return;
    const W = art.W;
    const H = art.H;
    const FRAMES = art.frames;
    const HANG = art.hang;
    const HANG_ANCHOR_Y = (art.hangAnchorRow + 0.5) * SCALE;
    const STORAGE_KEY = `${STORAGE_PREFIX}${def.key}_v1`;
    const sprites = {};
    // 색 변형(art.variants: [{ name, weight, palette }]). 켤 때 하나 고르고 저장해 두며, 껐다 켤 때만 새로 고른다.
    const VARIANTS = art.variants && art.variants.length ? art.variants : [{ name: "" }];
    let variant = VARIANTS[0];
    let palette = art.palette;

    let root = null;
    let canvas = null;
    let ctx = null;
    let bubble = null;
    let rafId = 0;
    let last = 0;
    let shownFrame = "";
    let shownSize = "";
    let shownTransform = null;
    let shownPointer = "";
    let drawX = 0;
    let drawY = 0;
    let bubbleUntil = 0;
    let press = null;
    let drag = null;
    let suppressClickUntil = 0;
    let lastMouse = null;
    const items = new Set();

    // 행동 스크립트에 넘기는 상태와 도구. x·y는 그림 왼쪽 위(화면 좌표), dir은 1이 오른쪽.
    const p = {
      key: def.key,
      W,
      H,
      SCALE,
      w: W * SCALE,
      h: H * SCALE,
      x: 0,
      y: 0,
      tx: 0,
      ty: 0,
      dir: 1,
      mode: "off",
      modeStart: 0,
      modeUntil: 0,
      moveStart: 0,
      gait: "",
      plan: "",
      mouse: null,
      mouseSpeed: 0,
      lift: 0,
      spin: 0,
      data: {},
      reducedMotion,
      rand,
      pick,
      art,
    };

    // 점검용: 시험 코드가 window.__petKitDebug를 만들어 두면 내부 상태를 들여다볼 수 있다.
    if (window.__petKitDebug) window.__petKitDebug[def.key] = p;

    const bounds = () => ({
      minX: EDGE,
      minY: TOP_GAP,
      maxX: Math.max(EDGE, window.innerWidth - p.w - EDGE),
      maxY: Math.max(TOP_GAP, window.innerHeight - p.h - EDGE),
    });
    p.bounds = bounds;
    p.clampPoint = (px, py) => {
      const b = bounds();
      return [Math.min(b.maxX, Math.max(b.minX, px)), Math.min(b.maxY, Math.max(b.minY, py))];
    };
    p.randomSpot = () => {
      const b = bounds();
      return [rand(b.minX, b.maxX), rand(b.minY, b.maxY)];
    };
    // 지금 자리에서 dist만큼 떨어진 아무 곳(화면 안).
    p.spotNear = (dist) => {
      const angle = rand(0, Math.PI * 2);
      return p.clampPoint(p.x + Math.cos(angle) * dist, p.y + Math.sin(angle) * dist * 0.7);
    };
    p.center = () => [p.x + p.w / 2, p.y + p.h / 2];
    p.mouseDist = () => {
      if (!p.mouse) return Infinity;
      const [cx, cy] = p.center();
      return Math.hypot(p.mouse.x - cx, p.mouse.y - cy);
    };
    p.faceMouse = () => {
      if (p.mouse) p.dir = p.mouse.x >= p.x + p.w / 2 ? 1 : -1;
    };
    p.next = () => def.chooseNext(p);
    p.setMode = (next, ms) => {
      p.mode = next;
      p.modeStart = performance.now();
      p.modeUntil = p.modeStart + (ms || 0);
    };
    p.moveTo = (px, py, gait) => {
      [p.tx, p.ty] = p.clampPoint(px, py);
      p.gait = gait;
      p.moveStart = performance.now();
      p.setMode("move");
    };
    p.say = (text, ms) => {
      if (!bubble) return;
      bubble.textContent = text;
      bubble.classList.add("is-shown");
      bubbleUntil = performance.now() + ms;
    };
    p.bubbleText = () => (bubble ? bubble.textContent : "");
    p.bubbleShown = () => !!bubbleUntil;
    // 그림 칸 좌표(오른쪽을 볼 때)를 화면 좌표로. 왼쪽을 보면 좌우를 바꾼다.
    p.gridToScreen = (gx, gy, facing) => {
      const f = facing === undefined ? p.dir : facing;
      return [p.x + (f > 0 ? gx : W - gx) * SCALE, p.y + gy * SCALE];
    };
    // 그림 칸 (gx, gy)를 화면 (cx, cy)에 두려면 서야 할 좌표.
    p.standFor = (gx, gy, cx, cy, facing) => [cx - (facing > 0 ? gx : W - gx) * SCALE, cy - gy * SCALE];

    // ---------- 소품 ----------
    p.makeItem = (name, cx, cy) => {
      const rows = art.items[name];
      const el = document.createElement("div");
      el.className = "pet-item is-new";
      const itemCanvas = paint(rows, palette);
      itemCanvas.style.width = `${rows[0].length * SCALE}px`;
      itemCanvas.style.height = `${rows.length * SCALE}px`;
      el.appendChild(itemCanvas);
      document.body.appendChild(el);
      window.setTimeout(() => el.classList.remove("is-new"), 400);
      const item = { name, el, canvas: itemCanvas, w: rows[0].length * SCALE, h: rows.length * SCALE, x: 0, y: 0, data: {} };
      item.x = cx - item.w / 2;
      item.y = cy - item.h / 2;
      p.placeItem(item);
      items.add(item);
      return item;
    };
    p.placeItem = (item, rotate) => {
      item.el.style.transform = `translate(${Math.round(item.x)}px, ${Math.round(item.y)}px)${rotate ? ` rotate(${rotate}deg)` : ""}`;
    };
    p.setItemArt = (item, name) => {
      const rows = art.items[name];
      const next = paint(rows, palette);
      item.canvas.width = next.width;
      item.canvas.height = next.height;
      item.canvas.getContext("2d").drawImage(next, 0, 0);
      item.name = name;
    };
    p.removeItem = (item, fade) => {
      if (!item || !items.has(item)) return;
      items.delete(item);
      if (fade) {
        item.el.style.opacity = "0";
        window.setTimeout(() => item.el.remove(), 550);
      } else {
        item.el.remove();
      }
    };
    p.itemCenter = (item) => [item.x + item.w / 2, item.y + item.h / 2];
    // 깃털처럼 흔들리며 떨어지다 사라지는 소품. 엔진이 움직이고 지운다.
    // vx·vy로 처음에 튀어 나가고(위로 뜨려면 vy를 음수로), 공기 저항에 느려진 뒤 fall 속도로 흔들리며 내려앉는다.
    p.drift = (name, cx, cy, opts) => {
      const item = p.makeItem(name, cx, cy);
      item.drift = Object.assign(
        { vx: 0, vy: 0, fall: 28, gravity: 140, sway: 12, swayHz: 3.2, ms: 3200, phase: rand(0, Math.PI * 2) },
        opts || {},
        { start: performance.now(), px: item.x, py: item.y },
      );
      return item;
    };
    // 먼지, 껍질 부스러기 같은 작은 점.
    p.puff = (px, py, color, dx, dy, opts) => {
      const o = opts || {};
      const dot = document.createElement("div");
      dot.className = "pet-puff";
      dot.style.background = color;
      if (o.size) {
        dot.style.width = `${o.size}px`;
        dot.style.height = `${o.size}px`;
      }
      dot.style.setProperty("--puff-x", `${Math.round(px)}px`);
      dot.style.setProperty("--puff-y", `${Math.round(py)}px`);
      dot.style.setProperty("--puff-dx", `${Math.round(dx)}px`);
      dot.style.setProperty("--puff-dy", `${Math.round(dy)}px`);
      if (o.ms) dot.style.setProperty("--puff-ms", `${o.ms / 1000}s`);
      if (o.grow !== undefined) dot.style.setProperty("--puff-grow", String(o.grow));
      document.body.appendChild(dot);
      window.setTimeout(() => dot.remove(), (o.ms || 550) + 100);
    };

    const readState = () => {
      try {
        return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null") || {};
      } catch (error) {
        return {};
      }
    };
    const writeState = (state) => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (error) {
        // 저장소를 못 쓰면 이번 실행에서만 산다.
      }
    };

    const reportHover = (on) => {
      if (window.__petsHover) window.__petsHover(def.key, !!on);
    };

    const draw = (frame) => {
      const sprite = sprites[frame] || sprites[def.idleFrame];
      const hanging = !!HANG[frame];
      if (frame !== shownFrame) {
        const size = `${sprite.width}x${sprite.height}`;
        if (size !== shownSize) {
          // 매달린 그림은 크기가 다르다. 캔버스 크기를 바꾸고 동물 칸 가운데에 맞춘다.
          canvas.width = sprite.width;
          canvas.height = sprite.height;
          canvas.style.width = `${sprite.width * SCALE}px`;
          canvas.style.height = `${sprite.height * SCALE}px`;
          canvas.style.left = `${((W - sprite.width) * SCALE) / 2}px`;
          canvas.style.transformOrigin = hanging ? `50% ${HANG_ANCHOR_Y}px` : "50% 60%";
          shownSize = size;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(sprite, 0, 0);
        shownFrame = frame;
      }
      // 그림은 오른쪽을 본다. 왼쪽으로 갈 때는 캔버스만 뒤집어 말풍선 글자는 그대로 둔다.
      const flip = p.dir < 0 && !hanging ? "scaleX(-1)" : "";
      const turn = hanging && drag ? `rotate(${drag.angle.toFixed(1)}deg)` : p.spin ? `rotate(${p.spin.toFixed(1)}deg)` : "";
      const transform = `${turn} ${flip}`.trim();
      if (transform !== shownTransform) {
        canvas.style.transform = transform;
        shownTransform = transform;
      }
      drawX = p.x;
      drawY = p.y - p.lift;
      root.style.transform = `translate(${Math.round(drawX)}px, ${Math.round(drawY)}px)`;
    };

    // 마우스가 그림이 칠해진 칸(주변 1칸 포함) 위에 있는지 본다. 좌우 반전과 높이(lift)를 반영한다.
    const opaqueAt = (cx, cy) => {
      const rows = FRAMES[shownFrame];
      if (!rows) return false;
      let gx = Math.floor((cx - drawX) / SCALE);
      const gy = Math.floor((cy - drawY) / SCALE);
      if (p.dir < 0) gx = W - 1 - gx;
      for (let oy = -1; oy <= 1; oy += 1) {
        const row = rows[gy + oy];
        if (!row) continue;
        for (let ox = -1; ox <= 1; ox += 1) {
          const c = row[gx + ox];
          if (c && c !== ".") return true;
        }
      }
      return false;
    };

    const updateHover = () => {
      const on = !!(press || drag || (p.mouse && p.mode !== "leave" && opaqueAt(p.mouse.x, p.mouse.y)));
      const value = on ? "auto" : "none";
      if (value !== shownPointer) {
        canvas.style.pointerEvents = value;
        shownPointer = value;
        reportHover(on);
      }
    };

    const gaitFrames = (spec) => (typeof spec.cycle === "function" ? spec.cycle(p) : spec.cycle);

    const stepItems = (now, dt) => {
      items.forEach((item) => {
        if (!item.drift) return;
        const d = item.drift;
        const t = (now - d.start) / 1000;
        d.vx -= d.vx * Math.min(1, 2.2 * dt);
        d.vy = Math.min(d.fall, d.vy + d.gravity * dt);
        d.px += d.vx * dt;
        d.py += d.vy * dt;
        // 떨어질 때만 좌우로 하늘거린다(튀어 오르는 동안은 흔들림을 줄인다).
        const settle = Math.max(0, Math.min(1, (d.vy + 20) / (d.fall + 20)));
        const wave = Math.sin(t * d.swayHz + d.phase);
        item.x = d.px + wave * d.sway * settle;
        item.y = d.py;
        p.placeItem(item, wave * 30 * settle + d.vx * 0.15);
        if (now - d.start > d.ms) p.removeItem(item, true);
      });
    };

    const step = (now) => {
      if (!root) return;
      rafId = window.requestAnimationFrame(step);
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (p.mouse && lastMouse && dt > 0) {
        const v = Math.hypot(p.mouse.x - lastMouse.x, p.mouse.y - lastMouse.y) / dt;
        p.mouseSpeed += (v - p.mouseSpeed) * 0.35;
      } else {
        p.mouseSpeed *= 0.8;
      }
      lastMouse = p.mouse ? { x: p.mouse.x, y: p.mouse.y } : null;
      p.lift = 0;
      p.spin = 0;
      stepItems(now, dt);
      if (def.tick && p.mode !== "leave" && p.mode !== "drag") def.tick(p, now, dt);
      if (def.whileDragged && p.mode === "drag") def.whileDragged(p, now, dt);

      let frame = def.idleFrame;
      if (p.mode === "move") {
        const spec = def.gaits[p.gait];
        const override = def.track ? def.track(p, now) : null;
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        const dist = Math.hypot(dx, dy);
        let speed = spec.speed;
        const cycle = gaitFrames(spec);
        frame = cycle[Math.floor(now / spec.frameMs) % cycle.length];
        if (spec.motion) {
          const phase = ((now - p.moveStart) % spec.period) / spec.period;
          const m = spec.motion(phase, p);
          frame = m.frame;
          speed *= m.speed;
          p.lift = m.lift || 0;
        }
        if (override) {
          if (override.frame) frame = override.frame;
          if (override.lift !== undefined) p.lift = override.lift;
        }
        if (dist < 3) {
          const plan = p.plan;
          p.plan = "";
          p.lift = 0;
          def.arrive(p, plan);
          if (p.mode === "move") frame = gaitFrames(def.gaits[p.gait])[0];
          else frame = def.update(p, now, dt) || def.idleFrame;
        } else {
          const move = Math.min(dist, speed * dt);
          p.x += (dx / dist) * move;
          p.y += (dy / dist) * move;
          if (Math.abs(dx) > 1) p.dir = dx > 0 ? 1 : -1;
        }
      } else if (p.mode === "drag") {
        const px = p.mouse ? p.mouse.x : p.x + p.w / 2;
        const py = p.mouse ? p.mouse.y : p.y + HANG_ANCHOR_Y;
        const vx = dt > 0 ? (px - drag.lastX) / dt : 0;
        drag.lastX = px;
        drag.vx += (vx - drag.vx) * 0.3;
        // 손을 빨리 옮기면 몸이 반대쪽으로 쏠렸다가 흔들리며 제자리로 돌아온다(감쇠 진자).
        const target = Math.max(-35, Math.min(35, -drag.vx * 0.05));
        drag.omega += ((target - drag.angle) * 90 - drag.omega * 5) * dt;
        drag.angle = Math.max(-55, Math.min(55, drag.angle + drag.omega * dt));
        p.x = px - p.w / 2;
        p.y = py - HANG_ANCHOR_Y;
        frame = Math.floor(now / (def.hangFrameMs || 140)) % 2 ? "hang1" : "hang0";
      } else if (p.mode === "drop") {
        frame = def.idleFrame;
        if (now > p.modeUntil) {
          if (def.dropped) def.dropped(p);
          else def.chooseNext(p);
        }
      } else if (p.mode === "leave") {
        frame = def.idleFrame;
      } else {
        frame = def.update(p, now, dt) || def.idleFrame;
      }

      if (bubbleUntil && now > bubbleUntil) {
        bubble.classList.remove("is-shown");
        bubbleUntil = 0;
      }
      draw(frame);
      updateHover();
    };

    const spawn = (state) => {
      if (root) return;
      const V = window.PixelPetVariants;
      const next = V ? V.choose(def.key, VARIANTS, state.variant) : VARIANTS[0];
      if (next !== variant || !sprites[def.idleFrame]) {
        variant = next;
        palette = Object.assign({}, art.palette, variant.palette || {});
        Object.keys(FRAMES).forEach((name) => {
          sprites[name] = paint(FRAMES[name], palette);
        });
        Object.keys(HANG).forEach((name) => {
          sprites[name] = paint(HANG[name], palette);
        });
      }
      p.variant = variant.name;
      root = document.createElement("div");
      root.className = "pet-root";
      root.style.width = `${p.w}px`;
      root.style.height = `${p.h}px`;
      root.setAttribute("aria-hidden", "true");
      canvas = document.createElement("canvas");
      ctx = canvas.getContext("2d");
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);
      canvas.addEventListener("pointerup", onUp);
      canvas.addEventListener("pointercancel", onCancel);
      canvas.addEventListener("lostpointercapture", onCancel);
      bubble = document.createElement("span");
      bubble.className = "pet-bubble";
      root.appendChild(bubble);
      root.appendChild(canvas);
      document.body.appendChild(root);
      p.x = Number(state.x);
      p.y = Number(state.y);
      const restored = Number.isFinite(p.x) && Number.isFinite(p.y);
      if (!restored) [p.x, p.y] = p.randomSpot();
      [p.x, p.y] = p.clampPoint(p.x, p.y);
      p.dir = state.dir === -1 ? -1 : 1;
      p.data = {};
      p.plan = "";
      p.gait = Object.keys(def.gaits)[0];
      shownFrame = "";
      shownSize = "";
      shownTransform = null;
      shownPointer = "";
      press = null;
      drag = null;
      last = 0;
      if (def.hello) p.say(def.hello, 1200);
      if (def.start) def.start(p, restored);
      else def.chooseNext(p);
      rafId = window.requestAnimationFrame(step);
    };

    const despawn = () => {
      if (!root) return;
      p.setMode("leave");
      if (def.bye) p.say(def.bye, 900);
      const leaving = root;
      const leavingItems = Array.from(items);
      window.setTimeout(() => {
        leaving.style.opacity = "0";
        leavingItems.forEach((item) => {
          item.el.style.opacity = "0";
        });
      }, 500);
      window.setTimeout(() => {
        window.cancelAnimationFrame(rafId);
        leaving.remove();
        leavingItems.forEach((item) => p.removeItem(item));
        if (def.cleanup) def.cleanup(p);
        reportHover(false);
        if (root === leaving) {
          root = null;
          p.mode = "off";
        }
      }, 1200);
    };

    const saveState = () => {
      if (root && p.mode !== "leave") {
        writeState({ on: true, x: Math.round(p.x), y: Math.round(p.y), dir: p.dir, variant: variant.name });
      }
    };

    const startDrag = () => {
      drag = { angle: 0, omega: 0, vx: 0, lastX: p.mouse ? p.mouse.x : p.x + p.w / 2 };
      p.plan = "";
      if (def.grabbed) def.grabbed(p);
      p.setMode("drag");
      if (def.dragLines) p.say(pick(def.dragLines), 1400);
      canvas.style.cursor = "grabbing";
    };

    const endDrag = () => {
      // 매달린 그림의 아래쪽 높이에 내려선다.
      p.y += (HANG.hang0.length - H) * SCALE;
      drag = null;
      canvas.style.cursor = "";
      [p.x, p.y] = p.clampPoint(p.x, p.y);
      p.setMode("drop", 250);
    };

    // 누른 채 5px 넘게 움직이면 드래그, 그 전에 떼면 누르기(tap)로 본다.
    // 포인터 캡처를 잡아 두므로 손을 뗄 때 마우스가 다른 것 위에 있어도 그쪽은 눌리지 않는다.
    const onDown = (event) => {
      if (event.button !== 0 || !root || p.mode === "leave") return;
      event.preventDefault();
      event.stopPropagation();
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch (error) {
        // 캡처를 못 잡아도 드래그는 캔버스 위에서 계속된다.
      }
      press = { id: event.pointerId, x: event.clientX, y: event.clientY };
    };
    const onMove = (event) => {
      if (!press || event.pointerId !== press.id) return;
      p.mouse = { x: event.clientX, y: event.clientY };
      if (!drag && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) startDrag();
    };
    const onUp = (event) => {
      if (!press || event.pointerId !== press.id) return;
      event.preventDefault();
      event.stopPropagation();
      press = null;
      suppressClickUntil = performance.now() + 400;
      try {
        canvas.releasePointerCapture(event.pointerId);
      } catch (error) {
        // 이미 풀렸으면 그대로 둔다.
      }
      if (drag) endDrag();
      else if (def.tap) def.tap(p, event);
    };
    const onCancel = () => {
      press = null;
      if (drag) endDrag();
    };
    const onClickCapture = (event) => {
      if (performance.now() < suppressClickUntil) {
        suppressClickUntil = 0;
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const start = () => {
      document.addEventListener("click", onClickCapture, true);
      const track = (event) => {
        p.mouse = { x: event.clientX, y: event.clientY };
      };
      document.addEventListener("pointermove", track, { passive: true });
      // 클릭이 통과되는 동안에는 mousemove만 전달될 수 있다.
      document.addEventListener("mousemove", track, { passive: true });
      window.addEventListener("resize", () => {
        if (root) [p.x, p.y] = p.clampPoint(p.x, p.y);
      });
      window.addEventListener("pagehide", saveState);
      window.addEventListener("beforeunload", saveState);
      window.__pets = window.__pets || {};
      const api = {
        label: def.label,
        variant: () => (root ? variant.name : ""),
        isOn: () => !!root && p.mode !== "leave",
        hasState: () => readState().on !== undefined,
        show: () => {
          if (root) return;
          writeState({ on: true });
          spawn({});
        },
        hide: () => {
          if (!root || p.mode === "leave") return;
          writeState({ on: false });
          despawn();
        },
        toggle: () => {
          if (root && p.mode !== "leave") api.hide();
          else api.show();
        },
      };
      window.__pets[def.key] = api;
      const state = readState();
      if (state.on) spawn(state);
    };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
  };

  window.PetKit = { create, SCALE };
})();;

// ===== renderer/sprites/pigeon.js =====
// tools/pigeon_build.py가 만든 그림 데이터. 직접 고치지 말고 생성기를 고친 뒤 다시 만든다.
window.PET_SPRITES = window.PET_SPRITES || {};
window.PET_SPRITES.pigeon = {
 "W": 20,
 "H": 16,
 "palette": {
  "o": "#25232b",
  "g": "#9ea4b8",
  "l": "#c4c9d6",
  "d": "#6d7387",
  "k": "#34363f",
  "h": "#828aa1",
  "n": "#4fa889",
  "p": "#9a6db5",
  "e": "#ff7a2a",
  "c": "#eceff4",
  "b": "#3a3a44",
  "f": "#e8667e",
  "t": "#f0cd86",
  "u": "#b9793a",
  "w": "#f4f5f8"
 },
 "variants": [
  {
   "name": "회색 비둘기",
   "weight": 5
  },
  {
   "name": "흰 비둘기",
   "weight": 1.5,
   "palette": {
    "g": "#eceef3",
    "l": "#ffffff",
    "d": "#c9cdd6",
    "k": "#d4d7df",
    "h": "#dcdfe7",
    "n": "#cfe8de",
    "p": "#e2d6ec",
    "b": "#b8bcc6",
    "c": "#ffffff"
   }
  },
  {
   "name": "갈색 비둘기",
   "weight": 1.5,
   "palette": {
    "g": "#b98a6e",
    "l": "#d6b096",
    "d": "#8a5a42",
    "k": "#6b4636",
    "h": "#a8775c",
    "n": "#a89a5a",
    "p": "#a2687a",
    "b": "#6b4030",
    "c": "#e8d2c0"
   }
  },
  {
   "name": "검은 비둘기",
   "weight": 1,
   "palette": {
    "g": "#4a4c58",
    "l": "#6a6d7a",
    "d": "#34363f",
    "k": "#25262d",
    "h": "#3f414c",
    "b": "#22232a",
    "c": "#8a8d98"
   }
  }
 ],
 "frames": {
  "stand": [
   "....................",
   "..............oo....",
   ".............ohhoo..",
   "............ohhehco.",
   "............ohhhhobo",
   "...........onhhhhoo.",
   ".......ooooonnnno...",
   "..ooooogggggnpppo...",
   "oodddlklklllppppo...",
   "kdddddklkllllgggo...",
   "kkddddlklllllgggo...",
   "oooooklklllggggo....",
   ".....ooddddddoo.....",
   ".......ooofofo......",
   ".........ofofo......",
   "........offfffo....."
  ],
  "blink": [
   "....................",
   "..............oo....",
   ".............ohhoo..",
   "............ohhhhco.",
   "............ohhhhobo",
   "...........onhhhhoo.",
   ".......ooooonnnno...",
   "..ooooogggggnpppo...",
   "oodddlklklllppppo...",
   "kdddddklkllllgggo...",
   "kkddddlklllllgggo...",
   "oooooklklllggggo....",
   ".....ooddddddoo.....",
   ".......ooofofo......",
   ".........ofofo......",
   "........offfffo....."
  ],
  "walk0": [
   "....................",
   "...............oo...",
   "..............ohhoo.",
   ".............ohhehco",
   ".............ohhhhob",
   "............onhhhhoo",
   ".......ooooonnnnno..",
   "..ooooogggggnppppo..",
   "oodddlklklllgpppo...",
   "kdddddklkllllgggo...",
   "kkddddlklllllgggo...",
   "oooooklklllggggo....",
   ".....ooddddddoo.....",
   ".......ooofoofo.....",
   ".........ofo.ofo....",
   "........offfofffo..."
  ],
  "walk1": [
   "....................",
   "...............oo...",
   "..............ohhoo.",
   ".............ohhehco",
   ".............ohhhhob",
   "............onhhhhoo",
   ".......ooooonnnnno..",
   "..ooooogggggnppppo..",
   "oodddlklklllgpppo...",
   "kdddddklkllllgggo...",
   "kkddddlklllllgggo...",
   "oooooklklllggggo....",
   ".....ooddddddoo.....",
   ".......ooofofo......",
   ".........ofofo......",
   "........offfffo....."
  ],
  "walk2": [
   "....................",
   ".............oo.....",
   "............ohhoo...",
   "...........ohhehco..",
   "...........ohhhhobo.",
   "...........ohhhhoo..",
   ".......oooonnnnno...",
   "..oooooggggnppppo...",
   "oodddlklklllpppgo...",
   "kdddddklkllllgggo...",
   "kkddddlklllllgggo...",
   "oooooklklllggggo....",
   ".....ooddddddoo.....",
   ".......oofoofo......",
   ".........ofofo......",
   "........offfffo....."
  ],
  "walk3": [
   "....................",
   ".............oo.....",
   "............ohhoo...",
   "...........ohhehco..",
   "...........ohhhhobo.",
   "...........ohhhhoo..",
   ".......oooonnnnno...",
   "..oooooggggnppppo...",
   "oodddlklklllpppgo...",
   "kdddddklkllllgggo...",
   "kkddddlklllllgggo...",
   "oooooklklllggggo....",
   ".....ooddddddoo.....",
   ".......ooofofo......",
   ".........ofofo......",
   "........offfffo....."
  ],
  "peck0": [
   "....................",
   "....................",
   "....................",
   "....................",
   "....................",
   "............oo......",
   "........ooooggoo....",
   "..oooooogggggnngo...",
   "oodddgklkllgpgnno...",
   "kdddddklkllllpnno...",
   "kkddddlklllllgpnho..",
   "oooooklkllllggghhho.",
   ".....oddddddddhhheho",
   "......oooofofoohhhco",
   ".........ofofo.ohobo",
   "........offfffo.o.o."
  ],
  "peck1": [
   "....................",
   "....................",
   "....................",
   "....................",
   "..............oooo..",
   "............oonhhho.",
   "........oooognhhheco",
   "..oooooogggggnhhhhhb",
   "oodddgklkllggnphhhoo",
   "kdddddklkllllppppo..",
   "kkddddlklllllgggo...",
   "oooooklkllllgggo....",
   ".....oddddddddo.....",
   "......oooofofo......",
   ".........ofofo......",
   "........offfffo....."
  ],
  "coo0": [
   "..............oo....",
   ".............ohhoo..",
   "............ohhehco.",
   "...........onhhhhobo",
   "..........onnhhhhoo.",
   "..........onnnnnno..",
   ".......ooognnpppno..",
   "...ooooggggppppppo..",
   ".ooddlklkllnpppppo..",
   "odddddklkllllnnggo..",
   "ddddddlklllllggggo..",
   "dddddklklllgggggo...",
   "kkkdooodddddddoo....",
   "oooo...ooofofo......",
   ".........ofofo......",
   "........offfffo....."
  ],
  "coo1": [
   "....................",
   ".............oo.....",
   "............ohhoo...",
   "...........ohhehco..",
   "..........onhhhhobo.",
   "..........onhhhhno..",
   ".......ooonnnnnnno..",
   "...oooogggnppppppo..",
   ".ooddlklkllppppppo..",
   "odddddklkllnppppgo..",
   "ddddddlklllllggggo..",
   "dddddklklllgggggo...",
   "kkkdooodddddddoo....",
   "oooo...ooofofo......",
   ".........ofofo......",
   "........offfffo....."
  ],
  "loaf": [
   "....................",
   "....................",
   "....................",
   ".............ooo....",
   "............ohhhoo..",
   "...........ohhhehco.",
   "........oooonhhhhobo",
   ".....ooogggnnhhhnoo.",
   "....oggggggnnnnnno..",
   "...oglklklllppppo...",
   ".ooollklkllllnnggo..",
   "odddlklklllllggggo..",
   "kdddgklkllllggggo...",
   "oooooggggggggggo....",
   ".....ooddddddoo.....",
   ".......oooooo......."
  ],
  "loafFluff": [
   "....................",
   "....................",
   "....................",
   ".............ooo....",
   "............ohhhoo..",
   "...........ohhhehco.",
   ".......ooooonhhhhobo",
   ".....ooggggnnhhhnoo.",
   "....oggggggnnnnnno..",
   "...oglklklllppppgo..",
   ".oogllklkllllnnggo..",
   "oddglklklllllggggo..",
   "kdddgklkllllgggggo..",
   "ooooogggggggggggo...",
   ".....oddddddddoo....",
   "......oooooooo......"
  ],
  "sleep0": [
   "....................",
   "....................",
   "....................",
   ".............ooo....",
   "............ohhhoo..",
   "...........ohhhooco.",
   "........oooonhhhhobo",
   ".....ooogggnnhhhnoo.",
   "....oggggggnnnnnno..",
   "...oglklklllppppo...",
   ".ooollklkllllnnggo..",
   "odddlklklllllggggo..",
   "kdddgklkllllggggo...",
   "oooooggggggggggo....",
   ".....ooddddddoo.....",
   ".......oooooo......."
  ],
  "sleep1": [
   "....................",
   "....................",
   "....................",
   ".............ooo....",
   "............ohhhoo..",
   "...........ohhhooco.",
   ".......ooooonhhhhobo",
   ".....ooggggnnhhhnoo.",
   "....oggggggnnnnnno..",
   "...oglklklllppppgo..",
   ".oogllklkllllnnggo..",
   "oddglklklllllggggo..",
   "kdddgklkllllgggggo..",
   "ooooogggggggggggo...",
   ".....oddddddddoo....",
   "......oooooooo......"
  ],
  "preen": [
   "....................",
   "....................",
   "....................",
   ".........oooo.......",
   "........ohhhhoo.....",
   "........ohehhnno....",
   ".......ochhhhnno....",
   "..ooooobggnnppngo...",
   "oodddlklkllppppgo...",
   "kdddddklklllnnggo...",
   "kkddddlklllllgggo...",
   "oooooklklllggggo....",
   ".....ooddddddoo.....",
   ".......ooofofo......",
   ".........ofofo......",
   "........offfffo....."
  ],
  "fly0": [
   "...odo..............",
   "...oddoo............",
   "....odddo...........",
   "....olddlo..........",
   "....olllllo....ooo..",
   ".....olllllo.oohhho.",
   ".....olkkkklonhhheco",
   ".oooooollllllohhhhob",
   "oddddggoooooopphhhoo",
   "kdddgggggggggpppgo..",
   "oddddgggggggggggo...",
   ".ooooooffgggggoo....",
   ".......ooooooo......",
   "....................",
   "....................",
   "...................."
  ],
  "fly1": [
   "....................",
   "....................",
   "....................",
   "....................",
   "...oooo........ooo..",
   "..oddllooo...oohhho.",
   ".odddlllllooonhhheco",
   ".ooodllkllllonhhhhob",
   "odddoollkklllophhhoo",
   "kdddggooooooopppgo..",
   "oddddgggggggggggo...",
   ".ooooooffgggggoo....",
   ".......ooooooo......",
   "....................",
   "....................",
   "...................."
  ],
  "fly2": [
   "....................",
   "....................",
   "....................",
   "....................",
   "...............ooo..",
   ".............oohhho.",
   ".......oooooonhhheco",
   ".oooooogggggnnhhhhob",
   "oddddggoooooopphhhoo",
   "kdddggolllllloppgo..",
   "oddddollllllogggo...",
   ".ooooolkkkkoggoo....",
   ".....olddloooo......",
   ".....odddo..........",
   "....oddoo...........",
   "....odo............."
  ],
  "land": [
   "....................",
   "....................",
   "....................",
   "....................",
   "...oooo........ooo..",
   "..oddllooo...oohhho.",
   ".odddlllllooonhhheco",
   ".ooodllkllllonhhhhob",
   "odddoollkklllophhhoo",
   "kdddggooooooopppgo..",
   "oddddgggggggggggo...",
   ".oooooogggggggoo....",
   ".......ooofofo......",
   ".........offffo.....",
   "..........oooo......",
   "...................."
  ]
 },
 "hang": {
  "hang0": [
   "....o...............",
   "...odo..............",
   "...oddoo............",
   "....odddo...........",
   "....olddlo.....oo...",
   "....olllllo...ohhoo.",
   ".....olllllooohhehco",
   ".....olkkkklonhhhhob",
   ".oooooollllllohhhhoo",
   "oddddggoooooopppoo..",
   "dddddgggggggnppgo...",
   "oddddggggggggggo....",
   ".oooooogggggggo.....",
   ".......oofoofo......",
   "........ofoofo......",
   ".......ofoffofo.....",
   "........o.oo.o......",
   "...................."
  ],
  "hang1": [
   "....................",
   "....................",
   "....................",
   "....................",
   "...............oo...",
   "..............ohhoo.",
   "............oohhehco",
   ".......ooooonnhhhhob",
   ".oooooogggggnnhhhhoo",
   "oddddggoooooopppoo..",
   "dddddgollllllopgo...",
   "oddddolllllloggo....",
   ".ooooolkkkkoggo.....",
   ".....olddlofoo......",
   ".....odddoffo.......",
   "....oddooffffo......",
   "....odo..oooo.......",
   ".....o.............."
  ]
 },
 "hangAnchorRow": 7,
 "items": {
  "crumb0": [
   ".ooo.",
   "ottuo",
   ".ooo."
  ],
  "crumb1": [
   ".oo..",
   "otuo.",
   "ottuo",
   ".ooo."
  ],
  "crumb2": [
   "..oo.",
   ".otto",
   "ottuo",
   ".oo.."
  ],
  "feather": [
   "..o..",
   ".olo.",
   "olwlo",
   "olwlo",
   "ogwgo",
   ".odo.",
   "..o..",
   "..o.."
  ],
  "featherS": [
   ".o.",
   "olo",
   "owo",
   "olo",
   ".o.",
   ".o."
  ],
  "featherK": [
   "..o..",
   ".oko.",
   "olwlo",
   "olwlo",
   "olwlo",
   ".odo.",
   "..o..",
   "..o.."
  ],
  "down": [
   ".o.o.",
   "olwlo",
   ".owo.",
   "olwlo",
   ".o.o."
  ]
 },
 "beak": {
  "peck0": [
   18.0,
   14.0
  ],
  "stand": [
   18.0,
   4.0
  ]
 }
};;

// ===== renderer/sprites/squirrel.js =====
// tools/squirrel_build.py가 만든 그림 데이터. 직접 고치지 말고 생성기를 고친 뒤 다시 만든다.
window.PET_SPRITES = window.PET_SPRITES || {};
window.PET_SPRITES.squirrel = {
 "W": 22,
 "H": 16,
 "palette": {
  "o": "#2a1a10",
  "b": "#c97a3c",
  "h": "#e39d5c",
  "s": "#4d2e1b",
  "w": "#f7e8cc",
  "t": "#9c5a2c",
  "u": "#cf8d4f",
  "e": "#17110d",
  "k": "#ffffff",
  "n": "#3b2417",
  "a": "#c07f35",
  "m": "#7a5531",
  "c": "#5c3d22"
 },
 "variants": [
  {
   "name": "갈색 다람쥐",
   "weight": 4
  },
  {
   "name": "붉은 다람쥐",
   "weight": 1.5,
   "palette": {
    "b": "#c4512a",
    "h": "#e0794a",
    "t": "#a53f1f",
    "u": "#d66a3a",
    "s": "#6b2a14"
   }
  },
  {
   "name": "회색 다람쥐",
   "weight": 1.5,
   "palette": {
    "b": "#8d8f96",
    "h": "#b5b7bd",
    "t": "#6e7078",
    "u": "#a3a5ac",
    "s": "#4a4b52",
    "w": "#f2f2f2"
   }
  },
  {
   "name": "청설모",
   "weight": 1.5,
   "palette": {
    "b": "#4a3f3a",
    "h": "#6b5d55",
    "t": "#3a302c",
    "u": "#5a4c45",
    "s": "#2a221f",
    "w": "#ece4d8"
   }
  }
 ],
 "frames": {
  "stand": [
   "..ottto...............",
   ".otttuto..............",
   "ottuuto...............",
   "ottuto.........o......",
   "ottuo.........obo.....",
   "ottuo.........obooo...",
   ".otuto.......owwwwbo..",
   ".otutto..ooooossseboo.",
   "..ottttoobbbsobbbbbbno",
   "...ottsssssswobwwwbbo.",
   "....otwwwwwwssoobooo..",
   ".....ossssssbbbbo.....",
   ".....obbbwwwwwwo......",
   "......obbwwwwobo......",
   ".......obbbooobbo.....",
   "........ooo...oo......"
  ],
  "standFlick": [
   "....ottto.............",
   "...otttuto............",
   "..ottuuto.............",
   "..ottuto.......o......",
   "..otuto.......obo.....",
   ".ottuo........obooo...",
   ".ottuo.......owwwwbo..",
   ".otutto..ooooossseboo.",
   "..ottttoobbbsobbbbbbno",
   "...ottsssssswobwwwbbo.",
   "....otwwwwwwssoobooo..",
   ".....ossssssbbbbo.....",
   ".....obbbwwwwwwo......",
   "......obbwwwwobo......",
   ".......obbbooobbo.....",
   "........ooo...oo......"
  ],
  "blink": [
   "..ottto...............",
   ".otttuto..............",
   "ottuuto...............",
   "ottuto.........o......",
   "ottuo.........obo.....",
   "ottuo.........obooo...",
   ".otuto.......owwwwbo..",
   ".otutto..ooooossssboo.",
   "..ottttoobbbsobbbbbbno",
   "...ottsssssswobwwwbbo.",
   "....otwwwwwwssoobooo..",
   ".....ossssssbbbbo.....",
   ".....obbbwwwwwwo......",
   "......obbwwwwobo......",
   ".......obbbooobbo.....",
   "........ooo...oo......"
  ],
  "run0": [
   "......................",
   "......................",
   "......................",
   "ooo............o......",
   "ttto..........obo.....",
   "tuuto.........obboo...",
   "ottuuo........owwwbo..",
   ".oootto..ooooosssebbo.",
   "....otooobbbbobbbbbbno",
   ".....osssssssobwwwwbo.",
   ".....ossssssssoobboo..",
   ".....obbbwwwwwwboo....",
   ".....oobbwwwwwobboo...",
   "....obbboooooo.obbbo..",
   "...obboo........oobbo.",
   "....oo............oo.."
  ],
  "run1": [
   "......................",
   "......................",
   "...............o......",
   "..............obo.....",
   "..............obboo...",
   "..............owwwbo..",
   "oooo.....ooooosssebbo.",
   "ttttooooobbbbobbbbbbno",
   "tuuuutwwwwwwwobwwwwbo.",
   "oooottssssssssoobboo..",
   "....oobbbwwwwwwboo....",
   "......oobbwwwwbbo.....",
   "........obbbobbo......",
   ".........oobbbo.......",
   "...........ooo........",
   "......................"
  ],
  "run2": [
   "......................",
   "......................",
   "...............o......",
   "ooo...........obo.....",
   "ttto..........obboo...",
   "tuuto.........owwwbo..",
   "ottuuo...ooooosssebbo.",
   ".ooottooobbbbobbbbbbno",
   "....otwwwwwwwobwwwwbo.",
   ".....ossssssssoobboo..",
   ".....obbbwwwwwwboo....",
   "......oobbwwwwbbo.....",
   "........obbooobo......",
   ".........obbobbo......",
   "..........oo.oo.......",
   "......................"
  ],
  "run3": [
   "......................",
   "......................",
   "......................",
   "...............o......",
   "..............obo.....",
   "..............obboo...",
   "oooo..........owwwbo..",
   "ttttoo...ooooosssebbo.",
   "tuuuutooobbbbobbbbbbno",
   "oooottsssssssobwwwwbo.",
   "....oossssssssoobboo..",
   ".....obbbwwwwwwboo....",
   "......obbwwwwwobbo....",
   ".....obobooooo.obbo...",
   ".....obbo.......obbo..",
   "......oo.........oo..."
  ],
  "up": [
   "............o.........",
   ".....oo....obo........",
   "....otto..obboo.......",
   "...otttto.owwwwo......",
   "..otttto.osssebbo.....",
   "..ottuto.obbbbbbno....",
   "..ottuo...owwwwbbo....",
   "..ottuo..obobbooo.....",
   "...otuo.osbboobo......",
   "...otutoosbbwwbo......",
   "...otuttosbbwwbo......",
   "....ottttsbbwwbo......",
   ".....ottbsbbwwo.......",
   "......otbsbbwwo.......",
   ".......obbbbbbo.......",
   "........oooooo........"
  ],
  "upFlick": [
   "............o.........",
   ".......oo..obo........",
   "......ottoobboo.......",
   ".....ottttowwwwo......",
   "....ottttosssebbo.....",
   "....ottuoobbbbbbno....",
   "....ottuo.owwwwbbo....",
   "....otuo.obobbooo.....",
   "...ottuoosbboobo......",
   "...otutoosbbwwbo......",
   "...otuttosbbwwbo......",
   "....ottttsbbwwbo......",
   ".....ottbsbbwwo.......",
   "......otbsbbwwo.......",
   ".......obbbbbbo.......",
   "........oooooo........"
  ],
  "upBlink": [
   "............o.........",
   ".....oo....obo........",
   "....otto..obboo.......",
   "...otttto.owwwwo......",
   "..otttto.ossssbbo.....",
   "..ottuto.obbbbbbno....",
   "..ottuo...owwwwbbo....",
   "..ottuo..obobbooo.....",
   "...otuo.osbboobo......",
   "...otutoosbbwwbo......",
   "...otuttosbbwwbo......",
   "....ottttsbbwwbo......",
   ".....ottbsbbwwo.......",
   "......otbsbbwwo.......",
   ".......obbbbbbo.......",
   "........oooooo........"
  ],
  "eat0": [
   "............o.........",
   ".....oo....obo........",
   "....otto..obboo.......",
   "...otttto.owwwwo......",
   "..otttto.osssebbo.....",
   "..ottuto.obbbbbooo....",
   "..ottuo...owwwommo....",
   "..ottuo..obobobaao....",
   "...otuo.osbboobao.....",
   "...otutoosbbwwoo......",
   "...otuttosbbwwbo......",
   "....ottttsbbwwbo......",
   ".....ottbsbbwwo.......",
   "......otbsbbwwo.......",
   ".......obbbbbbo.......",
   "........oooooo........"
  ],
  "eat1": [
   "............o.........",
   ".....oo....obo........",
   "....otto..obboo.......",
   "...otttto.owwwwo......",
   "..otttto.osssebbo.....",
   "..ottuto.obbbbbboo....",
   "..ottuo...owwwwooo....",
   "..ottuo..obobbommo....",
   "...otuo.osbboobaao....",
   "...otutoosbbwobao.....",
   "...otuttosbbwwoo......",
   "....ottttsbbwwbo......",
   ".....ottbsbbwwo.......",
   "......otbsbbwwo.......",
   ".......obbbbbbo.......",
   "........oooooo........"
  ],
  "dig0": [
   "...ottto..............",
   "..otttuto.............",
   ".ottuuto..............",
   ".ottuto...............",
   ".ottuo................",
   ".ottuo................",
   ".otuto.........o......",
   ".otutto.ooooooobo.....",
   "..otttsossssssobboo...",
   "...ottwwwwwwwwowwwbo..",
   "....otsssssssosssebbo.",
   "....obbbbbbbbobbbbbbno",
   ".....obbbbbbbobwwwwbo.",
   "......obbboooooobboo..",
   ".......obbbo...ooo....",
   "........ooo.....o....."
  ],
  "dig1": [
   "...ottto..............",
   "..otttuto.............",
   ".ottuuto..............",
   ".ottuto...............",
   ".ottuo................",
   ".ottuo................",
   ".otuto.........o......",
   ".otutto.ooooooobo.....",
   "..otttsossssssobboo...",
   "...ottwwwwwwwwowwwbo..",
   "....otsssssssosssebbo.",
   "....obbbbbbbbobbbbbbno",
   ".....obbbbbbbobwwwwbo.",
   "......obbboooooobboo..",
   ".......obbbo.obboo....",
   "........ooo...oo......"
  ],
  "sleep0": [
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   ".........oooo.o.......",
   ".......oobbbboboo.....",
   "......osssssobbbbo....",
   ".....owwwwwwowwwwbo...",
   ".....ooosssosssssooo..",
   ".....ottoooooooootto..",
   "....otttttttttttttto..",
   ".....ootuuuuuuuuuuo...",
   ".......ooooooooooo...."
  ],
  "sleep1": [
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   ".........oooooo.......",
   ".......oobbbboboo.....",
   "......osssssobbbbo....",
   ".....owwwwwwowwwwbo...",
   ".....ooosssosssssooo..",
   ".....ottoooooooootto..",
   "....otttttttttttttto..",
   ".....ootuuuuuuuuuuo...",
   ".......ooooooooooo...."
  ],
  "standFull": [
   "..ottto...............",
   ".otttuto..............",
   "ottuuto...............",
   "ottuto.........o......",
   "ottuo.........obo.....",
   "ottuo.........obooo...",
   ".otuto.......owwwwbo..",
   ".otutto..ooooossseboo.",
   "..ottttoobbbsobwwwwbno",
   "...ottsssssswobwwwwwo.",
   "....otwwwwwwssowwwwo..",
   ".....ossssssbbboooo...",
   ".....obbbwwwwwwo......",
   "......obbwwwwobo......",
   ".......obbbooobbo.....",
   "........ooo...oo......"
  ],
  "standFullFlick": [
   "....ottto.............",
   "...otttuto............",
   "..ottuuto.............",
   "..ottuto.......o......",
   "..otuto.......obo.....",
   ".ottuo........obooo...",
   ".ottuo.......owwwwbo..",
   ".otutto..ooooossseboo.",
   "..ottttoobbbsobwwwwbno",
   "...ottsssssswobwwwwwo.",
   "....otwwwwwwssowwwwo..",
   ".....ossssssbbboooo...",
   ".....obbbwwwwwwo......",
   "......obbwwwwobo......",
   ".......obbbooobbo.....",
   "........ooo...oo......"
  ],
  "runFull0": [
   "......................",
   "......................",
   "......................",
   "ooo............o......",
   "ttto..........obo.....",
   "tuuto.........obboo...",
   "ottuuo........owwwbo..",
   ".oootto..ooooosssebbo.",
   "....otooobbbbobwwwwwno",
   ".....osssssssobwwwwwo.",
   ".....ossssssssowwwwwo.",
   ".....obbbwwwwwwooooo..",
   ".....oobbwwwwwobboo...",
   "....obbboooooo.obbbo..",
   "...obboo........oobbo.",
   "....oo............oo.."
  ],
  "runFull1": [
   "......................",
   "......................",
   "...............o......",
   "..............obo.....",
   "..............obboo...",
   "..............owwwbo..",
   "oooo.....ooooosssebbo.",
   "ttttooooobbbbobwwwwwno",
   "tuuuutwwwwwwwobwwwwwo.",
   "oooottssssssssowwwwwo.",
   "....oobbbwwwwwwooooo..",
   "......oobbwwwwbbo.....",
   "........obbbobbo......",
   ".........oobbbo.......",
   "...........ooo........",
   "......................"
  ],
  "runFull2": [
   "......................",
   "......................",
   "...............o......",
   "ooo...........obo.....",
   "ttto..........obboo...",
   "tuuto.........owwwbo..",
   "ottuuo...ooooosssebbo.",
   ".ooottooobbbbobwwwwwno",
   "....otwwwwwwwobwwwwwo.",
   ".....ossssssssowwwwwo.",
   ".....obbbwwwwwwooooo..",
   "......oobbwwwwbbo.....",
   "........obbooobo......",
   ".........obbobbo......",
   "..........oo.oo.......",
   "......................"
  ],
  "runFull3": [
   "......................",
   "......................",
   "......................",
   "...............o......",
   "..............obo.....",
   "..............obboo...",
   "oooo..........owwwbo..",
   "ttttoo...ooooosssebbo.",
   "tuuuutooobbbbobwwwwwno",
   "oooottsssssssobwwwwwo.",
   "....oossssssssowwwwwo.",
   ".....obbbwwwwwwooooo..",
   "......obbwwwwwobbo....",
   ".....obobooooo.obbo...",
   ".....obbo.......obbo..",
   "......oo.........oo..."
  ],
  "upFull": [
   "............o.........",
   ".....oo....obo........",
   "....otto..obboo.......",
   "...otttto.owwwwo......",
   "..otttto.osssebbo.....",
   "..ottuto.obbwwwwno....",
   "..ottuo...owwwwwbo....",
   "..ottuo..oowwwwwo.....",
   "...otuo.osbooooo......",
   "...otutoosbbwwbo......",
   "...otuttosbbwwbo......",
   "....ottttsbbwwbo......",
   ".....ottbsbbwwo.......",
   "......otbsbbwwo.......",
   ".......obbbbbbo.......",
   "........oooooo........"
  ]
 },
 "hang": {
  "hang0": [
   ".....o.....o....",
   "....obooooobo...",
   "....obbbsbbbo...",
   "....obwwswwbo...",
   "....obebbbebo...",
   "....obbwwwbbo...",
   ".....owwnwwo....",
   ".....owowowo....",
   "....oobbbbboooo.",
   "..oobbbbwbbbbbbo",
   ".obbobbwwwbbooo.",
   "..ooobbwwwbbo...",
   "....obbwwwbbo...",
   "....obbwwwbbo...",
   ".....obwwwbo....",
   ".....obbwbbo....",
   "....obtttoobo...",
   "...obotutoobo...",
   "....ottuto.obo..",
   "....ottuto..o...",
   "....ottuto......",
   "....ottuto......",
   ".....otuo.......",
   "......oo........"
  ],
  "hang1": [
   ".....o.....o....",
   "....obooooobo...",
   "....obbbsbbbo...",
   "....obwwswwbo...",
   "....obebbbebo...",
   "....obbwwwbbo...",
   ".....owwnwwo....",
   ".....owowowo....",
   "..oooobbbbboo...",
   ".obbbbbbwbbbboo.",
   "..ooobbwwwbbobbo",
   "....obbwwwbbooo.",
   "....obbwwwbbo...",
   "....obbwwwbbo...",
   ".....obwwwbo....",
   ".....obbwbbo....",
   "....obotttobo...",
   "....obottuoobo..",
   "...oboottutoo...",
   "....o.ottuto....",
   "......ottuto....",
   "......ottuto....",
   ".......otuo.....",
   "........oo......"
  ]
 },
 "hangAnchorRow": 1,
 "items": {
  "acorn": [
   "..o..",
   ".omo.",
   "ommco",
   "occco",
   "oaaho",
   "oaaao",
   ".oao.",
   "..o.."
  ]
 },
 "mouth": {
  "stand": [
   19.5,
   8.5
  ],
  "run": [
   20.0,
   8.5
  ],
  "up": [
   16.0,
   6.0
  ],
  "dig": [
   19.5,
   11.5
  ]
 }
};;

// ===== renderer/sprites/rabbit.js =====
// tools/rabbit_build.py가 만든 그림 데이터. 직접 고치지 말고 생성기를 고친 뒤 다시 만든다.
window.PET_SPRITES = window.PET_SPRITES || {};
window.PET_SPRITES.rabbit = {
 "W": 22,
 "H": 18,
 "palette": {
  "o": "#2b2226",
  "w": "#fbf7f2",
  "c": "#ddd2c8",
  "g": "#8f7b6d",
  "d": "#6f5d51",
  "p": "#f2a8b6",
  "n": "#e8798f",
  "e": "#1d1416",
  "k": "#ffffff",
  "r": "#f28c28",
  "q": "#c9651a",
  "l": "#62bd4d",
  "v": "#3f9236"
 },
 "variants": [
  {
   "name": "흰 토끼",
   "weight": 3
  },
  {
   "name": "갈색 토끼",
   "weight": 2,
   "palette": {
    "w": "#c8a27a",
    "c": "#a8835e",
    "g": "#7a5c44",
    "d": "#5e4534",
    "p": "#e8a0a8"
   }
  },
  {
   "name": "회색 토끼",
   "weight": 2,
   "palette": {
    "w": "#b9b9be",
    "c": "#9a9aa0",
    "g": "#6e6e75",
    "d": "#55555c"
   }
  },
  {
   "name": "검은 토끼",
   "weight": 1,
   "palette": {
    "w": "#4a4448",
    "c": "#3a3538",
    "g": "#2a2628",
    "d": "#201c1e",
    "p": "#c98894",
    "e": "#0d0a0b"
   }
  }
 ],
 "frames": {
  "sit": [
   ".............o.o......",
   "............ogogo.....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggwwoo...",
   "............oggggwwo..",
   "........oooooggkgwwo..",
   "......oogwwwoggggwwno.",
   "...ooogggwwwowwwwwwwo.",
   "..owwggggwwwwoowwwoo..",
   "..owwggggwwwwwwooo....",
   "...ogggggwwwwwwwo.....",
   "...ogggggwwwwwwwo.....",
   "....oggggwwwwwwwo.....",
   ".....ogggwwwwwwo......",
   ".....occcccccwwwo....."
  ],
  "blink": [
   ".............o.o......",
   "............ogogo.....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggwwoo...",
   "............oggggwwo..",
   "........oooooggdgwwo..",
   "......oogwwwoggggwwno.",
   "...ooogggwwwowwwwwwwo.",
   "..owwggggwwwwoowwwoo..",
   "..owwggggwwwwwwooo....",
   "...ogggggwwwwwwwo.....",
   "...ogggggwwwwwwwo.....",
   "....oggggwwwwwwwo.....",
   ".....ogggwwwwwwo......",
   ".....occcccccwwwo....."
  ],
  "nose": [
   ".............o.o......",
   "............ogogo.....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggwwoo...",
   "............oggggwwo..",
   "........oooooggkgwwn..",
   "......oogwwwoggggwwwo.",
   "...ooogggwwwowwwwwwwo.",
   "..owwggggwwwwoowwwoo..",
   "..owwggggwwwwwwooo....",
   "...ogggggwwwwwwwo.....",
   "...ogggggwwwwwwwo.....",
   "....oggggwwwwwwwo.....",
   ".....ogggwwwwwwo......",
   ".....occcccccwwwo....."
  ],
  "earFlick": [
   ".............o........",
   "............ogo.......",
   "...........ooggo......",
   "..........oggggo......",
   "...........ogggo......",
   "............ogggo.....",
   "............oggwwoo...",
   "............oggggwwo..",
   "........oooooggkgwwo..",
   "......oogwwwoggggwwno.",
   "...ooogggwwwowwwwwwwo.",
   "..owwggggwwwwoowwwoo..",
   "..owwggggwwwwwwooo....",
   "...ogggggwwwwwwwo.....",
   "...ogggggwwwwwwwo.....",
   "....oggggwwwwwwwo.....",
   ".....ogggwwwwwwo......",
   ".....occcccccwwwo....."
  ],
  "crouch": [
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   ".........oooo.........",
   "........oggggooooo....",
   "........ogppppggwwo...",
   "......oooooooogkgwwo..",
   "..oooogggwwwoggegwwwo.",
   ".owwwggggwwwowgggwwwn.",
   ".owwwggggwwwwowwwwwwo.",
   "..oogggggwwwwwoowooo..",
   "...ogggggwwwwwwwo.....",
   "....oggggwwwwwwoo.....",
   ".....occcccccowwwo...."
  ],
  "leap": [
   "......................",
   "......................",
   "......................",
   "..........o...........",
   ".........ogooooo.o....",
   ".........ogpppggowoo..",
   "..........ooogpgggwwo.",
   "...oo.ooooooooggkgwwwo",
   "..owwogggwwwwowgggwwno",
   "..owwggggwwwwwowwwwwwo",
   "...ooggggwwwwwwowwwoo.",
   "...ogggggwwwwwwwooo...",
   "..ogggoggwwwwwwwwwo...",
   ".ogggo.oooooooooowwo..",
   "ogggo............oo...",
   ".ooo..................",
   "......................",
   "......................"
  ],
  "land": [
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "..........o...........",
   "..oooooooogooooooo....",
   ".owwwgggoggppppgwwoo..",
   ".owwwggggoooggggggwwo.",
   "..oogggggwwwooggkgwwo.",
   "....oggggwwwwoggggwwno",
   "...ogggggwwwwowwwwwwwo",
   "...ogggogwwwwwoowwwoo.",
   "..ogggo.ooowwwwwooo...",
   "...ooo.....ooooo......",
   ".............owo......",
   ".............owwo....."
  ],
  "binky": [
   "......................",
   "o.....................",
   "go....................",
   "ogooo.........oo......",
   ".ogwgo......ooggo.....",
   ".owwggoo...oggggo.....",
   ".oggggggoo..ogggo.....",
   "..oggggggwoo.oggo.....",
   "...ogggggwwwoogggoo...",
   "....oogggwwwwogggwwo..",
   "......oggwwwwogkggwwo.",
   ".......oowwwwoggegwwno",
   ".........owwwowggwwwwo",
   "..........ooo.owwwwoo.",
   "...............oooo...",
   ".................o....",
   "......................",
   "......................"
  ],
  "up": [
   ".........ogggpo.......",
   ".........ogggpo.......",
   ".........ogggpo.......",
   ".........ogggpo.......",
   "..........oggwwo......",
   "..........ogggwwo.....",
   "..........ogkewwwo....",
   ".........oogggwwwn....",
   "........ogowwwwwwo....",
   "........ogwoowwoo.....",
   ".......oggwwwooo......",
   ".......oggwwwwwo......",
   ".......oggwwwwwo......",
   "......ogggwwwwwo......",
   ".....owwggwwwwo.......",
   ".....owwggwwwwo.......",
   ".....owgggwwwoo.......",
   "......occcccccco......"
  ],
  "upNose": [
   ".........ogggpo.......",
   ".........ogggpo.......",
   ".........ogggpo.......",
   ".........ogggpo.......",
   "..........oggwwo......",
   "..........ogggwwo.....",
   "..........ogkewwwn....",
   ".........oogggwwwo....",
   "........ogowwwwwwo....",
   "........ogwoowwoo.....",
   ".......oggwwwooo......",
   ".......oggwwwwwo......",
   ".......oggwwwwwo......",
   "......ogggwwwwwo......",
   ".....owwggwwwwo.......",
   ".....owwggwwwwo.......",
   ".....owgggwwwoo.......",
   "......occcccccco......"
  ],
  "groom0": [
   "............ooogo.....",
   "...........ogggpo.....",
   "...........ogggpo.....",
   "...........ogggpo.....",
   "...........ogggpo.....",
   "...........oggggoo....",
   "............ogggwwo...",
   "...........oggggooo...",
   ".........oooggdowwoo..",
   "......ooowwwoggowwoo..",
   "....oogggwwwowowwwo...",
   "...owwgggwwwwoowoo....",
   "..owwwgggwwwwowoo.....",
   "...owggggwwwwowoo.....",
   "....oggggwwwwwowo.....",
   ".....ogggwwwwwwo......",
   "......oggwwwwwo.......",
   ".....occcccccco......."
  ],
  "groom1": [
   ".............ooo......",
   "............ogggo.....",
   "...........ogggpo.....",
   "...........ogggpo.....",
   "...........ogggpo.....",
   "...........ogggpo.....",
   "...........ogggwoo....",
   "............oggowwo...",
   ".........oooggdowwoo..",
   "......ooowwowgowwwoo..",
   "....oogggwwwowowoowo..",
   "...owwgggwwwwowowoo...",
   "..owwwgggwwwwowoo.....",
   "...owggggwwwwwowo.....",
   "....oggggwwwwwwwo.....",
   ".....ogggwwwwwwo......",
   "......oggwwwwwo.......",
   ".....occcccccco......."
  ],
  "eat0": [
   "......................",
   "......................",
   "......................",
   "......................",
   "..............o.o.....",
   ".............ogopo....",
   ".............oggpgo...",
   ".............oggpgo...",
   ".......oooooooggpgo...",
   ".....ooggwwwwoggpgo...",
   "...ooggggwwwwogggwoo..",
   "..owwggggwwwwogggwwwo.",
   "..owwggggwwwwogkegwwo.",
   "...ogggggwwwwogggwwwno",
   "...ogggggwwwwowwwwwwo.",
   "....oggggwwwwwoowwoo..",
   ".....ooggwwwwooooo....",
   ".....occcccccwwwo....."
  ],
  "eat1": [
   "......................",
   "......................",
   "......................",
   "......................",
   "..............o.o.....",
   ".............ogopo....",
   ".............oggpgo...",
   ".............oggpgo...",
   ".......oooooooggpgo...",
   ".....ooggwwwwoggpgo...",
   "...ooggggwwwwogggwoo..",
   "..owwggggwwwwogggwwwo.",
   "..owwggggwwwwogkegwwn.",
   "...ogggggwwwwogggwwwwo",
   "...ogggggwwwwowwwwwco.",
   "....oggggwwwwwoowwoo..",
   ".....ooggwwwwooooo....",
   ".....occcccccwwwo....."
  ],
  "flop0": [
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "...........ooooooo....",
   ".......ooooggggggwoo..",
   "...o.oogoggggggggwwwo.",
   "..owoggggoooooggdgwwo.",
   ".owwwggggwwwwogggwwwno",
   "..owgggggwwwwowwwwwwo.",
   ".ooggggggwwwwwoowwoo..",
   "oggoooooooooooooooo..."
  ],
  "flop1": [
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "...........ooooooo....",
   "......oooooggggggwoo..",
   "...oooggoggggggggwwwo.",
   "..owgggggoooooggdgwwo.",
   ".owwwggggwwwwogggwwwno",
   "..owgggggwwwwowwwwwwo.",
   ".ooggggggwwwwwoowwoo..",
   "oggoooooowwwooooooo..."
  ],
  "flopAwake": [
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "...........ooooooo....",
   ".......ooooggggggwoo..",
   "...o.oogoggggggkgwwwo.",
   "..owoggggoooooggegwwo.",
   ".owwwggggwwwwogggwwwno",
   "..owgggggwwwwowwwwwwo.",
   ".ooggggggwwwwwoowwoo..",
   "oggoooooooooooooooo..."
  ],
  "thump0": [
   ".............oooo.....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggpgo....",
   "............ogggwwo...",
   "............oggkgwwo..",
   "............oggegwwwo.",
   "......ooooooowggwwwno.",
   "...ooogggwwwwowwwwwo..",
   "..owwggggwwwwwooooo...",
   "..owwggggwwwwwwwo.....",
   "...ogggggwwwwwwwo.....",
   "...ogggggwwwwwwwo.....",
   "....oggggwwwwwwo......",
   ".....ooggwwwwooo......",
   ".....occcccccwwwo....."
  ],
  "thump1": [
   ".............oooo.....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggpgo....",
   "............oggpgo....",
   "............ogggwwo...",
   "............oggkgwwo..",
   ".......ooooooggegwwwo.",
   "...ooooggwwwowggwwwno.",
   "..owwggggwwwwowwwwwo..",
   "..owwggggwwwwwooooo...",
   "..owwggggwwwwwwwo.....",
   "...ogggggwwwwwwwo.....",
   "....oggggwwwwwwwo.....",
   "...occccgwwwwwoo......",
   "....oooooooooooo......",
   "............owwwo....."
  ],
  "dig0": [
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......ooooooo.........",
   "..oooogggogooooooo....",
   ".owwwgggoggppppgwwoo..",
   ".owwwggggoooggggggwwo.",
   "..oggggggwwwooggkgwwo.",
   "...ogggggwwwwoggggwwno",
   "....oggggwwwwowwwwwwwo",
   ".....ooggwwwoooowwwoo.",
   "....occcccco...oooo...",
   "....occcccco....owo..."
  ],
  "dig1": [
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......................",
   "......ooooooo.........",
   "..oooogggogooooooo....",
   ".owwwgggoggppppgwwoo..",
   ".owwwggggoooggggggwwo.",
   "..oggggggwwwooggkgwwo.",
   "...ogggggwwwwoggggwwno",
   "....oggggwwwwowwwwwwwo",
   ".....ooggwwwoooowwwoo.",
   "....occcccco.owoooo...",
   "....occcccco.owwo....."
  ]
 },
 "hang": {
  "hang0": [
   "......ogo.ogo.....",
   "......opgogpo.....",
   "......opgogpo.....",
   "......opgogpo.....",
   "......opgogpo.....",
   "...oo.ogwwwgooo...",
   "..owwogggwgggowo..",
   "...owogegwgegoo...",
   "...owogggngggoo...",
   "....owowwowwoo....",
   "....owwowwwowo....",
   ".....owwooowo.....",
   ".....owwwwwwwo....",
   ".....owwwwwwwo....",
   ".....owwwwwwwo....",
   ".....owwwwwwwo....",
   ".....ogggggggo....",
   ".....ogggggggo....",
   ".....ogggggggo....",
   ".....oggggggo.....",
   ".....ogggggggo....",
   ".....oggwwwggo....",
   "....oggowwwggo....",
   "....oggoooooggo...",
   "....oggo....oo....",
   ".....oo..........."
  ],
  "hang1": [
   "......ogo.ogo.....",
   "......opgogpo.....",
   "......opgogpo.....",
   "......opgogpo.....",
   "......opgogpo.....",
   "...oo.ogwwwgooo...",
   "..owwogggwgggowo..",
   "...owogegwgegoo...",
   "...owogggngggoo...",
   "....owowwowwoo....",
   "....owwowwwowo....",
   ".....owwooowo.....",
   ".....owwwwwwwo....",
   ".....owwwwwwwo....",
   ".....owwwwwwwo....",
   ".....owwwwwwwo....",
   ".....ogggggggo....",
   ".....ogggggggo....",
   ".....ogggggggo....",
   ".....oggggggo.....",
   "....ogggggggo.....",
   "....oggowwwggo....",
   "....oggowwwggo....",
   "...ogggoooooo.....",
   "...oggo...........",
   "....oo............"
  ]
 },
 "hangAnchorRow": 9,
 "items": {
  "carrot3": [
   "o.............",
   "looooooooooo..",
   "ollrrrrrrrrro.",
   "vvvrrqrrqrrqo.",
   "looooooooooo..",
   "o............."
  ],
  "carrot2": [
   "o.............",
   "loooooooo.....",
   "ollrrrrrro....",
   "vvvrrqrrqo....",
   "loooooooo.....",
   "o............."
  ],
  "carrot1": [
   "o.............",
   "looooo........",
   "ollrrro.......",
   "vvvrrqo.......",
   "looooo........",
   "o............."
  ]
 },
 "mouth": {
  "eat": [
   19.0,
   14.0
  ],
  "sit": [
   19.0,
   10.0
  ]
 }
};;

// ===== renderer/sprites/frog.js =====
// tools/frog_build.py가 만든 그림 데이터. 직접 고치지 말고 생성기를 고친 뒤 다시 만든다.
window.PET_SPRITES = window.PET_SPRITES || {};
window.PET_SPRITES.frog = {
 "W": 20,
 "H": 14,
 "palette": {
  "o": "#1e2a16",
  "g": "#62b53a",
  "h": "#9ad85a",
  "d": "#3d8529",
  "b": "#f1eeb0",
  "e": "#141a10",
  "k": "#ffffff",
  "t": "#f2668b",
  "w": "#dfeaf3"
 },
 "variants": [
  {
   "name": "청개구리",
   "weight": 4
  },
  {
   "name": "갈색 개구리",
   "weight": 2,
   "palette": {
    "g": "#a8794a",
    "h": "#c99c66",
    "d": "#7a5230",
    "b": "#f3e2c0"
   }
  },
  {
   "name": "파란 독개구리",
   "weight": 1,
   "palette": {
    "g": "#2f7fd8",
    "h": "#5aa8f0",
    "d": "#1d4f9a",
    "b": "#a8d4ff"
   }
  },
  {
   "name": "노란 독개구리",
   "weight": 1,
   "palette": {
    "g": "#f2c230",
    "h": "#ffe066",
    "d": "#c9921a",
    "b": "#fff3b0"
   }
  },
  {
   "name": "토마토개구리",
   "weight": 1,
   "palette": {
    "g": "#d8452f",
    "h": "#f07a55",
    "d": "#9e2a1c",
    "b": "#f6c1a8"
   }
  }
 ],
 "frames": {
  "sit": [
   "....................",
   "....................",
   "..............oo....",
   ".............oggo...",
   "..........ooogkhgo..",
   ".......oooggoggego..",
   "......ogggghhoggoo..",
   ".....ogghhhgggooggo.",
   "....oggdggggdggggggo",
   "...ogggggggggggooooo",
   "...oggdggggggggggggo",
   "..ogggggggbbbbbgbbgo",
   "..ogggggggbbbbbgooo.",
   ".ogggggggooooooggo.."
  ],
  "blink": [
   "....................",
   "....................",
   "..............oo....",
   ".............oggo...",
   "..........ooogghgo..",
   ".......oooggogoogo..",
   "......ogggghhoggoo..",
   ".....ogghhhgggooggo.",
   "....oggdggggdggggggo",
   "...ogggggggggggooooo",
   "...oggdggggggggggggo",
   "..ogggggggbbbbbgbbgo",
   "..ogggggggbbbbbgooo.",
   ".ogggggggooooooggo.."
  ],
  "croak0": [
   "....................",
   "....................",
   "..............oo....",
   ".............oggo...",
   "..........ooogkhgo..",
   ".......oooggoggego..",
   "......ogggghhoggoo..",
   ".....ogghhhgggooggo.",
   "....oggdggggdggggggo",
   "...ogggggggggggooooo",
   "...oggdggggggggggggo",
   "..ogggggggbbbbbgbbgo",
   "..ogggggggbbbbbgooo.",
   ".ogggggggooooooggo.."
  ],
  "croak1": [
   "....................",
   "....................",
   "..............oo....",
   ".............oggo...",
   "..........ooogkhgo..",
   ".......oooggoggego..",
   "......ogggghhoggoo..",
   ".....ogghhhgggooggo.",
   "....oggdggggdggggggo",
   "...ogggggggggggooooo",
   "...oggdgggggggggbbbb",
   "..ogggggggbbbbbbbbbb",
   "..ogggggggbbbbbgbbbb",
   ".ogggggggooooooggooo"
  ],
  "crouch": [
   "....................",
   "....................",
   "....................",
   "..............oo....",
   ".............oggo...",
   "..........ooogkhgo..",
   ".......oooggoggego..",
   "......oggggghoggoo..",
   ".....ogghhhhggooggo.",
   "....ogggggggdggggggo",
   "...oggdggggggggooooo",
   "..ogggggggbbbbbgbbgo",
   "..ogggggggbbbbbgooo.",
   ".ogggggggooooooggo.."
  ],
  "tongue": [
   "....................",
   "....................",
   "....................",
   "..............oo....",
   ".............oggo...",
   "..........ooogkhgo..",
   ".......oooggoggego..",
   "......oggggghoggoo..",
   ".....ogghhhhggooggo.",
   "....ogggggggdggggggo",
   "...oggdggggggggooott",
   "..ogggggggbbbbbgbbgo",
   "..ogggggggbbbbbgooo.",
   ".ogggggggooooooggo.."
  ],
  "jump0": [
   "....................",
   "....................",
   "..............ooo...",
   ".............ogkgo..",
   "..........oooogego..",
   ".........ogggogggo..",
   "........oggggdooogo.",
   ".......oggdgggggoooo",
   ".....oogggggggggggo.",
   "...ooggggggbbbbbbgo.",
   ".ooggggooooooooooogo",
   "oggggoo..........ogo",
   "gggoo.............og",
   "goo................o"
  ],
  "jump1": [
   "....................",
   "....................",
   "..............ooo...",
   ".............ogkgo..",
   "..........oooogego..",
   ".........ogggogggo..",
   "........oggggdooogo.",
   ".......oggdgggggoooo",
   "......ogggggggggggo.",
   "......oggggbbbbbggo.",
   ".....oggoooooooogogo",
   "....oggo........oggo",
   "...oggggo........ogo",
   "....oooo.........ogg"
  ],
  "sleep": [
   "....................",
   "....................",
   "....................",
   "..............oo....",
   ".............oggo...",
   "..........ooogghgo..",
   ".......oooggogoogo..",
   "......oggggghoggoo..",
   ".....ogghhhhggooggo.",
   "....ogggggggdggggggo",
   "...oggdggggggggooooo",
   "..ogggggggbbbbbgbbgo",
   "..ogggggggbbbbbgooo.",
   ".ogggggggooooooggo.."
  ]
 },
 "hang": {
  "hang0": [
   "....oo.....oo...",
   "...okgoooookgo..",
   "..oggegogogeggo.",
   "...oggogggoggo..",
   ".ooooogggggooooo",
   "oggogooooooogogg",
   ".oggogggggggoggo",
   "..oggogggggoggo.",
   "...ogggbbbgggo..",
   "....ogbbbbbgo...",
   "....ogbbbbbgo...",
   "....ogbbbbbgo...",
   "....ogbbbbbgo...",
   "....ogbbbbbgo...",
   ".....oggbggo....",
   ".....ogggggo....",
   ".....oggoggo....",
   ".....oggoggo....",
   "....oggo.oggo...",
   "....oggo.oggo...",
   "....oggo.oggo...",
   "...ooggo.oggoo..",
   "..oggggo.oggggo.",
   "...oooo...oooo.."
  ],
  "hang1": [
   "....oo.....oo...",
   "...okgoooookgo..",
   "..oggegogogeggo.",
   "...oggogggoggo..",
   ".ooooogggggooooo",
   "oggogooooooogogg",
   ".oggogggggggoggo",
   "..oggogggggoggo.",
   "...ogggbbbgggo..",
   "....ogbbbbbgo...",
   "....ogbbbbbgo...",
   "....ogbbbbbgo...",
   "....ogbbbbbgo...",
   "....ogbbbbbgo...",
   ".....oggbggo....",
   ".....ogggoggo...",
   "....oggoo.oggo..",
   "....oggo...oggo.",
   "....oggo..oggo..",
   "....oggo..oggo..",
   "...oggo..oggo...",
   "..ooggo.oggggo..",
   ".oggggo..oooo...",
   "..oooo.........."
  ]
 },
 "hangAnchorRow": 6,
 "items": {
  "fly0": [
   "ww.ww",
   ".wow.",
   ".ooo.",
   "..o.."
  ],
  "fly1": [
   ".....",
   ".ooo.",
   "wooow",
   "..o.."
  ]
 },
 "mouth": {
  "sit": [
   19.0,
   9.0
  ],
  "crouch": [
   19.0,
   10.0
  ]
 }
};;

// ===== renderer/sprites/hedgehog.js =====
// tools/hedgehog_build.py가 만든 그림 데이터. 직접 고치지 말고 생성기를 고친 뒤 다시 만든다.
window.PET_SPRITES = window.PET_SPRITES || {};
window.PET_SPRITES.hedgehog = {
 "W": 20,
 "H": 14,
 "palette": {
  "o": "#2a1d16",
  "s": "#6b4a33",
  "l": "#b38b62",
  "f": "#ecd0a4",
  "n": "#1d1410",
  "e": "#1a120e",
  "k": "#ffffff",
  "p": "#e8a48e",
  "r": "#dc3a40",
  "q": "#a32329",
  "v": "#5aa83f",
  "m": "#6b4a2a",
  "u": "#d98a97"
 },
 "variants": [
  {
   "name": "갈색 고슴도치",
   "weight": 4
  },
  {
   "name": "흰 고슴도치",
   "weight": 1.5,
   "palette": {
    "s": "#d8cfc6",
    "l": "#f6f1ea",
    "f": "#fff6ea",
    "e": "#b22a3a"
   }
  },
  {
   "name": "초콜릿 고슴도치",
   "weight": 1.5,
   "palette": {
    "s": "#4a3226",
    "l": "#7a5a44",
    "f": "#c9a888"
   }
  },
  {
   "name": "소금후추 고슴도치",
   "weight": 1.5,
   "palette": {
    "s": "#3a3a3e",
    "l": "#c9c9cc",
    "f": "#efe6d8"
   }
  }
 ],
 "frames": {
  "walk0": [
   "....................",
   "....................",
   "....................",
   ".....o..o.o.o.......",
   "....osoolosoloo.....",
   "..oolossssssooso....",
   ".ososlslslslslolo...",
   "olossssssssssssoso..",
   ".ooslslslslslspffo..",
   "osossssssssssfffefo.",
   ".oolslslslslsffffffn",
   "...osssssssssffffffo",
   "....oolslslsloooooo.",
   "......opoooopo......"
  ],
  "walk1": [
   "....................",
   "....................",
   "....................",
   ".....o..o.o.o.......",
   "....osoolosoloo.....",
   "..oolossssssooso....",
   ".ososlslslslslolo...",
   "olossssssssssssoso..",
   ".ooslslslslslspffo..",
   "osossssssssssfffefo.",
   ".oolslslslslsffffffn",
   "...osssssssssffffffo",
   "....oolslslsloooooo.",
   "......oopoopo......."
  ],
  "walk2": [
   "....................",
   "....................",
   "....................",
   ".....o..o.o.o.......",
   "....osoolosoloo.....",
   "..oolossssssooso....",
   ".ososlslslslslolo...",
   "olossssssssssssoso..",
   ".ooslslslslslspffo..",
   "osossssssssssfffefo.",
   ".oolslslslslsffffffn",
   "...osssssssssffffffo",
   "....oolslslsloooooo.",
   "......opoooopo......"
  ],
  "walk3": [
   "....................",
   "....................",
   "....................",
   ".....o..o.o.o.......",
   "....osoolosoloo.....",
   "..oolossssssooso....",
   ".ososlslslslslolo...",
   "olossssssssssssoso..",
   ".ooslslslslslspffo..",
   "osossssssssssfffefo.",
   ".oolslslslslsffffffn",
   "...osssssssssffffffo",
   "....oolslslsloooooo.",
   "......oopoopo......."
  ],
  "stand": [
   "....................",
   "....................",
   "....................",
   ".....o..o.o.o.......",
   "....osoolosoloo.....",
   "..oolossssssooso....",
   ".ososlslslslslolo...",
   "olossssssssssssoso..",
   ".ooslslslslslspffo..",
   "osossssssssssfffefo.",
   ".oolslslslslsffffffn",
   "...osssssssssffffffo",
   "....oolslslsloooooo.",
   "......opoooopo......"
  ],
  "blink": [
   "....................",
   "....................",
   "....................",
   ".....o..o.o.o.......",
   "....osoolosoloo.....",
   "..oolossssssooso....",
   ".ososlslslslslolo...",
   "olossssssssssssoso..",
   ".ooslslslslslspffo..",
   "osossssssssssfffofo.",
   ".oolslslslslsffffffn",
   "...osssssssssffffffo",
   "....oolslslsloooooo.",
   "......opoooopo......"
  ],
  "sniff0": [
   "....................",
   "....................",
   "....................",
   ".....o.o.o..o.......",
   "...oosolosoolo......",
   "..olooooooooosoo....",
   ".ososlslslslsoolo...",
   "olossssssssssssoso..",
   ".olslslslslslsloo...",
   "ossssssssssssspffo..",
   ".oolslslslslsfffefo.",
   "...osssssssssfffffo.",
   "....oslslslsoffffffn",
   ".....oopoooopoofooo."
  ],
  "sniff1": [
   "....................",
   "....................",
   "....................",
   ".....o.o.o..o.......",
   "...oosolosoolo......",
   "..olooooooooosoo....",
   ".ososlslslslsoolo...",
   "olossssssssssssoso..",
   ".olslslslslslsloo...",
   "ossssssssssssspffo..",
   ".oolslslslslsfffefo.",
   "...osssssssssfffffo.",
   "....oslslslsoffffffo",
   ".....oopoooopooffffn"
  ],
  "huff": [
   "....................",
   "....................",
   "......o.o.o.o.......",
   "....oolosolosoo.....",
   "..oosooooooooolo....",
   ".oloosssssssssoso...",
   "osolslslslslslsolo..",
   "lossssssssssssssoso.",
   "solslslslslslslsolo.",
   "oosssssssssssspoffo.",
   "..olslslslslsfffeffo",
   "..ossssssssssffffffn",
   "...ooslslslslofffffo",
   ".....oooooooo.ooooo."
  ],
  "ball": [
   "....................",
   "....................",
   "........oo.oo.......",
   "......ooslosloo.....",
   ".....oloooloooso....",
   "....ososssssssolo...",
   "....ooslslslslsoo...",
   "...olosssssssssoso..",
   "...osolslslslslolo..",
   "....oosssssssssoo...",
   "...oloslslslslsoso..",
   "....ososssssssolo...",
   ".....ololslsloso....",
   "......oosoooloo....."
  ],
  "ballPeek": [
   "....................",
   "....................",
   "........oo.oo.......",
   "......ooslosloo.....",
   ".....oloooloooso....",
   "....ososssssssolo...",
   "....ooslslslslsoo...",
   "...olosssssssssoso..",
   "...osolslslslslolo..",
   "....oosssssssssoo...",
   "...oloslslsffefoso..",
   "....osossssfffnlo...",
   ".....ololslsloso....",
   "......oosoooloo....."
  ]
 },
 "hang": {
  "hang0": [
   "................",
   "......oo.oo.....",
   "....ooslosloo...",
   "...oloosssooso..",
   "..ososlslslsolo.",
   "..oosssssssssoo.",
   ".oloslslslslsoso",
   ".ososssssssssolo",
   "..oolslslslsloo.",
   ".olosssssssssoso",
   "..osolslslslolo.",
   "...ooosssssooo..",
   "...olofffefoso..",
   "....o.offfo.o...",
   ".....opooopo....",
   "......o...o....."
  ],
  "hang1": [
   "................",
   "......oo.oo.....",
   "....ooslosloo...",
   "...oloosssooso..",
   "..ososlslslsolo.",
   "..oosssssssssoo.",
   ".oloslslslslsoso",
   ".ososssssssssolo",
   "..oolslslslsloo.",
   ".olosssssssssoso",
   "..osolslslslolo.",
   "...ooosssssooo..",
   "...olofffffoso..",
   "....o.ofnfo.o...",
   "......opopo.....",
   ".......o.o......"
  ]
 },
 "hangAnchorRow": 2,
 "items": {
  "apple": [
   "...oovo",
   "..omvo.",
   ".ooroo.",
   "orrrfro",
   "orrrrro",
   "oqrrrro",
   "orqrrro",
   ".orrro."
  ],
  "worm0": [
   "..oo..o.",
   ".ouuoouo",
   "ouoouuo.",
   ".o..oo.."
  ],
  "worm1": [
   ".o..oo..",
   "ouoouuo.",
   ".ouuoouo",
   "..oo..o."
  ]
 },
 "back": [
  8.0,
  3.0
 ],
 "mouth": [
  19.0,
  11.5
 ]
};;

// ===== renderer/sprites/duck.js =====
// tools/duck_build.py가 만든 그림 데이터. 직접 고치지 말고 생성기를 고친 뒤 다시 만든다.
window.PET_SPRITES = window.PET_SPRITES || {};
window.PET_SPRITES.duck = {
 "W": 20,
 "H": 18,
 "palette": {
  "o": "#2b2a33",
  "w": "#fbfbf6",
  "c": "#d6d9e0",
  "y": "#f5a524",
  "z": "#d27a16",
  "e": "#1a1a20",
  "k": "#ffffff",
  "l": "#ffd84a",
  "j": "#e3b02a",
  "b": "#7ec8f0",
  "a": "#c2e8fb",
  "q": "#4f9fd2"
 },
 "variants": [
  {
   "name": "흰 오리",
   "weight": 3
  },
  {
   "name": "청둥오리 암컷",
   "weight": 2,
   "palette": {
    "w": "#b08a5f",
    "c": "#8a6a46",
    "y": "#e08a2a",
    "l": "#d9b44a",
    "j": "#8a6a3a"
   }
  },
  {
   "name": "회색 오리",
   "weight": 1.5,
   "palette": {
    "w": "#a3a8b0",
    "c": "#7e848c"
   }
  }
 ],
 "frames": {
  "stand": [
   "....................",
   "...............oo...",
   "..............owwo..",
   ".............owwwwo.",
   ".............owwewyy",
   ".............owwwwzz",
   ".............owwwwo.",
   ".............ooooo..",
   "..oo..oooooooowwwo..",
   ".owwoowwwwwwwwwwwo..",
   ".owwwwwwwwwwwwwwwo..",
   "..owwwwwwwwwwwwwwo..",
   "..owccwwwwwwwwwwwo..",
   "..owwccccccccwwwwo..",
   "...owwwwwwwwwwwwo...",
   "....oowwwywwyooo....",
   "......oooyooyo......",
   ".......oyyyyyyo....."
  ],
  "blink": [
   "....................",
   "...............oo...",
   "..............owwo..",
   ".............owwwwo.",
   ".............owwcwyy",
   ".............owwwwzz",
   ".............owwwwo.",
   ".............ooooo..",
   "..oo..oooooooowwwo..",
   ".owwoowwwwwwwwwwwo..",
   ".owwwwwwwwwwwwwwwo..",
   "..owwwwwwwwwwwwwwo..",
   "..owccwwwwwwwwwwwo..",
   "..owwccccccccwwwwo..",
   "...owwwwwwwwwwwwo...",
   "....oowwwywwyooo....",
   "......oooyooyo......",
   ".......oyyyyyyo....."
  ],
  "walk0": [
   "....................",
   "...............oo...",
   "..............owwo..",
   ".............owwwwo.",
   ".............owwewyy",
   ".............owwwwzz",
   ".............owwwwo.",
   ".............ooooo..",
   "..oo..oooooooowwwo..",
   ".owwoowwwwwwwwwwwo..",
   ".owwwwwwwwwwwwwwwo..",
   "..owwwwwwwwwwwwwwo..",
   "..owccwwwwwwwwwwwo..",
   "..owwccccccccwwwwo..",
   "...owwwwwwwwwwwwo...",
   "....oowwywwwyooo....",
   "......ooyoooyo......",
   "......oyyyoyyyo....."
  ],
  "walk1": [
   "....................",
   "...............oo...",
   "..............owwo..",
   ".............owwwwo.",
   ".............owwewyy",
   ".............owwwwzz",
   ".............owwwwo.",
   ".............ooooo..",
   "..oo..oooooooowwwo..",
   ".owwoowwwwwwwwwwwo..",
   ".owwwwwwwwwwwwwwwo..",
   "..owwwwwwwwwwwwwwo..",
   "..owccwwwwwwwwwwwo..",
   "..owwccccccccwwwwo..",
   "...owwwwwwwwwwwwo...",
   "....oowwwywwwyoo....",
   "......oooyoooyo.....",
   ".......oyyyoyyyo...."
  ],
  "quack": [
   "....................",
   "...............oo...",
   "..............owwo..",
   ".............owwwwo.",
   ".............owwewyy",
   ".............owwwwzo",
   ".............owwwwoz",
   ".............ooooo..",
   "..oo..oooooooowwwo..",
   ".owwoowwwwwwwwwwwo..",
   ".owwwwwwwwwwwwwwwo..",
   "..owwwwwwwwwwwwwwo..",
   "..owccwwwwwwwwwwwo..",
   "..owwccccccccwwwwo..",
   "...owwwwwwwwwwwwo...",
   "....oowwwywwyooo....",
   "......oooyooyo......",
   ".......oyyyyyyo....."
  ],
  "float0": [
   "....................",
   "....................",
   "....................",
   "..............oooo..",
   ".............owwwwo.",
   ".............owwewyo",
   ".............owwwwzz",
   ".............owwwwo.",
   ".............ooooo..",
   "..oo..oooooooowwwo..",
   ".owwoowwwwwwwwwwwo..",
   ".owwwwwwwwwwwwwwwo..",
   "..owwwwwwwwwwwwwwo..",
   "..owccwwwwwwwwwwwo..",
   "..owwccccccccwwwwo..",
   "...oooooooooooooo...",
   ".aaaaaa....aaaaaaaa.",
   "...bbbbbbbbbbbbb...."
  ],
  "float1": [
   "....................",
   "....................",
   "....................",
   "..............oooo..",
   ".............owwwwo.",
   ".............owwewyo",
   ".............owwwwzz",
   ".............owwwwo.",
   ".............ooooo..",
   "..oo..oooooooowwwo..",
   ".owwoowwwwwwwwwwwo..",
   ".owwwwwwwwwwwwwwwo..",
   "..owwwwwwwwwwwwwwo..",
   "..owccwwwwwwwwwwwo..",
   "..owwccccccccwwwwo..",
   "...oooooooooooooo...",
   "..aaaaaa..aaaaaaaa..",
   "..bbbbbbbbbbbbb....."
  ],
  "floatQuack": [
   "....................",
   "....................",
   "....................",
   "..............oooo..",
   ".............owwwwo.",
   ".............owwewyy",
   ".............owwwwzo",
   ".............owwwwoz",
   ".............ooooo..",
   "..oo..oooooooowwwo..",
   ".owwoowwwwwwwwwwwo..",
   ".owwwwwwwwwwwwwwwo..",
   "..owwwwwwwwwwwwwwo..",
   "..owccwwwwwwwwwwwo..",
   "..owwccccccccwwwwo..",
   "...oooooooooooooo...",
   ".aaaaaa....aaaaaaaa.",
   "...bbbbbbbbbbbbb...."
  ],
  "dabble0": [
   "....................",
   "......oo............",
   ".....oyyo...........",
   ".....owo............",
   "....owwo............",
   "....owwwo...........",
   ".....owo..o.........",
   "......o.oowoo.......",
   ".......owwwwwo......",
   "......owccccwwo.....",
   ".....owccccccwwo....",
   ".....owccccccwwo....",
   ".....owcccccwwwo....",
   "......owwwwwwwo.....",
   ".......owwwwwo......",
   "........ooooo.......",
   "...aaaaaaaaaaaaaaa..",
   ".....bbbbbbbbbb....."
  ],
  "dabble1": [
   "....................",
   "....................",
   "......oo............",
   ".....oyyo...........",
   ".....owo............",
   "....owwwo...........",
   "....owwo..o.........",
   ".....oo.oowoo.......",
   ".......owwwwwo......",
   "......owccccwwo.....",
   ".....owccccccwwo....",
   ".....owccccccwwo....",
   ".....owcccccwwwo....",
   "......owwwwwwwo.....",
   ".......owwwwwo......",
   "........ooooo.......",
   "...aaaaaaaaaaaaaaa..",
   "......bbbbbbbbbb...."
  ],
  "flap0": [
   "....o...............",
   "...owo.........oo...",
   "...owwoo......owwo..",
   "...owcwwo....owwwwo.",
   "....owcwwo...owwewyy",
   "....owwcwwo..owwwwzo",
   "....owwwcwo..owwwwoz",
   "....owwwwwwo.ooooo..",
   "..oo.owwwwwooowwwo..",
   ".owwoowwwwwwowwwwo..",
   ".owwwwoooooowwwwwo..",
   "..owwwwwwwwwwwwwwo..",
   "..owccwwwwwwwwwwwo..",
   "..owwccccccccwwwwo..",
   "...owwwwwwwwwwwwo...",
   "....oowwwywwyooo....",
   "......oooyooyo......",
   ".......oyyyyyyo....."
  ],
  "flap1": [
   "....................",
   "...............oo...",
   "..............owwo..",
   ".............owwwwo.",
   ".ooo.........owwewyy",
   "owwwoooo.....owwwwzo",
   ".owwwwwwo....owwwwoz",
   "..occcwwwo...ooooo..",
   "..oowwcccwoooowwwo..",
   ".owwowwwwwwowwwwwo..",
   ".owwwoooooowwwwwwo..",
   "..owwwwwwwwwwwwwwo..",
   "..owccwwwwwwwwwwwo..",
   "..owwccccccccwwwwo..",
   "...owwwwwwwwwwwwo...",
   "....oowwwywwyooo....",
   "......oooyooyo......",
   ".......oyyyyyyo....."
  ],
  "rest": [
   "....................",
   "....................",
   "....................",
   "....................",
   "....................",
   "..............oooo..",
   ".............owwwwo.",
   "............owwwewy.",
   "............owwwwwzy",
   ".......ooooooowwwwoz",
   "..oo.oowwwwwowoooo..",
   ".owwowwwwwwwwwwwwo..",
   "..owwcwwwwwwwwwwwo..",
   "..owcwwwwwwwwwwwwo..",
   "..owwccccccccwwwwo..",
   "...owwwccccwwwwwwo..",
   "....owwwwwwwwwooo...",
   ".....oooowoooo......"
  ],
  "sleep": [
   "....................",
   "....................",
   "....................",
   "....................",
   "....................",
   "..............oooo..",
   ".............owwwwo.",
   "............owwwcwy.",
   "............owwwwwzy",
   ".......ooooooowwwwoz",
   "..oo.oowwwwwowoooo..",
   ".owwowwwwwwwwwwwwo..",
   "..owwcwwwwwwwwwwwo..",
   "..owcwwwwwwwwwwwwo..",
   "..owwccccccccwwwwo..",
   "...owwwccccwwwwwwo..",
   "....owwwwwwwwwooo...",
   ".....oooowoooo......"
  ],
  "preen": [
   "....................",
   "....................",
   "....................",
   "....................",
   "..........oooo......",
   ".........owwwwo.....",
   "........owwewwoo....",
   ".......yyywwwwowo...",
   "..oo..ozzzwwwwowo...",
   ".owwoowwwwoooowwo...",
   ".owwwwwwwwwwwwwwwo..",
   "..owwwwwwwwwwwwwwo..",
   "..owccwwwwwwwwwwwo..",
   "..owwccccccccwwwwo..",
   "...owwwwwwwwwwwwo...",
   "....oowwwywwyooo....",
   "......oooyooyo......",
   ".......oyyyyyyo....."
  ]
 },
 "hang": {
  "hang0": [
   "..................",
   "............oooo..",
   "...........owwwwo.",
   "..o........owwewyy",
   ".owooo.....owwwwzo",
   "..owwwo....owwwwoz",
   ".oowwwwo.o.ooooo..",
   "owoowwwwowoowwwo..",
   ".owowwwwwowwwwwo..",
   "..owowwwwwowwwwo..",
   "...owooooowwwwwo..",
   "..owwwwwwwwwwwwwo.",
   "...owwwwwwwwwwwo..",
   "...owwwwwwwwwwwo..",
   "....oowwwwwwwoo...",
   "......oyowoyo.....",
   "......oyoooyo.....",
   "......oyooyyyo....",
   ".....oyyyoooo.....",
   "......ooo.........",
   "..................",
   ".................."
  ],
  "hang1": [
   "..................",
   "............oooo..",
   "...........owwwwo.",
   "...........owwewyy",
   "...........owwwwzo",
   "...........owwwwoz",
   ".o.......o.ooooo..",
   "owoo..ooowoowwwo..",
   ".owwoowwwwwwwwwo..",
   "..owoooooowwwwwo..",
   "...owwwwwwowwwwo..",
   "..owwwwooowwwwwwo.",
   ".owwooowwwwwwwwo..",
   "..oowwwwwwwwwwwo..",
   "....oowwwwwwwoo...",
   "......oyowoyo.....",
   "......oyoooyo.....",
   ".....oyyyooyo.....",
   "......ooooyyyo....",
   "..........ooo.....",
   "..................",
   ".................."
  ]
 },
 "hangAnchorRow": 9,
 "items": {
  "dk_walk0": [
   ".....oo..",
   "....ollo.",
   "...oolelo",
   ".oollllly",
   "ollllllo.",
   "ollllllo.",
   ".oljjlo..",
   "..oyoyo.."
  ],
  "dk_walk1": [
   ".....oo..",
   "....ollo.",
   "...oolelo",
   ".oollllly",
   "ollllllo.",
   "ollllllo.",
   ".oljjlo..",
   ".oyoyo..."
  ],
  "dk_float": [
   ".....oo..",
   "....ollo.",
   "...oolelo",
   ".oollllly",
   "ollllllo.",
   "ollllllo.",
   ".oooooo..",
   "aaaaaaaaa"
  ],
  "dk_sit": [
   ".........",
   ".....ooo.",
   "....olllo",
   ".oooolely",
   "ollllllo.",
   "ollllllo.",
   "olljjllo.",
   ".oooooo.."
  ],
  "puddle": [
   "........qqqqqqqqqqqqqqqqqq........",
   "....qqqqbbbbbbbbbbbbbbbbbbqqqq....",
   "..qqbbbbbbbbbbbbbbbbbbbbbbbbbbqq..",
   ".qbbbbaaaaaaaaaaaaabbbbbbbbbbbbbq.",
   "qbbbbbaaaaaaaaaaaaabbbbbbbbbbbbbbq",
   "qbbbbbbbbbbbabbbbbbbbbbbbbbbbbbbbq",
   "qbbbbbbbbbbbbbbbbbbbbbaaaaabbbbbbq",
   ".qbbbbbbbbbbbbbbbbbbbaaaaaaabbbbq.",
   "..qqbbbbbbbbbbbbbbbbbbbbbbbbbbqq..",
   "....qqqqbbbbbbbbbbbbbbbbbbqqqq....",
   "........qqqqqqqqqqqqqqqqqq........"
  ]
 },
 "feet": [
  10.0,
  17.0
 ]
};;

// ===== renderer/sprites/chicken.js =====
// tools/chicken_build.py가 만든 그림 데이터. 직접 고치지 말고 생성기를 고친 뒤 다시 만든다.
window.PET_SPRITES = window.PET_SPRITES || {};
window.PET_SPRITES.chicken = {
 "W": 20,
 "H": 18,
 "palette": {
  "o": "#2a1c14",
  "b": "#c4703a",
  "h": "#e39b5c",
  "d": "#8a4823",
  "c": "#f1d7a4",
  "r": "#e0383e",
  "y": "#f2b632",
  "e": "#1a1210",
  "k": "#ffffff",
  "w": "#fbf6ea",
  "s": "#e3d6bd",
  "l": "#ffdc4f",
  "j": "#e6b52d",
  "g": "#f5c542",
  "m": "#a8865e"
 },
 "variants": [
  {
   "name": "갈색 닭",
   "weight": 3
  },
  {
   "name": "흰 닭",
   "weight": 2,
   "palette": {
    "b": "#f4efe6",
    "h": "#ffffff",
    "d": "#d6cfc2",
    "c": "#fbf6ea"
   }
  },
  {
   "name": "황금 닭",
   "weight": 1.5,
   "palette": {
    "b": "#e0a450",
    "h": "#f2c27a",
    "d": "#b07a30",
    "c": "#f6dcae"
   }
  },
  {
   "name": "오골계",
   "weight": 1,
   "palette": {
    "b": "#2f2c33",
    "h": "#4a4652",
    "d": "#1d1b20",
    "c": "#3a3640",
    "r": "#7a2f45"
   }
  }
 ],
 "frames": {
  "stand": [
   "...............o....",
   "..............oroo..",
   "..o..........orroro.",
   ".odoo........obbbo..",
   "odddbo.......obbeboo",
   "oddbbbo......occcbyy",
   "oddbbbo......occcboo",
   "oddbbbboooooocoooro.",
   ".oddbbbbbbbbbcccoro.",
   ".oddbbbdddddbbccco..",
   ".oddbbdddddddbbbbo..",
   "..odbdddddddddbbbo..",
   "...obbhhhhhhhbbbbo..",
   "....obbbbdbbbbbbo...",
   ".....obbbbbbbboo....",
   "......oooyooyo......",
   "........oyooyo......",
   ".......oyyyyyyo....."
  ],
  "blink": [
   "...............o....",
   "..............oroo..",
   "..o..........orroro.",
   ".odoo........obbbo..",
   "odddbo.......obbdboo",
   "oddbbbo......occcbyy",
   "oddbbbo......occcboo",
   "oddbbbboooooocoooro.",
   ".oddbbbbbbbbbcccoro.",
   ".oddbbbdddddbbccco..",
   ".oddbbdddddddbbbbo..",
   "..odbdddddddddbbbo..",
   "...obbhhhhhhhbbbbo..",
   "....obbbbdbbbbbbo...",
   ".....obbbbbbbboo....",
   "......oooyooyo......",
   "........oyooyo......",
   ".......oyyyyyyo....."
  ],
  "walk0": [
   "................o...",
   "...............oroo.",
   "..o...........orroro",
   ".odoo.........obbbo.",
   "odddbo........obbebo",
   "oddbbbo.......occcby",
   "oddbbbo......oocccbo",
   "oddbbbbooooooccoooro",
   ".oddbbbbbbbbbccccoro",
   ".oddbbbdddddbbcccoo.",
   ".oddbbdddddddbbbbo..",
   "..odbdddddddddbbbo..",
   "...obbhhhhhhhbbbbo..",
   "....obbbbdbbbbbbo...",
   ".....obbbbbbbboo....",
   "......oooyoooyo.....",
   "........oyo..oyo....",
   ".......oyyyooyyyo..."
  ],
  "walk1": [
   "..............o.....",
   ".............oroo...",
   "..o.........orroro..",
   ".odoo.......obbbo...",
   "odddbo......obbeboo.",
   "oddbbbo.....occcbyyo",
   "oddbbbo.....occcboo.",
   "oddbbbboooooooooro..",
   ".oddbbbbbbbbbccoro..",
   ".oddbbbdddddbbccoo..",
   ".oddbbdddddddbbbbo..",
   "..odbdddddddddbbbo..",
   "...obbhhhhhhhbbbbo..",
   "....obbbbdbbbbbbo...",
   ".....obbbbbbbboo....",
   "......ooyoooyo......",
   "......oyo..oyo......",
   ".....oyyyooyyyo....."
  ],
  "peck0": [
   "....................",
   "..o.................",
   ".odoo...............",
   "odddbo..............",
   "oddbbbo.............",
   "oddbbbo.......oo....",
   "oddbbbo......occo...",
   ".oddbbboooooocccco..",
   ".oddbbobbbbbbcccco..",
   ".oddbbbbbbbbbcccco..",
   ".oddbbdddddddbcooro.",
   ".oddbdddddddddororro",
   "..oobbhhhhhhhbobbbbo",
   "....obbdddddbbobceby",
   ".....obbbbbbbbocccco",
   "......oobybbyo.occbo",
   "........oyooyo..ooro",
   ".......oyyyyyyo...o."
  ],
  "peck1": [
   "....................",
   "..o.................",
   ".odoo...............",
   "odddbo..............",
   "oddbbbo........ooo..",
   "oddbbbo.......orrro.",
   "oddbbbo......oorrro.",
   ".oddbbboooooocobbbbo",
   ".oddbbobbbbbbobcceyo",
   ".oddbbbbbbbbbcocccbo",
   ".oddbbdddddddbcobbro",
   ".oddbdddddddddbbooro",
   "..oobbhhhhhhhbbbboo.",
   "....obbdddddbbbbo...",
   ".....obbbbbbbboo....",
   "......oobybbyo......",
   "........oyooyo......",
   ".......oyyyyyyo....."
  ],
  "scratch0": [
   "....................",
   "....................",
   "..o............ooo..",
   ".odoo.........orrro.",
   "odddbo........oobo..",
   "oddbbbo......obbbboo",
   "oddbbbo.....ooccecyy",
   ".oddbbboooooooccccoo",
   ".oddbbbbbbbbbcoobro.",
   ".oddbbbdddddbbccoro.",
   ".oddbdddddddddbbboo.",
   "..odbdhhhhhhhdbbbo..",
   "...obbdddddddbbbbo..",
   "....obbbbbbbbbbbo...",
   ".....oobbbbbbooo....",
   ".......ooyooyo......",
   "........oyooyo......",
   ".......oyyyyyyo....."
  ],
  "scratch1": [
   "....................",
   "....................",
   "..o............ooo..",
   ".odoo.........orrro.",
   "odddbo........oobo..",
   "oddbbbo......obbbboo",
   "oddbbbo.....ooccecyy",
   ".oddbbboooooooccccoo",
   ".oddbbbbbbbbbcoobro.",
   ".oddbbbdddddbbccoro.",
   ".oddbdddddddddbbboo.",
   "..odbdhhhhhhhdbbbo..",
   "...obbdddddddbbbbo..",
   "....obbbbbbbbbbbo...",
   ".....oobbbbbbooo....",
   "...ooooyooooyo......",
   "..oyyyoo...oyo......",
   "...ooo....oyyyo....."
  ],
  "cluck": [
   "...............o....",
   "..............oroo..",
   "..o..........orroro.",
   ".odoo........obbbooo",
   "odddbo.......obbebyy",
   "oddbbbo......occcbyo",
   "oddbbbo......occcbo.",
   "oddbbbboooooocoooro.",
   ".oddbbbbbbbbbcccoro.",
   ".oddbbbdddddbbccco..",
   ".oddbbdddddddbbbbo..",
   "..odbdddddddddbbbo..",
   "...obbhhhhhhhbbbbo..",
   "....obbbbdbbbbbbo...",
   ".....obbbbbbbboo....",
   "......oooyooyo......",
   "........oyooyo......",
   ".......oyyyyyyo....."
  ],
  "cackle": [
   "..............oroo..",
   ".............orroro.",
   "..o..........obbbooo",
   ".odoo........obbebyy",
   "odddbo.......occcbyo",
   "oddbbbo......occcbo.",
   "oddbbbo......ooooro.",
   "oddbbbboooooocccoro.",
   ".oddbbbbbbbbbcccco..",
   ".oddbbbdddddbbccco..",
   ".oddbbdddddddbbbbo..",
   "..odbdddddddddbbbo..",
   "...obbhhhhhhhbbbbo..",
   "....obbbbdbbbbbbo...",
   ".....obbbbbbbboo....",
   "......oooyooyo......",
   "........oyooyo......",
   ".......oyyyyyyo....."
  ],
  "flap0": [
   "................o...",
   "..o..o.........oro..",
   ".odoodo.......orrro.",
   "odddoddoo.....obbboo",
   "oddbodhddo...obcceyy",
   "oddboddhddo..occccyo",
   "oddbodddhddoococcbo.",
   ".oddoddddhdooccooro.",
   ".oddoddddddobcccco..",
   ".odddoddddddobccbo..",
   ".oddbdooooooddbbbo..",
   "..oobdhhhhhhhdbbbo..",
   "...obbbdddddbbbbbo..",
   "....obbbbbbbbbboo...",
   ".....oobbbbbboo.....",
   ".......oyoooyo......",
   "......oyo..oyo......",
   ".....oyyyooyyyo....."
  ],
  "flap1": [
   "................o...",
   "..o............oro..",
   ".odoo.........orrro.",
   "odddbo........obbboo",
   "oddbbbo......obcceyy",
   "oddbbbo......occccyo",
   "oddbbbo.ooooococcbo.",
   ".oddbbbobbbboccooro.",
   ".oddbbbbbbbbbcccco..",
   ".odddooooooddbccbo..",
   ".oddoddddddoddbbbo..",
   "..ooddddhhohhdbbbo..",
   "..oddhhhdoddbbbbbo..",
   "..oddoooobbbbbboo...",
   "...oooobbbbbboo.....",
   ".......ooyoooyo.....",
   "........oyo..oyo....",
   ".......oyyyooyyyo..."
  ],
  "brood": [
   "....................",
   "....................",
   "..o.................",
   ".odoo..........o....",
   "odddbo........oro...",
   "oddbbbo......orrro..",
   "oddbbbo......obbbo..",
   "oddbbbbo....obbbebo.",
   ".oddbbbooooooccccyyo",
   ".oddbboobbbboocccoo.",
   ".oddbdbbbbbbbcooro..",
   ".odddbbbdddbbbboro..",
   ".oddbdddddddddbboo..",
   "..obbdddddddddbbbo..",
   "..obbbdddddddbbbbo..",
   "...obbbbbbbbbbbbo...",
   "....obbbbbbbbbbo....",
   ".....oooooooooo....."
  ],
  "broodFluff": [
   "....................",
   "....................",
   "..o.................",
   ".odoo..........o....",
   "odddbo........oro...",
   "oddbbbo......orrro..",
   "oddbbbo......obbbo..",
   "oddbbbbo....obbbebo.",
   ".oddbbbooooooccccyyo",
   ".oddbboobbbboocccoo.",
   ".oddbdbbbbbbbbooro..",
   ".oddbbbbdddbbbboro..",
   ".odbbdddddddddbboo..",
   "..obbdddddddddbbbo..",
   "..obbbdddddddbbbbo..",
   "...obbbbbbbbbbbbo...",
   "....obbbbbbbbbbo....",
   ".....oooooooooo....."
  ],
  "sleep": [
   "....................",
   "....................",
   "..o.................",
   ".odoo..........o....",
   "odddbo........oro...",
   "oddbbbo......orrro..",
   "oddbbbo......obbbo..",
   "oddbbbbo....obbbdbo.",
   ".oddbbbooooooccccyyo",
   ".oddbboobbbboocccoo.",
   ".oddbdbbbbbbbbooro..",
   ".oddbbbbdddbbbboro..",
   ".odbbdddddddddbboo..",
   "..obbdddddddddbbbo..",
   "..obbbdddddddbbbbo..",
   "...obbbbbbbbbbbbo...",
   "....obbbbbbbbbbo....",
   ".....oooooooooo....."
  ],
  "dust0": [
   "....................",
   "....................",
   "....................",
   "....................",
   "....................",
   "....................",
   "....................",
   "....................",
   "..............o.oo..",
   "...o...ooo...ororro.",
   "..odooodddooo.obbo..",
   ".odddddddddbbobbbboo",
   ".oddddddddddboccebyy",
   ".odddbbbbbbbbocccboo",
   "..odbbbbbbbbbbobbro.",
   "...obbbbbbbbbbbooro.",
   "....oobbbbbbbboo.o..",
   "......oooooooo......"
  ],
  "dust1": [
   "....................",
   "....................",
   "....................",
   "....................",
   "....................",
   "....................",
   "......oo............",
   ".....oddooo.........",
   ".....odddddo..o.oo..",
   "...o.oddddddoororro.",
   "..odo.odddddo.obbo..",
   ".odddooddddddobbbboo",
   ".oddddbbbbbbboccdbyy",
   ".odddbbbbbbbbocccboo",
   "..odbbbbbbbbbbobbro.",
   "...obbbbbbbbbbbooro.",
   "....oobbbbbbbboo.o..",
   "......oooooooo......"
  ]
 },
 "hang": {
  "hang0": [
   ".............ooo..",
   "...o........orrro.",
   ".oodo.......orrroo",
   "ododdoo....obbbboy",
   "ddoddddo...obcebyo",
   "ododddddo..occccyo",
   "ododdddddo.oobbro.",
   "ododdddddooocooro.",
   ".ododdddddobcccoo.",
   ".oddoddddddoccco..",
   "..ooboooooobbbbo..",
   "...obbbbbbbbbbbo..",
   "...obbbbbbbbbbbo..",
   "....obbbbbbbbbo...",
   ".....obbbbbbbo....",
   "......oyoooyo.....",
   "......oyo..oyo....",
   "......oyo..oyo....",
   ".....oyyyooyyyo...",
   "......ooo..ooo....",
   "..................",
   ".................."
  ],
  "hang1": [
   ".............ooo..",
   "............orrro.",
   ".o..........orrroo",
   "odo........obbbboy",
   "dddo.......obcebyo",
   "oddo.......occccyo",
   "odddo......oobbro.",
   "oddddooooooocooro.",
   ".odddobbbbbbcccoo.",
   ".odooooooobbccco..",
   "..odddddddobbbbo..",
   ".odddddddobbbbbo..",
   "odddddddobbbbbbo..",
   "odddoooobbbbbbo...",
   ".ooo.obbbbbbbo....",
   "......oyoooyo.....",
   ".......oyooyo.....",
   ".......oyooyo.....",
   "......oyyyyyyo....",
   ".......oooooo.....",
   "..................",
   ".................."
  ]
 },
 "hangAnchorRow": 9,
 "items": {
  "egg": [
   ".......",
   "..ooo..",
   ".owwwo.",
   "owwwwwo",
   "owwwwwo",
   "owswwwo",
   "owwswwo",
   ".owwwo."
  ],
  "eggCrack": [
   ".......",
   "..ooo..",
   ".owwwo.",
   "oowowoo",
   "owowowo",
   "owswwwo",
   "owwswwo",
   ".owwwo."
  ],
  "eggHatch": [
   ".......",
   ".......",
   ".......",
   ".......",
   ".oo.oo.",
   "oowowoo",
   "owwowwo",
   ".oo.oo."
  ],
  "grain0": [
   ".oo.",
   "oggo",
   ".oo."
  ],
  "grain1": [
   "oo..",
   "ogoo",
   ".ogo",
   "..o."
  ],
  "ck_walk0": [
   ".....oo..",
   "....ollo.",
   "...oolelo",
   ".oollllly",
   "ollllllo.",
   ".olllllo.",
   ".oljllo..",
   "..oyoyo.."
  ],
  "ck_walk1": [
   ".....oo..",
   "....ollo.",
   "...oolelo",
   ".oollllly",
   "ollllllo.",
   ".olllllo.",
   ".oljllo..",
   ".oyoyo..."
  ],
  "ck_peck": [
   ".........",
   ".........",
   "...ooo...",
   ".oollloo.",
   "olllllllo",
   ".ollllleo",
   ".oljlllly",
   "..oyyooo."
  ],
  "featherH": [
   "..o..",
   ".obo.",
   "ohdho",
   "ohdho",
   ".obo.",
   "..o..",
   "..o.."
  ]
 },
 "feet": [
  10.5,
  17.0
 ],
 "vent": [
  5.0,
  16.0
 ],
 "beakPeck": [
  19.0,
  14.0
 ]
};;

// ===== renderer/pigeon.js =====
// 픽셀 비둘기. 그림은 sprites/pigeon.js(tools/pigeon_build.py가 만든다).
// - 고개를 앞뒤로 까딱이며 걷고, 바닥을 콕콕 쪼며 돌아다닌다.
// - 목을 부풀리고 꽁지를 끌며 빙글 돌면서 "구구구" 운다.
// - 커서가 가까이에서 빠르게 움직이거나 누르면 "푸드덕" 날아올라 다른 곳에 내려앉고, 깃털과 솜털이 확 흩날린 뒤 하늘하늘 떨어진다.
// - 가끔 빵부스러기가 흩뿌려진다. 멀면 날아가고 가까우면 걸어가 하나씩 쪼아 먹는다.
// - 볕을 쬐듯 몸을 동그랗게 부풀려 쉬거나 졸고, 날개 속을 다듬는다.
// - 드래그하면 등을 잡혀 날개를 퍼덕이며 깃털이 계속 빠진다(세게 흔들수록 더). 놓으면 날아 도망간다.
(() => {
  const BEAK_PECK = [18.0, 14.0];
  const STARTLE_DIST = 80;
  const STARTLE_SPEED = 1300;

  let crumbList = [];

  const nearestCrumb = (p) => {
    let best = null;
    let bestD = Infinity;
    const [cx, cy] = p.center();
    crumbList.forEach((c) => {
      const [ix, iy] = p.itemCenter(c);
      const d = Math.hypot(ix - cx, iy - cy);
      if (d < bestD) {
        best = c;
        bestD = d;
      }
    });
    return best;
  };

  // 부리가 부스러기에 닿게 서는 자리.
  const standAtCrumb = (p, crumb) => {
    const [cx, cy] = p.itemCenter(crumb);
    const facing = cx >= p.x + p.w / 2 ? 1 : -1;
    return { facing, spot: p.standFor(BEAK_PECK[0], BEAK_PECK[1], cx, cy, facing) };
  };

  const fly = (p, tx, ty, plan) => {
    p.plan = plan || "";
    p.data.flyFrom = [p.x, p.y];
    p.moveTo(tx, ty, "fly");
    p.data.flyDist = Math.max(1, Math.hypot(p.tx - p.x, p.ty - p.y));
  };

  // 깃털을 흩뿌린다. 화면에 너무 많이 쌓이지 않게 동시에 떠 있는 깃털 수를 제한한다.
  const MAX_FEATHERS = 18;
  let feathers = [];
  const shed = (p, count, power) => {
    if (p.reducedMotion) return;
    feathers = feathers.filter((f) => f.el.isConnected !== false && !f.el.removed && f.el.style.opacity !== "0");
    const [cx, cy] = p.center();
    for (let i = 0; i < count && feathers.length < MAX_FEATHERS; i += 1) {
      const kind = p.pick(["feather", "feather", "featherK", "featherS", "featherS", "down"]);
      const light = kind === "down" || kind === "featherS";
      feathers.push(
        p.drift(kind, cx + p.rand(-14, 14), cy + p.rand(-10, 6), {
          vx: p.rand(-1, 1) * power * 1.2,
          vy: -p.rand(0.3, 1) * power,
          fall: light ? p.rand(12, 20) : p.rand(20, 32),
          gravity: light ? 90 : 140,
          sway: light ? p.rand(14, 22) : p.rand(8, 16),
          swayHz: p.rand(2.4, 4),
          ms: p.rand(4200, 6500),
        }),
      );
    }
  };

  const takeOff = (p, line) => {
    p.say(line || p.pick(["푸드덕!", "구구?!", "푸드덕"]), 1100);
    const [cx, cy] = p.center();
    shed(p, Math.floor(p.rand(6, 10)), 170);
    for (let i = 0; i < 4; i += 1) p.puff(cx + p.rand(-12, 12), p.y + p.h - 6, "#d8d2c4", p.rand(-18, 18), p.rand(-10, -2));
    let spot = null;
    for (let i = 0; i < 8; i += 1) {
      const s = p.spotNear(p.rand(260, 560));
      if (!p.mouse || Math.hypot(s[0] - p.mouse.x, s[1] - p.mouse.y) > 220) {
        spot = s;
        break;
      }
    }
    fly(p, ...(spot || p.randomSpot()), "landed");
    p.data.calmUntil = performance.now() + 6000;
  };

  const goForCrumbs = (p) => {
    const crumb = nearestCrumb(p);
    if (!crumb) return false;
    const { spot } = standAtCrumb(p, crumb);
    const far = Math.hypot(spot[0] - p.x, spot[1] - p.y) > 260;
    if (far) fly(p, spot[0], spot[1], "crumb");
    else {
      p.plan = "crumb";
      p.moveTo(spot[0], spot[1], "hurry");
    }
    return true;
  };

  const spawnCrumbs = (p) => {
    const b = p.bounds();
    const cx = p.rand(b.minX + 40, b.maxX + p.w - 40);
    const cy = p.rand(b.minY + p.h, b.maxY + p.h - 10);
    const n = Math.floor(p.rand(3, 6));
    for (let i = 0; i < n; i += 1) {
      crumbList.push(p.makeItem(p.pick(["crumb0", "crumb1", "crumb2"]), cx + p.rand(-40, 40), cy + p.rand(-16, 16)));
    }
  };

  PetKit.create({
    key: "pigeon",
    label: "비둘기",
    idleFrame: "stand",
    hello: "구구",
    bye: "구구!",
    dragLines: ["푸드덕!", "구구구?!", "(퍼덕퍼덕)"],
    hangFrameMs: 90,
    gaits: {
      walk: { speed: 30, frameMs: 150, cycle: ["walk0", "walk1", "walk2", "walk3"] },
      hurry: { speed: 70, frameMs: 90, cycle: ["walk0", "walk1", "walk2", "walk3"] },
      fly: { speed: 300, frameMs: 70, cycle: ["fly0", "fly1", "fly2", "fly1"] },
    },
    start(p, restored) {
      if (restored || p.reducedMotion) {
        p.setMode("stand", 1500);
        return;
      }
      // 처음 나올 때는 화면 위쪽 가장자리에서 날아 들어온다.
      const [tx, ty] = p.randomSpot();
      p.x = Math.random() < 0.5 ? p.bounds().minX : p.bounds().maxX;
      p.y = p.bounds().minY;
      fly(p, tx, ty, "landed");
    },
    chooseNext(p) {
      if (crumbList.length && !p.reducedMotion && goForCrumbs(p)) return;
      const roll = Math.random();
      if (p.reducedMotion) {
        p.setMode(roll < 0.5 ? "stand" : "loaf", p.rand(4000, 9000));
        return;
      }
      if (roll < 0.3) {
        p.plan = "forage";
        p.data.forage = Math.floor(p.rand(2, 5));
        p.moveTo(...p.spotNear(p.rand(30, 90)), "walk");
      } else if (roll < 0.45) {
        p.moveTo(...p.spotNear(p.rand(80, 220)), "walk");
      } else if (roll < 0.55) {
        p.setMode("coo", p.rand(2600, 4200));
        p.say("구구 구구", 1600);
      } else if (roll < 0.63) {
        fly(p, ...p.randomSpot(), "landed");
      } else if (roll < 0.72) {
        p.setMode("preen", p.rand(2500, 4000));
      } else if (roll < 0.85) {
        p.setMode("stand", p.rand(2500, 5000));
      } else if (roll < 0.94) {
        p.setMode("loaf", p.rand(5000, 9000));
      } else {
        p.setMode("sleep", p.rand(9000, 20000));
      }
    },
    track(p) {
      if (p.gait !== "fly") return null;
      // 거리에 비례한 높이로 포물선을 그리며 날고, 끝 무렵에는 발을 내리고 내려앉는다.
      const left = Math.hypot(p.tx - p.x, p.ty - p.y);
      const prog = 1 - Math.min(1, left / p.data.flyDist);
      const lift = Math.sin(Math.PI * prog) * Math.min(150, p.data.flyDist * 0.35);
      if (prog > 0.85) return { frame: "land", lift };
      return { lift };
    },
    arrive(p, plan) {
      if (plan === "landed") {
        p.setMode("stand", p.rand(1200, 2500));
        if (Math.random() < 0.5) shed(p, Math.floor(p.rand(1, 3)), 50);
        if (Math.random() < 0.3) p.say("구구", 900);
      } else if (plan === "forage") {
        p.setMode("peck", p.rand(1200, 2600));
      } else if (plan === "crumb") {
        const crumb = nearestCrumb(p);
        if (!crumb) {
          p.setMode("stand", 1500);
          return;
        }
        const { facing } = standAtCrumb(p, crumb);
        p.dir = facing;
        p.data.eating = crumb;
        p.setMode("eat", 900);
      } else {
        p.setMode("stand", p.rand(1500, 3000));
      }
    },
    update(p, now) {
      const t = now - p.modeStart;
      if (p.mode === "stand") {
        if (now > p.modeUntil) p.next();
        return now % 3200 < 140 ? "blink" : "stand";
      }
      if (p.mode === "peck") {
        if (now > p.modeUntil) {
          p.data.forage = (p.data.forage || 0) - 1;
          if (p.data.forage > 0) {
            p.plan = "forage";
            p.moveTo(...p.spotNear(p.rand(25, 70)), "walk");
            return "walk0";
          }
          p.next();
        }
        return Math.floor(t / 180) % 3 === 0 ? "peck1" : "peck0";
      }
      if (p.mode === "eat") {
        if (now > p.modeUntil) {
          const crumb = p.data.eating;
          if (crumb) {
            const [cx, cy] = p.itemCenter(crumb);
            for (let i = 0; i < 3; i += 1) p.puff(cx, cy, "#f0cd86", p.rand(-8, 8), p.rand(-8, -2), { size: 4 });
            p.removeItem(crumb);
            crumbList = crumbList.filter((c) => c !== crumb);
            p.data.eating = null;
          }
          if (crumbList.length) goForCrumbs(p);
          else {
            p.say("구구구!", 1300);
            p.setMode("coo", 2600);
          }
        }
        return Math.floor(t / 150) % 2 ? "peck1" : "peck0";
      }
      if (p.mode === "coo") {
        // 목을 부풀리고 제자리에서 빙글 돈다(구애 춤).
        if (Math.floor(t / 700) % 2 === 1 && !p.data.turned) {
          p.dir = -p.dir;
          p.data.turned = true;
        } else if (Math.floor(t / 700) % 2 === 0) {
          p.data.turned = false;
        }
        if (now > p.modeUntil) p.next();
        return Math.floor(t / 320) % 2 ? "coo1" : "coo0";
      }
      if (p.mode === "preen") {
        if (now > p.modeUntil) p.next();
        return Math.floor(t / 600) % 3 === 2 ? "stand" : "preen";
      }
      if (p.mode === "loaf") {
        if (now > p.modeUntil) {
          if (Math.random() < 0.4) p.setMode("sleep", p.rand(8000, 16000));
          else p.next();
        }
        return Math.floor(t / 1600) % 2 ? "loafFluff" : "loaf";
      }
      if (p.mode === "sleep") {
        const z = ["z", "zZ", "zZz"][Math.floor(now / 700) % 3];
        if (p.bubbleText() !== z || !p.bubbleShown()) p.say(z, 800);
        if (now > p.modeUntil) {
          p.say("구?", 900);
          p.setMode("stand", 2000);
        }
        return Math.floor(t / 1400) % 2 ? "sleep1" : "sleep0";
      }
      return "stand";
    },
    tick(p, now) {
      // 커서가 가까이에서 휙 지나가면 놀라서 날아간다.
      const calm = now < (p.data.calmUntil || 0);
      if (!calm && p.gait !== "fly" && p.mode !== "drop" && p.mouseDist() < STARTLE_DIST && p.mouseSpeed > STARTLE_SPEED && !p.reducedMotion) {
        takeOff(p);
        return;
      }
      if (!p.data.nextCrumbAt) p.data.nextCrumbAt = now + p.rand(40000, 110000);
      if (now > p.data.nextCrumbAt && !p.reducedMotion) {
        p.data.nextCrumbAt = now + p.rand(50000, 120000);
        if (!crumbList.length) {
          spawnCrumbs(p);
          // 쉬고 있으면 바로 알아챈다.
          if (p.mode === "stand" || p.mode === "loaf" || p.mode === "preen") {
            p.say("!", 700);
            goForCrumbs(p);
          }
        }
      }
    },
    tap(p) {
      if (p.mode === "sleep" || p.mode === "loaf") {
        p.say("구?!", 900);
        takeOff(p, "푸드덕!");
      } else if (Math.random() < 0.65 || p.gait === "fly") {
        takeOff(p);
      } else {
        p.faceMouse();
        p.setMode("coo", 2600);
        p.say("구구?", 1200);
      }
    },
    grabbed(p) {
      p.data.eating = null;
      shed(p, Math.floor(p.rand(4, 7)), 120);
      p.data.nextShed = performance.now() + p.rand(250, 500);
    },
    whileDragged(p, now) {
      // 붙잡혀 퍼덕이는 동안 깃털이 계속 빠진다. 세게 흔들수록 더 자주.
      if (now < p.data.nextShed) return;
      const shaking = p.mouseSpeed > 600;
      shed(p, shaking ? 2 : 1, shaking ? 140 : 80);
      p.data.nextShed = now + (shaking ? p.rand(120, 260) : p.rand(300, 650));
    },
    dropped(p) {
      takeOff(p, p.pick(["푸드덕!", "구구!!"]));
    },
    cleanup() {
      crumbList = [];
      feathers = [];
    },
  });
})();;

// ===== renderer/squirrel.js =====
// 픽셀 다람쥐(줄다람쥐). 그림은 sprites/squirrel.js(tools/squirrel_build.py가 만든다).
// - 짧게 후다닥 달리고 멈춰 얼어붙기를 되풀이한다. 멈추면 꼬리를 탁탁 털고, 뒷발로 서서 두리번거린다.
// - 가끔 도토리가 떨어진다. 하나씩 볼주머니에 넣어 볼이 빵빵해지고(최대 3개), 하나는 앞발로 들고 오독오독 갉아 먹고,
//   남은 것은 여기저기 땅에 묻는다. 묻은 자리는 기억해 두었다가 나중에 파 보는데, 가끔은 엉뚱한 곳을 파고 "어디 뒀더라?" 한다.
// - 커서가 궁금하면 멈칫멈칫 다가와 뒷발로 서서 킁킁댄다. 커서가 가까이에서 휙 움직이면 "찍!" 하고 도망간다.
// - 드래그하면 목덜미를 잡혀 버둥대고, 놓으면 후다닥 도망간다.
(() => {
  const MOUTH_GROUND = [19.5, 13.5];
  const MAX_CHEEKS = 3;
  const STARTLE_DIST = 90;
  const STARTLE_SPEED = 1100;

  let acorns = [];

  const full = (p) => (p.data.cheeks || 0) > 0;

  const standAt = (p, cx, cy) => {
    const facing = cx >= p.x + p.w / 2 ? 1 : -1;
    return { facing, spot: p.standFor(MOUTH_GROUND[0], MOUTH_GROUND[1], cx, cy, facing) };
  };

  const nearestAcorn = (p) => {
    const [cx, cy] = p.center();
    let best = null;
    let bestD = Infinity;
    acorns.forEach((a) => {
      const [ax, ay] = p.itemCenter(a);
      const d = Math.hypot(ax - cx, ay - cy);
      if (d < bestD) {
        best = a;
        bestD = d;
      }
    });
    return best;
  };

  const goForAcorn = (p) => {
    const acorn = nearestAcorn(p);
    if (!acorn) return false;
    const { spot } = standAt(p, ...p.itemCenter(acorn));
    p.plan = "acorn";
    p.moveTo(spot[0], spot[1], "run");
    return true;
  };

  const flee = (p, line) => {
    if (line) p.say(line, 900);
    let tx;
    let ty;
    if (p.mouse) {
      const [cx, cy] = p.center();
      const ang = Math.atan2(cy - p.mouse.y, cx - p.mouse.x) + p.rand(-0.5, 0.5);
      const dist = p.rand(200, 340);
      [tx, ty] = p.clampPoint(p.x + Math.cos(ang) * dist, p.y + Math.sin(ang) * dist);
    } else {
      [tx, ty] = p.spotNear(p.rand(200, 340));
    }
    p.plan = "freeze";
    p.data.darts = 0;
    p.moveTo(tx, ty, "run");
    p.data.calmUntil = performance.now() + 4000;
  };

  // 다 모았거나 볼이 가득 차면: 하나는 먹고 나머지는 묻는다.
  const afterCollect = (p) => {
    if (Math.random() < 0.55) {
      p.setMode("eat", p.rand(4000, 6000));
      p.say("오독오독", 1500);
    } else {
      buryNext(p);
    }
  };

  const buryNext = (p) => {
    if (!full(p)) {
      p.setMode("freeze", 900);
      return;
    }
    p.plan = "bury";
    p.moveTo(...p.spotNear(p.rand(70, 220)), "run");
  };

  const digSpot = (p) => p.gridToScreen(MOUTH_GROUND[0], MOUTH_GROUND[1] + 1);

  PetKit.create({
    key: "squirrel",
    label: "다람쥐",
    idleFrame: "stand",
    hello: "찍!",
    bye: "찍찍!",
    dragLines: ["찍찍!", "찍?!", "(버둥버둥)"],
    hangFrameMs: 120,
    gaits: {
      run: {
        speed: 210,
        frameMs: 55,
        cycle: (p) => (full(p) ? ["runFull0", "runFull1", "runFull2", "runFull3"] : ["run0", "run1", "run2", "run3"]),
      },
      trot: {
        speed: 95,
        frameMs: 95,
        cycle: (p) => (full(p) ? ["runFull0", "runFull1", "runFull2", "runFull3"] : ["run0", "run1", "run2", "run3"]),
      },
    },
    start(p) {
      p.data.cheeks = 0;
      p.data.caches = [];
      p.setMode("alert", 1500);
    },
    chooseNext(p) {
      if (acorns.length && !p.reducedMotion && (p.data.cheeks || 0) < MAX_CHEEKS && goForAcorn(p)) return;
      if (full(p)) {
        buryNext(p);
        return;
      }
      const roll = Math.random();
      if (p.reducedMotion) {
        p.setMode(roll < 0.5 ? "freeze" : roll < 0.8 ? "alert" : "sleep", p.rand(3000, 8000));
        return;
      }
      if (roll < 0.35) {
        // 후다닥 달리고 멈추기를 몇 번 되풀이한다.
        p.data.darts = Math.floor(p.rand(2, 5));
        p.plan = "dart";
        p.moveTo(...p.spotNear(p.rand(60, 170)), "run");
      } else if (roll < 0.47 && p.mouse && p.mouseDist() > 140) {
        p.plan = "curious";
        const [cx, cy] = p.center();
        const ang = Math.atan2(cy - p.mouse.y, cx - p.mouse.x);
        p.moveTo(p.mouse.x + Math.cos(ang) * 90 - p.w / 2, p.mouse.y + Math.sin(ang) * 40 - p.h / 2, "trot");
      } else if (roll < 0.6) {
        p.setMode("alert", p.rand(2000, 3500));
      } else if (roll < 0.7 && p.data.caches.length) {
        // 묻어 둔 도토리를 찾으러 간다. 가끔은 엉뚱한 자리를 판다.
        const real = Math.random() < 0.65;
        const cache = real ? p.pick(p.data.caches) : null;
        p.data.searching = cache;
        const target = cache ? p.standFor(MOUTH_GROUND[0], MOUTH_GROUND[1] + 1, cache[0], cache[1], 1) : p.randomSpot();
        p.dir = 1;
        p.plan = "search";
        p.moveTo(target[0], target[1], "run");
      } else if (roll < 0.82) {
        p.setMode("freeze", p.rand(1500, 3000));
      } else if (roll < 0.9) {
        p.setMode("dig", p.rand(1200, 2000));
        p.data.digFor = "";
      } else {
        p.setMode("sleep", p.rand(9000, 20000));
      }
    },
    arrive(p, plan) {
      if (plan === "dart") {
        p.setMode("freeze", p.rand(350, 1100));
      } else if (plan === "freeze") {
        p.setMode("freeze", p.rand(800, 1600));
      } else if (plan === "curious") {
        p.faceMouse();
        p.setMode("sniff", p.rand(2500, 4000));
        p.say(p.pick(["킁킁?", "?", "찍?"]), 1200);
      } else if (plan === "acorn") {
        const acorn = nearestAcorn(p);
        const [mx, my] = p.gridToScreen(MOUTH_GROUND[0], MOUTH_GROUND[1]);
        if (acorn && Math.hypot(p.itemCenter(acorn)[0] - mx, p.itemCenter(acorn)[1] - my) < 30) {
          p.removeItem(acorn);
          acorns = acorns.filter((a) => a !== acorn);
          p.data.cheeks = Math.min(MAX_CHEEKS, (p.data.cheeks || 0) + 1);
          p.say(p.data.cheeks >= 2 ? "(볼 빵빵)" : "냠", 900);
          p.setMode("stuff", 600);
        } else {
          p.next();
        }
      } else if (plan === "bury") {
        const [gx, gy] = digSpot(p);
        p.data.buryItem = p.makeItem("acorn", gx, gy - 6);
        p.data.digFor = "bury";
        p.setMode("dig", 1500);
      } else if (plan === "search") {
        p.data.digFor = "search";
        p.setMode("dig", 1600);
      } else {
        p.setMode("freeze", p.rand(800, 1500));
      }
    },
    update(p, now) {
      const t = now - p.modeStart;
      const done = now > p.modeUntil;
      const f = full(p);
      if (p.mode === "freeze") {
        if (done) {
          if ((p.data.darts || 0) > 1) {
            p.data.darts -= 1;
            p.plan = "dart";
            p.moveTo(...p.spotNear(p.rand(60, 170)), "run");
          } else {
            p.data.darts = 0;
            p.next();
          }
        }
        // 멈춰 있는 동안 꼬리를 탁탁 턴다.
        const flick = Math.floor(t / 160) % 6 === 1;
        if (!flick && now % 3000 < 120 && !f) return "blink";
        return f ? (flick ? "standFullFlick" : "standFull") : flick ? "standFlick" : "stand";
      }
      if (p.mode === "alert" || p.mode === "sniff") {
        if (p.mode === "sniff") p.faceMouse();
        else if (Math.floor(t / 900) % 2 === 1 && !p.data.looked) {
          p.dir = -p.dir;
          p.data.looked = true;
        } else if (Math.floor(t / 900) % 2 === 0) {
          p.data.looked = false;
        }
        if (done) p.next();
        if (f) return "upFull";
        if (now % 2600 < 120) return "upBlink";
        return Math.floor(t / 200) % 7 === 3 ? "upFlick" : "up";
      }
      if (p.mode === "stuff") {
        if (done) {
          if (acorns.length && p.data.cheeks < MAX_CHEEKS) goForAcorn(p);
          else afterCollect(p);
        }
        return "standFull";
      }
      if (p.mode === "eat") {
        // 앞발로 도토리를 돌려 가며 갉는다. 껍질 부스러기가 튄다.
        if (Math.floor(t / 380) !== p.data.lastShell) {
          p.data.lastShell = Math.floor(t / 380);
          const [mx, my] = p.gridToScreen(16, 8);
          p.puff(mx, my, p.pick(["#7a5531", "#c07f35", "#5c3d22"]), p.rand(-14, 14) * p.dir, p.rand(4, 18), { size: 3, ms: 600, grow: 1 });
        }
        if (done) {
          p.data.cheeks = Math.max(0, (p.data.cheeks || 0) - 1);
          p.say("♥", 900);
          if (full(p)) buryNext(p);
          else p.setMode("freeze", 1500);
        }
        return Math.floor(t / 140) % 2 ? "eat1" : "eat0";
      }
      if (p.mode === "dig") {
        if (Math.floor(t / 110) !== p.data.lastDust) {
          p.data.lastDust = Math.floor(t / 110);
          const [gx, gy] = digSpot(p);
          p.puff(gx, gy, "#8a6a45", -p.rand(6, 16) * p.dir, -p.rand(4, 12));
        }
        if (done) {
          if (p.data.digFor === "bury") {
            const item = p.data.buryItem;
            if (item) {
              p.data.caches.push(p.itemCenter(item));
              if (p.data.caches.length > 5) p.data.caches.shift();
              p.removeItem(item, true);
            }
            p.data.buryItem = null;
            p.data.cheeks = Math.max(0, (p.data.cheeks || 0) - 1);
            if (full(p)) buryNext(p);
            else {
              p.say("(숨겨 뒀다)", 1300);
              p.setMode("freeze", 1500);
            }
          } else if (p.data.digFor === "search") {
            const cache = p.data.searching;
            p.data.searching = null;
            if (cache && Math.random() < 0.85) {
              p.data.caches = p.data.caches.filter((c) => c !== cache);
              p.data.cheeks = (p.data.cheeks || 0) + 1;
              p.say("찾았다!", 1200);
              p.setMode("eat", p.rand(3500, 5000));
            } else {
              p.say("어디 뒀더라…?", 1800);
              p.setMode("alert", 2200);
            }
          } else {
            p.next();
          }
          p.data.digFor = "";
        }
        return Math.floor(t / 110) % 2 ? "dig1" : "dig0";
      }
      if (p.mode === "sleep") {
        const z = ["z", "zZ", "zZz"][Math.floor(now / 700) % 3];
        if (p.bubbleText() !== z || !p.bubbleShown()) p.say(z, 800);
        if (done) {
          p.say("찍?", 900);
          p.setMode("alert", 2000);
        }
        return Math.floor(t / 1300) % 2 ? "sleep1" : "sleep0";
      }
      return f ? "standFull" : "stand";
    },
    tick(p, now) {
      if (p.mode !== "sleep" && now > (p.data.calmUntil || 0) && p.mouseDist() < STARTLE_DIST && p.mouseSpeed > STARTLE_SPEED && !p.reducedMotion) {
        flee(p, "찍!");
        return;
      }
      if (!p.data.nextAcornAt) p.data.nextAcornAt = now + p.rand(30000, 80000);
      if (now > p.data.nextAcornAt && !p.reducedMotion) {
        p.data.nextAcornAt = now + p.rand(40000, 100000);
        if (!acorns.length) {
          const n = Math.floor(p.rand(1, 4));
          const b = p.bounds();
          const cx = p.rand(b.minX + 40, b.maxX + p.w - 40);
          const cy = p.rand(b.minY + p.h, b.maxY + p.h - 10);
          for (let i = 0; i < n; i += 1) acorns.push(p.makeItem("acorn", cx + p.rand(-60, 60), cy + p.rand(-20, 20)));
          if (p.mode === "freeze" || p.mode === "alert" || p.mode === "sniff") {
            p.say("!", 700);
            goForAcorn(p);
          }
        }
      }
    },
    tap(p) {
      p.faceMouse();
      if (p.mode === "sleep") {
        p.say("…찍?", 1200);
        p.setMode("alert", 2000);
      } else if (full(p)) {
        p.say(p.pick(["(볼 빵빵)", "(우물우물)"]), 1200);
        p.setMode("alert", 1800);
      } else if (Math.random() < 0.5) {
        flee(p, "찍!");
      } else {
        p.setMode("sniff", 2500);
        p.say("?", 1000);
      }
    },
    grabbed(p) {
      if (p.data.buryItem) {
        p.removeItem(p.data.buryItem);
        p.data.buryItem = null;
      }
      p.data.digFor = "";
      p.data.darts = 0;
    },
    dropped(p) {
      flee(p, p.pick(["찍찍!", "후다닥"]));
    },
    cleanup() {
      acorns = [];
    },
  });
})();;

// ===== renderer/rabbit.js =====
// 픽셀 토끼(더치 토끼). 그림은 sprites/rabbit.js(tools/rabbit_build.py가 만든다).
// - 웅크렸다 뛰고 앞발부터 내려앉는 깡충 걸음으로 다닌다. 신나면 빠르게 몇 바퀴 질주한다.
// - 앉아 있으면 코를 씰룩이고, 가끔 한쪽 귀를 젖힌다. 뒷발로 서서 멀리 살피고, 앞발로 세수한다.
// - 기분이 좋으면 공중에서 몸을 비틀며 뛰어오르고(빙키), 아주 편하면 옆으로 벌러덩 누워 존다.
// - 가끔 당근이 나타난다. 깡충깡충 가서 아삭아삭 끝에서부터 갉아 먹고, 다 먹으면 빙키를 한다.
// - 커서가 가까이에서 휙 움직이면 뒷발로 "쿵! 쿵!" 바닥을 구르고 달아난다.
// - 드래그하면 겨드랑이를 잡혀 긴 몸이 늘어지고 뒷발을 버둥댄다. 놓으면 화가 나서 쿵 구르고 간다.
(() => {
  const MOUTH_EAT = [19.0, 14.0];
  const STARTLE_DIST = 90;
  const STARTLE_SPEED = 1200;

  let carrot = null;

  const hopMotion = (height) => (phase) => {
    if (phase < 0.22) return { frame: "crouch", speed: 0, lift: 0 };
    if (phase < 0.78) {
      const q = (phase - 0.22) / 0.56;
      return { frame: "leap", speed: 2.6, lift: Math.sin(Math.PI * q) * height };
    }
    return { frame: "land", speed: 0.5, lift: 0 };
  };

  // 당근 끝(잎 반대쪽)에 입이 닿게 서는 자리. 토끼가 왼쪽에서 오면 당근을 뒤집어 끝이 토끼 쪽을 보게 한다.
  const carrotSpot = (p) => {
    const [cx, cy] = p.itemCenter(carrot);
    const fromLeft = p.x + p.w / 2 < cx;
    carrot.canvas.style.transform = fromLeft ? "scaleX(-1)" : "";
    const tipX = fromLeft ? carrot.x + 6 : carrot.x + carrot.w - 6;
    const facing = fromLeft ? 1 : -1;
    return { facing, spot: p.standFor(MOUTH_EAT[0], MOUTH_EAT[1], tipX, cy, facing) };
  };

  const goForCarrot = (p) => {
    if (!carrot) return false;
    p.plan = "carrot";
    p.moveTo(...carrotSpot(p).spot, "hop");
    return true;
  };

  const binky = (p, count) => {
    p.data.binkies = count || 1;
    p.setMode("binky", 650);
    p.say("♪", 900);
  };

  const thump = (p, line) => {
    p.setMode("thump", 1300);
    p.say(line || "쿵!", 1000);
    p.data.lastStomp = -1;
    p.data.calmUntil = performance.now() + 5000;
  };

  const hopAway = (p) => {
    let tx;
    let ty;
    if (p.mouse) {
      const [cx, cy] = p.center();
      const ang = Math.atan2(cy - p.mouse.y, cx - p.mouse.x) + p.rand(-0.6, 0.6);
      [tx, ty] = p.clampPoint(p.x + Math.cos(ang) * 260, p.y + Math.sin(ang) * 200);
    } else {
      [tx, ty] = p.spotNear(240);
    }
    p.plan = "";
    p.moveTo(tx, ty, "zoom");
  };

  PetKit.create({
    key: "rabbit",
    label: "토끼",
    idleFrame: "sit",
    hello: "(씰룩씰룩)",
    bye: "(깡총)",
    dragLines: ["끼잉?!", "(발버둥)", "(뒷발 파닥파닥)"],
    hangFrameMs: 200,
    gaits: {
      hop: { speed: 95, frameMs: 100, cycle: ["crouch", "leap", "land"], period: 560, motion: hopMotion(14) },
      zoom: { speed: 175, frameMs: 80, cycle: ["crouch", "leap", "land"], period: 360, motion: hopMotion(20) },
    },
    start(p) {
      p.setMode("sit", 1500);
    },
    chooseNext(p) {
      if (carrot && !p.reducedMotion && goForCarrot(p)) return;
      const roll = Math.random();
      if (p.reducedMotion) {
        p.setMode(roll < 0.5 ? "sit" : roll < 0.8 ? "groom" : "flop", p.rand(3000, 8000));
        return;
      }
      if (roll < 0.25) {
        p.moveTo(...p.spotNear(p.rand(80, 260)), "hop");
      } else if (roll < 0.32) {
        // 신나서 몇 군데를 빠르게 질주한 뒤 빙키
        p.data.zooms = Math.floor(p.rand(2, 5));
        p.plan = "zoom";
        p.moveTo(...p.randomSpot(), "zoom");
      } else if (roll < 0.42 && p.mouse) {
        p.plan = "owner";
        const side = p.mouse.x >= p.x + p.w / 2 ? -1 : 1;
        p.moveTo(p.mouse.x + side * 60 - p.w / 2, p.mouse.y + 10 - p.h / 2, "hop");
      } else if (roll < 0.5) {
        binky(p, Math.random() < 0.4 ? 2 : 1);
      } else if (roll < 0.6) {
        p.setMode("up", p.rand(2000, 3500));
      } else if (roll < 0.7) {
        p.setMode("groom", p.rand(2500, 4000));
      } else if (roll < 0.76) {
        p.setMode("dig", p.rand(1500, 2500));
      } else if (roll < 0.88) {
        p.setMode("sit", p.rand(3000, 6000));
      } else {
        p.setMode("flop", p.rand(7000, 14000));
        p.say("(벌러덩)", 1300);
      }
    },
    arrive(p, plan) {
      if (plan === "zoom") {
        p.data.zooms = (p.data.zooms || 1) - 1;
        if (p.data.zooms > 0) {
          p.plan = "zoom";
          p.moveTo(...p.randomSpot(), "zoom");
        } else {
          binky(p, 2);
        }
      } else if (plan === "owner") {
        p.faceMouse();
        p.setMode("up", p.rand(2000, 3000));
      } else if (plan === "carrot") {
        if (!carrot) {
          p.setMode("sit", 1500);
          return;
        }
        p.dir = carrotSpot(p).facing;
        p.data.bites = 0;
        p.setMode("eat", 2400);
        p.say("아삭아삭", 1400);
      } else {
        p.setMode("sit", p.rand(1500, 4000));
      }
    },
    update(p, now) {
      const t = now - p.modeStart;
      const done = now > p.modeUntil;
      if (p.mode === "sit") {
        if (done) p.next();
        // 코를 쉬지 않고 씰룩인다(2초 씰룩, 1초 쉼). 가끔 귀를 젖히고 눈을 깜빡인다.
        if (now % 7000 < 450) return "earFlick";
        if (now % 3300 < 130) return "blink";
        if (now % 3000 < 2000) return Math.floor(now / 110) % 2 ? "nose" : "sit";
        return "sit";
      }
      if (p.mode === "content") {
        if (done) p.setMode("sit", 2000);
        return "blink";
      }
      if (p.mode === "up") {
        if (done) p.next();
        return Math.floor(now / 120) % 2 ? "upNose" : "up";
      }
      if (p.mode === "groom") {
        if (done) p.next();
        return Math.floor(t / 240) % 2 ? "groom1" : "groom0";
      }
      if (p.mode === "dig") {
        if (Math.floor(t / 120) !== p.data.lastDust) {
          p.data.lastDust = Math.floor(t / 120);
          const [gx, gy] = p.gridToScreen(17, 17);
          p.puff(gx, gy, "#8a6a45", -p.rand(8, 18) * p.dir, -p.rand(6, 14));
        }
        if (done) p.next();
        return Math.floor(t / 120) % 2 ? "dig1" : "dig0";
      }
      if (p.mode === "binky") {
        const q = Math.min(1, t / 650);
        p.lift = Math.sin(Math.PI * q) * 30;
        p.spin = Math.sin(Math.PI * 2 * q) * 26 * p.dir;
        if (done) {
          p.data.binkies = (p.data.binkies || 1) - 1;
          if (p.data.binkies > 0) {
            p.dir = -p.dir;
            p.setMode("binky", 650);
          } else {
            p.setMode("sit", p.rand(1500, 3000));
          }
        }
        return q > 0.12 && q < 0.88 ? "binky" : "crouch";
      }
      if (p.mode === "flop") {
        const z = ["z", "zZ", "zZz"][Math.floor(now / 800) % 3];
        if (t > 4000 && (p.bubbleText() !== z || !p.bubbleShown())) p.say(z, 900);
        if (done) {
          p.say("(기지개)", 1000);
          p.setMode("sit", 2000);
        }
        if (t < 1500) return "flopAwake";
        return Math.floor(t / 1500) % 2 ? "flop1" : "flop0";
      }
      if (p.mode === "thump") {
        const beat = Math.floor(t / 230);
        const raised = beat % 2 === 0;
        if (!raised && beat !== p.data.lastStomp) {
          p.data.lastStomp = beat;
          const [gx, gy] = p.gridToScreen(7, 17);
          for (let i = 0; i < 3; i += 1) p.puff(gx + p.rand(-6, 6), gy, "#c9b99c", p.rand(-16, 16), p.rand(-10, -2));
          if (beat > 1) p.say(p.pick(["쿵!", "쿵! 쿵!"]), 700);
        }
        if (done) hopAway(p);
        return raised ? "thump1" : "thump0";
      }
      if (p.mode === "eat") {
        if (Math.floor(t / 300) !== p.data.lastBite && carrot) {
          p.data.lastBite = Math.floor(t / 300);
          const [mx, my] = p.gridToScreen(MOUTH_EAT[0], MOUTH_EAT[1]);
          p.puff(mx, my, "#f28c28", p.rand(-8, 8), p.rand(-8, 2), { size: 3, ms: 500, grow: 1 });
        }
        if (done) {
          // 당근을 한 마디씩 줄인다. 다 먹으면 신나서 빙키.
          const next = { carrot3: "carrot2", carrot2: "carrot1" };
          if (carrot && next[carrot.name]) {
            // 짧아진 만큼 당근을 밀어 갉는 끝이 계속 입에 닿게 한다(한 마디 = 3칸).
            const flipped = carrot.canvas.style.transform !== "";
            p.setItemArt(carrot, next[carrot.name]);
            carrot.x += (flipped ? -3 : 3) * PetKit.SCALE;
            p.placeItem(carrot);
            p.setMode("eat", 2400);
          } else {
            if (carrot) p.removeItem(carrot);
            carrot = null;
            binky(p, 2);
          }
        }
        return Math.floor(t / 160) % 2 ? "eat1" : "eat0";
      }
      return "sit";
    },
    tick(p, now) {
      if (p.mode !== "thump" && p.mode !== "binky" && now > (p.data.calmUntil || 0) && p.mouseDist() < STARTLE_DIST && p.mouseSpeed > STARTLE_SPEED && !p.reducedMotion) {
        thump(p, "!");
        return;
      }
      if (!p.data.nextCarrotAt) p.data.nextCarrotAt = now + p.rand(40000, 100000);
      if (now > p.data.nextCarrotAt && !p.reducedMotion) {
        p.data.nextCarrotAt = now + p.rand(50000, 120000);
        if (!carrot) {
          const b = p.bounds();
          carrot = p.makeItem("carrot3", p.rand(b.minX + 40, b.maxX + p.w - 40), p.rand(b.minY + p.h, b.maxY + p.h - 10));
          if (p.mode === "sit" || p.mode === "up" || p.mode === "groom") {
            p.say("!", 700);
            goForCarrot(p);
          }
        }
      }
    },
    tap(p) {
      p.faceMouse();
      if (p.mode === "flop") {
        p.say("…?", 1000);
        p.setMode("sit", 2000);
      } else if (p.mode === "eat" || p.mode === "move") {
        p.say("(씰룩)", 800);
      } else {
        const roll = Math.random();
        if (roll < 0.35) binky(p, 1);
        else if (roll < 0.7) {
          // 머리를 쓰다듬으면 눈을 지그시 감고 이를 살살 간다(토끼가 좋을 때 내는 소리).
          p.say("(사각사각) ♥", 1500);
          p.setMode("content", 1800);
        } else {
          p.say("?", 900);
          p.setMode("up", 2200);
        }
      }
    },
    dropped(p) {
      thump(p, "쿵!");
    },
    cleanup() {
      carrot = null;
    },
  });
})();;

// ===== renderer/frog.js =====
// 픽셀 청개구리. 그림은 sprites/frog.js(tools/frog_build.py가 만든다).
// - 웅크렸다가 크게 포물선을 그리며 폴짝 뛴다.
// - 앉아서 눈을 꿈뻑이고, 울음주머니를 부풀려 "개굴개굴" 운다.
// - 가끔 날파리가 날아다닌다. 가까이 오면 노려보다가 혀를 쭉 뻗어 낚아채 꿀꺽 삼킨다(가끔 놓친다). 멀면 폴짝폴짝 다가간다.
// - 커서가 가만히 가까이 있으면 파리인 줄 알고 혀를 날름 뻗어 본다.
// - 커서가 가까이에서 휙 움직이면 "개굴!" 하고 멀리 뛰어 달아난다.
// - 드래그하면 겨드랑이를 잡혀 긴 뒷다리가 축 늘어져 대롱거린다.
(() => {
  const MOUTH = [19.0, 10.0];
  const TONGUE_REACH = 230;
  const STARTLE_DIST = 90;
  const STARTLE_SPEED = 1300;

  let flies = [];
  let tongue = null;

  const style = document.createElement("style");
  style.textContent = `
.pet-frog-tongue {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 5501;
  height: 4px;
  margin-top: -2px;
  border-radius: 2px;
  background: #f2668b;
  box-shadow: 0 0 0 1px #1e2a16;
  transform-origin: 0 50%;
  pointer-events: none;
  display: none;
}
.pet-frog-tongue::after {
  content: "";
  position: absolute;
  right: -4px;
  top: -3px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #f2668b;
  box-shadow: 0 0 0 1px #1e2a16;
}
`;
  document.head.appendChild(style);

  const mouthAt = (p) => p.gridToScreen(MOUTH[0], MOUTH[1]);

  const showTongue = (p, len, angle) => {
    if (!tongue) {
      tongue = document.createElement("div");
      tongue.className = "pet-frog-tongue";
      document.body.appendChild(tongue);
    }
    const [mx, my] = mouthAt(p);
    tongue.style.display = len > 1 ? "block" : "none";
    tongue.style.width = `${Math.round(len)}px`;
    tongue.style.transform = `translate(${Math.round(mx)}px, ${Math.round(my)}px) rotate(${angle}rad)`;
  };
  const hideTongue = () => {
    if (tongue) tongue.style.display = "none";
  };

  const spawnFlies = (p) => {
    const n = Math.floor(p.rand(1, 4));
    for (let i = 0; i < n; i += 1) {
      const fromLeft = Math.random() < 0.5;
      const x = fromLeft ? 4 : window.innerWidth - 20;
      const y = p.rand(60, window.innerHeight - 80);
      const item = p.makeItem("fly0", x, y);
      item.el.style.zIndex = "5502";
      flies.push({ item, vx: fromLeft ? 60 : -60, vy: 0, born: performance.now(), life: p.rand(30000, 50000), caught: false });
    }
  };

  // 날파리는 이리저리 방향을 틀며 붕붕 난다. 수명이 다하면 화면 밖으로 나가 사라진다.
  const stepFlies = (p, now, dt) => {
    flies.forEach((f) => {
      if (f.caught) return;
      const leaving = now - f.born > f.life;
      f.vx += p.rand(-500, 500) * dt;
      f.vy += p.rand(-500, 500) * dt;
      const sp = Math.hypot(f.vx, f.vy);
      const max = leaving ? 160 : 110;
      if (sp > max) {
        f.vx = (f.vx / sp) * max;
        f.vy = (f.vy / sp) * max;
      }
      if (leaving) f.vx += (f.item.x < window.innerWidth / 2 ? -200 : 200) * dt;
      else {
        if (f.item.x < 20) f.vx += 300 * dt;
        if (f.item.x > window.innerWidth - 40) f.vx -= 300 * dt;
        if (f.item.y < 30) f.vy += 300 * dt;
        if (f.item.y > window.innerHeight - 40) f.vy -= 300 * dt;
      }
      f.item.x += f.vx * dt;
      f.item.y += f.vy * dt;
      const wing = Math.floor(now / 45) % 2 ? "fly1" : "fly0";
      if (f.item.name !== wing) p.setItemArt(f.item, wing);
      p.placeItem(f.item);
      if (leaving && (f.item.x < -30 || f.item.x > window.innerWidth + 30)) f.gone = true;
    });
    flies.filter((f) => f.gone).forEach((f) => p.removeItem(f.item));
    flies = flies.filter((f) => !f.gone);
  };

  const nearestFly = (p) => {
    const [mx, my] = mouthAt(p);
    let best = null;
    let bestD = Infinity;
    flies.forEach((f) => {
      if (f.caught) return;
      const [fx, fy] = p.itemCenter(f.item);
      const d = Math.hypot(fx - mx, fy - my);
      if (d < bestD) {
        best = f;
        bestD = d;
      }
    });
    return best ? { fly: best, dist: bestD } : null;
  };

  // 목표(파리나 커서)를 노려본 뒤 혀를 뻗는다.
  const aimAt = (p, target) => {
    p.data.target = target;
    const [tx] = target.kind === "fly" ? p.itemCenter(target.fly.item) : [target.x];
    p.dir = tx >= p.x + p.w / 2 ? 1 : -1;
    p.setMode("aim", target.kind === "fly" ? 300 : 500);
  };

  const targetPoint = (p) => {
    const t = p.data.target;
    if (!t) return null;
    if (t.kind === "fly") return t.fly.caught && !t.mine ? null : p.itemCenter(t.fly.item);
    return [t.x, t.y];
  };

  const hopTo = (p, tx, ty, gait, plan) => {
    p.plan = plan || "";
    p.moveTo(tx, ty, gait || "hop");
  };

  const escape = (p, line) => {
    p.say(line || "개굴!", 900);
    hideTongue();
    let spot = p.spotNear(p.rand(220, 380));
    if (p.mouse) {
      const [cx, cy] = p.center();
      const ang = Math.atan2(cy - p.mouse.y, cx - p.mouse.x) + p.rand(-0.5, 0.5);
      spot = p.clampPoint(p.x + Math.cos(ang) * 320, p.y + Math.sin(ang) * 240);
    }
    hopTo(p, spot[0], spot[1], "leap");
    p.data.calmUntil = performance.now() + 5000;
  };

  const jumpMotion = (height) => (phase) => {
    if (phase < 0.25) return { frame: "crouch", speed: 0, lift: 0 };
    if (phase < 0.85) {
      const q = (phase - 0.25) / 0.6;
      return { frame: q < 0.6 ? "jump0" : "jump1", speed: 2.6, lift: Math.sin(Math.PI * q) * height };
    }
    return { frame: "crouch", speed: 0.2, lift: 0 };
  };

  PetKit.create({
    key: "frog",
    label: "개구리",
    idleFrame: "sit",
    hello: "개굴",
    bye: "개굴개굴!",
    dragLines: ["개굴?!", "(쭈욱)", "(뒷다리 대롱대롱)"],
    hangFrameMs: 260,
    gaits: {
      hop: { speed: 90, frameMs: 100, cycle: ["crouch"], period: 760, motion: jumpMotion(26) },
      leap: { speed: 190, frameMs: 100, cycle: ["crouch"], period: 620, motion: jumpMotion(40) },
    },
    start(p) {
      p.setMode("sit", 1500);
    },
    chooseNext(p) {
      const roll = Math.random();
      if (p.reducedMotion) {
        p.setMode(roll < 0.6 ? "sit" : "sleep", p.rand(4000, 9000));
        return;
      }
      const near = nearestFly(p);
      if (near && near.dist < 650) {
        // 파리 쪽으로 사정거리 안까지 폴짝폴짝 다가간다.
        const [fx, fy] = p.itemCenter(near.fly.item);
        const [cx, cy] = p.center();
        const ang = Math.atan2(fy - cy, fx - cx);
        const stepLen = Math.min(170, Math.max(60, near.dist - 150));
        hopTo(p, p.x + Math.cos(ang) * stepLen, p.y + Math.sin(ang) * stepLen * 0.8, "hop", "stalk");
        return;
      }
      if (roll < 0.1 && p.mouse && p.mouseDist() < TONGUE_REACH && p.mouseSpeed < 60) {
        aimAt(p, { kind: "cursor", x: p.mouse.x, y: p.mouse.y });
      } else if (roll < 0.32) {
        hopTo(p, ...p.spotNear(p.rand(60, 160)), "hop");
      } else if (roll < 0.4) {
        p.data.hops = Math.floor(p.rand(2, 4));
        hopTo(p, ...p.spotNear(p.rand(60, 140)), "hop", "series");
      } else if (roll < 0.55) {
        p.setMode("croak", p.rand(2200, 3800));
        p.say("개굴개굴", 1600);
      } else if (roll < 0.85) {
        p.setMode("sit", p.rand(3000, 7000));
      } else {
        p.setMode("sleep", p.rand(8000, 18000));
      }
    },
    arrive(p, plan) {
      if (plan === "series" && (p.data.hops || 0) > 1) {
        p.data.hops -= 1;
        hopTo(p, ...p.spotNear(p.rand(60, 140)), "hop", "series");
        return;
      }
      p.setMode("sit", plan === "stalk" ? p.rand(300, 700) : p.rand(1500, 4000));
    },
    update(p, now) {
      const t = now - p.modeStart;
      const done = now > p.modeUntil;
      if (p.mode === "sit") {
        if (done) p.next();
        // 앉아 있을 때도 목이 할딱할딱 조금씩 움직인다.
        if (now % 4200 < 160) return "blink";
        return Math.floor(now / 700) % 4 === 0 ? "croak0" : "sit";
      }
      if (p.mode === "croak") {
        if (done) p.setMode("sit", p.rand(1500, 3000));
        return Math.floor(t / 230) % 2 ? "croak1" : "croak0";
      }
      if (p.mode === "sleep") {
        const z = ["z", "zZ", "zZz"][Math.floor(now / 800) % 3];
        if (p.bubbleText() !== z || !p.bubbleShown()) p.say(z, 900);
        if (done) {
          p.say("개굴?", 900);
          p.setMode("sit", 2000);
        }
        return "sleep";
      }
      if (p.mode === "aim") {
        if (!targetPoint(p)) {
          p.setMode("sit", 800);
          return "sit";
        }
        if (done) {
          p.data.lash = { start: now, hit: p.data.target.kind === "fly" ? Math.random() < 0.75 : false };
          p.setMode("lash", 420);
        }
        return "crouch";
      }
      if (p.mode === "lash") {
        // 혀: 0.14초 동안 뻗고, 잠깐 멈췄다가 0.2초 동안 감아 들인다.
        const target = p.data.target;
        const pt = targetPoint(p);
        const [mx, my] = mouthAt(p);
        const aim = pt || p.data.lastPt || [mx + 40 * p.dir, my];
        p.data.lastPt = aim;
        const full = Math.min(TONGUE_REACH, Math.hypot(aim[0] - mx, aim[1] - my));
        const ang = Math.atan2(aim[1] - my, aim[0] - mx);
        let k;
        if (t < 140) k = t / 140;
        else if (t < 220) k = 1;
        else k = Math.max(0, 1 - (t - 220) / 200);
        const len = full * k;
        showTongue(p, len, ang);
        if (t >= 140 && target && target.kind === "fly" && p.data.lash.hit && !target.mine) {
          target.mine = true;
          target.fly.caught = true;
        }
        if (target && target.mine) {
          // 잡은 파리는 혀끝에 붙어 함께 딸려 온다.
          target.fly.item.x = mx + Math.cos(ang) * len - target.fly.item.w / 2;
          target.fly.item.y = my + Math.sin(ang) * len - target.fly.item.h / 2;
          p.placeItem(target.fly.item);
        }
        if (done) {
          hideTongue();
          if (target && target.mine) {
            p.removeItem(target.fly.item);
            flies = flies.filter((f) => f !== target.fly);
            p.say(p.pick(["꿀꺽!", "냠"]), 1100);
            p.setMode("gulp", 900);
          } else if (target && target.kind === "cursor") {
            p.say(p.pick(["날름!", "(파리가 아니네)", "…퉤"]), 1400);
            p.setMode("sit", 2000);
          } else {
            p.say("…", 900);
            p.setMode("sit", 600);
          }
          p.data.target = null;
          p.data.lastPt = null;
        }
        return "tongue";
      }
      if (p.mode === "gulp") {
        if (done) p.setMode("croak", 1600);
        return Math.floor(t / 150) % 2 ? "blink" : "croak1";
      }
      return "sit";
    },
    tick(p, now, dt) {
      stepFlies(p, now, dt);
      if (p.mode === "lash") return;
      if (now > (p.data.calmUntil || 0) && p.mouseDist() < STARTLE_DIST && p.mouseSpeed > STARTLE_SPEED && !p.reducedMotion) {
        escape(p);
        return;
      }
      // 사정거리 안에 파리가 들어오면 하던 일을 멈추고 노린다.
      if ((p.mode === "sit" || p.mode === "croak" || p.mode === "gulp") && now > (p.data.nextLashAt || 0)) {
        const near = nearestFly(p);
        if (near && near.dist < TONGUE_REACH * 0.9) {
          p.data.nextLashAt = now + 900;
          aimAt(p, { kind: "fly", fly: near.fly });
        } else if (near && p.mode === "sit" && now - p.modeStart > 600 && near.dist < 650) {
          p.next();
        }
      }
      if (!p.data.nextFlyAt) p.data.nextFlyAt = now + p.rand(20000, 50000);
      if (now > p.data.nextFlyAt && !p.reducedMotion) {
        p.data.nextFlyAt = now + p.rand(30000, 70000);
        if (!flies.length) spawnFlies(p);
      }
    },
    tap(p) {
      p.faceMouse();
      if (p.mode === "sleep") {
        p.say("…개굴?", 1000);
        p.setMode("sit", 2000);
      } else if (p.mode === "lash" || p.mode === "aim") {
        p.say("(집중)", 800);
      } else if (Math.random() < 0.5) {
        p.setMode("croak", 2200);
        p.say("개굴!", 1000);
      } else {
        escape(p, "개굴!");
      }
    },
    grabbed(p) {
      hideTongue();
      const target = p.data.target;
      if (target && target.mine) {
        target.fly.caught = false;
        target.mine = false;
      }
      p.data.target = null;
    },
    whileDragged(p, now, dt) {
      stepFlies(p, now, dt);
    },
    dropped(p) {
      escape(p, p.pick(["개굴!!", "(폴짝)"]));
    },
    cleanup() {
      flies = [];
      if (tongue) tongue.remove();
      tongue = null;
    },
  });
})();;

// ===== renderer/hedgehog.js =====
// 픽셀 고슴도치. 그림은 sprites/hedgehog.js(tools/hedgehog_build.py가 만든다).
// - 짧은 다리로 종종종 걷고, 코를 바닥에 대고 킁킁 냄새를 맡는다. 땅을 뒤져 지렁이를 찾으면 후루룩 먹는다.
// - 놀라면 가시 공으로 동그랗게 몸을 만다. 잠시 뒤 한쪽 눈으로 슬쩍 내다보고 다시 편다.
//   몸을 만 채로 또 놀라면 데굴데굴 굴러서 달아난다.
// - 귀찮게 하면 가시를 바짝 세우고 "퓨퓨!" 콧김을 뿜는다.
// - 가끔 사과가 떨어진다. 사과 위로 데굴 굴러 가시에 꽂고 한동안 등에 지고 다니다가 내려놓고 아삭아삭 먹는다.
// - 드래그하면 가시 공 그대로 들려 발만 꼼지락거린다.
(() => {
  const BACK = [8.0, 3.0];
  const MOUTH = [19.0, 11.5];
  const STARTLE_DIST = 90;
  const STARTLE_SPEED = 1100;

  let apple = null;
  let worm = null;

  const appleOnBack = (p) => apple && apple.data.onBack;

  // 사과를 등에 꽂고 있으면 매 프레임 등 위에 붙인다. 걸을 때 몸과 함께 살짝 흔들린다.
  const holdApple = (p, now) => {
    if (!appleOnBack(p)) return;
    const [bx, by] = p.gridToScreen(BACK[0], BACK[1]);
    const bob = p.mode === "move" ? (Math.floor(now / 120) % 2) * 1.5 : 0;
    apple.x = bx - apple.w / 2;
    apple.y = by - apple.h + 6 - bob;
    p.placeItem(apple);
  };

  // 몸을 말면 등의 사과가 굴러떨어진다.
  const dropApple = (p) => {
    if (!appleOnBack(p)) return;
    apple.data.onBack = false;
    apple.el.style.zIndex = "";
    const [cx] = p.center();
    apple.x = cx + p.rand(20, 40) * (Math.random() < 0.5 ? -1 : 1) - apple.w / 2;
    apple.y = p.y + p.h - apple.h;
    p.placeItem(apple);
  };

  const curl = (p, ms, line) => {
    dropApple(p);
    p.plan = "";
    p.setMode("curl", ms || p.rand(2500, 4500));
    if (line) p.say(line, 1000);
    p.data.calmUntil = performance.now() + 1200;
  };

  const rollTo = (p, tx, ty, plan) => {
    dropApple(p);
    p.plan = plan || "rolled";
    p.data.roll = 0;
    p.data.rollPos = null;
    p.moveTo(tx, ty, "roll");
  };

  const rollAway = (p) => {
    let spot = p.spotNear(p.rand(220, 360));
    if (p.mouse) {
      const [cx, cy] = p.center();
      const ang = Math.atan2(cy - p.mouse.y, cx - p.mouse.x) + p.rand(-0.4, 0.4);
      spot = p.clampPoint(p.x + Math.cos(ang) * 300, p.y + Math.sin(ang) * 220);
    }
    p.say("(데굴데굴)", 1200);
    rollTo(p, spot[0], spot[1], "rolled");
  };

  const goForApple = (p) => {
    if (!apple || apple.data.onBack) return false;
    const [ax, ay] = p.itemCenter(apple);
    // 사과가 등 한가운데 오도록 사과 위에 선다.
    const facing = ax >= p.x + p.w / 2 ? 1 : -1;
    const spot = p.standFor(BACK[0], p.H - 2, ax, ay + apple.h / 2, facing);
    p.plan = "apple";
    p.moveTo(spot[0], spot[1], "walk");
    return true;
  };

  PetKit.create({
    key: "hedgehog",
    label: "고슴도치",
    idleFrame: "stand",
    hello: "(킁킁)",
    bye: "(종종종)",
    dragLines: ["(동글)", "(가시 바짝)", "퓨퓨!", "…"],
    hangFrameMs: 300,
    gaits: {
      walk: { speed: 48, frameMs: 85, cycle: ["walk0", "walk1"] },
      trot: { speed: 90, frameMs: 60, cycle: ["walk0", "walk1"] },
      roll: { speed: 240, frameMs: 1000, cycle: ["ball"] },
    },
    start(p) {
      p.setMode("sniff", 2000);
    },
    chooseNext(p) {
      if (apple && !apple.data.onBack && !p.reducedMotion && goForApple(p)) return;
      const roll = Math.random();
      if (p.reducedMotion) {
        p.setMode(roll < 0.5 ? "stand" : roll < 0.8 ? "sniff" : "sleep", p.rand(3000, 8000));
        return;
      }
      if (appleOnBack(p) && performance.now() - apple.data.since > apple.data.keep) {
        // 사과를 충분히 지고 다녔으면 내려놓고 먹는다.
        apple.data.onBack = false;
        apple.el.style.zIndex = "";
        const [mx, my] = p.gridToScreen(MOUTH[0] + 3, MOUTH[1] - 1);
        apple.x = mx - apple.w / 2;
        apple.y = my - apple.h / 2;
        p.placeItem(apple);
        p.setMode("eatApple", p.rand(5000, 7000));
        p.say("아삭아삭", 1500);
        return;
      }
      if (appleOnBack(p)) {
        // 사과를 지고 있는 동안은 자랑하듯 돌아다니기만 한다(몸을 말거나 자면 떨어지므로).
        if (roll < 0.55) p.moveTo(...p.spotNear(p.rand(60, 200)), "walk");
        else if (roll < 0.8) p.setMode("sniff", p.rand(1500, 3000));
        else p.setMode("stand", p.rand(1500, 3000));
        return;
      }
      if (roll < 0.3) {
        p.moveTo(...p.spotNear(p.rand(60, 200)), "walk");
      } else if (roll < 0.4) {
        p.moveTo(...p.spotNear(p.rand(120, 260)), "trot");
      } else if (roll < 0.58) {
        p.setMode("sniff", p.rand(2000, 4000));
      } else if (roll < 0.68) {
        p.setMode("dig", p.rand(1800, 2800));
      } else if (roll < 0.74) {
        curl(p, p.rand(3000, 5000), "(동글)");
      } else if (roll < 0.88) {
        p.setMode("stand", p.rand(2500, 5000));
      } else {
        p.setMode("sleep", p.rand(9000, 20000));
      }
    },
    track(p) {
      if (p.gait !== "roll") return null;
      // 굴러간 거리만큼 공을 돌린다(반지름 약 15px).
      const last = p.data.rollPos || [p.x, p.y];
      const moved = Math.hypot(p.x - last[0], p.y - last[1]);
      p.data.rollPos = [p.x, p.y];
      p.data.roll = (p.data.roll || 0) + (moved / 15) * (180 / Math.PI);
      p.spin = p.data.roll * p.dir;
      return null;
    },
    arrive(p, plan) {
      if (plan === "rolled") {
        p.setMode("curl", p.rand(1200, 2200));
      } else if (plan === "apple") {
        if (apple && !apple.data.onBack) {
          // 사과 위에서 한 바퀴 굴러 가시에 꽂는다.
          p.setMode("skewer", 700);
        } else {
          p.setMode("stand", 1500);
        }
      } else {
        p.setMode(Math.random() < 0.5 ? "sniff" : "stand", p.rand(1500, 3000));
      }
    },
    update(p, now) {
      const t = now - p.modeStart;
      const done = now > p.modeUntil;
      if (p.mode === "stand") {
        if (done) p.next();
        return now % 3600 < 150 ? "blink" : "stand";
      }
      if (p.mode === "sniff") {
        if (done) p.next();
        if (Math.floor(t / 1600) !== p.data.lastSniffSay && Math.random() < 0.02) {
          p.data.lastSniffSay = Math.floor(t / 1600);
          p.say("(킁킁)", 900);
        }
        return Math.floor(t / 150) % 2 ? "sniff1" : "sniff0";
      }
      if (p.mode === "dig") {
        if (Math.floor(t / 130) !== p.data.lastDust) {
          p.data.lastDust = Math.floor(t / 130);
          const [mx, my] = p.gridToScreen(MOUTH[0], MOUTH[1] + 2);
          p.puff(mx, my, "#8a6a45", p.rand(-10, 10), -p.rand(4, 12));
        }
        if (done) {
          if (!worm && Math.random() < 0.45) {
            const [mx, my] = p.gridToScreen(MOUTH[0] + 1, MOUTH[1] + 1);
            worm = p.makeItem("worm0", mx, my);
            p.say("!", 700);
            p.setMode("eatWorm", 2200);
          } else {
            p.next();
          }
        }
        return Math.floor(t / 130) % 2 ? "sniff1" : "sniff0";
      }
      if (p.mode === "eatWorm") {
        if (worm) {
          const name = Math.floor(t / 160) % 2 ? "worm1" : "worm0";
          if (worm.name !== name) p.setItemArt(worm, name);
          // 후루룩 빨려 들어가듯 입 쪽으로 끌려간다.
          const [mx, my] = p.gridToScreen(MOUTH[0], MOUTH[1]);
          const k = Math.min(1, t / 2000);
          worm.x = mx - worm.w / 2 + (1 - k) * 10 * p.dir;
          worm.y = my - worm.h / 2 + (1 - k) * 4;
          p.placeItem(worm);
          if (t > 1300 && !p.data.slurped) {
            p.data.slurped = true;
            p.say("후루룩", 900);
          }
        }
        if (done) {
          if (worm) p.removeItem(worm);
          worm = null;
          p.data.slurped = false;
          p.say("♥", 800);
          p.setMode("stand", 2000);
        }
        return Math.floor(t / 140) % 2 ? "sniff1" : "sniff0";
      }
      if (p.mode === "curl") {
        if (done) {
          p.say(p.pick(["(빼꼼)", "…?"]), 900);
          p.setMode("uncurl", 700);
        }
        // 한참 말고 있다가 끝날 무렵 한쪽 눈으로 슬쩍 내다본다.
        return p.modeUntil - now < 900 && Math.floor(now / 300) % 2 ? "ballPeek" : "ball";
      }
      if (p.mode === "uncurl") {
        if (done) p.setMode("sniff", 1500);
        return "ballPeek";
      }
      if (p.mode === "huff") {
        if (Math.floor(t / 300) !== p.data.lastHuff) {
          p.data.lastHuff = Math.floor(t / 300);
          const [mx, my] = p.gridToScreen(MOUTH[0] + 1, MOUTH[1]);
          p.puff(mx, my, "#ffffff", 12 * p.dir, -4, { size: 5, ms: 400 });
        }
        if (done) p.setMode("stand", 1500);
        return "huff";
      }
      if (p.mode === "skewer") {
        p.spin = Math.min(1, t / 600) * 360 * p.dir;
        if (done) {
          if (apple && !apple.data.onBack) {
            apple.data.onBack = true;
            apple.data.since = now;
            apple.data.keep = p.rand(25000, 45000);
            apple.el.style.zIndex = "5501";
            p.say(p.pick(["(사과 득템)", "♪"]), 1300);
          }
          p.setMode("stand", 1200);
        }
        return "ball";
      }
      if (p.mode === "eatApple") {
        if (apple) {
          const k = Math.max(0.25, 1 - t / (p.modeUntil - p.modeStart));
          apple.canvas.style.transform = `scale(${k.toFixed(2)})`;
          if (Math.floor(t / 400) !== p.data.lastBite) {
            p.data.lastBite = Math.floor(t / 400);
            const [ax, ay] = p.itemCenter(apple);
            p.puff(ax, ay, p.pick(["#dc3a40", "#f5e6b8"]), p.rand(-10, 10), p.rand(-8, 2), { size: 3, ms: 500, grow: 1 });
          }
        }
        if (done) {
          if (apple) p.removeItem(apple);
          apple = null;
          p.say("♥", 900);
          p.setMode("sleep", p.rand(6000, 12000));
        }
        return Math.floor(t / 160) % 2 ? "sniff1" : "sniff0";
      }
      if (p.mode === "sleep") {
        const z = ["z", "zZ", "zZz"][Math.floor(now / 800) % 3];
        if (p.bubbleText() !== z || !p.bubbleShown()) p.say(z, 900);
        if (done) p.setMode("uncurl", 700);
        return "ball";
      }
      return "stand";
    },
    tick(p, now) {
      holdApple(p, now);
      const startled = now > (p.data.calmUntil || 0) && p.mouseDist() < STARTLE_DIST && p.mouseSpeed > STARTLE_SPEED && !p.reducedMotion;
      if (startled) {
        // 처음 놀라면 몸을 말고, 말고 있는데 또 놀라면 굴러서 달아난다.
        if (p.mode === "curl" || p.mode === "sleep") rollAway(p);
        else if (p.gait !== "roll" || p.mode !== "move") curl(p, p.rand(2500, 4000), "(동글)");
        return;
      }
      if (!p.data.nextAppleAt) p.data.nextAppleAt = now + p.rand(40000, 100000);
      if (now > p.data.nextAppleAt && !p.reducedMotion) {
        p.data.nextAppleAt = now + p.rand(60000, 140000);
        if (!apple) {
          const b = p.bounds();
          apple = p.makeItem("apple", p.rand(b.minX + 40, b.maxX + p.w - 40), p.rand(b.minY + p.h, b.maxY + p.h - 10));
          if (p.mode === "stand" || p.mode === "sniff") {
            p.say("!", 700);
            goForApple(p);
          }
        }
      }
    },
    tap(p) {
      p.faceMouse();
      if (p.mode === "curl" || p.mode === "sleep") {
        p.say("(빼꼼)", 900);
        p.setMode("curl", 1500);
      } else if (p.mode === "eatApple" || p.mode === "eatWorm") {
        p.say("퓨퓨!", 900);
      } else if (Math.random() < 0.6) {
        curl(p, p.rand(2500, 4000), "(동글)");
      } else {
        p.setMode("huff", 1500);
        p.say("퓨퓨!", 1200);
      }
    },
    grabbed(p) {
      dropApple(p);
      if (worm) p.removeItem(worm);
      worm = null;
    },
    dropped(p) {
      curl(p, p.rand(1500, 2500));
    },
    cleanup() {
      apple = null;
      worm = null;
    },
  });
})();;

// ===== renderer/duck.js =====
// 픽셀 오리 가족(흰 엄마 오리와 새끼 오리 셋). 그림은 sprites/duck.js(tools/duck_build.py가 만든다).
// - 엄마가 몸을 좌우로 흔들며 뒤뚱뒤뚱 걸으면 새끼들이 엄마 발자취를 따라 한 줄로 졸졸 따라간다.
//   엄마가 멈추면 새끼들은 엄마 곁에서 꼼지락대고, 엄마가 쉬면 옆에 붙어 앉는다.
// - "꽥꽥" 울고, 날개를 활짝 펴 퍼덕이고, 깃털을 다듬는다.
// - 가끔 물웅덩이가 생긴다. 가족이 몰려가 둥둥 떠다니고, 엄마는 머리를 물에 박고 엉덩이만 치켜든다.
//   다 놀면 물 밖으로 나와 날개를 털어 물방울을 튀긴다. 웅덩이는 얼마 뒤 마른다.
// - 커서가 가까이에서 휙 움직이면 엄마가 "꽥!" 하고 서둘러 피하고 새끼들이 허겁지겁 따라간다.
// - 드래그하면 몸통을 잡혀 발을 동동 구르고, 새끼들이 엄마 밑으로 몰려와 삐약댄다.
// 새끼 오리는 엔진의 소품(클릭은 통과)이고 이 스크립트가 움직인다.
(() => {
  const KIDS = 3;
  const SPACING = 26;
  const STARTLE_DIST = 90;
  const STARTLE_SPEED = 1200;

  let kids = [];
  let trail = [];
  let puddle = null;

  const feetAt = (p) => p.gridToScreen(p.art.feet[0], p.art.feet[1]);

  const inPuddle = (x, y) => {
    if (!puddle || puddle.data.drying) return false;
    const [cx, cy] = p_center(puddle);
    return ((x - cx) / (puddle.w / 2)) ** 2 + ((y - cy) / (puddle.h / 2 + 6)) ** 2 <= 1;
  };
  const p_center = (item) => [item.x + item.w / 2, item.y + item.h / 2];

  const makeKids = (p) => {
    kids = [];
    trail = [];
    const [fx, fy] = feetAt(p);
    for (let i = 0; i < KIDS; i += 1) {
      const x = fx - (i + 1) * SPACING * p.dir;
      const item = p.makeItem("dk_walk0", x, fy);
      item.el.style.zIndex = "5500";
      kids.push({ item, x, y: fy, dir: p.dir, jitter: [0, 0], nextJitter: 0 });
    }
  };

  // 엄마 발자취에서 머리부터 dist만큼 뒤쪽 지점.
  const trailPoint = (dist) => {
    let acc = 0;
    for (let i = 1; i < trail.length; i += 1) {
      const seg = Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]);
      if (acc + seg >= dist) {
        const k = (dist - acc) / seg;
        return [trail[i - 1][0] + (trail[i][0] - trail[i - 1][0]) * k, trail[i - 1][1] + (trail[i][1] - trail[i - 1][1]) * k];
      }
      acc += seg;
    }
    return trail.length ? trail[trail.length - 1] : null;
  };

  const stepKids = (p, now, dt, dragging) => {
    const [fx, fy] = feetAt(p);
    if (!dragging) {
      if (!trail.length || Math.hypot(trail[0][0] - fx, trail[0][1] - fy) > 3) trail.unshift([fx, fy]);
      if (trail.length > 300) trail.length = 300;
    }
    const hurry = p.gait === "hurry" && p.mode === "move";
    kids.forEach((kid, i) => {
      let target;
      if (dragging) {
        // 들려 올라간 엄마 밑으로 몰려와 올려다본다.
        target = [p.x + p.w / 2 + (i - 1) * 22, Math.min(window.innerHeight - 8, p.y + p.art.hang.hang0.length * p.SCALE + 24)];
      } else if (p.mode === "swim" || p.mode === "dabble" || (p.mode === "move" && p.gait === "paddle")) {
        // 웅덩이에서는 엄마 둘레를 빙글빙글 떠다닌다.
        const a = now / 2600 + (i * Math.PI * 2) / KIDS;
        target = [fx + Math.cos(a) * 46, fy + Math.sin(a) * 8 - 2];
      } else if (p.mode === "rest" || p.mode === "sleep") {
        target = [fx - (22 + i * 16) * p.dir, fy + 1];
      } else if (p.mode === "move") {
        target = trailPoint((i + 1) * SPACING) || [fx, fy];
      } else {
        // 엄마가 서 있으면 곁에서 조금씩 자리를 옮기며 꼼지락댄다.
        if (now > kid.nextJitter) {
          kid.nextJitter = now + p.rand(1200, 3000);
          kid.jitter = [p.rand(-14, 14), p.rand(-6, 6)];
        }
        const base = trailPoint((i + 1) * SPACING) || [fx - (i + 1) * SPACING * p.dir, fy];
        target = [base[0] + kid.jitter[0], base[1] + kid.jitter[1]];
      }
      const dx = target[0] - kid.x;
      const dy = target[1] - kid.y;
      const dist = Math.hypot(dx, dy);
      let moving = false;
      if (dist > 3) {
        const speed = Math.min(dist * 4, hurry || dragging ? 230 : 130);
        const move = Math.min(dist, speed * dt);
        kid.x += (dx / dist) * move;
        kid.y += (dy / dist) * move;
        if (Math.abs(dx) > 1) kid.dir = dx > 0 ? 1 : -1;
        moving = true;
      } else if (p.mode !== "move") {
        kid.dir = fx >= kid.x ? 1 : -1;
      }
      kid.x = Math.max(4, Math.min(window.innerWidth - 4, kid.x));
      kid.y = Math.max(20, Math.min(window.innerHeight - 4, kid.y));
      let art = "dk_walk0";
      if (inPuddle(kid.x, kid.y)) art = "dk_float";
      else if (moving) art = Math.floor(now / 110 + i) % 2 ? "dk_walk1" : "dk_walk0";
      else if (p.mode === "rest" || p.mode === "sleep") art = "dk_sit";
      if (kid.item.name !== art) p.setItemArt(kid.item, art);
      const flip = kid.dir < 0 ? "scaleX(-1)" : "";
      if (kid.item.canvas.style.transform !== flip) kid.item.canvas.style.transform = flip;
      kid.item.x = kid.x - kid.item.w / 2;
      kid.item.y = kid.y - kid.item.h;
      p.placeItem(kid.item);
    });
  };

  const goToPuddle = (p) => {
    if (!puddle || puddle.data.drying) return false;
    const [cx, cy] = p_center(puddle);
    const facing = cx >= p.x + p.w / 2 ? 1 : -1;
    const spot = p.standFor(p.art.feet[0], p.art.feet[1], cx - 10 * facing, cy + 2, facing);
    p.plan = "puddle";
    p.moveTo(spot[0], spot[1], "hurry");
    return true;
  };

  const startle = (p, line) => {
    p.say(line || "꽥! (삐약삐약)", 1100);
    let spot = p.spotNear(p.rand(200, 320));
    if (p.mouse) {
      const [cx, cy] = p.center();
      const ang = Math.atan2(cy - p.mouse.y, cx - p.mouse.x) + p.rand(-0.5, 0.5);
      spot = p.clampPoint(p.x + Math.cos(ang) * 260, p.y + Math.sin(ang) * 200);
    }
    p.plan = "";
    p.moveTo(spot[0], spot[1], "hurry");
    p.data.calmUntil = performance.now() + 5000;
  };

  const shakeOff = (p) => {
    p.setMode("flap", 1300);
    p.say(p.data.wet ? "(털털)" : "꽥!", 1000);
  };

  PetKit.create({
    key: "duck",
    label: "오리 가족",
    idleFrame: "stand",
    hello: "꽥! (삐약삐약)",
    bye: "꽥꽥!",
    dragLines: ["꽥?!", "꽤애액!", "(발 동동)"],
    hangFrameMs: 160,
    gaits: {
      waddle: { speed: 42, frameMs: 190, cycle: ["walk0", "walk1"] },
      hurry: { speed: 100, frameMs: 110, cycle: ["walk0", "walk1"] },
      paddle: { speed: 22, frameMs: 500, cycle: ["float0", "float1"] },
    },
    start(p) {
      makeKids(p);
      p.setMode("stand", 1500);
    },
    chooseNext(p) {
      if (puddle && !puddle.data.drying && !puddle.data.visited && !p.reducedMotion && goToPuddle(p)) return;
      const roll = Math.random();
      if (p.reducedMotion) {
        p.setMode(roll < 0.6 ? "stand" : "rest", p.rand(4000, 9000));
        return;
      }
      if (roll < 0.38) {
        p.moveTo(...p.spotNear(p.rand(100, 300)), "waddle");
      } else if (roll < 0.5) {
        p.setMode("quack", p.rand(1200, 2000));
        p.say(p.pick(["꽥꽥", "꽥!", "꽥꽥꽥"]), 1200);
      } else if (roll < 0.58) {
        shakeOff(p);
      } else if (roll < 0.68) {
        p.setMode("preen", p.rand(2500, 4000));
      } else if (roll < 0.82) {
        p.setMode("stand", p.rand(2500, 5000));
      } else if (roll < 0.93) {
        p.setMode("rest", p.rand(6000, 12000));
      } else {
        p.setMode("sleep", p.rand(10000, 20000));
      }
    },
    track(p, now) {
      // 뒤뚱뒤뚱: 걸을 때 몸을 좌우로 기우뚱한다.
      if (p.gait === "paddle") return null;
      p.spin = Math.sin((now / (p.gait === "hurry" ? 110 : 190)) * Math.PI) * 6;
      return null;
    },
    arrive(p, plan) {
      if (plan === "puddle") {
        if (puddle && !puddle.data.drying) {
          puddle.data.visited = true;
          p.data.swimUntil = performance.now() + p.rand(15000, 25000);
          p.data.wet = true;
          p.say("꽥! (첨벙)", 1200);
          p.setMode("swim", p.rand(2500, 4500));
        } else {
          p.setMode("stand", 1500);
        }
      } else if (plan === "paddle") {
        p.setMode("swim", p.rand(2000, 4000));
      } else if (plan === "ashore") {
        shakeOff(p);
      } else {
        p.setMode("stand", p.rand(1500, 3500));
      }
    },
    update(p, now) {
      const t = now - p.modeStart;
      const done = now > p.modeUntil;
      if (p.mode === "stand") {
        if (done) p.next();
        return now % 3400 < 140 ? "blink" : "stand";
      }
      if (p.mode === "quack") {
        if (done) p.setMode("stand", 1500);
        return Math.floor(t / 170) % 2 ? "stand" : "quack";
      }
      if (p.mode === "flap") {
        if (p.data.wet && Math.floor(t / 90) !== p.data.lastDrop) {
          p.data.lastDrop = Math.floor(t / 90);
          const [cx, cy] = p.center();
          p.puff(cx + p.rand(-20, 20), cy - p.rand(0, 16), "#7ec8f0", p.rand(-40, 40), p.rand(-30, 10), { size: 4, ms: 500, grow: 0.6 });
        }
        if (done) {
          p.data.wet = false;
          p.setMode("quack", 1000);
          p.say("꽥꽥!", 900);
        }
        return Math.floor(t / 130) % 2 ? "flap1" : "flap0";
      }
      if (p.mode === "preen") {
        if (done) p.next();
        return Math.floor(t / 700) % 3 === 2 ? "stand" : "preen";
      }
      if (p.mode === "rest") {
        if (done) p.next();
        return now % 3800 < 150 ? "sleep" : "rest";
      }
      if (p.mode === "sleep") {
        const z = ["z", "zZ", "zZz"][Math.floor(now / 800) % 3];
        if (p.bubbleText() !== z || !p.bubbleShown()) p.say(z, 900);
        if (done) {
          p.say("꽥?", 900);
          p.setMode("stand", 2000);
        }
        return "sleep";
      }
      if (p.mode === "swim" || p.mode === "dabble") {
        if (done) {
          if (now > p.data.swimUntil || !puddle || puddle.data.drying) {
            // 물에서 나와 웅덩이 옆에서 물기를 턴다.
            const [cx] = puddle ? p_center(puddle) : p.center();
            const side = p.x + p.w / 2 >= cx ? 1 : -1;
            p.plan = "ashore";
            p.moveTo(p.x + side * (puddle ? puddle.w / 2 + 30 : 60), p.y + p.rand(-10, 10), "waddle");
          } else if (Math.random() < 0.4) {
            p.setMode("dabble", p.rand(1800, 3000));
            p.say("(엉덩이 동동)", 1300);
          } else if (Math.random() < 0.5 && puddle) {
            const [cx, cy] = p_center(puddle);
            p.plan = "paddle";
            const tx = cx + p.rand(-puddle.w / 4, puddle.w / 4);
            const facing = tx >= p.x + p.w / 2 ? 1 : -1;
            p.moveTo(...p.standFor(p.art.feet[0], p.art.feet[1], tx, cy + 2, facing), "paddle");
          } else {
            p.setMode("swim", p.rand(2000, 3500));
            if (Math.random() < 0.5) p.say("꽥", 800);
          }
        }
        if (p.mode === "dabble") return Math.floor(t / 300) % 2 ? "dabble1" : "dabble0";
        if (p.bubbleShown() && p.bubbleText().indexOf("꽥") === 0) return "floatQuack";
        return Math.floor(now / 500) % 2 ? "float1" : "float0";
      }
      return "stand";
    },
    tick(p, now, dt) {
      if (!kids.length) makeKids(p);
      stepKids(p, now, dt, false);
      if (now > (p.data.calmUntil || 0) && p.mode !== "swim" && p.mode !== "dabble" && p.mouseDist() < STARTLE_DIST && p.mouseSpeed > STARTLE_SPEED && !p.reducedMotion) {
        startle(p);
        return;
      }
      if (puddle && puddle.data.dryAt && now > puddle.data.dryAt && !puddle.data.drying) {
        puddle.data.drying = true;
        p.removeItem(puddle, true);
        puddle = null;
      }
      if (!p.data.nextPuddleAt) p.data.nextPuddleAt = now + p.rand(25000, 60000);
      if (now > p.data.nextPuddleAt && !p.reducedMotion) {
        p.data.nextPuddleAt = now + p.rand(60000, 120000);
        if (!puddle) {
          const b = p.bounds();
          puddle = p.makeItem("puddle", p.rand(b.minX + 80, b.maxX + p.w - 80), p.rand(b.minY + p.h + 20, b.maxY + p.h - 20));
          puddle.data.dryAt = now + 70000;
          if (p.mode === "stand" || p.mode === "rest" || p.mode === "preen") {
            p.say("꽥!", 800);
            goToPuddle(p);
          }
        }
      }
    },
    whileDragged(p, now, dt) {
      stepKids(p, now, dt, true);
    },
    tap(p) {
      p.faceMouse();
      if (p.mode === "sleep") {
        p.say("…꽥?", 1000);
        p.setMode("stand", 2000);
      } else if (p.mode === "swim" || p.mode === "dabble") {
        p.say("꽥!", 900);
        p.setMode("swim", 1500);
      } else if (Math.random() < 0.7) {
        p.setMode("quack", 1400);
        p.say(p.pick(["꽥!", "꽥꽥?", "꽥! (삐약)"]), 1100);
      } else {
        shakeOff(p);
      }
    },
    dropped(p) {
      trail = [];
      p.data.wet = false;
      shakeOff(p);
    },
    cleanup() {
      kids = [];
      trail = [];
      puddle = null;
    },
  });
})();;

// ===== renderer/chicken.js =====
// 픽셀 닭(갈색 암탉). 그림은 sprites/chicken.js(tools/chicken_build.py가 만든다).
// - 고개를 까딱이며 걷고, 발로 땅을 뒤로 긁어 헤집은 뒤 콕콕 쪼아 먹는다. "꼬꼬", "꼭꼭" 혼잣말을 한다.
// - 가끔 알을 낳는다. 쪼그려 앉았다 일어나면 달걀이 있고 "꼬꼬댁 꼭꼭!" 자랑한다. 깃털을 부풀려 알을 품고,
//   충분히 품으면 알에 금이 가다가 병아리가 깨어난다. 병아리는 최대 셋이고 엄마 곁을 종종 따라다닌다.
// - 가끔 모이(옥수수 알갱이)가 흩뿌려진다. 엄마가 "꼭꼭꼭!" 하고 병아리를 부르고, 다 함께 쪼아 먹는다.
// - 옆으로 누워 날개로 흙을 끼얹으며 흙목욕을 한다. 졸 때는 병아리들이 엄마 날개 밑으로 쏙 들어간다.
// - 커서가 가까이에서 휙 움직이면 "꼬꼬댁!" 날개를 퍼덕이며 뛰어 달아나고 깃털이 날린다.
// - 드래그하면 몸통을 잡혀 퍼덕이며 깃털이 빠지고, 병아리들이 엄마 밑으로 몰려와 삐약댄다.
// 달걀·병아리·모이는 엔진의 소품(클릭은 통과)이고 이 스크립트가 움직인다. 병아리는 저장하지 않는다(다시 켜면 엄마만 나온다).
(() => {
  const MAX_CHICKS = 3;
  const STARTLE_DIST = 90;
  const STARTLE_SPEED = 1200;
  const INCUBATE_MS = 12000;

  let chicks = [];
  let grains = [];
  let egg = null;

  const feetAt = (p) => p.gridToScreen(p.art.feet[0], p.art.feet[1]);

  const shed = (p, count, power) => {
    if (p.reducedMotion) return;
    const [cx, cy] = p.center();
    for (let i = 0; i < count; i += 1) {
      p.drift("featherH", cx + p.rand(-12, 12), cy + p.rand(-8, 6), {
        vx: p.rand(-1, 1) * power,
        vy: -p.rand(0.3, 1) * power,
        fall: p.rand(18, 28),
        sway: p.rand(8, 16),
        ms: p.rand(3500, 5000),
      });
    }
  };

  const nearestGrain = (x, y, taken) => {
    let best = null;
    let bestD = Infinity;
    grains.forEach((g) => {
      if (taken && g.data.claimed && g.data.claimed !== taken) return;
      const [gx, gy] = [g.x + g.w / 2, g.y + g.h / 2];
      const d = Math.hypot(gx - x, gy - y);
      if (d < bestD) {
        best = g;
        bestD = d;
      }
    });
    return best ? { grain: best, dist: bestD } : null;
  };

  const eatGrain = (p, grain) => {
    if (!grain || grains.indexOf(grain) < 0) return;
    const [gx, gy] = [grain.x + grain.w / 2, grain.y + grain.h / 2];
    p.puff(gx, gy, "#f5c542", p.rand(-6, 6), p.rand(-6, -2), { size: 3, ms: 400, grow: 1 });
    p.removeItem(grain);
    grains = grains.filter((g) => g !== grain);
  };

  const hatchChick = (p, x, y) => {
    const item = p.makeItem("ck_walk0", x, y - 10);
    item.el.style.zIndex = "5500";
    chicks.push({ item, x, y, dir: Math.random() < 0.5 ? 1 : -1, jitter: [0, 0], nextJitter: 0, grain: null, peckUntil: 0 });
  };

  // 병아리 움직임: 모이가 있으면 모이로, 엄마가 품거나 졸면 날개 밑으로, 들려 있으면 밑으로, 아니면 엄마 곁을 맴돈다.
  const stepChicks = (p, now, dt, dragging) => {
    const [fx, fy] = feetAt(p);
    const tucking = !dragging && (p.mode === "brood" || p.mode === "sleep");
    const hurry = dragging || (p.mode === "move" && p.gait === "flee");
    chicks.forEach((ck, i) => {
      let target;
      let pecking = now < ck.peckUntil;
      if (dragging) {
        target = [p.x + p.w / 2 + (i - 1) * 20, Math.min(window.innerHeight - 6, p.y + p.art.hang.hang0.length * p.SCALE + 22)];
      } else if (tucking) {
        target = [fx + (i - 1) * 10 - 6 * p.dir, fy - 2];
      } else if (grains.length && !pecking) {
        if (!ck.grain || grains.indexOf(ck.grain) < 0) {
          const near = nearestGrain(ck.x, ck.y, ck);
          ck.grain = near && near.dist < 420 ? near.grain : null;
          if (ck.grain) ck.grain.data.claimed = ck;
        }
        if (ck.grain) target = [ck.grain.x + ck.grain.w / 2 - 12 * ck.dir, ck.grain.y + ck.grain.h / 2 + 4];
      }
      if (!target) {
        if (now > ck.nextJitter) {
          ck.nextJitter = now + p.rand(900, 2600);
          const a = p.rand(0, Math.PI * 2);
          ck.jitter = [Math.cos(a) * p.rand(26, 60), Math.sin(a) * p.rand(4, 16)];
          if (Math.random() < 0.4) ck.peckUntil = now + 500;
        }
        target = [fx + ck.jitter[0], fy + ck.jitter[1]];
      }
      const dx = target[0] - ck.x;
      const dy = target[1] - ck.y;
      const dist = Math.hypot(dx, dy);
      let moving = false;
      if (dist > 3 && !pecking) {
        const speed = Math.min(dist * 4, hurry ? 240 : 120);
        const move = Math.min(dist, speed * dt);
        ck.x += (dx / dist) * move;
        ck.y += (dy / dist) * move;
        if (Math.abs(dx) > 1) ck.dir = dx > 0 ? 1 : -1;
        moving = true;
      } else if (ck.grain && !pecking && dist <= 3) {
        ck.peckUntil = now + 700;
        pecking = true;
      }
      if (ck.grain && pecking && now > ck.peckUntil - 60) {
        eatGrain(p, ck.grain);
        ck.grain = null;
      }
      ck.x = Math.max(4, Math.min(window.innerWidth - 4, ck.x));
      ck.y = Math.max(20, Math.min(window.innerHeight - 4, ck.y));
      // 엄마 품에 다 들어가면 안 보이게 한다.
      const hidden = tucking && dist < 6;
      const opacity = hidden ? "0" : "1";
      if (ck.item.el.style.opacity !== opacity) ck.item.el.style.opacity = opacity;
      let art = "ck_walk0";
      if (pecking) art = Math.floor(now / 140) % 2 ? "ck_peck" : "ck_walk0";
      else if (moving) art = Math.floor(now / 100 + i) % 2 ? "ck_walk1" : "ck_walk0";
      if (ck.item.name !== art) p.setItemArt(ck.item, art);
      const flip = ck.dir < 0 ? "scaleX(-1)" : "";
      if (ck.item.canvas.style.transform !== flip) ck.item.canvas.style.transform = flip;
      ck.item.x = ck.x - ck.item.w / 2;
      ck.item.y = ck.y - ck.item.h;
      p.placeItem(ck.item);
    });
  };

  // 금이 간 알: 0.6초 뒤부터 흔들리고 1.8초에 병아리가 나온다. 껍데기는 2.6초 뒤 사라진다.
  const stepEgg = (p, now) => {
    if (!egg || !egg.data.hatching) return;
    const t = now - egg.data.hatching;
    if (egg.name !== "eggHatch") p.placeItem(egg, Math.sin(t / 60) * (t > 600 ? 12 : 0));
    if (t > 1800 && egg.name !== "eggHatch") {
      p.setItemArt(egg, "eggHatch");
      p.placeItem(egg);
      hatchChick(p, egg.x + egg.w / 2, egg.y + egg.h);
      if (p.mode !== "drag") p.say("삐약!", 1200);
    }
    if (t > 2600) {
      p.removeItem(egg, true);
      egg = null;
    }
  };

  const flee = (p, line) => {
    p.say(line || "꼬꼬댁!", 1100);
    shed(p, Math.floor(p.rand(2, 5)), 110);
    let spot = p.spotNear(p.rand(200, 320));
    if (p.mouse) {
      const [cx, cy] = p.center();
      const ang = Math.atan2(cy - p.mouse.y, cx - p.mouse.x) + p.rand(-0.5, 0.5);
      spot = p.clampPoint(p.x + Math.cos(ang) * 260, p.y + Math.sin(ang) * 200);
    }
    p.plan = "";
    p.moveTo(spot[0], spot[1], "flee");
    p.data.calmUntil = performance.now() + 5000;
  };

  // 알 위에 몸이 오도록 선다(알이 엄마 배 밑에 가려진다).
  const goToEgg = (p) => {
    if (!egg || egg.data.hatching) return false;
    const [ex, ey] = [egg.x + egg.w / 2, egg.y + egg.h];
    const spot = p.standFor(9.5, p.art.feet[1] - 0.5, ex, ey, p.dir);
    p.plan = "egg";
    p.moveTo(spot[0], spot[1], "walk");
    return true;
  };

  const goForGrain = (p) => {
    const [fx, fy] = feetAt(p);
    const near = nearestGrain(fx, fy, "hen");
    if (!near) return false;
    near.grain.data.claimed = "hen";
    p.data.grain = near.grain;
    const [gx, gy] = [near.grain.x + near.grain.w / 2, near.grain.y + near.grain.h / 2];
    const facing = gx >= p.x + p.w / 2 ? 1 : -1;
    const bp = p.art.beakPeck;
    p.plan = "grain";
    p.moveTo(...p.standFor(bp[0], bp[1], gx, gy, facing), "walk");
    return true;
  };

  PetKit.create({
    key: "chicken",
    label: "닭",
    idleFrame: "stand",
    hello: "꼬꼬!",
    bye: "꼬꼬댁!",
    dragLines: ["꼬꼬댁?!", "꼬꼬꼬꼬!", "(퍼덕퍼덕)"],
    hangFrameMs: 110,
    gaits: {
      walk: { speed: 38, frameMs: 170, cycle: ["walk0", "stand", "walk1", "stand"] },
      flee: { speed: 170, frameMs: 90, cycle: ["flap0", "flap1"] },
    },
    start(p) {
      p.setMode("stand", 1500);
    },
    chooseNext(p) {
      if (grains.length && !p.reducedMotion && goForGrain(p)) return;
      if (egg && !egg.data.hatching && !p.reducedMotion && goToEgg(p)) return;
      const roll = Math.random();
      if (p.reducedMotion) {
        p.setMode(roll < 0.6 ? "stand" : "sleep", p.rand(4000, 9000));
        return;
      }
      if (roll < 0.3) {
        // 조금 걸어가서 땅을 긁고 쪼기
        p.plan = "forage";
        p.moveTo(...p.spotNear(p.rand(40, 120)), "walk");
      } else if (roll < 0.45) {
        p.moveTo(...p.spotNear(p.rand(100, 260)), "walk");
      } else if (roll < 0.55) {
        p.setMode("cluck", p.rand(1200, 2000));
        p.say(p.pick(["꼬꼬", "꼭꼭", "꼬꼬꼬?"]), 1100);
      } else if (roll < 0.63) {
        p.setMode("dust", p.rand(4000, 6000));
        p.say("(흙목욕)", 1300);
      } else if (roll < 0.78) {
        p.setMode("stand", p.rand(2000, 4000));
      } else if (roll < 0.88 && !egg && chicks.length < MAX_CHICKS && performance.now() > (p.data.nextEggAt || 0)) {
        p.setMode("lay", 2200);
        p.say("(끙차)", 1200);
      } else if (roll < 0.94) {
        p.setMode("scratch", p.rand(1500, 2500));
      } else {
        p.setMode("sleep", p.rand(9000, 18000));
      }
    },
    arrive(p, plan) {
      if (plan === "forage") {
        p.setMode("scratch", p.rand(1200, 2200));
      } else if (plan === "grain") {
        p.setMode("peckGrain", 700);
      } else if (plan === "egg") {
        if (egg && !egg.data.hatching) {
          p.setMode("brood", INCUBATE_MS - (egg.data.warm || 0) + 500);
          p.say("(폭)", 900);
        } else {
          p.setMode("stand", 1500);
        }
      } else {
        p.setMode("stand", p.rand(1200, 3000));
      }
    },
    update(p, now, dt) {
      const t = now - p.modeStart;
      const done = now > p.modeUntil;
      if (p.mode === "stand") {
        if (done) p.next();
        if (now % 3300 < 130) return "blink";
        return Math.floor(now / 900) % 5 === 0 ? "peck1" : "stand";
      }
      if (p.mode === "cluck") {
        if (done) p.setMode("stand", 1500);
        return Math.floor(t / 180) % 2 ? "stand" : "cluck";
      }
      if (p.mode === "scratch") {
        // 발로 뒤를 두어 번 긁고 고개를 숙여 쫀다.
        const beat = Math.floor(t / 200) % 5;
        if (beat === 1 && Math.floor(t / 200) !== p.data.lastKick) {
          p.data.lastKick = Math.floor(t / 200);
          const [hx, hy] = p.gridToScreen(6, 17);
          for (let i = 0; i < 2; i += 1) p.puff(hx, hy, "#a8865e", -p.rand(10, 22) * p.dir, -p.rand(4, 12));
        }
        if (done) {
          if (Math.random() < 0.4) {
            p.plan = "forage";
            p.moveTo(...p.spotNear(p.rand(30, 80)), "walk");
            return "stand";
          }
          p.next();
        }
        if (beat < 2) return beat === 1 ? "scratch1" : "scratch0";
        return beat === 3 ? "peck0" : "peck1";
      }
      if (p.mode === "peckGrain") {
        if (done) {
          eatGrain(p, p.data.grain);
          p.data.grain = null;
          if (!goForGrain(p)) {
            p.say("꼬꼬!", 900);
            p.setMode("stand", 1500);
          }
        }
        return Math.floor(t / 140) % 2 ? "peck1" : "peck0";
      }
      if (p.mode === "lay") {
        if (done) {
          const [vx, vy] = p.gridToScreen(p.art.vent[0], p.art.vent[1]);
          egg = p.makeItem("egg", vx, vy - 8);
          egg.data.warm = 0;
          p.data.nextEggAt = now + p.rand(90000, 180000);
          // 알을 낳고 나면 꼬꼬댁 꼭꼭 하고 자랑한다(실제 암탉의 '알 노래').
          p.setMode("cackle", 2600);
          p.say("꼬꼬댁 꼭꼭!", 1800);
        }
        return "brood";
      }
      if (p.mode === "cackle") {
        if (done) goToEgg(p) || p.setMode("stand", 1000);
        return Math.floor(t / 200) % 2 ? "cackle" : "stand";
      }
      if (p.mode === "brood") {
        if (egg && !egg.data.hatching) {
          egg.data.warm = (egg.data.warm || 0) + dt * 1000;
          egg.el.style.opacity = "0";
        }
        if (done) {
          if (egg) {
            egg.el.style.opacity = "1";
            if ((egg.data.warm || 0) >= INCUBATE_MS - 200) {
              egg.data.hatching = now;
              p.setItemArt(egg, "eggCrack");
              p.say("!", 800);
              p.setMode("watch", 2600);
              return "stand";
            }
          }
          p.next();
        }
        return Math.floor(t / 1500) % 2 ? "broodFluff" : "brood";
      }
      if (p.mode === "watch") {
        // 금 간 알을 지켜본다. 알이 흔들리고 깨어나는 것은 stepEgg가 엄마가 무엇을 하든 시간에 맞춰 진행한다.
        if (egg) p.dir = egg.x + egg.w / 2 >= p.x + p.w / 2 ? 1 : -1;
        if (done) {
          p.setMode("cluck", 1500);
          p.say("꼭꼭 ♥", 1200);
        }
        return Math.floor(t / 400) % 2 ? "peck1" : "stand";
      }
      if (p.mode === "dust") {
        if (Math.floor(t / 250) !== p.data.lastDust) {
          p.data.lastDust = Math.floor(t / 250);
          const [cx, cy] = p.center();
          for (let i = 0; i < 2; i += 1) p.puff(cx + p.rand(-24, 24), cy + p.rand(0, 14), "#a8865e", p.rand(-14, 14), -p.rand(8, 22), { size: 5 });
        }
        if (done) {
          p.setMode("shake", 900);
          p.say("(털털)", 900);
        }
        return Math.floor(t / 250) % 2 ? "dust1" : "dust0";
      }
      if (p.mode === "shake") {
        if (done) p.setMode("stand", 1200);
        return Math.floor(t / 110) % 2 ? "flap1" : "flap0";
      }
      if (p.mode === "sleep") {
        const z = ["z", "zZ", "zZz"][Math.floor(now / 800) % 3];
        if (p.bubbleText() !== z || !p.bubbleShown()) p.say(z, 900);
        if (done) {
          p.say("꼬꼬?", 900);
          p.setMode("stand", 2000);
        }
        return "sleep";
      }
      return "stand";
    },
    tick(p, now, dt) {
      stepEgg(p, now);
      stepChicks(p, now, dt, false);
      if (now > (p.data.calmUntil || 0) && p.mode !== "brood" && p.mouseDist() < STARTLE_DIST && p.mouseSpeed > STARTLE_SPEED && !p.reducedMotion) {
        flee(p);
        return;
      }
      if (!p.data.nextGrainAt) p.data.nextGrainAt = now + p.rand(30000, 80000);
      if (now > p.data.nextGrainAt && !p.reducedMotion) {
        p.data.nextGrainAt = now + p.rand(50000, 110000);
        if (!grains.length) {
          const b = p.bounds();
          const cx = p.rand(b.minX + 50, b.maxX + p.w - 50);
          const cy = p.rand(b.minY + p.h, b.maxY + p.h - 10);
          const n = Math.floor(p.rand(4, 8));
          for (let i = 0; i < n; i += 1) grains.push(p.makeItem(p.pick(["grain0", "grain1"]), cx + p.rand(-50, 50), cy + p.rand(-18, 18)));
          if (p.mode === "stand" || p.mode === "cluck" || p.mode === "scratch") {
            // 먹이를 찾으면 꼭꼭꼭 하고 병아리를 부른다.
            p.say("꼭꼭꼭!", 1200);
            goForGrain(p);
          }
        }
      }
    },
    whileDragged(p, now, dt) {
      stepEgg(p, now);
      stepChicks(p, now, dt, true);
      if (now > (p.data.nextShed || 0)) {
        p.data.nextShed = now + p.rand(350, 800);
        shed(p, 1, 90);
      }
    },
    tap(p) {
      p.faceMouse();
      if (p.mode === "sleep" || p.mode === "brood") {
        p.say(p.mode === "brood" ? "꼬꼬! (품는 중)" : "…꼬꼬?", 1200);
        if (p.mode === "sleep") p.setMode("stand", 2000);
      } else if (Math.random() < 0.6) {
        p.setMode("cluck", 1400);
        p.say(p.pick(["꼬꼬?", "꼭꼭", "꼬꼬꼬!"]), 1100);
      } else {
        flee(p);
      }
    },
    grabbed(p) {
      if (egg) egg.el.style.opacity = "1";
      if (p.data.grain) p.data.grain.data.claimed = null;
      p.data.grain = null;
      shed(p, Math.floor(p.rand(2, 4)), 100);
    },
    dropped(p) {
      p.setMode("shake", 900);
      p.say("꼬꼬!", 900);
    },
    cleanup() {
      chicks = [];
      grains = [];
      egg = null;
    },
  });
})();;

// ===== renderer/screensaver.js =====
// 화면보호기. 켜면 화면 가장자리에서 동물들이 걸어 들어오고, 시간이 지날수록 빨리 늘어나 화면 대부분을 덮는다.
// - 평소 동물(한 종에 한 마리씩)과 따로, 화면 전체 캔버스 한 장에 수백 마리를 가볍게 그린다(30fps).
// - 그림은 평소 동물의 그림과 모습 변형(품종, 털색)을 그대로 쓴다. 고양이·강아지는 window.__petArt, 나머지는 window.PET_SPRITES.
// - 새로 오는 동물은 덜 덮인 곳을 골라 간다. 화면의 COVER_TARGET만큼 덮이거나 MAX_PETS마리가 되면 그만 늘린다.
//   걷다 쉬다를 반복하다가 화면이 찰수록 잠드는 동물이 많아져, 다 차면 대부분 잠든 채 쌓여 있다.
// - 끝날 때는 동물마다 도망간다(FLEE): 비둘기·오리는 날갯짓하며 날아오르고, 고슴도치는 몸을 말아 굴러가고, 나머지는 가까운 옆으로 달리거나 뛰어간다.
// - window.PixelPetsScreensaver.start({ exitOnInput, species }) / stop() / isOn().
//   exitOnInput(기본 true): 시작 2초 뒤부터 마우스를 움직이거나 키를 누르면 끝난다. 데스크톱 앱은 메인 프로세스가 입력을 보고 끄므로 false로 부른다.
//   species: 동물 key 하나(예: "pigeon")를 주면 그 동물만 나온다. 없으면 모든 동물.
// - window.PIXEL_PETS.screensaver = { idleMinutes: 5, species: "cat" }이면 그 페이지에서 그만큼 입력이 없을 때 저절로 켠다(기본은 켜지 않음).
(() => {
  if (window.PixelPetsScreensaver) return;
  const CFG = window.PIXEL_PETS || {};

  const MAX_PETS = 800;
  const COVER_TARGET = 0.9;
  const FRAME_MS = 33;
  const GRACE_MS = 2000;
  // 종마다 걷기·쉬기·잠자기 그림과 속도(px/s). hop은 뛰는 동물의 위아래 높이(px).
  const SPECS = {
    cat: { walk: ["walk0", "walk1", "walk2", "walk3"], frameMs: 140, speed: 55, idle: ["sit", "sit", "blink"], sleep: ["sleep0", "sleep1"] },
    dog: { walk: ["walk0", "walk1", "walk2", "walk3"], frameMs: 130, speed: 60, idle: ["sit", "sitWag"], sleep: ["sleep0", "sleep1"] },
    pigeon: { walk: ["walk0", "walk1", "walk2", "walk3"], frameMs: 120, speed: 40, idle: ["stand", "peck0", "peck1"], sleep: ["sleep0", "sleep1"] },
    squirrel: { walk: ["run0", "run1", "run2", "run3"], frameMs: 70, speed: 110, idle: ["stand", "up", "eat0", "eat1"], sleep: ["sleep0", "sleep1"] },
    rabbit: { walk: ["crouch", "leap", "leap", "land"], frameMs: 120, speed: 70, hop: 10, idle: ["sit", "nose"], sleep: ["flop0", "flop1"] },
    frog: { walk: ["crouch", "jump0", "jump1", "crouch"], frameMs: 130, speed: 60, hop: 12, idle: ["sit", "croak0", "croak1"], sleep: ["sleep"] },
    hedgehog: { walk: ["walk0", "walk1", "walk2", "walk3"], frameMs: 110, speed: 35, idle: ["stand", "sniff0", "sniff1"], sleep: ["ball"] },
    duck: { walk: ["walk0", "walk1"], frameMs: 180, speed: 40, idle: ["stand", "quack", "preen"], sleep: ["rest", "sleep"] },
    chicken: { walk: ["walk0", "walk1"], frameMs: 160, speed: 45, idle: ["stand", "peck0", "peck1"], sleep: ["sleep"] },
  };

  // 끝날 때 도망가는 모습. fly: 위로 날아오름, hop: 뛰는 높이(px), roll: 몸을 말아 굴러감, feather: 날리는 깃털 소품.
  const FLEE = {
    cat: { frames: ["run2", "run1", "run3", "run0"], frameMs: 55, speed: 520 },
    dog: { frames: ["run2", "run1", "run3", "run0"], frameMs: 60, speed: 480 },
    pigeon: { frames: ["fly0", "fly1", "fly2", "fly1"], frameMs: 70, speed: 430, fly: true, feather: "featherS" },
    squirrel: { frames: ["run0", "run1", "run2", "run3"], frameMs: 45, speed: 600 },
    rabbit: { frames: ["crouch", "leap", "leap", "land"], frameMs: 70, speed: 500, hop: 26 },
    frog: { frames: ["crouch", "jump0", "jump1", "crouch"], frameMs: 80, speed: 450, hop: 34 },
    hedgehog: { frames: ["ball"], frameMs: 1000, speed: 430, roll: true },
    duck: { frames: ["flap0", "flap1"], frameMs: 70, speed: 380, fly: true },
    chicken: { frames: ["flap0", "flap1"], frameMs: 60, speed: 420, hop: 16, feather: "featherH" },
  };
  // 도망은 이 시간 안에 끝난다. 그때까지 화면에 남은 동물은 지운다.
  const FLEE_MS = 2200;

  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (items) => items[Math.floor(Math.random() * items.length)];

  // 종별 그림 자료: { frames, palette, variants, reshape? }
  const artOf = (key) => {
    const a = window.__petArt && window.__petArt[key];
    if (a) return { frames: a.BASE_FRAMES, palette: a.BASE_PALETTE, variants: a.VARIANTS, reshape: a.RESHAPE };
    const s = window.PET_SPRITES && window.PET_SPRITES[key];
    if (s && window.PetKit) return { frames: s.frames, palette: s.palette, variants: s.variants || [{ name: "" }], items: s.items };
    return null;
  };
  const species = () =>
    Object.keys(SPECS).filter((key) => {
      const art = artOf(key);
      return art && SPECS[key].walk.every((name) => art.frames[name]);
    });

  // 그림과 함께, 실제로 칠해진 칸의 범위(bbox, 칸 단위)를 둔다. 덮인 정도는 이 범위로 센다.
  const paint = (rows, palette) => {
    const c = document.createElement("canvas");
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -1;
    let y1 = -1;
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x += 1) {
        if (palette[row[x]]) {
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x);
          y1 = Math.max(y1, y);
        }
      }
    });
    c.bbox = x1 >= 0 ? { x0, y0, x1: x1 + 1, y1: y1 + 1 } : { x0: 0, y0: 0, x1: rows[0].length, y1: rows.length };
    c.width = rows[0].length;
    c.height = rows.length;
    const cx = c.getContext("2d");
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x += 1) {
        const color = palette[row[x]];
        if (color) {
          cx.fillStyle = color;
          cx.fillRect(x, y, 1, 1);
        }
      }
    });
    return c;
  };
  // 종·모습별로 한 번만 그려 둔다.
  const cache = {};
  const spritesFor = (key, variant) => {
    const id = `${key}|${variant.name}`;
    if (cache[id]) return cache[id];
    const art = artOf(key);
    const V = window.PixelPetVariants;
    const frames = art.reshape && V ? V.reshape(art.frames, variant, art.reshape) : art.frames;
    const palette = Object.assign({}, art.palette, variant.palette || {});
    const spec = SPECS[key];
    const out = {};
    const flee = FLEE[key];
    spec.walk.concat(spec.idle, spec.sleep, flee.frames).forEach((name) => {
      if (frames[name] && !out[name]) out[name] = paint(frames[name], palette);
    });
    if (flee.feather && art.items && art.items[flee.feather]) out[flee.feather] = paint(art.items[flee.feather], palette);
    cache[id] = out;
    return out;
  };

  let canvas = null;
  let ctx = null;
  let rafId = 0;
  let pets = [];
  let started = 0;
  let lastStep = 0;
  let nextSpawn = 0;
  let spawnGap = 2000;
  let covered = 0;
  let nextCoverCheck = 0;
  let full = false;
  let keys = [];
  let exitOnInput = true;
  let firstMouse = null;
  let viewW = 0;
  let viewH = 0;
  let leavingAt = 0;
  let feathers = [];

  // 덮인 정도: 24px 칸의 가운데가 어떤 동물의 칠해진 범위 안에 들면 덮였다고 센다.
  const CELL = 24;
  // 지금 그리는 그림의 칠해진 범위(화면 좌표). 그림은 발 위치(아래 가운데)를 맞춰 그린다.
  const boxOf = (p) => {
    const sprite = p.sprites[p.frame] || p.sprites[p.spec.walk[0]];
    const b = sprite.bbox;
    const left = p.x + (p.w - sprite.width * p.scale) / 2;
    const top = p.y + p.h - sprite.height * p.scale;
    const fx0 = p.dir < 0 ? sprite.width - b.x1 : b.x0;
    const fx1 = p.dir < 0 ? sprite.width - b.x0 : b.x1;
    return [left + fx0 * p.scale, top + b.y0 * p.scale, left + fx1 * p.scale, top + b.y1 * p.scale];
  };
  const coverage = () => {
    const cols = Math.ceil(viewW / CELL);
    const rowsN = Math.ceil(viewH / CELL);
    if (!cols || !rowsN) return 0;
    const hit = new Uint8Array(cols * rowsN);
    pets.forEach((p) => {
      const [bx0, by0, bx1, by1] = boxOf(p);
      const x0 = Math.max(0, Math.ceil(bx0 / CELL - 0.5));
      const x1 = Math.min(cols - 1, Math.floor(bx1 / CELL - 0.5));
      const y0 = Math.max(0, Math.ceil(by0 / CELL - 0.5));
      const y1 = Math.min(rowsN - 1, Math.floor(by1 / CELL - 0.5));
      for (let r = y0; r <= y1; r += 1) for (let c = x0; c <= x1; c += 1) hit[r * cols + c] = 1;
    });
    let n = 0;
    for (let i = 0; i < hit.length; i += 1) n += hit[i];
    return n / hit.length;
  };
  // 무작위 후보 몇 곳 가운데 동물이 가장 적게 겹친 곳을 고른다.
  const emptySpot = (w, h) => {
    let best = null;
    let bestN = Infinity;
    for (let i = 0; i < 8; i += 1) {
      const x = rand(-w * 0.2, viewW - w * 0.8);
      const y = rand(-h * 0.2, viewH - h * 0.8);
      const cx = x + w / 2;
      const cy = y + h / 2;
      let n = 0;
      for (let j = 0; j < pets.length; j += 1) {
        const p = pets[j];
        if (cx > p.tx + 0.15 * p.w && cx < p.tx + 0.85 * p.w && cy > p.ty + 0.3 * p.h && cy < p.ty + p.h) n += 1;
      }
      if (n < bestN) {
        best = [x, y];
        bestN = n;
      }
    }
    return best;
  };

  const spawn = (now) => {
    const key = pick(keys);
    const art = artOf(key);
    const V = window.PixelPetVariants;
    const variant = V ? V.pick(art.variants) : art.variants[0];
    const sprites = spritesFor(key, variant);
    const spec = SPECS[key];
    // 나중에 오는 동물일수록 크게 그려 적은 수로도 화면을 덮는다(100마리부터 한 칸, 250마리부터 두 칸 키울 수 있음).
    const base = variant.scale || 3;
    const grow = pets.length > 250 ? pick([1, 2, 2]) : pets.length > 100 ? pick([0, 1, 1]) : 0;
    const scale = base + grow;
    const first = sprites[spec.walk[0]];
    const w = first.width * scale;
    const h = first.height * scale;
    const fromLeft = Math.random() < 0.5;
    const p = {
      key,
      spec,
      sprites,
      scale,
      w,
      h,
      x: fromLeft ? -w : viewW,
      y: rand(0, Math.max(0, viewH - h)),
      dir: fromLeft ? 1 : -1,
      mode: "walk",
      until: 0,
      phase: Math.random() * 10,
      tx: 0,
      ty: 0,
      frame: spec.walk[0],
    };
    [p.tx, p.ty] = emptySpot(w, h);
    pets.push(p);
    return now;
  };

  const choose = (p, now) => {
    // 화면이 찰수록 잠드는 쪽을 더 자주 고른다.
    const fill = Math.min(1, covered / COVER_TARGET);
    const r = Math.random();
    // 잠든 그림은 납작해서 덜 가리므로, 다 찬 뒤에도 절반쯤은 앉거나 서 있게 둔다.
    if (r < 0.1 + 0.4 * fill * fill) {
      p.mode = "sleep";
      p.until = now + rand(20000, 60000);
    } else if (r < 0.6) {
      p.mode = "idle";
      p.until = now + rand(1500, 5000);
    } else {
      p.mode = "walk";
      [p.tx, p.ty] = emptySpot(p.w, p.h);
    }
  };

  const frameOf = (p, now) => {
    const spec = p.spec;
    if (p.mode === "flee") {
      // 놀라서 잠깐 멈칫한 뒤 도망 그림으로 바뀐다.
      if (now - leavingAt < p.delay) return spec.idle[0];
      const f = p.flee.frames.filter((name) => p.sprites[name]);
      return f.length ? f[Math.floor(now / p.flee.frameMs + p.phase) % f.length] : spec.walk[Math.floor(now / 60) % spec.walk.length];
    }
    if (p.mode === "walk") return spec.walk[Math.floor(now / spec.frameMs + p.phase) % spec.walk.length];
    if (p.mode === "idle") return spec.idle[Math.floor(now / 700 + p.phase) % spec.idle.length];
    return spec.sleep[Math.floor(now / 1300 + p.phase) % spec.sleep.length];
  };

  const resize = () => {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  };

  const step = (now) => {
    rafId = window.requestAnimationFrame(step);
    if (now - lastStep < FRAME_MS) return;
    const dt = lastStep ? Math.min(0.1, (now - lastStep) / 1000) : 0;
    lastStep = now;
    if (leavingAt) {
      fleeStep(now, dt);
      return;
    }
    if (!full && now >= nextSpawn) {
      // 처음엔 2초에 한 마리, 갈수록 간격이 줄어 0.25초까지 빨라진다(약 2~3분이면 화면이 찬다).
      spawn(now);
      spawnGap = Math.max(250, spawnGap * 0.97);
      nextSpawn = now + spawnGap;
    }
    if (now >= nextCoverCheck) {
      covered = coverage();
      full = covered >= COVER_TARGET || pets.length >= MAX_PETS;
      nextCoverCheck = now + 1000;
    }
    pets.forEach((p) => {
      if (p.mode === "walk") {
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 2) {
          choose(p, now);
        } else {
          const move = Math.min(dist, p.spec.speed * (p.scale / 3) * dt);
          p.x += (dx / dist) * move;
          p.y += (dy / dist) * move;
          if (Math.abs(dx) > 1) p.dir = dx > 0 ? 1 : -1;
        }
      } else if (now > p.until) {
        choose(p, now);
      }
    });
    draw(now);
  };

  const draw = (now) => {
    // 아래쪽 동물이 위쪽 동물을 가리도록 발 위치 순서로 그린다.
    pets.sort((a, b) => a.y + a.h - (b.y + b.h));
    ctx.clearRect(0, 0, viewW, viewH);
    pets.forEach((p) => {
      p.frame = frameOf(p, now);
      const sprite = p.sprites[p.frame] || p.sprites[p.spec.walk[0]];
      const w = sprite.width * p.scale;
      const h = sprite.height * p.scale;
      let hop = 0;
      if (p.mode === "walk" && p.spec.hop) hop = Math.abs(Math.sin(now / 160 + p.phase)) * p.spec.hop;
      if (p.mode === "flee" && p.flee.hop && now - leavingAt >= p.delay) hop = Math.abs(Math.sin(now / 95 + p.phase)) * p.flee.hop * (p.scale / 3);
      const x = Math.round(p.x + (p.w - w) / 2);
      const y = Math.round(p.y + p.h - h - hop);
      if (p.spin) {
        // 굴러가는 고슴도치: 그림 가운데를 축으로 돌린다.
        ctx.save();
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate(p.spin * p.dir);
        if (p.dir < 0) ctx.scale(-1, 1);
        ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
        ctx.restore();
      } else if (p.dir < 0) {
        ctx.save();
        ctx.translate(x + w, y);
        ctx.scale(-1, 1);
        ctx.drawImage(sprite, 0, 0, w, h);
        ctx.restore();
      } else {
        ctx.drawImage(sprite, x, y, w, h);
      }
    });
    feathers.forEach((f) => {
      if (now < f.born) return;
      const w = f.sprite.width * f.scale;
      const h = f.sprite.height * f.scale;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (f.born + 1800 - now) / 600));
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.drawImage(f.sprite, -w / 2, -h / 2, w, h);
      ctx.restore();
    });
  };

  const finish = () => {
    window.cancelAnimationFrame(rafId);
    if (canvas) canvas.remove();
    canvas = null;
    leavingAt = 0;
    pets = [];
    feathers = [];
  };

  const fleeStep = (now, dt) => {
    const t = now - leavingAt;
    pets.forEach((p) => {
      if (t < p.delay) return;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.flee.fly) p.vy -= 90 * dt;
      if (p.flee.roll) p.spin += (Math.abs(p.vx) * dt) / (p.h / 2);
    });
    feathers.forEach((f) => {
      if (now < f.born) return;
      f.vy = Math.min(45, f.vy + 60 * dt);
      f.vx *= 1 - Math.min(1, 1.5 * dt);
      f.x += (f.vx + Math.sin(now / 250 + f.rot) * 18) * dt;
      f.y += f.vy * dt;
      f.rot += dt * 1.5;
    });
    pets = pets.filter((p) => p.x + p.w > -40 && p.x < viewW + 40 && p.y + p.h > -40 && p.y < viewH + 40);
    feathers = feathers.filter((f) => now < f.born + 1800);
    if (t > FLEE_MS || (!pets.length && !feathers.length)) {
      finish();
      return;
    }
    draw(now);
  };

  const onInput = (event) => {
    if (!canvas || !exitOnInput || performance.now() - started < GRACE_MS) return;
    if (event.type === "mousemove" || event.type === "pointermove") {
      // 손이 살짝 떨린 정도로는 끄지 않는다.
      if (!firstMouse) {
        firstMouse = { x: event.clientX, y: event.clientY };
        return;
      }
      if (Math.hypot(event.clientX - firstMouse.x, event.clientY - firstMouse.y) < 24) return;
    }
    stop();
  };
  const INPUTS = ["mousemove", "pointermove", "pointerdown", "keydown", "wheel", "touchstart"];

  const start = (opts) => {
    if (canvas && !leavingAt) return;
    // 도망가는 중에 다시 켜면 남은 동물을 바로 치우고 새로 시작한다.
    if (canvas) finish();
    keys = species();
    const only = (opts && opts.species) || (CFG.screensaver && CFG.screensaver.species);
    if (only && keys.indexOf(only) >= 0) keys = [only];
    if (!keys.length) return;
    exitOnInput = !(opts && opts.exitOnInput === false);
    canvas = document.createElement("canvas");
    canvas.className = "pixel-pet-saver";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:fixed;left:0;top:0;z-index:5480;pointer-events:none;opacity:0;transition:opacity 0.6s";
    document.body.appendChild(canvas);
    resize();
    window.setTimeout(() => {
      if (canvas) canvas.style.opacity = "1";
    }, 20);
    pets = [];
    feathers = [];
    leavingAt = 0;
    started = performance.now();
    lastStep = 0;
    nextSpawn = 0;
    spawnGap = 2000;
    covered = 0;
    nextCoverCheck = 0;
    full = false;
    firstMouse = null;
    window.addEventListener("resize", resize);
    INPUTS.forEach((type) => document.addEventListener(type, onInput, true));
    rafId = window.requestAnimationFrame(step);
  };

  // 끄기: 동물마다 화면 가운데에서 먼 쪽으로 도망가게 하고, 다 나가거나 FLEE_MS가 지나면 캔버스를 지운다.
  const stop = () => {
    if (!canvas || leavingAt) return;
    leavingAt = performance.now();
    window.removeEventListener("resize", resize);
    INPUTS.forEach((type) => document.removeEventListener(type, onInput, true));
    const cx = viewW / 2;
    const cy = viewH / 2;
    pets.forEach((p) => {
      const f = FLEE[p.key];
      const away = p.x + p.w / 2 >= cx ? 1 : -1;
      let vx;
      let vy;
      if (f.fly) {
        vx = away * rand(0.4, 0.9);
        vy = -rand(0.7, 1.0);
      } else {
        vx = away;
        vy = ((p.y + p.h / 2 - cy) / viewH) * rand(0.2, 0.6);
      }
      const n = Math.hypot(vx, vy);
      const speed = f.speed * rand(0.85, 1.2) * (p.scale / 3);
      p.mode = "flee";
      p.flee = f;
      p.delay = rand(0, 350);
      p.vx = (vx / n) * speed;
      p.vy = (vy / n) * speed;
      p.dir = vx >= 0 ? 1 : -1;
      p.spin = 0;
      if (f.feather && p.sprites[f.feather] && feathers.length < 60 && Math.random() < 0.4) {
        feathers.push({
          sprite: p.sprites[f.feather],
          scale: p.scale,
          x: p.x + p.w / 2,
          y: p.y + p.h / 2,
          vx: rand(-40, 40),
          vy: rand(-50, -10),
          rot: rand(0, 6.28),
          born: leavingAt + p.delay,
        });
      }
    });
  };

  window.PixelPetsScreensaver = {
    start,
    stop,
    isOn: () => !!canvas && !leavingAt,
    // 점검용: 지금 마릿수, 덮인 비율, 나온 동물 종류, 도망 중인지.
    stats: () => ({
      pets: pets.length,
      covered,
      full,
      leaving: !!leavingAt,
      species: pets.reduce((acc, p) => (acc.indexOf(p.key) >= 0 ? acc : acc.concat(p.key)), []),
    }),
    // 도망가는 데 걸리는 최대 시간(ms). 데스크톱 앱이 창을 원래 크기로 줄이기 전에 기다린다.
    FLEE_MS,
  };

  // 페이지에서 정한 시간만큼 입력이 없으면 저절로 켠다.
  const idleMinutes = CFG.screensaver && Number(CFG.screensaver.idleMinutes);
  if (idleMinutes > 0) {
    let lastInput = Date.now();
    INPUTS.forEach((type) =>
      document.addEventListener(
        type,
        () => {
          lastInput = Date.now();
        },
        { passive: true, capture: true },
      ),
    );
    window.setInterval(() => {
      if (!canvas && Date.now() - lastInput >= idleMinutes * 60000) start();
    }, 5000);
  }
})();;

// ===== renderer/web.js =====
// 일반 웹페이지용 호스트. 데스크톱 앱은 host.js를 쓰고, 웹페이지는 동물 스크립트들 뒤에 이 파일을 붙인다.
// - window.PixelPets로 동물을 켜고 끈다: list(), show(key), hide(key), toggle(key), showAll(), hideAll().
// - data-pixel-pet-toggle="<key>" 속성이 붙은 요소를 누르면 그 동물을 켜고 끈다. 값이 "all"이면 하나라도 켜져 있을 때 모두 끄고, 아니면 모두 켠다.
// - data-pixel-pet-menu 속성이 붙은 요소를 누르면 동물별 체크박스와 모두 켜기·끄기가 있는 작은 메뉴가 그 요소 옆에 열린다.
//   색은 CSS 변수 --pixel-pet-menu-bg, --pixel-pet-menu-fg, --pixel-pet-menu-line으로 바꿀 수 있다.
// - class="pixel-pet-egg"를 붙이면 거의 투명했다가 마우스를 올릴 때만 보이는 숨은 이모지가 된다.
// - window.PIXEL_PETS.autoShow(동물 key 배열이나 "all")에 든 동물은, 그 페이지에서 켜고 끈 기록이 없을 때 처음 한 번 꺼낸다.
(() => {
  if (window.PixelPets) return;
  const CFG = window.PIXEL_PETS || {};
  const pets = () => window.__pets || {};
  const keys = () => Object.keys(pets());

  const style = document.createElement("style");
  style.textContent = `
.pixel-pet-egg {
  opacity: 0.06;
  cursor: default;
  user-select: none;
  transition: opacity 0.4s;
}
.pixel-pet-egg:hover {
  opacity: 0.7;
  cursor: pointer;
}
.pixel-pet-menu {
  position: fixed;
  z-index: 5600;
  min-width: 140px;
  padding: 6px 0;
  border: 1px solid var(--pixel-pet-menu-line, #4a4f59);
  border-radius: 6px;
  background: var(--pixel-pet-menu-bg, #23262d);
  color: var(--pixel-pet-menu-fg, #e8e8e8);
  font: 13px/1.4 "Malgun Gothic", "Segoe UI", sans-serif;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
  user-select: none;
}
.pixel-pet-menu label {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 12px;
  cursor: pointer;
}
.pixel-pet-menu label:hover,
.pixel-pet-menu button:hover {
  background: rgba(255, 255, 255, 0.08);
}
.pixel-pet-menu input {
  margin: 0;
  cursor: pointer;
}
.pixel-pet-menu hr {
  margin: 5px 0;
  border: 0;
  border-top: 1px solid var(--pixel-pet-menu-line, #4a4f59);
}
.pixel-pet-menu button {
  display: block;
  width: 100%;
  padding: 3px 12px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
`;
  document.head.appendChild(style);

  const isOn = (key) => !!pets()[key] && !!pets()[key].isOn();
  const show = (key, fromRect) => {
    if (pets()[key]) pets()[key].show(fromRect);
  };
  const hide = (key) => {
    if (pets()[key]) pets()[key].hide();
  };
  const api = {
    // variant: 켜져 있을 때 지금 나온 모습(품종, 털색) 이름. 꺼져 있으면 빈 문자열.
    list: () =>
      keys().map((key) => {
        const pet = pets()[key];
        return { key, label: pet.label, on: isOn(key), variant: isOn(key) && pet.variant ? pet.variant() : "" };
      }),
    isOn,
    show,
    hide,
    toggle: (key, fromRect) => {
      if (isOn(key)) hide(key);
      else show(key, fromRect);
    },
    showAll: () => keys().forEach((key) => show(key)),
    hideAll: () => keys().forEach(hide),
  };

  let menu = null;
  const closeMenu = () => {
    if (menu) menu.remove();
    menu = null;
  };
  const fillMenu = () => {
    if (!menu) return;
    menu.innerHTML = "";
    api.list().forEach((pet) => {
      const row = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = pet.on;
      box.addEventListener("change", () => {
        if (box.checked) show(pet.key);
        else hide(pet.key);
        fillMenu();
      });
      row.appendChild(box);
      row.appendChild(document.createTextNode(pet.variant ? `${pet.label} · ${pet.variant}` : pet.label));
      menu.appendChild(row);
    });
    menu.appendChild(document.createElement("hr"));
    [
      ["모두 켜기", api.showAll],
      ["모두 끄기", api.hideAll],
    ]
      .concat(
        window.PixelPetsScreensaver
          ? [
              [
                "화면보호기 시작",
                () => {
                  closeMenu();
                  window.PixelPetsScreensaver.start();
                },
              ],
            ]
          : [],
      )
      .forEach(([text, run]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.addEventListener("click", () => {
        run();
        if (menu) fillMenu();
      });
      menu.appendChild(button);
    });
  };
  const openMenu = (anchor) => {
    closeMenu();
    menu = document.createElement("div");
    menu.className = "pixel-pet-menu";
    fillMenu();
    document.body.appendChild(menu);
    // 기준 요소 아래에 연다. 아래 공간이 모자라면 위에, 위도 모자라면 화면 안에 들어오는 만큼 끌어올린다.
    const r = anchor.getBoundingClientRect();
    const w = menu.offsetWidth || 160;
    const h = menu.offsetHeight || 260;
    const left = Math.max(4, Math.min(window.innerWidth - w - 4, r.left));
    const below = r.bottom + 4;
    const above = r.top - h - 4;
    const want = below + h + 4 <= window.innerHeight ? below : above >= 4 ? above : window.innerHeight - h - 4;
    // 기준 요소가 화면 밖(스크롤된 메뉴 아래쪽 등)에 있어도 메뉴는 화면 안에 둔다.
    const top = Math.max(4, Math.min(window.innerHeight - h - 4, want));
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;
  };
  api.openMenu = openMenu;
  api.closeMenu = closeMenu;

  const onClick = (event) => {
    const target = event.target;
    if (menu && target && menu.contains && menu.contains(target)) return;
    const opener = target && target.closest ? target.closest("[data-pixel-pet-menu]") : null;
    if (opener) {
      event.preventDefault();
      if (menu) closeMenu();
      else openMenu(opener);
      return;
    }
    if (menu) closeMenu();
    const el = target && target.closest ? target.closest("[data-pixel-pet-toggle]") : null;
    if (!el) return;
    event.preventDefault();
    const key = el.getAttribute("data-pixel-pet-toggle");
    const rect = el.getBoundingClientRect();
    if (key === "all") {
      if (keys().some(isOn)) api.hideAll();
      else keys().forEach((k) => show(k, rect));
    } else {
      api.toggle(key, rect);
    }
  };

  const start = () => {
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });
    const auto = CFG.autoShow === "all" ? keys() : Array.isArray(CFG.autoShow) ? CFG.autoShow : [];
    auto.forEach((key) => {
      if (pets()[key] && !pets()[key].hasState()) show(key);
    });
  };

  window.PixelPets = api;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    // 동물 스크립트들의 시작 처리보다 늦게 돌도록 한 박자 미룬다.
    window.setTimeout(start, 0);
  }
})();;
