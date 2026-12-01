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
};
