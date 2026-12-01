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
})();
