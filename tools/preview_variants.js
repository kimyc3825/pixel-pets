// 변형(품종, 털색)마다 그림을 한 줄씩 늘어놓은 점검용 PNG를 만든다. 브라우저 없이 Node만 쓴다.
// 사용: node tools/preview_variants.js <동물 key> <출력.png> [그림 이름 앞부분 ...]
//   node tools/preview_variants.js dog dog.png walk0 run1 sit lie sniff0 dig0 skid hang0
//   node tools/preview_variants.js pigeon pigeon.png
// 고양이·강아지는 renderer/<key>.js가 남긴 window.__petArt.<key>를, 나머지는 renderer/sprites/<key>.js를 읽는다.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const zlib = require("zlib");

const ROOT = path.resolve(__dirname, "..");
const [key, out, ...prefixes] = process.argv.slice(2);
if (!key || !out) {
  console.error("사용: node tools/preview_variants.js <동물 key> <출력.png> [그림 이름 앞부분 ...]");
  process.exit(1);
}

const el = () => ({ style: {}, classList: { add() {} }, appendChild() {}, addEventListener() {}, setAttribute() {} });
const win = {
  matchMedia: () => ({ matches: false }),
  addEventListener() {},
  localStorage: { getItem: () => null, setItem() {} },
};
win.window = win;
win.document = { readyState: "complete", head: el(), body: el(), createElement: el, addEventListener() {} };
win.setTimeout = () => 0;
const ctx = vm.createContext(win);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), "utf8"), ctx, { filename: rel });
load("renderer/variants.js");
const V = win.PixelPetVariants;

let art;
if (key === "cat" || key === "dog") {
  // 시작 처리(start)는 가짜 DOM에서 돌지 않게 막는다.
  win.document.readyState = "loading";
  load(`renderer/${key}.js`);
  const a = win.__petArt[key];
  art = { frames: a.BASE_FRAMES, hang: a.BASE_HANG, palette: a.BASE_PALETTE, variants: a.VARIANTS, reshape: a.RESHAPE };
} else {
  win.PET_SPRITES = {};
  load(`renderer/sprites/${key}.js`);
  const a = win.PET_SPRITES[key];
  art = { frames: a.frames, hang: a.hang, palette: a.palette, variants: a.variants || [{ name: "기본" }], items: a.items };
}

const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const S = 6;
const GAP = 3;
const rowsOut = [];
const variants = art.variants;
variants.forEach((v) => {
  const frames = art.reshape ? V.reshape(art.frames, v, art.reshape) : art.frames;
  const hang = art.reshape ? V.reshapeHang(art.hang, v) : art.hang;
  const all = Object.assign({}, frames, hang, art.items || {});
  const names = Object.keys(all).filter((n) => !prefixes.length || prefixes.some((p) => n.indexOf(p) === 0));
  const pal = Object.assign({}, art.palette, v.palette || {});
  // 품종의 화면 크기(scale) 차이도 보이도록 칸 크기를 비례해 그린다.
  const cell = Math.round((S * (v.scale || 3)) / 3);
  const height = Math.max(...names.map((n) => all[n].length)) * cell;
  const width = names.reduce((sum, n) => sum + (all[n][0].length * cell + GAP * S), 0);
  const img = Array.from({ length: height }, () => Array(width).fill([58, 63, 75]));
  let ox = 0;
  names.forEach((n) => {
    all[n].forEach((row, gy) => {
      for (let gx = 0; gx < row.length; gx += 1) {
        const c = pal[row[gx]];
        if (!c) continue;
        for (let dy = 0; dy < cell; dy += 1) for (let dx = 0; dx < cell; dx += 1) img[gy * cell + dy][ox + gx * cell + dx] = hex(c);
      }
    });
    ox += all[n][0].length * cell + GAP * S;
  });
  rowsOut.push({ name: v.name, img });
  console.log(`${v.name}: ${names.length}장, 그림 ${frames[Object.keys(frames)[0]][0].length}×${frames[Object.keys(frames)[0]].length}칸, scale ${v.scale || 3}`);
});

const W = Math.max(...rowsOut.map((r) => r.img[0].length));
const lines = [];
rowsOut.forEach((r) => {
  r.img.forEach((line) => lines.push(line.concat(Array(W - line.length).fill([58, 63, 75]))));
  for (let i = 0; i < GAP * 2; i += 1) lines.push(Array(W).fill([20, 20, 24]));
});
const raw = Buffer.alloc(lines.length * (W * 3 + 1));
lines.forEach((line, y) => {
  raw[y * (W * 3 + 1)] = 0;
  line.forEach((c, x) => {
    const o = y * (W * 3 + 1) + 1 + x * 3;
    raw[o] = c[0];
    raw[o + 1] = c[1];
    raw[o + 2] = c[2];
  });
});
const crc = (buf) => {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(lines.length, 4);
ihdr[8] = 8;
ihdr[9] = 2;
fs.writeFileSync(
  out,
  Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]),
);
console.log(out);
