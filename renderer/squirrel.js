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
})();
