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
};
