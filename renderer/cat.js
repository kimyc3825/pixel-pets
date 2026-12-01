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
})();
