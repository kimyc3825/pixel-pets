// 브라우저 없이 Node에서 돌리는 연기 테스트. 가짜 DOM 위에서 시간을 빠르게 돌리며 오류가 나지 않는지와 켜고 끄기, 저장, 설정값을 본다.
// 사용: node tests/smoke.js [분]   (기본 3분. 먼저 python tools/build_web.py로 web/pixel-pets.js를 만든다)
// 그림이 제대로 보이는지, 실제 마우스로 끌기가 되는지는 확인하지 못한다. 그것은 데스크톱 앱이나 web/demo.html에서 본다.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const MINUTES = Number(process.argv[2] || 3);
const ALL = ["cat", "dog", "pigeon", "squirrel", "rabbit", "frog", "hedgehog", "duck", "chicken"];
let failed = 0;
const check = (ok, msg) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${msg}`);
  if (!ok) failed += 1;
};

const makeWorld = (extraWindow) => {
  let now = 0;
  let rid = 0;
  let rafs = [];
  const timers = [];
  const docL = {};
  const winL = {};
  const store = {};
  const mkEl = (tag) => {
    const el = {
      tag,
      children: [],
      listeners: {},
      attrs: {},
      style: { setProperty() {} },
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      setAttribute(k, v) {
        this.attrs[k] = String(v);
      },
      getAttribute(k) {
        return k in this.attrs ? this.attrs[k] : null;
      },
      appendChild(c) {
        this.children.push(c);
        c.parentNode = this;
        return c;
      },
      removeChild(c) {
        this.children = this.children.filter((x) => x !== c);
      },
      remove() {
        this.removed = true;
      },
      addEventListener(t, f) {
        this.listeners[t] = f;
      },
      contains(node) {
        for (let n = node; n; n = n.parentNode) if (n === this) return true;
        return false;
      },
      closest(sel) {
        const m = /^\[([\w-]+)\]$/.exec(sel);
        return m && m[1] in this.attrs ? this : null;
      },
      getContext: () => ({ clearRect() {}, drawImage() {}, fillRect() {}, save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {} }),
      getBoundingClientRect: () => ({ left: 300, top: 300, width: 10, height: 10, right: 310, bottom: 310 }),
    };
    return el;
  };
  const win = Object.assign(
    {
      innerWidth: 1600,
      innerHeight: 900,
      localStorage: {
        getItem: (k) => (k in store ? store[k] : null),
        setItem: (k, v) => {
          store[k] = String(v);
        },
      },
      matchMedia: () => ({ matches: false }),
      requestAnimationFrame: (f) => {
        rid += 1;
        f.__id = rid;
        rafs.push(f);
        return rid;
      },
      cancelAnimationFrame: (id) => {
        rafs = rafs.filter((f) => f.__id !== id);
      },
      setTimeout: (f, ms) => timers.push({ at: now + (ms || 0), f }),
      clearTimeout: () => {},
      addEventListener: (t, f) => {
        winL[t] = (winL[t] || []).concat(f);
      },
      dispatchEvent: (e) => (winL[e.type] || []).forEach((f) => f(e)),
      removeEventListener: (t, f) => {
        winL[t] = (winL[t] || []).filter((g) => g !== f);
      },
    },
    extraWindow || {},
  );
  const doc = {
    readyState: "loading",
    head: mkEl("head"),
    body: mkEl("body"),
    documentElement: mkEl("html"),
    createElement: mkEl,
    createTextNode: (text) => ({ tag: "#text", text }),
    addEventListener: (t, f) => {
      docL[t] = (docL[t] || []).concat(f);
    },
    removeEventListener: () => {},
    elementFromPoint: () => null,
  };
  // 브라우저처럼 전역 객체가 곧 window가 되게 한다
  Object.assign(win, { document: doc, performance: { now: () => now }, console });
  win.Event = function (t) {
    this.type = t;
  };
  win.window = win;
  const ctx = vm.createContext(win);
  const load = (file) => vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  const ready = () => {
    doc.readyState = "complete";
    (docL.DOMContentLoaded || []).forEach((f) => f());
  };
  const run = (ms) => {
    const end = now + ms;
    while (now < end) {
      now += 16;
      for (let i = timers.length - 1; i >= 0; i -= 1) if (timers[i].at <= now) timers.splice(i, 1)[0].f();
      const due = rafs;
      rafs = [];
      due.forEach((g) => g(now));
    }
  };
  const click = (target) => {
    const ev = { target, clientX: 305, clientY: 305, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {} };
    (docL.click || []).forEach((f) => f(ev));
  };
  return { docL, win, doc, store, load, ready, run, click, mkEl };
};

// 1) 웹페이지: 묶음 파일 + 설정값
{
  const bundle = path.join(ROOT, "web", "pixel-pets.js");
  const w = makeWorld({ PIXEL_PETS: { topGap: 300, storagePrefix: "test_", autoShow: ["duck", "cat"] } });
  w.load(bundle);
  w.ready();
  w.run(2000);
  const P = w.win.PixelPets;
  check(!!P, "웹: window.PixelPets가 생긴다");
  check(P.list().map((x) => x.key).sort().join() === ALL.slice().sort().join(), `웹: 동물 ${ALL.length}마리가 등록된다`);
  const on = () => P.list().filter((x) => x.on).map((x) => x.key).sort().join();
  check(on() === "cat,duck", `웹: autoShow에 든 동물만 처음에 켜진다 (${on()})`);
  const egg = w.mkEl("span");
  egg.setAttribute("data-pixel-pet-toggle", "rabbit");
  w.click(egg);
  w.run(1000);
  check(P.isOn("rabbit"), "웹: data-pixel-pet-toggle 요소를 누르면 그 동물이 켜진다");
  const all = w.mkEl("span");
  all.setAttribute("data-pixel-pet-toggle", "all");
  w.click(all);
  w.run(2000);
  check(on() === "", "웹: all 토글은 하나라도 켜져 있으면 모두 끈다");
  w.click(all);
  w.run(2000);
  check(on() === ALL.slice().sort().join(), "웹: all 토글을 다시 누르면 모두 켠다");
  const opener = w.mkEl("span");
  opener.setAttribute("data-pixel-pet-menu", "");
  w.click(opener);
  const menu = w.doc.body.children.filter((c) => c.className === "pixel-pet-menu" && !c.removed).pop();
  const boxes = menu ? menu.children.filter((c) => c.tag === "label").map((l) => l.children[0]) : [];
  check(boxes.length === ALL.length && boxes.every((b) => b.checked), "웹: 메뉴를 열면 동물마다 켜짐 상태가 체크된 칸이 나온다");
  boxes[0].checked = false;
  boxes[0].listeners.change();
  w.run(1500);
  check(on().split(",").length === ALL.length - 1, "웹: 메뉴의 체크를 풀면 그 동물이 꺼진다");
  w.click(w.mkEl("div"));
  check(menu.removed === true, "웹: 메뉴 바깥을 누르면 메뉴가 닫힌다");
  w.win.PixelPets.showAll();
  w.run(1000);
  let err = null;
  try {
    w.run(MINUTES * 60000);
  } catch (e) {
    err = e;
  }
  check(!err, `웹: 9마리를 ${MINUTES}분 돌려도 오류가 없다${err ? " - " + err.stack : ""}`);
  w.win.dispatchEvent(new (function (t) {
    this.type = t;
  })("pagehide"));
  const saved = Object.keys(w.store);
  check(saved.length === ALL.length && saved.every((k) => k.startsWith("test_")), `웹: storagePrefix로 저장한다 (${saved.join(",")})`);
  const ys = saved.map((k) => JSON.parse(w.store[k]).y).filter((y) => typeof y === "number");
  check(ys.length > 0 && ys.every((y) => y >= 300), `웹: topGap(300) 위로 올라가지 않는다 (가장 위 y=${Math.min.apply(null, ys).toFixed(0)})`);
}

// 2) 모든 모습 변형(품종, 털색): 하나씩 고정해 켜고 누르기·끌기·놓기를 섞어 돌린다
{
  const bundle = path.join(ROOT, "web", "pixel-pets.js");
  const probe = makeWorld({});
  probe.load(bundle);
  const lists = {};
  ALL.forEach((key) => {
    const fromArt = probe.win.__petArt && probe.win.__petArt[key];
    const fromSprites = probe.win.PET_SPRITES && probe.win.PET_SPRITES[key];
    lists[key] = (fromArt ? fromArt.VARIANTS : (fromSprites && fromSprites.variants) || []).map((v) => v.name);
  });
  const ROOT_CLASS = { cat: "pixel-pet-cat", dog: "pixel-pet-dog" };
  let total = 0;
  const bad = [];
  ALL.forEach((key) => {
    lists[key].forEach((name) => {
      total += 1;
      const w = makeWorld({ PIXEL_PETS: { storagePrefix: "v_", variants: { [key]: name } } });
      try {
        w.load(bundle);
        w.ready();
        w.win.__pets[key].show();
        w.run(800);
        if (w.win.__pets[key].variant() !== name) throw new Error(`고른 모습이 ${w.win.__pets[key].variant()}`);
        const root = w.doc.body.children.filter((c) => c.className === (ROOT_CLASS[key] || "pet-root") && !c.removed).pop();
        const cv = root.children.find((c) => c.tag === "canvas");
        const at = () => {
          const m = /translate\((-?\d+)px, (-?\d+)px\)/.exec(root.style.transform || "");
          return [Number(m[1]) + parseFloat(root.style.width) / 2, Number(m[2]) + parseFloat(root.style.height) / 2];
        };
        const ev = (px, py) => ({ button: 0, pointerId: 1, clientX: px, clientY: py, preventDefault() {}, stopPropagation() {} });
        for (let round = 0; round < 5; round += 1) {
          w.run(4000);
          let [px, py] = at();
          cv.listeners.pointerdown(ev(px, py));
          cv.listeners.pointerup(ev(px, py));
          w.run(1500);
          [px, py] = at();
          cv.listeners.pointerdown(ev(px, py));
          const sizes = new Set([`${cv.width}x${cv.height}`]);
          for (let i = 1; i <= 25; i += 1) {
            cv.listeners.pointermove(ev(px + i * 6 * (round % 2 ? -1 : 1), py - i * 3));
            w.run(16);
            sizes.add(`${cv.width}x${cv.height}`);
          }
          // 매달린 그림은 크기가 달라서, 캔버스 크기가 바뀌었으면 끌기가 시작된 것이다.
          if (sizes.size < 2) throw new Error("끌기가 시작되지 않음");
          cv.listeners.pointerup(ev(px + 150, py - 75));
        }
        w.run(8000);
        w.win.dispatchEvent({ type: "pagehide" });
        const saved = JSON.parse(w.store[`v_${key}_v1`] || "{}");
        if (saved.variant !== name) throw new Error(`저장된 모습이 ${saved.variant}`);
      } catch (e) {
        bad.push(`${key}/${name}: ${e.message}`);
      }
    });
  });
  check(total > 40 && !bad.length, `변형: ${total}가지 모습을 하나씩 켜서 누르고 끌어도 오류가 없고 모습이 저장된다${bad.length ? "\n  " + bad.join("\n  ") : ""}`);
}

// 화면보호기: 켜면 시간이 지날수록 늘어나 화면 대부분을 덮고, 입력이 있으면 꺼진다
{
  const w = makeWorld({ PIXEL_PETS: { storagePrefix: "s_" } });
  w.load(path.join(ROOT, "web", "pixel-pets.js"));
  w.ready();
  const saver = w.win.PixelPetsScreensaver;
  saver.start();
  w.run(30000);
  const early = saver.stats().pets;
  let err = null;
  try {
    w.run(4 * 60000);
  } catch (e) {
    err = e;
  }
  const st = saver.stats();
  check(!err, `화면보호기: 4분 30초 돌려도 오류가 없다${err ? " - " + err.stack : ""}`);
  check(early >= 5 && early < 30, `화면보호기: 처음 30초에는 천천히 늘어난다 (${early}마리)`);
  check(st.covered >= 0.85 || st.full, `화면보호기: 시간이 지나면 화면 대부분을 덮는다 (${st.pets}마리, 덮인 비율 ${(st.covered * 100).toFixed(0)}%)`);
  const move = (x, y) => (w.docL.mousemove || []).forEach((f) => f({ type: "mousemove", clientX: x, clientY: y }));
  move(100, 100);
  move(105, 102);
  check(saver.isOn(), "화면보호기: 손이 살짝 떨린 정도로는 꺼지지 않는다");
  const before = saver.stats().pets;
  move(300, 300);
  check(!saver.isOn() && saver.stats().leaving, "화면보호기: 마우스를 움직이면 꺼지면서 동물들이 도망가기 시작한다");
  w.run(1200);
  const during = saver.stats().pets;
  check(during < before, `화면보호기: 도망가는 동안 화면 밖으로 나간 동물이 빠진다 (${before}마리 → 1.2초 뒤 ${during}마리)`);
  w.run(1500);
  const left = w.doc.body.children.filter((c) => c.className === "pixel-pet-saver" && !c.removed).length;
  check(left === 0 && saver.stats().pets === 0, `화면보호기: ${saver.FLEE_MS / 1000}초 안에 모두 나가고 캔버스가 사라진다`);

  // 동물 하나만 지정
  ["pigeon", "hedgehog", "cat"].forEach((key) => {
    saver.start({ species: key });
    w.run(40000);
    const only = saver.stats();
    let fleeErr = null;
    saver.stop();
    try {
      w.run(3000);
    } catch (e) {
      fleeErr = e;
    }
    check(
      only.pets > 3 && only.species.join() === key && !fleeErr && saver.stats().pets === 0,
      `화면보호기: ${key}만 지정하면 ${key}만 나오고(${only.pets}마리) 도망가며 끝난다${fleeErr ? " - " + fleeErr.message : ""}`,
    );
  });
}

// 3) 데스크톱 앱: renderer/index.html의 순서대로 + host.js
{
  const sent = [];
  let cmd = null;
  const w = makeWorld({
    petsHost: {
      setClickable: (c) => sent.push(["click", c]),
      reportState: (s) => sent.push(["state", s]),
      onCommand: (f) => {
        cmd = f;
      },
    },
  });
  const html = fs.readFileSync(path.join(ROOT, "renderer", "index.html"), "utf8");
  const srcs = Array.from(html.matchAll(/<script src="([^"]+)"/g)).map((m) => m[1]);
  srcs.forEach((s) => w.load(path.join(ROOT, "renderer", s)));
  w.ready();
  w.run(2000);
  const last = () => sent.filter((s) => s[0] === "state").pop()[1];
  check(last().length === ALL.length && last().every((s) => s.on), "데스크톱: 처음 실행하면 9마리 모두 켜진다");
  cmd("rabbit:toggle");
  w.run(2000);
  check(last().find((s) => s.key === "rabbit").on === false, "데스크톱: 트레이 토글로 토끼가 꺼진다");
  cmd("all:hide");
  w.run(2000);
  check(last().every((s) => !s.on), "데스크톱: 모두 끄기");
  cmd("all:show");
  w.run(2000);
  check(last().every((s) => s.on), "데스크톱: 모두 켜기");
  cmd("saver:start:");
  w.run(20000);
  const saverStats = w.win.PixelPetsScreensaver.stats();
  check(w.win.PixelPetsScreensaver.isOn() && saverStats.pets > 3, `데스크톱: 트레이 명령으로 화면보호기가 켜진다 (${saverStats.pets}마리)`);
  cmd("saver:stop");
  w.run(3000);
  check(!w.win.PixelPetsScreensaver.isOn() && w.win.PixelPetsScreensaver.stats().pets === 0, "데스크톱: 트레이 명령으로 화면보호기가 꺼진다(도망간 뒤 비워짐)");
  cmd("saver:start:duck");
  w.run(20000);
  check(w.win.PixelPetsScreensaver.stats().species.join() === "duck", "데스크톱: 나올 동물을 오리로 정하면 오리만 나온다");
  cmd("saver:stop");
  w.run(3000);
  const st = sent.filter((x) => x[0] === "state").pop()[1];
  check(st.every((x) => x.name && x.label.indexOf(x.name) === 0), "데스크톱: 트레이에 동물 이름(name)을 함께 보낸다");
  cmd("only:dog");
  w.run(2000);
  check(last().filter((s) => s.on).map((s) => s.key).join() === "dog", "데스크톱: only:dog로 강아지만 남는다");
  cmd("save");
  const saved = Object.keys(w.store);
  check(saved.length === ALL.length && saved.every((k) => k.startsWith("pixel_pets_")), "데스크톱: 기본 저장 키(pixel_pets_)로 저장한다");
}

console.log(failed ? `\n${failed}개 실패` : "\n모두 통과");
process.exit(failed ? 1 : 0);
